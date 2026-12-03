import { ServiceUnavailableException } from '@nestjs/common';
import type { DataSource, EntityManager } from 'typeorm';
import type { ImageProvider } from '../../common/upload/image-provider.js';
import type { UploadRepository } from '../../common/upload/upload.repository.js';
import type { UploadService } from '../../common/upload/upload.service.js';
import {
  AvatarRateLimitedError,
  ProfileAvatarService,
} from './profile-avatar.service.js';
import { AVATAR_PATH } from './profile.dto.js';

// Ảnh đại diện của chính mình: điều phối tải lên, gỡ, đọc và giới hạn theo tài khoản. Không DB, không Cloudinary thật.
const WEBP = Buffer.from('RIFF\x00\x00\x00\x00WEBPdu-lieu', 'latin1');
const MINUTE = 60_000;

function fixture() {
  const manager = {} as EntityManager;
  const dataSource = {
    manager,
    transaction: vi.fn(async (work: (em: EntityManager) => Promise<unknown>) =>
      work(manager),
    ),
  };
  const uploads = {
    uploadAvatar: vi.fn().mockResolvedValue({ uploadId: 'anh-moi' }),
  };
  const images = {
    assignAccountAvatar: vi.fn().mockResolvedValue(undefined),
    findAccountAvatar: vi.fn().mockResolvedValue(null),
  };
  const provider = { download: vi.fn().mockResolvedValue(WEBP) };
  const service = new ProfileAvatarService(
    dataSource as unknown as DataSource,
    uploads as unknown as UploadService,
    images as unknown as UploadRepository,
    provider as unknown as ImageProvider,
  );
  const replace = (accountId = '7') =>
    service.replace(accountId, Buffer.from('anh'), 'anh.png');
  return { service, replace, dataSource, uploads, images, provider, manager };
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-03T05:00:00Z'));
});
afterEach(() => {
  vi.useRealTimers();
});

describe('PFS — thay và gỡ ảnh đại diện', () => {
  it('PFS-19: tải lên xong mới gắn, trong MỘT giao dịch, đúng tài khoản; trả đường đọc ảnh, không trả URL hay mã ảnh', async () => {
    const f = fixture();

    await expect(f.replace()).resolves.toStrictEqual({
      anhDaiDien: AVATAR_PATH,
    });
    expect(AVATAR_PATH).toBe('profile/avatar');
    expect(f.uploads.uploadAvatar).toHaveBeenCalledWith(
      '7',
      Buffer.from('anh'),
      'anh.png',
    );
    expect(f.images.assignAccountAvatar).toHaveBeenCalledWith(
      f.manager,
      '7',
      'anh-moi',
      new Date('2026-12-03T05:00:00Z'),
    );
    expect(f.dataSource.transaction).toHaveBeenCalledOnce();
  });

  it('PFS-20: tải lên lỗi thì không gắn gì và lỗi đi nguyên ra ngoài', async () => {
    const f = fixture();
    f.uploads.uploadAvatar.mockRejectedValue(new ServiceUnavailableException());
    await expect(f.replace()).rejects.toMatchObject({ status: 503 });
    expect(f.images.assignAccountAvatar).not.toHaveBeenCalled();
  });

  it('PFS-21: gỡ ảnh gắn null trong giao dịch, không đụng Cloudinary', async () => {
    const f = fixture();
    await f.service.remove('7');
    expect(f.images.assignAccountAvatar).toHaveBeenCalledWith(
      f.manager,
      '7',
      null,
      expect.any(Date),
    );
    expect(f.uploads.uploadAvatar).not.toHaveBeenCalled();
    expect(f.provider.download).not.toHaveBeenCalled();
  });
});

describe('PFS — giới hạn tải ảnh theo tài khoản', () => {
  it('PFS-22: lượt thứ hai khi lượt đầu chưa xong ⇒ 429, không gọi tải lên lần hai; xong thì tải được', async () => {
    const f = fixture();
    let release!: (value: { uploadId: string }) => void;
    f.uploads.uploadAvatar.mockReturnValueOnce(
      new Promise((resolve) => {
        release = resolve;
      }),
    );
    const first = f.replace();

    await expect(f.replace()).rejects.toMatchObject({
      status: 429,
      maLoi: 'TAI_ANH_QUA_NHIEU',
      retryAfterSeconds: 5,
      response: { chiTiet: { soGiayCho: 5 } },
    });
    expect(f.uploads.uploadAvatar).toHaveBeenCalledOnce();

    release({ uploadId: 'anh-moi' });
    await first;
    await expect(f.replace()).resolves.toBeDefined();
  });

  it('PFS-23: quá 5 lượt trong 10 phút ⇒ 429 kèm số giây chờ; lượt lỗi cũng tính; tài khoản khác không bị; đủ 10 phút thì được lại', async () => {
    const f = fixture();
    f.uploads.uploadAvatar.mockRejectedValueOnce(new Error('anh hong'));
    await expect(f.replace()).rejects.toThrow('anh hong');
    for (let i = 0; i < 4; i++) await f.replace();

    vi.advanceTimersByTime(MINUTE);
    const error: unknown = await f.replace().catch((reason: unknown) => reason);
    expect(error).toBeInstanceOf(AvatarRateLimitedError);
    expect(error).toMatchObject({
      status: 429,
      retryAfterSeconds: 9 * 60,
      response: {
        thongBao: 'Bạn đã đổi ảnh quá nhiều lần. Vui lòng thử lại sau ít phút.',
        chiTiet: { soGiayCho: 9 * 60 },
      },
    });
    expect(f.uploads.uploadAvatar).toHaveBeenCalledTimes(5);
    await expect(f.replace('8')).resolves.toBeDefined();

    vi.advanceTimersByTime(9 * MINUTE);
    await expect(f.replace()).resolves.toBeDefined();
  });

  it('PFS-24: gỡ ảnh không bị tính và không bị chặn bởi giới hạn tải lên', async () => {
    const f = fixture();
    for (let i = 0; i < 5; i++) await f.replace();
    await expect(f.replace()).rejects.toMatchObject({ status: 429 });
    await expect(f.service.remove('7')).resolves.toBeUndefined();
  });
});

describe('PFS — đọc ảnh của mình', () => {
  const image = (id: string) => ({ id, url: `https://example.test/${id}` });

  it('PFS-25: chưa có ảnh ⇒ null, không gọi nhà cung cấp', async () => {
    const f = fixture();
    await expect(f.service.read('7')).resolves.toBeNull();
    expect(f.images.findAccountAvatar).toHaveBeenCalledWith('7');
    expect(f.provider.download).not.toHaveBeenCalled();
  });

  it('PFS-26: trả byte và kiểu theo byte đầu tệp; đọc lại cùng ảnh không tải lần nữa; đổi ảnh thì tải ảnh mới', async () => {
    const f = fixture();
    f.images.findAccountAvatar.mockResolvedValue(image('a'));
    const expected = { data: WEBP, contentType: 'image/webp' };

    await expect(f.service.read('7')).resolves.toEqual(expected);
    await expect(f.service.read('7')).resolves.toEqual(expected);
    expect(f.provider.download.mock.calls).toEqual([
      ['https://example.test/a'],
    ]);

    f.images.findAccountAvatar.mockResolvedValue(image('b'));
    await f.service.read('7');
    expect(f.provider.download).toHaveBeenLastCalledWith(
      'https://example.test/b',
    );
  });

  it('PFS-27: byte không phải ảnh ⇒ 503 và KHÔNG được giữ lại; lỗi tải đi nguyên ra ngoài', async () => {
    const f = fixture();
    f.images.findAccountAvatar.mockResolvedValue(image('a'));
    f.provider.download.mockResolvedValueOnce(Buffer.from('<html>'));
    await expect(f.service.read('7')).rejects.toMatchObject({ status: 503 });
    await expect(f.service.read('7')).resolves.toMatchObject({
      contentType: 'image/webp',
    });
  });

  it('PFS-28: bộ nhớ đệm giữ tối đa 50 ảnh, bỏ ảnh lâu không dùng nhất', async () => {
    const f = fixture();
    const read = async (id: string) => {
      f.images.findAccountAvatar.mockResolvedValue(image(id));
      await f.service.read('7');
    };
    for (let i = 0; i < 50; i++) await read(`anh-${i}`);
    await read('anh-0'); // vừa dùng lại nên không phải ảnh bị bỏ
    await read('anh-50');
    expect(f.provider.download).toHaveBeenCalledTimes(51);

    await read('anh-0');
    expect(f.provider.download).toHaveBeenCalledTimes(51);
    await read('anh-1');
    expect(f.provider.download).toHaveBeenCalledTimes(52);
  });
});

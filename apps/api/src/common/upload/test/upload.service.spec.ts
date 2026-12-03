import { ServiceUnavailableException } from '@nestjs/common';
import { ImageProcessor } from '../image-processor.js';
import type { ImageProvider } from '../image-provider.js';
import { UploadRepository } from '../upload.repository.js';
import { UploadService } from '../upload.service.js';

function fixture() {
  const repository = {
    isSystemAdmin: vi.fn().mockResolvedValue(true),
    createPending: vi.fn().mockResolvedValue(undefined),
    confirm: vi.fn().mockResolvedValue(undefined),
    markUnknown: vi.fn().mockResolvedValue(undefined),
  };
  const processor = {
    process: vi.fn().mockResolvedValue(Buffer.from('ket-qua')),
    processAvatar: vi.fn().mockResolvedValue(Buffer.from('anh-dai-dien')),
  };
  const provider = {
    configured: true,
    prefix: 'clinix/test/specialties',
    articlePrefix: 'clinix/test/articles',
    avatarPrefix: 'clinix/test/avatars',
    upload: vi.fn().mockResolvedValue('https://example.test/anh.webp'),
    delete: vi.fn(),
    download: vi.fn(),
  };
  const service = new UploadService(
    repository as unknown as UploadRepository,
    processor as unknown as ImageProcessor,
    provider as ImageProvider,
  );
  return { service, repository, processor, provider };
}

describe('CK-11/SE-A7 — điều phối upload', () => {
  it('tạo ledger trước provider, chỉ trả thành công sau xác nhận DB', async () => {
    const f = fixture();
    const result = await f.service.upload('1', Buffer.from('anh'), 'anh.png');
    expect(f.repository.createPending.mock.invocationCallOrder[0]).toBeLessThan(
      f.provider.upload.mock.invocationCallOrder[0]!,
    );
    expect(f.repository.confirm).toHaveBeenCalledWith(
      result.uploadId,
      result.url,
      expect.any(Date),
    );
    expect(
      Date.parse(result.expiresAt) -
        f.repository.createPending.mock.calls[0]![3].getTime(),
    ).toBe(86_400_000);
  });
  // article B4 (ABI-02): mục đích do route quyết định; ảnh bài viết đi thư mục Cloudinary riêng và mang mục đích BaiViet trong sổ cái
  it('ABI-02: không truyền mục đích ⇒ thư mục chuyên khoa và mục đích ChuyenKhoa (hành vi cũ giữ nguyên)', async () => {
    const f = fixture();
    await f.service.upload('1', Buffer.from('anh'), 'anh.png');
    const publicId = f.provider.upload.mock.calls[0]![1] as string;
    expect(publicId.startsWith('clinix/test/specialties/')).toBe(true);
    expect(publicId.startsWith('clinix/test/articles/')).toBe(false);
    expect(f.repository.createPending.mock.calls[0]![5]).toBe('ChuyenKhoa');
  });
  it('ABI-02: mục đích BaiViet ⇒ thư mục riêng articlePrefix, public_id khớp dòng sổ cái, mục đích BaiViet; vẫn tạo sổ cái trước provider', async () => {
    const f = fixture();
    const result = await f.service.upload(
      '1',
      Buffer.from('anh'),
      'anh.png',
      'BaiViet',
    );
    const publicId = f.provider.upload.mock.calls[0]![1] as string;
    expect(publicId).toBe(`clinix/test/articles/${result.uploadId}`);
    expect(f.repository.createPending.mock.calls[0]![0]).toBe(result.uploadId);
    expect(f.repository.createPending.mock.calls[0]![1]).toBe(publicId);
    expect(f.repository.createPending.mock.calls[0]![5]).toBe('BaiViet');
    expect(f.repository.createPending.mock.invocationCallOrder[0]).toBeLessThan(
      f.provider.upload.mock.invocationCallOrder[0]!,
    );
  });
  it('ABI-02: ảnh bài viết cũng kiểm Toàn hệ thống trước (sai phạm vi ⇒ 403, không giải mã, không ghi DB, không gọi provider)', async () => {
    const f = fixture();
    f.repository.isSystemAdmin.mockResolvedValue(false);
    await expect(
      f.service.upload('1', Buffer.alloc(0), 'anh', 'BaiViet'),
    ).rejects.toMatchObject({ status: 403 });
    expect(f.processor.process).not.toHaveBeenCalled();
    expect(f.repository.createPending).not.toHaveBeenCalled();
    expect(f.provider.upload).not.toHaveBeenCalled();
  });
  it('sai phạm vi không giải mã, không ghi DB, không gọi provider', async () => {
    const f = fixture();
    f.repository.isSystemAdmin.mockResolvedValue(false);
    await expect(
      f.service.upload('1', Buffer.alloc(0), 'anh'),
    ).rejects.toMatchObject({ status: 403 });
    expect(f.processor.process).not.toHaveBeenCalled();
    expect(f.repository.createPending).not.toHaveBeenCalled();
  });
  it('lỗi xử lý ảnh không gọi provider/không tạo ledger', async () => {
    const f = fixture();
    f.processor.process.mockRejectedValue(new Error('image failure'));
    await expect(
      f.service.upload('1', Buffer.alloc(0), 'anh'),
    ).rejects.toThrow();
    expect(f.provider.upload).not.toHaveBeenCalled();
    expect(f.repository.createPending).not.toHaveBeenCalled();
  });
  it('provider lỗi không confirm và giữ dấu để kiểm tra thủ công', async () => {
    const f = fixture();
    f.provider.upload.mockRejectedValue(new ServiceUnavailableException());
    await expect(
      f.service.upload('1', Buffer.from('anh'), 'anh.png'),
    ).rejects.toMatchObject({ status: 503 });
    expect(f.repository.markUnknown).toHaveBeenCalledOnce();
    expect(f.repository.confirm).not.toHaveBeenCalled();
    expect(f.provider.upload).toHaveBeenCalledOnce();
  });
  it('DB confirm lỗi không báo thành công và không xóa ảnh vội', async () => {
    const f = fixture();
    f.repository.confirm.mockRejectedValue(new Error('db'));
    await expect(
      f.service.upload('1', Buffer.from('anh'), 'anh.png'),
    ).rejects.toThrow('db');
    expect(f.provider.delete).not.toHaveBeenCalled();
  });
});

// Ảnh đại diện người dùng: mọi vai trò tự tải ảnh của mình, nên KHÔNG kiểm quyền Quản trị viên; tài khoản do tầng gọi lấy từ token.
describe('AVA-04 — điều phối tải ảnh đại diện', () => {
  it('không kiểm quyền quản trị; dùng chính sách ảnh đại diện, thư mục riêng, mục đích AnhDaiDien; sổ cái trước Cloudinary', async () => {
    const f = fixture();
    f.repository.isSystemAdmin.mockResolvedValue(false);

    const result = await f.service.uploadAvatar(
      '7',
      Buffer.from('anh'),
      'anh.png',
    );

    expect(f.repository.isSystemAdmin).not.toHaveBeenCalled();
    expect(f.processor.processAvatar).toHaveBeenCalledWith(
      Buffer.from('anh'),
      'anh.png',
    );
    expect(f.processor.process).not.toHaveBeenCalled();
    const publicId = `clinix/test/avatars/${result.uploadId}`;
    expect(f.provider.upload).toHaveBeenCalledWith(
      Buffer.from('anh-dai-dien'),
      publicId,
    );
    const pending = f.repository.createPending.mock.calls[0]!;
    expect([pending[0], pending[1], pending[2], pending[5]]).toEqual([
      result.uploadId,
      publicId,
      '7',
      'AnhDaiDien',
    ]);
    expect(f.repository.createPending.mock.invocationCallOrder[0]).toBeLessThan(
      f.provider.upload.mock.invocationCallOrder[0]!,
    );
    expect(f.repository.confirm).toHaveBeenCalledOnce();
  });

  it('chưa cấu hình Cloudinary ⇒ 503 trước khi giải mã ảnh hay ghi DB', async () => {
    const f = fixture();
    f.provider.configured = false;
    await expect(
      f.service.uploadAvatar('7', Buffer.from('anh'), 'anh.png'),
    ).rejects.toMatchObject({ status: 503 });
    expect(f.processor.processAvatar).not.toHaveBeenCalled();
    expect(f.repository.createPending).not.toHaveBeenCalled();
  });

  it('Cloudinary lỗi ⇒ không xác nhận, đánh dấu cần kiểm tra', async () => {
    const f = fixture();
    f.provider.upload.mockRejectedValue(new ServiceUnavailableException());
    await expect(
      f.service.uploadAvatar('7', Buffer.from('anh'), 'anh.png'),
    ).rejects.toMatchObject({ status: 503 });
    expect(f.repository.markUnknown).toHaveBeenCalledOnce();
    expect(f.repository.confirm).not.toHaveBeenCalled();
  });
});

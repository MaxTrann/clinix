import 'reflect-metadata';
import { ServiceUnavailableException } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import sharp from 'sharp';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AdminFixtures } from '../src/admin/testing/admin-fixtures.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { SessionService } from '../src/auth/session/session.service.js';
import { expectErrorResponse } from '../src/common/testing/error-assertions.js';
import { ImageProvider } from '../src/common/upload/image-provider.js';
import { resetTables } from '../src/database/testing/test-database.js';

// Ảnh đại diện của chính mình qua HTTP THẬT: AppModule + guard + MySQL + sharp thật. `ImageProvider` được THAY bằng bản giả (không Cloudinary, không mạng):
// giữ byte đã "tải lên" trong bộ nhớ và trả lại khi máy chủ đọc ảnh. Chỉ chạy ở TZ=Asia/Ho_Chi_Minh như các e2e dùng AppModule.
const NOW = new Date('2026-12-03T02:00:00.000Z');
const PATH = '/profile/avatar';
const ROLES = ['patient', 'doctor', 'reception', 'admin'] as const;
type Role = (typeof ROLES)[number];

describe('ảnh đại diện người dùng (HTTP)', () => {
  let app: NestExpressApplication;
  let db: DataSource;
  let png: Buffer;
  let accounts: Record<Role, string>;
  let tokens: Record<Role, string>;
  // Mỗi ca cách nhau một giờ: giới hạn tải ảnh nằm trong bộ nhớ của tiến trình, còn mã tài khoản lặp lại sau resetTables
  let clock = NOW.getTime();
  const stored = new Map<string, Buffer>();
  const provider = {
    configured: true,
    prefix: 'test/specialties',
    articlePrefix: 'test/articles',
    avatarPrefix: 'test/avatars',
    upload: vi.fn(),
    delete: vi.fn(),
    download: vi.fn(),
  };

  beforeAll(async () => {
    png = await sharp({
      create: {
        width: 900,
        height: 600,
        channels: 3,
        background: { r: 20, g: 140, b: 220 },
      },
    })
      .png()
      .toBuffer();
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(ImageProvider)
      .useValue(provider)
      .compile();
    app = module.createNestApplication<NestExpressApplication>();
    configureApp(app);
    await app.init();
    db = app.get(DataSource);
  });
  beforeEach(async () => {
    await resetTables(db);
    stored.clear();
    provider.configured = true;
    provider.upload.mockReset();
    provider.upload.mockImplementation((data: Buffer, publicId: string) => {
      const url = `https://example.test/${publicId}.webp`;
      stored.set(url, data);
      return Promise.resolve(url);
    });
    provider.download.mockReset();
    provider.download.mockImplementation((url: string) =>
      Promise.resolve(stored.get(url)!),
    );
    clock += 3_600_000;
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(clock);

    const fx = new AdminFixtures(db);
    const branch = await fx.branch();
    accounts = {
      patient: (await fx.patient()).account.taiKhoanId,
      doctor: (await fx.doctor(branch)).account.taiKhoanId,
      reception: (await fx.receptionist(branch)).account.taiKhoanId,
      admin: (await fx.admin(branch)).account.taiKhoanId,
    };
    const sessions = app.get(SessionService);
    tokens = {} as Record<Role, string>;
    for (const role of ROLES)
      tokens[role] = (await sessions.create(accounts[role])).accessToken;
  });
  afterEach(() => {
    vi.useRealTimers();
  });
  afterAll(async () => app?.close());

  const server = () => request(app.getHttpServer());
  const BEARER = { type: 'bearer' } as const;
  const put = (role: Role, data: Buffer = png) =>
    server()
      .put(PATH)
      .auth(tokens[role], BEARER)
      .attach('file', data, 'anh.png');
  const get = (role: Role) => server().get(PATH).auth(tokens[role], BEARER);
  const remove = (role: Role) =>
    server().delete(PATH).auth(tokens[role], BEARER);
  const profile = (role: Role) =>
    server().get('/profile').auth(tokens[role], BEARER);
  const imageRows = (): Promise<
    {
      id: string;
      publicId: string;
      owner: string;
      purpose: string;
      state: string;
    }[]
  > =>
    db.query(
      'SELECT anh_tai_len_id AS id, public_id AS publicId, CAST(nguoi_tai_len_id AS CHAR) AS owner, muc_dich AS purpose, trang_thai AS state FROM anh_tai_len ORDER BY tao_luc, anh_tai_len_id',
    );
  const attachedTo = async (role: Role): Promise<string | null> =>
    (
      (await db.query(
        'SELECT anh_tai_len_id AS id FROM tai_khoan WHERE tai_khoan_id=?',
        [accounts[role]],
      )) as { id: string | null }[]
    )[0]!.id;

  it.each(ROLES)(
    'PFE-13: vai trò %s tự đặt ảnh, hồ sơ báo có ảnh, xem lại đúng byte; không phản hồi nào lộ URL hay mã ảnh',
    async (role) => {
      const before = await profile(role).expect(200);
      expect(before.body.anhDaiDien).toBeNull();
      await get(role).expect(204);

      const uploaded = await put(role).expect(200);
      expect(uploaded.body).toEqual({ anhDaiDien: 'profile/avatar' });

      const [row] = await imageRows();
      expect([row!.owner, row!.purpose, row!.state]).toEqual([
        accounts[role],
        'AnhDaiDien',
        'DaGan',
      ]);
      expect(row!.publicId).toBe(`test/avatars/${row!.id}`);
      expect(await attachedTo(role)).toBe(row!.id);

      const after = await profile(role).expect(200);
      expect(after.body.anhDaiDien).toBe('profile/avatar');
      const image = await get(role).expect(200);
      expect(image.headers['content-type']).toBe('image/webp');
      expect(image.headers['cache-control']).toBe('private, no-store');
      const meta = await sharp(image.body as Buffer).metadata();
      expect([meta.format, meta.width, meta.height]).toEqual([
        'webp',
        512,
        341,
      ]);

      for (const response of [uploaded, after]) {
        expect(response.text).not.toContain('example.test');
        expect(response.text).not.toContain(row!.id);
      }
    },
  );

  it('PFE-14: ảnh của người này không bao giờ tới người khác, kể cả khi gửi mã tài khoản; ảnh đi theo token', async () => {
    await put('patient').expect(200);

    for (const role of ['doctor', 'reception', 'admin'] as const) {
      await get(role).query({ taiKhoanId: accounts.patient }).expect(204);
      expect((await profile(role).expect(200)).body.anhDaiDien).toBeNull();
      await remove(role).expect(204);
    }
    await get('patient').expect(200);
    expect(await attachedTo('patient')).not.toBeNull();
  });

  it('PFE-15: thay ảnh ⇒ ảnh cũ ChoXoa; bỏ ảnh ⇒ 204, hồ sơ về null; bỏ lần nữa vẫn 204', async () => {
    await put('patient').expect(200);
    const first = (await attachedTo('patient'))!;
    await put('patient').expect(200);
    const second = (await attachedTo('patient'))!;
    expect(second).not.toBe(first);
    const stateOf = async (id: string) =>
      (await imageRows()).find((row) => row.id === id)!.state;
    expect([await stateOf(first), await stateOf(second)]).toEqual([
      'ChoXoa',
      'DaGan',
    ]);

    await remove('patient').expect(204);
    expect(await attachedTo('patient')).toBeNull();
    expect(await stateOf(second)).toBe('ChoXoa');
    await get('patient').expect(204);
    expect((await profile('patient').expect(200)).body.anhDaiDien).toBeNull();
    await remove('patient').expect(204);
  });

  it('PFE-16: chưa đăng nhập ⇒ 401; PUT /profile vẫn từ chối khoá anhDaiDien', async () => {
    await server().get(PATH).expect(401);
    await server().delete(PATH).expect(401);
    await server().put(PATH).expect(401);

    const response = await server()
      .put('/profile')
      .auth(tokens.patient, BEARER)
      .send({
        hoTen: 'Người Thử',
        soDienThoai: '0901234567',
        gioiTinh: null,
        ngaySinh: null,
        diaChi: null,
        anhDaiDien: 'https://example.test/a.png',
      });
    expectErrorResponse(response, 400, 'DU_LIEU_KHONG_HOP_LE');
    expect(response.body.loi).toEqual([
      { truong: 'anhDaiDien', ma: 'TRUONG_KHONG_DUOC_PHEP' },
    ]);
  });

  it('PFE-17: ảnh hỏng, nhà cung cấp lỗi hoặc chưa cấu hình thì tài khoản không đổi', async () => {
    expectErrorResponse(
      await put('patient', Buffer.from('khong phai anh')),
      400,
      'ANH_KHONG_HOP_LE',
    );
    expect(await imageRows()).toEqual([]);

    provider.upload.mockRejectedValueOnce(new ServiceUnavailableException());
    await put('patient').expect(503);
    expect(await attachedTo('patient')).toBeNull();
    expect((await imageRows()).map((row) => row.state)).toEqual(['ChuaGan']);

    provider.configured = false;
    await put('patient').expect(503);
    expect(await imageRows()).toHaveLength(1);
  });

  it('PFE-18: lượt thứ sáu trong 10 phút ⇒ 429 kèm Retry-After, tài khoản khác vẫn tải được', async () => {
    for (let i = 0; i < 5; i++) await put('patient').expect(200);
    const blocked = await put('patient');
    expectErrorResponse(blocked, 429, 'TAI_ANH_QUA_NHIEU');
    expect(blocked.headers['retry-after']).toBe('600');
    expect(blocked.body.chiTiet).toEqual({ soGiayCho: 600 });
    expect(provider.upload).toHaveBeenCalledTimes(5);
    await put('doctor').expect(200);
  });

  it('PFE-19: mở route ảnh đại diện không nới quyền tải ảnh của quản trị', async () => {
    for (const role of ROLES)
      await server()
        .post('/admin/uploads/specialty-image')
        .auth(tokens[role], BEARER)
        .attach('file', png, 'anh.png')
        .expect(403);
  });
});

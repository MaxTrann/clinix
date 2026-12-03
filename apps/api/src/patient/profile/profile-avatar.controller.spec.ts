import 'reflect-metadata';
import { APP_GUARD } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { configureApp } from '../../app.setup.js';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../../auth/guards/roles.guard.js';
import { SessionService } from '../../auth/session/session.service.js';
import { TokenService } from '../../auth/session/token.service.js';
import { UploadCapacityModule } from '../../common/upload/upload-capacity.js';
import { AVATAR_IMAGE_POLICY as A } from '../../common/upload/upload-policy.js';
import { ProfileAvatarController } from './profile-avatar.controller.js';
import {
  AvatarRateLimitedError,
  ProfileAvatarService,
} from './profile-avatar.service.js';

// HTTP của /profile/avatar với JwtAuthGuard và RolesGuard THẬT, dịch vụ giả. Đường đi đủ (MySQL thật): test/patient-profile-avatar.e2e-spec.ts.
describe('PFC — HTTP /profile/avatar', () => {
  let app: NestExpressApplication;
  const avatars = { replace: vi.fn(), remove: vi.fn(), read: vi.fn() };
  const sessions = { resolveActive: vi.fn() };
  const tokens = { verifyAccessToken: vi.fn() };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [UploadCapacityModule],
      controllers: [ProfileAvatarController],
      providers: [
        { provide: ProfileAvatarService, useValue: avatars },
        { provide: SessionService, useValue: sessions },
        { provide: TokenService, useValue: tokens },
        { provide: APP_GUARD, useClass: JwtAuthGuard },
        { provide: APP_GUARD, useClass: RolesGuard },
      ],
    }).compile();
    app = module.createNestApplication<NestExpressApplication>();
    configureApp(app);
    await app.init();
  });
  afterAll(async () => {
    await app?.close();
  });
  beforeEach(() => {
    vi.clearAllMocks();
    tokens.verifyAccessToken.mockResolvedValue({ sid: 's', sub: '5' });
    asRole('BenhNhan');
    avatars.replace.mockResolvedValue({ anhDaiDien: 'profile/avatar' });
    avatars.remove.mockResolvedValue(undefined);
    avatars.read.mockResolvedValue(null);
  });

  function asRole(role: string) {
    sessions.resolveActive.mockResolvedValue({
      accountId: '5',
      sessionId: 's',
      role,
    });
  }
  const server = () => request(app.getHttpServer());
  const PATH = '/profile/avatar';
  const authed = <T extends { set(name: string, value: string): T }>(req: T) =>
    req.set('Authorization', 'Bearer test');
  const put = () => authed(server().put(PATH));

  it('PFC-06: chưa đăng nhập ⇒ 401 ở cả ba route, dịch vụ không được gọi', async () => {
    await server().put(PATH).expect(401);
    await server().delete(PATH).expect(401);
    await server().get(PATH).expect(401);
    for (const method of Object.values(avatars))
      expect(method).not.toHaveBeenCalled();
  });

  it.each(['BenhNhan', 'BacSi', 'LeTan', 'QuanTriVien'])(
    'PFC-07: vai trò %s dùng được cả ba route, tài khoản lấy từ token (mã tài khoản ở query bị bỏ qua)',
    async (role) => {
      asRole(role);
      await put()
        .query({ taiKhoanId: '999' })
        .attach('file', Buffer.from('anh'), 'anh.png')
        .expect(200, { anhDaiDien: 'profile/avatar' });
      await authed(server().delete(PATH).query({ taiKhoanId: '999' })).expect(
        204,
      );
      await authed(server().get(PATH).query({ taiKhoanId: '999' })).expect(204);
      expect(avatars.replace).toHaveBeenCalledWith(
        '5',
        Buffer.from('anh'),
        'anh.png',
      );
      expect(avatars.remove).toHaveBeenCalledWith('5');
      expect(avatars.read).toHaveBeenCalledWith('5');
    },
  );

  it('PFC-08: thiếu tệp, sai tên trường, kèm trường khác hoặc hai tệp ⇒ 400, dịch vụ không được gọi', async () => {
    await put().expect(400);
    await put().attach('other', Buffer.from('a'), 'a.png').expect(400);
    await put()
      .field('taiKhoanId', '999')
      .attach('file', Buffer.from('a'), 'a.png')
      .expect(400);
    await put()
      .attach('file', Buffer.from('a'), 'a.png')
      .attach('file', Buffer.from('b'), 'b.png')
      .expect(400);
    expect(avatars.replace).not.toHaveBeenCalled();
  });

  it('PFC-09: đúng 5 MB thì nhận, hơn một byte ⇒ 413 trước khi tới dịch vụ', async () => {
    await put()
      .attach('file', Buffer.alloc(A.inputBytes), 'bien.png')
      .expect(200);
    avatars.replace.mockClear();
    await put()
      .attach('file', Buffer.alloc(A.inputBytes + 1), 'lon.png')
      .expect(413);
    expect(avatars.replace).not.toHaveBeenCalled();
  });

  it('PFC-10: bị giới hạn ⇒ 429 có Retry-After và chiTiet.soGiayCho', async () => {
    avatars.replace.mockRejectedValue(new AvatarRateLimitedError(120));
    const response = await put()
      .attach('file', Buffer.from('a'), 'a.png')
      .expect(429);
    expect(response.headers['retry-after']).toBe('120');
    expect(response.body).toMatchObject({
      maLoi: 'TAI_ANH_QUA_NHIEU',
      chiTiet: { soGiayCho: 120 },
    });
  });

  it('PFC-11: có ảnh ⇒ 200 đúng byte, đúng kiểu, không cho lưu đệm, cấm đoán kiểu; không có ảnh ⇒ 204 rỗng', async () => {
    const data = Buffer.from('byte-anh');
    avatars.read.mockResolvedValue({ data, contentType: 'image/webp' });
    const found = await authed(server().get(PATH)).expect(200);
    expect(found.headers['content-type']).toBe('image/webp');
    expect(found.headers['content-length']).toBe(String(data.length));
    expect(found.headers['cache-control']).toBe('private, no-store');
    expect(found.headers['x-content-type-options']).toBe('nosniff');
    expect(Buffer.from(found.body as Buffer)).toEqual(data);

    avatars.read.mockResolvedValue(null);
    const empty = await authed(server().get(PATH)).expect(204);
    expect(empty.headers['cache-control']).toBe('private, no-store');
    expect(empty.text ?? '').toBe('');
  });
});

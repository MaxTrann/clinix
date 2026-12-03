import 'reflect-metadata';
import { RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { APP_GUARD } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { configureApp } from '../../app.setup.js';
import { ROLES_KEY } from '../../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../../auth/guards/roles.guard.js';
import { SessionService } from '../../auth/session/session.service.js';
import { TokenService } from '../../auth/session/token.service.js';
import { DoctorSelfProfileController } from './doctor-self-profile.controller.js';
import { DoctorSelfProfileService } from './doctor-self-profile.service.js';

// HTTP của GET /doctor/profile với JwtAuthGuard và RolesGuard THẬT, dịch vụ giả.
describe('BSP — HTTP /doctor/profile', () => {
  let app: NestExpressApplication;
  const profiles = { get: vi.fn() };
  const sessions = { resolveActive: vi.fn() };
  const tokens = { verifyAccessToken: vi.fn() };
  const PATH = '/doctor/profile';
  const BODY = {
    chucDanh: 'BS',
    hocVi: 'BS',
    soNamKinhNghiem: 1,
    chuyenKhoa: { ten: 'Nội' },
    giaKham: '100000.00',
    moTaChuyenMon: null,
  };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [DoctorSelfProfileController],
      providers: [
        { provide: DoctorSelfProfileService, useValue: profiles },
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
    asRole('BacSi');
    profiles.get.mockResolvedValue(BODY);
  });

  function asRole(role: string) {
    sessions.resolveActive.mockResolvedValue({
      accountId: '5',
      sessionId: 's',
      role,
    });
  }
  const get = () =>
    request(app.getHttpServer()).get(PATH).set('Authorization', 'Bearer test');

  it('BSP-14: một route GET doctor/profile, chỉ vai trò BacSi, tài khoản từ token dù query gửi mã khác', async () => {
    expect(
      Reflect.getMetadata(PATH_METADATA, DoctorSelfProfileController),
    ).toBe('doctor/profile');
    // Lấy hàm để đọc metadata, không gọi (tránh cảnh báo unbound-method)
    const handler = Object.getOwnPropertyDescriptor(
      DoctorSelfProfileController.prototype,
      'get',
    )?.value as () => unknown;
    expect(Reflect.getMetadata(PATH_METADATA, handler)).toBe('/');
    expect(Reflect.getMetadata(METHOD_METADATA, handler)).toBe(
      RequestMethod.GET,
    );
    expect(Reflect.getMetadata(ROLES_KEY, handler)).toEqual(['BacSi']);
    expect(
      Object.getOwnPropertyNames(DoctorSelfProfileController.prototype),
    ).toEqual(['constructor', 'get']);

    await get().query({ taiKhoanId: '999', id: '999' }).expect(200, BODY);

    expect(profiles.get).toHaveBeenCalledTimes(1);
    expect(profiles.get).toHaveBeenCalledWith('5');
  });

  it.each(['BenhNhan', 'LeTan', 'QuanTriVien'])(
    'BSP-14: vai trò %s ⇒ 403, dịch vụ không được gọi',
    async (role) => {
      asRole(role);

      await get().expect(403);

      expect(profiles.get).not.toHaveBeenCalled();
    },
  );

  it('BSP-14: chưa đăng nhập ⇒ 401, dịch vụ không được gọi', async () => {
    await request(app.getHttpServer()).get(PATH).expect(401);
    expect(profiles.get).not.toHaveBeenCalled();
  });

  it('BSP-15: no-store có cả khi thành công lẫn khi dịch vụ lỗi', async () => {
    const found = await get().expect(200);
    expect(found.headers['cache-control']).toBe('no-store');

    profiles.get.mockRejectedValue(new Error('hỏng'));
    const failed = await get().expect(500);
    expect(failed.headers['cache-control']).toBe('no-store');
  });
});

import 'reflect-metadata';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import sharp from 'sharp';
import request from 'supertest';
import { DataSource } from 'typeorm';
import type { ChiNhanh } from '../src/admin/entities/chi-nhanh.entity.js';
import { ChuyenKhoa } from '../src/admin/entities/chuyen-khoa.entity.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { TaiKhoan } from '../src/auth/entities/tai-khoan.entity.js';
import { SessionService } from '../src/auth/session/session.service.js';
import { expectErrorResponse } from '../src/common/testing/error-assertions.js';
import { ImageProvider } from '../src/common/upload/image-provider.js';
import { resetTables } from '../src/database/testing/test-database.js';
import { SearchFixtures } from '../src/search/testing/search-fixtures.js';

// GET /doctor/profile qua HTTP thật: AppModule + guard + MySQL thật. `ImageProvider` thay bằng bản giả (chỉ ca BSP-18 đặt ảnh, không Cloudinary, không mạng).
// Chỉ chạy ở TZ=Asia/Ho_Chi_Minh như các e2e dùng AppModule.
const PATH = '/doctor/profile';
const BEARER = { type: 'bearer' } as const;

describe('BSP — Bác sĩ xem hồ sơ chuyên môn của mình (HTTP)', () => {
  let app: NestExpressApplication;
  let db: DataSource;
  let fx: SearchFixtures;
  let sessions: SessionService;
  const stored = new Map<string, Buffer>();
  const provider = {
    configured: true,
    prefix: 'test/specialties',
    articlePrefix: 'test/articles',
    avatarPrefix: 'test/avatars',
    upload: vi.fn((data: Buffer, publicId: string) => {
      const url = `https://example.test/${publicId}.webp`;
      stored.set(url, data);
      return Promise.resolve(url);
    }),
    delete: vi.fn(),
    download: vi.fn((url: string) => Promise.resolve(stored.get(url)!)),
  };

  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(ImageProvider)
      .useValue(provider)
      .compile();
    app = module.createNestApplication<NestExpressApplication>();
    configureApp(app);
    await app.init();
    db = app.get(DataSource);
    fx = new SearchFixtures(db);
    sessions = app.get(SessionService);
  });
  beforeEach(async () => {
    await resetTables(db);
    stored.clear();
  });
  afterAll(async () => app?.close());

  const server = () => request(app.getHttpServer());
  const tokenOf = async (accountId: string) =>
    (await sessions.create(accountId)).accessToken;
  const get = (token: string, path = PATH) =>
    server().get(path).auth(token, BEARER);

  async function specialtyNamed(ten: string) {
    const repo = db.getRepository(ChuyenKhoa);
    return repo.save(repo.create({ ten }));
  }

  // Bác sĩ A: BS.CKII 12 năm, có mốc phụ phí 150.000; giá dịch vụ mặc định của fixture là 100.000
  async function doctorA(branch: ChiNhanh) {
    const specialty = await specialtyNamed('Tim mạch mẫu');
    await fx.surchargeRule('BS_CKII', 10, '150000.00');
    const doctor = await fx.publicDoctor(branch, {
      chuyenKhoaId: specialty.chuyenKhoaId,
      chucDanh: 'BS_CKII',
      hocVi: 'BS',
      soNamKinhNghiem: 12,
      moTaChuyenMon: 'Mô tả của A\nDòng hai',
    });
    const id = doctor.account.taiKhoanId;
    return { ...doctor, id, specialty, token: await tokenOf(id) };
  }

  const BODY_A = {
    chucDanh: 'BS_CKII',
    hocVi: 'BS',
    soNamKinhNghiem: 12,
    chuyenKhoa: { ten: 'Tim mạch mẫu' },
    giaKham: '250000.00',
    moTaChuyenMon: 'Mô tả của A\nDòng hai',
  };

  async function doctorB(branch: ChiNhanh) {
    const specialty = await specialtyNamed('Nhi mẫu');
    const doctor = await fx.publicDoctor(branch, {
      chuyenKhoaId: specialty.chuyenKhoaId,
      chucDanh: 'ThS_BS',
      hocVi: 'ThS',
      soNamKinhNghiem: 3,
    });
    const id = doctor.account.taiKhoanId;
    return { ...doctor, id, token: await tokenOf(id) };
  }

  const BODY_B = {
    chucDanh: 'ThS_BS',
    hocVi: 'ThS',
    soNamKinhNghiem: 3,
    chuyenKhoa: { ten: 'Nhi mẫu' },
    giaKham: '100000.00',
    moTaChuyenMon: null,
  };

  it('BSP-01, BSP-02: 200 đúng sáu khoá, giá = giá dịch vụ + phụ phí, không cho lưu đệm', async () => {
    const a = await doctorA(await fx.admin.branch());

    const response = await get(a.token).expect(200);

    expect(response.body).toStrictEqual(BODY_A);
    expect(response.headers['cache-control']).toBe('no-store');
  });

  it('BSP-03: chưa có mô tả chuyên môn ⇒ null; không có phụ phí ⇒ đúng giá dịch vụ', async () => {
    const b = await doctorB(await fx.admin.branch());

    const response = await get(b.token).expect(200);

    expect(response.body).toStrictEqual(BODY_B);
  });

  it('BSP-04: mỗi Bác sĩ chỉ đọc được hồ sơ của mình, kể cả khi gửi mã của người kia', async () => {
    const branch = await fx.admin.branch();
    const a = await doctorA(branch);
    const b = await doctorB(branch);

    const mine = await get(a.token)
      .query({ taiKhoanId: b.id, id: b.id, bacSiId: b.id })
      .expect(200);
    expect(mine.body).toStrictEqual(BODY_A);
    const other = await get(b.token)
      .query({ taiKhoanId: a.id, id: a.id })
      .expect(200);
    expect(other.body).toStrictEqual(BODY_B);
  });

  it('BSP-05: Bệnh nhân, Lễ tân, Quản trị viên (toàn hệ thống và chi nhánh) ⇒ 403', async () => {
    const branch = await fx.admin.branch();
    const accounts = [
      (await fx.admin.patient()).account.taiKhoanId,
      (await fx.admin.receptionist(branch)).account.taiKhoanId,
      (await fx.admin.admin()).account.taiKhoanId,
      (await fx.admin.admin(branch)).account.taiKhoanId,
    ];
    for (const accountId of accounts) {
      const response = await get(await tokenOf(accountId)).expect(403);
      expect(response.body).not.toHaveProperty('giaKham');
    }
  });

  it('BSP-06: không token hoặc phiên đã thu hồi ⇒ 401', async () => {
    const a = await doctorA(await fx.admin.branch());
    expectErrorResponse(await server().get(PATH), 401, 'CHUA_DANG_NHAP');

    await db.query(
      'UPDATE phien_dang_nhap SET thu_hoi_luc = ? WHERE tai_khoan_id = ?',
      [new Date(), a.id],
    );
    await get(a.token).expect(401);
  });

  it('BSP-07: tài khoản bị ngừng hoạt động ⇒ 401', async () => {
    const a = await doctorA(await fx.admin.branch());
    await db
      .getRepository(TaiKhoan)
      .update(a.id, { trangThai: 'NgungHoatDong' });

    await get(a.token).expect(401);
  });

  it('BSP-08: không còn công khai vì chuyên khoa ngừng ⇒ Bác sĩ vẫn xem được hồ sơ mình', async () => {
    const a = await doctorA(await fx.admin.branch());
    await server().get(`/public/doctors/${a.id}`).expect(200);

    await db.getRepository(ChuyenKhoa).update(a.specialty.chuyenKhoaId, {
      trangThaiHoatDong: 'NgungHoatDong',
    });

    await server().get(`/public/doctors/${a.id}`).expect(404);
    const response = await get(a.token).expect(200);
    expect(response.body).toStrictEqual(BODY_A);
  });

  it('BSP-08: không còn công khai vì chi nhánh bỏ dịch vụ khám ⇒ Bác sĩ vẫn xem được hồ sơ mình', async () => {
    const doctor = await fx.doctorWithRemovedService(await fx.admin.branch());
    const id = doctor.account.taiKhoanId;
    await server().get(`/public/doctors/${id}`).expect(404);

    const response = await get(await tokenOf(id)).expect(200);

    expect(response.body.giaKham).toBe('100000.00');
  });

  it('BSP-09: đang bị khoá đăng nhập tạm nhưng phiên còn ⇒ vẫn 200', async () => {
    const a = await doctorA(await fx.admin.branch());
    await db.getRepository(TaiKhoan).update(a.id, {
      soLanDangNhapSai: 5,
      khoaDangNhapDen: new Date(Date.now() + 600_000),
    });

    await get(a.token).expect(200);
  });

  it('BSP-10: không có route nhận mã Bác sĩ', async () => {
    const a = await doctorA(await fx.admin.branch());

    await get(a.token, `${PATH}/${a.id}`).expect(404);
  });

  it('BSP-18: GET /profile của Bác sĩ vẫn đúng mười khoá; anhDaiDien theo ảnh đã đặt như trước', async () => {
    const branch = await fx.admin.branch({ ten: 'Chi nhánh hồ sơ' });
    const a = await doctorA(branch);
    const profile = () => get(a.token, '/profile').expect(200);

    const before = await profile();
    expect(Object.keys(before.body).sort()).toEqual(
      [
        'anhDaiDien',
        'chiNhanh',
        'diaChi',
        'email',
        'gioiTinh',
        'hoTen',
        'ngaySinh',
        'phamViQuanTri',
        'soDienThoai',
        'vaiTro',
      ].sort(),
    );
    expect(before.body.anhDaiDien).toBeNull();
    expect(before.body.chiNhanh.ten).toBe('Chi nhánh hồ sơ');

    const png = await sharp({
      create: {
        width: 64,
        height: 64,
        channels: 3,
        background: { r: 20, g: 140, b: 220 },
      },
    })
      .png()
      .toBuffer();
    await server()
      .put('/profile/avatar')
      .auth(a.token, BEARER)
      .attach('file', png, 'anh.png')
      .expect(200);

    expect((await profile()).body.anhDaiDien).toBe('profile/avatar');
    expect((await get(a.token).expect(200)).body).toStrictEqual(BODY_A);
  });
});

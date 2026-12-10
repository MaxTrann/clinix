import 'reflect-metadata';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { SessionService } from '../src/auth/session/session.service.js';
import { resetTables } from '../src/database/testing/test-database.js';
import { DoctorFixtures } from '../src/doctor/testing/doctor-fixtures.js';
import { WalletFixtures } from '../src/wallet/testing/wallet-fixtures.js';
import { withdrawalStack } from '../src/wallet/testing/withdrawal-stack.js';

// Rà soát mục 15 — `page` rất lớn qua HTTP thật + MySQL thật. Trước đây OFFSET vượt số nguyên MySQL nhận được nên trả 500;
// nay mọi danh sách đếm trước, chỉ đọc trang khi OFFSET còn nhỏ hơn tổng: 200, rỗng, tổng đúng.
describe('Phân trang: trang rất xa trả danh sách rỗng, không lỗi', () => {
  const FAR = '9223372036854775807';
  let app: NestExpressApplication;
  let db: DataSource;
  const tokens: Record<string, string> = {};

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = module.createNestApplication<NestExpressApplication>();
    configureApp(app);
    await app.init();
    db = app.get(DataSource);
    await resetTables(db);

    // Mỗi danh sách có đúng MỘT dòng để `total` có nghĩa
    const fx = new DoctorFixtures(db);
    const world = await fx.world();
    await fx.leaveRequest({ bacSiId: world.doctor.account.taiKhoanId });
    await db.query(
      "INSERT INTO thong_bao (tai_khoan_id, noi_dung, loai_su_kien, trang_thai_doc, thoi_diem_tao) VALUES (?, 'Nội dung', 'NapViThanhCong', 0, NOW())",
      [world.systemAdmin.account.taiKhoanId],
    );
    const wallets = new WalletFixtures(db);
    const patient = await wallets.patientWithWallet();
    await wallets.fundWallet(patient.walletId, '350000.00');
    await withdrawalStack(db).request(patient.patientId, '100000');

    const sessions = app.get(SessionService);
    for (const [role, who] of Object.entries({
      admin: world.systemAdmin,
      doctor: world.doctor,
      reception: world.receptionist,
    }))
      tokens[role] = (
        await sessions.create(who.account.taiKhoanId)
      ).accessToken;
  });
  afterAll(async () => app?.close());

  it.each([
    ['TCN-10 chi nhánh công khai', '/public/branches', null, 'page'],
    ['TCK-08 chuyên khoa công khai', '/public/specialties', null, 'page'],
    ['TTB-03 thông báo', '/notifications', 'admin', 'page'],
    ['XRT-01 yêu cầu rút tiền', '/admin/wallet/withdrawals', 'admin', 'trang'],
    ['PD-01 duyệt nghỉ', '/admin/leave-requests', 'admin', 'page'],
    ['PD-01 đơn nghỉ của bác sĩ', '/doctor/leave-requests', 'doctor', 'page'],
    [
      'PC-29 lịch bác sĩ (Admin)',
      '/admin/doctor-shifts/doctors',
      'admin',
      'page',
    ],
    [
      'PC-29 lịch bác sĩ (Lễ tân)',
      '/reception/doctor-schedules/doctors',
      'reception',
      'page',
    ],
  ])('%s: 200, items rỗng, total đúng', async (_name, path, role, param) => {
    const call = request(app.getHttpServer())
      .get(path)
      .query({ [param]: FAR });
    if (role !== null)
      void call.auth(tokens[role] as string, { type: 'bearer' });
    const response = await call;
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ items: [], total: 1 });
  });
});

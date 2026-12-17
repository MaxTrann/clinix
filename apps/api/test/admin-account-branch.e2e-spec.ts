import 'reflect-metadata';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import {
  auditRows,
  snapshot,
} from '../src/admin/account-lock/testing/lock-testkit.js';
import {
  buildAccountWorld,
  type AccountWorld,
} from '../src/admin/accounts/testing/account-world.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { SessionService } from '../src/auth/session/session.service.js';
import { expectErrorResponse } from '../src/common/testing/error-assertions.js';
import { resetTables } from '../src/database/testing/test-database.js';

type Pair = { account: { taiKhoanId: string } };
const idOf = (pair: Pair) => pair.account.taiKhoanId;

// "Đổi chi nhánh" của Lễ tân và Quản trị viên Chi nhánh (UC 2.4.38): AppModule + MySQL thật + đăng nhập thật. Mã DCN-nn là [đề xuất].
describe('Đổi chi nhánh nhân sự — HTTP', () => {
  let app: NestExpressApplication;
  let db: DataSource;
  let sessions: SessionService;
  let w: AccountWorld;
  let branchA: string;
  let branchB: string;
  const token = { system: '', adminA: '', doctor: '', patient: '', desk: '' };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication<NestExpressApplication>();
    configureApp(app);
    await app.init();
    db = app.get(DataSource);
    sessions = app.get(SessionService);
  });
  beforeEach(async () => {
    await resetTables(db);
    w = await buildAccountWorld(db);
    branchA = w.branchA.chiNhanhId;
    branchB = w.branchB.chiNhanhId;
    const issue = async (pair: Pair) =>
      (await sessions.create(idOf(pair))).accessToken;
    token.system = await issue(w.sysAdmin);
    token.adminA = await issue(w.adminA);
    token.doctor = await issue(w.doctorA);
    token.patient = await issue(w.onlyA);
    token.desk = await issue(w.receptionistA);
  });
  afterAll(async () => app?.close());

  const change = (id: string, body: object, bearer: string | null) => {
    const req = request(app.getHttpServer()).patch(
      `/admin/accounts/${id}/branch`,
    );
    if (bearer !== null) req.set('Authorization', `Bearer ${bearer}`);
    return req.send(body);
  };
  const branchOf = async (table: 'le_tan' | 'quan_tri_vien', id: string) => {
    const rows: { chiNhanhId: string }[] = await db.query(
      `SELECT CAST(chi_nhanh_id AS CHAR) AS chiNhanhId FROM ${table} WHERE tai_khoan_id = ?`,
      [id],
    );
    return rows[0]?.chiNhanhId;
  };

  it('DCN-01 Toàn hệ thống đổi chi nhánh Lễ tân ⇒ 200, ghi nhật ký DoiQuyen', async () => {
    const id = idOf(w.receptionistA);

    const res = await change(id, { chiNhanhId: branchB }, token.system);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      taiKhoanId: id,
      loaiTaiKhoan: 'LeTan',
      chiNhanhId: branchB,
    });
    expect(await branchOf('le_tan', id)).toBe(branchB);
    const logs = await auditRows(db);
    expect(logs).toHaveLength(1);
    expect(JSON.stringify(logs[0])).toContain('DoiQuyen');
  });

  it('DCN-02 đổi chi nhánh Quản trị viên Chi nhánh ⇒ phiên đang đăng nhập thấy chi nhánh mới ngay', async () => {
    const id = idOf(w.adminA);

    const res = await change(id, { chiNhanhId: branchB }, token.system);

    expect(res.status).toBe(200);
    expect(await branchOf('quan_tri_vien', id)).toBe(branchB);
    const me = await request(app.getHttpServer())
      .get('/admin/me')
      .set('Authorization', `Bearer ${token.adminA}`);
    expect(me.status).toBe(200);
    expect(me.body.chiNhanh.id).toBe(branchB);
  });

  it('DCN-03 khách ⇒ 401; Bệnh nhân, Bác sĩ, Lễ tân, Quản trị viên Chi nhánh ⇒ 403; DB không đổi', async () => {
    const before = await snapshot(db);
    const id = idOf(w.receptionistA);
    const body = { chiNhanhId: branchB };

    expectErrorResponse(await change(id, body, null), 401, 'CHUA_DANG_NHAP');
    for (const bearer of [
      token.patient,
      token.doctor,
      token.desk,
      token.adminA,
    ])
      expectErrorResponse(
        await change(id, body, bearer),
        403,
        'KHONG_DU_QUYEN',
      );
    expect(await snapshot(db)).toBe(before);
    expect(await branchOf('le_tan', id)).toBe(branchA);
  });

  it('DCN-04 Bác sĩ, Bệnh nhân, Quản trị viên Toàn hệ thống ⇒ 409; không ghi gì', async () => {
    for (const pair of [w.doctorA, w.onlyA, w.sysAdmin])
      expectErrorResponse(
        await change(idOf(pair), { chiNhanhId: branchB }, token.system),
        409,
        'LOAI_TAI_KHOAN_KHONG_DOI_CHI_NHANH',
      );
    expect(await auditRows(db)).toHaveLength(0);
  });

  it('DCN-05 trùng chi nhánh ⇒ 409; chi nhánh không có, thân sai ⇒ 400; tài khoản không có ⇒ 404', async () => {
    const id = idOf(w.receptionistA);

    expectErrorResponse(
      await change(id, { chiNhanhId: branchA }, token.system),
      409,
      'CHI_NHANH_KHONG_DOI',
    );
    for (const body of [
      { chiNhanhId: '999999' },
      { chiNhanhId: 'abc' },
      {},
      { chiNhanhId: branchB, phamViQuanTri: 'ToanHeThong' },
    ])
      expectErrorResponse(
        await change(id, body, token.system),
        400,
        'DU_LIEU_KHONG_HOP_LE',
      );
    expectErrorResponse(
      await change('999999', { chiNhanhId: branchB }, token.system),
      404,
      'KHONG_TIM_THAY',
    );
    expect(await branchOf('le_tan', id)).toBe(branchA);
    expect(await auditRows(db)).toHaveLength(0);
  });

  // ── Thông báo cho nhân sự được chuyển chi nhánh (Đại chốt 17/12/2026; mã TBN-nn là [đề xuất]) ──
  const notices = () =>
    db.query<{ taiKhoanId: string; loai: string; noiDung: string }[]>(
      'SELECT CAST(tai_khoan_id AS CHAR) AS taiKhoanId, loai_su_kien AS loai, noi_dung AS noiDung FROM thong_bao ORDER BY tai_khoan_id, thong_bao_id',
    );
  const branchName = async (id: string) =>
    (
      await db.query<{ ten: string }[]>(
        'SELECT ten FROM chi_nhanh WHERE chi_nhanh_id = ?',
        [id],
      )
    )[0]!.ten;

  it('TBN-08 đổi chi nhánh Lễ tân và Quản trị viên Chi nhánh ⇒ mỗi người đúng một thông báo nêu tên chi nhánh MỚI', async () => {
    await change(
      idOf(w.receptionistA),
      { chiNhanhId: branchB },
      token.system,
    ).expect(200);
    await change(idOf(w.adminA), { chiNhanhId: branchB }, token.system).expect(
      200,
    );
    const noiDung = `Bạn được chuyển sang chi nhánh ${await branchName(branchB)}.`;
    expect(await notices()).toEqual(
      [idOf(w.receptionistA), idOf(w.adminA)]
        .sort((a, b) => Number(a) - Number(b))
        .map((taiKhoanId) => ({
          taiKhoanId,
          loai: 'DoiChiNhanhNhanSu',
          noiDung,
        })),
    );
  });

  it('TBN-08 ca âm: trùng chi nhánh (409) không ghi; tài khoản ngừng hoạt động đổi được nhưng không nhận', async () => {
    const id = idOf(w.receptionistA);
    await change(id, { chiNhanhId: branchA }, token.system).expect(409);
    await db.query(
      "UPDATE tai_khoan SET trang_thai = 'NgungHoatDong' WHERE tai_khoan_id = ?",
      [id],
    );
    await change(id, { chiNhanhId: branchB }, token.system).expect(200);
    expect(await branchOf('le_tan', id)).toBe(branchB);
    expect(await notices()).toEqual([]);
  });
});

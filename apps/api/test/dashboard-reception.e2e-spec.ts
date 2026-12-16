import request from 'supertest';
import { vi } from 'vitest';
import { ChiNhanh } from './../src/admin/entities/chi-nhanh.entity.js';
import { collectKeys } from './../src/appointments/testing/response-keys.js';
import {
  openRefreshHarness,
  type RefreshHarness,
} from './../src/auth/testing/refresh-http-helpers.js';
import { expectErrorResponse } from './../src/common/testing/error-assertions.js';
import type { ReceptionDashboard } from './../src/dashboard/reception/reception-dashboard.dto.js';
import { RECEPTION_DASHBOARD_KEYS } from './../src/dashboard/reception/reception-dashboard.dto.js';
import {
  D0_NOW,
  DashboardFixtures,
  type D0World,
} from './../src/dashboard/testing/dashboard-fixtures.js';
import { resetTables } from './../src/database/testing/test-database.js';

// dashboard B3 — `GET /reception/dashboard` qua HTTP THẬT (AppModule, MySQL thật, `configureApp` như main.ts): DLT-01, DLT-03, DLT-04, DLT-06 (PLAN dashboard 7.8).
// Số liệu chi tiết ở `src/dashboard/reception/reception-dashboard.int-spec.ts`. ĐỒNG HỒ: `vi.setSystemTime` đổi giờ của cả token, nên tạo token SAU khi đặt giờ.
const PATH = '/reception/dashboard';
const TODAY = '2026-12-04';

let h: RefreshHarness;
let dfx: DashboardFixtures;

beforeAll(async () => {
  h = await openRefreshHarness();
  dfx = new DashboardFixtures(h.db);
});

beforeEach(async () => {
  await resetTables(h.db);
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(D0_NOW);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

afterAll(async () => {
  await resetTables(h.db);
  await h.close();
});

const get = (path: string, accessToken?: string) => {
  const req = request(h.app.getHttpServer()).get(path);
  return accessToken ? req.set('Authorization', `Bearer ${accessToken}`) : req;
};
const tokenOf = async (accountId: string) =>
  (await h.sessions.create(accountId)).accessToken;
const bodyOf = (res: { body: unknown }) => res.body as ReceptionDashboard;

/** Bộ D0 kèm một Lễ tân ở B và token của mọi vai trò cần thử. */
async function world(): Promise<
  D0World & {
    receptionA: string;
    receptionB: string;
    patientToken: string;
    doctorToken: string;
    adminTokens: string[];
  }
> {
  const w = await dfx.d0();
  const branchB = await h.db
    .getRepository(ChiNhanh)
    .findOneByOrFail({ chiNhanhId: w.branchB });
  const receptionistB = await dfx.fx.admin.receptionist(branchB);
  return {
    ...w,
    receptionA: await tokenOf(w.receptionistA.account.taiKhoanId),
    receptionB: await tokenOf(receptionistB.account.taiKhoanId),
    patientToken: await tokenOf(w.patient.account.taiKhoanId),
    doctorToken: await tokenOf(w.d1.account.taiKhoanId),
    adminTokens: [
      await tokenOf(w.systemAdmin.account.taiKhoanId),
      await tokenOf(w.adminA.account.taiKhoanId),
    ],
  };
}

describe('GET /reception/dashboard — quyền', () => {
  it('DLT-01: khách 401; Bệnh nhân, Bác sĩ, hai loại Quản trị viên 403 KHONG_DU_QUYEN (kể cả query lạ); Lễ tân đang hoạt động 200; Lễ tân bị khoá bị chặn', async () => {
    const w = await world();
    expectErrorResponse(await get(PATH), 401, 'CHUA_DANG_NHAP');
    for (const token of [w.patientToken, w.doctorToken, ...w.adminTokens]) {
      expectErrorResponse(await get(PATH, token), 403, 'KHONG_DU_QUYEN');
      // Guard chạy trước pipe: khoá lạ vẫn là 403, không lộ hình dạng route
      expectErrorResponse(
        await get(`${PATH}?chiNhanhId=${w.branchA}`, token),
        403,
        'KHONG_DU_QUYEN',
      );
    }
    expect((await get(PATH, w.receptionA)).status).toBe(200);
    await h.db.query(
      "UPDATE tai_khoan SET trang_thai = 'NgungHoatDong' WHERE tai_khoan_id = ?",
      [w.receptionistA.account.taiKhoanId],
    );
    const locked = await get(PATH, w.receptionA);
    expect([401, 403]).toContain(locked.status);
    expect(Object.keys(bodyOf(locked))).not.toContain('lichKham');
  });
});

describe('GET /reception/dashboard — tham số, header, hình dạng', () => {
  it('DLT-03: gửi `chiNhanhId` hay khoá khác ⇒ 400 TRUONG_KHONG_DUOC_PHEP từng khoá; mọi phản hồi của Lễ tân có `no-store`', async () => {
    const w = await world();
    const branch = await get(`${PATH}?chiNhanhId=${w.branchB}`, w.receptionA);
    const body = expectErrorResponse(branch, 400, 'DU_LIEU_KHONG_HOP_LE');
    expect(body.loi).toStrictEqual([
      { truong: 'chiNhanhId', ma: 'TRUONG_KHONG_DUOC_PHEP' },
    ]);
    const many = expectErrorResponse(
      await get(`${PATH}?ngay=${TODAY}&la=1`, w.receptionA),
      400,
      'DU_LIEU_KHONG_HOP_LE',
    );
    expect(many.loi).toStrictEqual([
      { truong: 'ngay', ma: 'TRUONG_KHONG_DUOC_PHEP' },
      { truong: 'la', ma: 'TRUONG_KHONG_DUOC_PHEP' },
    ]);
    const ok = await get(PATH, w.receptionA);
    expect(ok.status).toBe(200);
    for (const res of [ok, branch])
      expect(res.headers['cache-control']).toBe('no-store');
  });

  it('DLT-02 (qua HTTP): đúng chín khoá (hợp đồng 5.7 và `quaGioTiepDon`); id là chuỗi; không khoá nào khác ở mọi tầng', async () => {
    const w = await world();
    const body = bodyOf(await get(PATH, w.receptionA));
    expect(Object.keys(body).sort()).toStrictEqual([
      ...RECEPTION_DASHBOARD_KEYS,
    ]);
    expect(body).toMatchObject({
      ngay: TODAY,
      chiNhanh: { id: w.branchA },
      lichKham: 3,
      choTiepDon: 1,
      daTiepDon: 1,
      hoanThanh: 1,
      vangMat: 0,
      yeuCauDoiLichChoDuyet: 2,
    });
    const allowed = new Set<string>([...RECEPTION_DASHBOARD_KEYS, 'id', 'ten']);
    expect(collectKeys(body).filter((key) => !allowed.has(key))).toStrictEqual(
      [],
    );
  });
});

describe('GET /reception/dashboard — đối chiếu và phạm vi', () => {
  it('DLT-04: mỗi thẻ bằng `total` của danh sách lịch hẹn hôm nay lọc đúng trạng thái; số đổi lịch bằng `total` của danh sách yêu cầu chờ duyệt (cả A và B)', async () => {
    const w = await world();
    const cards = [
      ['choTiepDon', 'DaXacNhan'],
      ['daTiepDon', 'DaTiepDon'],
      ['hoanThanh', 'HoanThanh'],
      ['vangMat', 'VangMat'],
    ] as const;
    const totalOf = async (path: string, token: string) => {
      const res = await get(path, token);
      expect(res.status).toBe(200);
      return (res.body as { total: number }).total;
    };
    for (const token of [w.receptionA, w.receptionB]) {
      const body = bodyOf(await get(PATH, token));
      const day = `tuNgay=${TODAY}&denNgay=${TODAY}`;
      for (const [card, state] of cards)
        expect(body[card]).toBe(
          await totalOf(
            `/reception/appointments?${day}&trangThai=${state}`,
            token,
          ),
        );
      expect(body.lichKham).toBe(
        await totalOf(
          `/reception/appointments?${day}&trangThai=DaXacNhan,DaTiepDon,HoanThanh,VangMat`,
          token,
        ),
      );
      expect(body.yeuCauDoiLichChoDuyet).toBe(
        await totalOf(
          '/reception/reschedule-requests?trangThai=ChoDuyet',
          token,
        ),
      );
    }
  });

  it('DLT-06 (qua HTTP): đổi chi nhánh của Lễ tân A sang B giữa hai request ⇒ request sau (CÙNG token) trả số của B', async () => {
    const w = await world();
    expect(bodyOf(await get(PATH, w.receptionA)).chiNhanh.id).toBe(w.branchA);
    await h.db.query(
      'UPDATE le_tan SET chi_nhanh_id = ? WHERE tai_khoan_id = ?',
      [w.branchB, w.receptionistA.account.taiKhoanId],
    );
    expect(bodyOf(await get(PATH, w.receptionA))).toMatchObject({
      chiNhanh: { id: w.branchB },
      lichKham: 0,
      yeuCauDoiLichChoDuyet: 1,
    });
  });
});

// Làm lại Tổng quan Lễ tân (16/12/2026): `GET /reception/appointments?kemThaoTac=true` qua HTTP thật, lớp thanh toán thật của AppModule.
describe('GET /reception/appointments?kemThaoTac=true — bảng của Tổng quan', () => {
  const LIST = '/reception/appointments';
  const day = `tuNgay=${TODAY}&denNgay=${TODAY}`;
  interface Row {
    maLichHen: string;
    conPhaiThu?: string | null;
    thaoTac?: string | null;
    tiepDonTu?: string | null;
  }
  const rowsOf = async (query: string, token: string) => {
    const res = await get(`${LIST}?${query}`, token);
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');
    return (res.body as { items: Row[] }).items;
  };

  it('DLT-08: số dòng `QuaGio` của danh sách bằng `quaGioTiepDon` của route tổng quan, cả hai chi nhánh', async () => {
    const w = await world();
    await dfx.fx.systemConfig();
    for (const token of [w.receptionA, w.receptionB]) {
      const rows = await rowsOf(`${day}&kemThaoTac=true`, token);
      expect(bodyOf(await get(PATH, token)).quaGioTiepDon).toBe(
        rows.filter((row) => row.thaoTac === 'QuaGio').length,
      );
    }
    // Đối chứng: chi nhánh A thật sự có một lịch quá giờ (L5) nên phép so không xanh vì cùng bằng 0
    expect(bodyOf(await get(PATH, w.receptionA)).quaGioTiepDon).toBe(1);
  });

  it('TQLT-10: không gửi `kemThaoTac` thì dòng không có ba khoá mới; giá trị khác "true" là 400; route Quản trị viên không nhận tham số này', async () => {
    const w = await world();
    await dfx.fx.systemConfig();
    const plain = await rowsOf(day, w.receptionA);
    const enriched = await rowsOf(`${day}&kemThaoTac=true`, w.receptionA);
    expect(plain.length).toBeGreaterThan(0);
    for (const key of ['conPhaiThu', 'thaoTac', 'tiepDonTu']) {
      expect(plain.every((row) => !(key in row))).toBe(true);
      expect(enriched.every((row) => key in row)).toBe(true);
    }
    expect(enriched.map((row) => row.maLichHen)).toStrictEqual(
      plain.map((row) => row.maLichHen),
    );
    for (const value of ['false', '1', '', 'TRUE', 'true&kemThaoTac=true'])
      expectErrorResponse(
        await get(`${LIST}?kemThaoTac=${value}`, w.receptionA),
        400,
        'DU_LIEU_KHONG_HOP_LE',
      );
    const admin = expectErrorResponse(
      await get('/admin/appointments?kemThaoTac=true', w.adminTokens[0]),
      400,
      'DU_LIEU_KHONG_HOP_LE',
    );
    expect(admin.loi).toStrictEqual([
      { truong: 'kemThaoTac', ma: 'TRUONG_KHONG_DUOC_PHEP' },
    ]);
  });

  it('TQLT-11: sai vai trò với `kemThaoTac=true` là 401 hoặc 403; Lễ tân chi nhánh B không thấy lịch của A', async () => {
    const w = await world();
    expectErrorResponse(
      await get(`${LIST}?kemThaoTac=true`),
      401,
      'CHUA_DANG_NHAP',
    );
    for (const token of [w.patientToken, w.doctorToken, ...w.adminTokens])
      expectErrorResponse(
        await get(`${LIST}?kemThaoTac=true`, token),
        403,
        'KHONG_DU_QUYEN',
      );
    const a = await rowsOf(`${day}&kemThaoTac=true`, w.receptionA);
    const b = await rowsOf(
      `${day}&kemThaoTac=true&chiNhanhId=${w.branchA}`,
      w.receptionB,
    );
    const ofA = new Set(a.map((row) => row.maLichHen));
    expect(ofA.size).toBeGreaterThan(0);
    expect(b.some((row) => ofA.has(row.maLichHen))).toBe(false);
  });
});

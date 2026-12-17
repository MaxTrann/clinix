import request from 'supertest';
import { vi } from 'vitest';
import { BookingFixtures } from './../src/appointments/testing/booking-fixtures.js';
import { statusWorld } from './../src/appointments/testing/status-world.js';
import { T0 } from './../src/auth/testing/otp-int-helpers.js';
import {
  openRefreshHarness,
  type RefreshHarness,
} from './../src/auth/testing/refresh-http-helpers.js';
import { expectErrorResponse } from './../src/common/testing/error-assertions.js';
import { resetTables } from './../src/database/testing/test-database.js';

// Đóng Epic booking (16/12/2026) — QB-02, QB-08, QB-09 (PLAN booking 7.9) ở MỌI route của module qua HTTP THẬT (AppModule + MySQL thật + configureApp như main.ts), MỘT bảng cho cả 27 route, kể cả
// mười route đổi lịch thêm sau B14 (reschedule B1…B9). Các ca theo từng route (QB-01, QB-03, QB-04, QB-05, QB-10: sở hữu, khoá lạ trong thân, ngoài chi nhánh, ngoài phạm vi, khoá tài khoản
// giữa các request) đã có ở e2e riêng của từng route và được chạy lại cùng đợt này; ca ở đây bắt thêm: route MỚI nào quên `@Roles` hay `no-store` sẽ làm bảng đỏ.
// Bảng route lấy từ `@Controller` và `@Get/@Post` của `src/appointments/**/*.controller.ts` (16/12/2026); AR-02 (`architecture.spec.ts`) đã bảo đảm mỗi route có đúng một `@Roles`.
const CODE = 'CLX-20261110-QBM01';
const MISSING = 'CLX-20261110-ZZZZZ';
const FORBIDDEN = 'KHONG_DU_QUYEN';
const NOT_LOGGED_IN = 'CHUA_DANG_NHAP';

type Role = 'BenhNhan' | 'BacSi' | 'LeTan' | 'QtvChiNhanh' | 'QtvToanHeThong';
type Method = 'get' | 'post';
/** `:ma` thay bằng mã lịch, `:id` bằng id yêu cầu đổi lịch; `owners` là các vai được vào (QTV gồm cả hai phạm vi) */
interface Route {
  method: Method;
  path: string;
  owners: readonly Role[];
}

const PATIENT: readonly Role[] = ['BenhNhan'];
const DOCTOR: readonly Role[] = ['BacSi'];
const RECEPTION: readonly Role[] = ['LeTan'];
const ADMIN: readonly Role[] = ['QtvChiNhanh', 'QtvToanHeThong'];
const ROLES: readonly Role[] = [
  'BenhNhan',
  'BacSi',
  'LeTan',
  'QtvChiNhanh',
  'QtvToanHeThong',
];

const ROUTES: readonly Route[] = [
  { method: 'get', path: '/booking/eligibility', owners: PATIENT },
  { method: 'post', path: '/booking/checks', owners: PATIENT },
  { method: 'post', path: '/booking/appointments', owners: PATIENT },
  { method: 'get', path: '/patient/appointments', owners: PATIENT },
  { method: 'get', path: '/patient/appointments/:ma', owners: PATIENT },
  {
    method: 'get',
    path: '/patient/appointments/:ma/cancel-preview',
    owners: PATIENT,
  },
  { method: 'post', path: '/patient/appointments/:ma/cancel', owners: PATIENT },
  {
    method: 'get',
    path: '/patient/appointments/:ma/reschedule-preview',
    owners: PATIENT,
  },
  {
    method: 'post',
    path: '/patient/appointments/:ma/reschedule',
    owners: PATIENT,
  },
  { method: 'get', path: '/doctor/appointments', owners: DOCTOR },
  { method: 'get', path: '/doctor/appointments/:ma', owners: DOCTOR },
  { method: 'get', path: '/reception/appointments', owners: RECEPTION },
  { method: 'get', path: '/reception/appointments/:ma', owners: RECEPTION },
  {
    method: 'post',
    path: '/reception/appointments/:ma/status',
    owners: RECEPTION,
  },
  {
    method: 'get',
    path: '/reception/appointments/:ma/reschedule-preview',
    owners: RECEPTION,
  },
  {
    method: 'post',
    path: '/reception/appointments/:ma/reschedule',
    owners: RECEPTION,
  },
  { method: 'get', path: '/reception/reschedule-requests', owners: RECEPTION },
  {
    method: 'get',
    path: '/reception/reschedule-requests/:id',
    owners: RECEPTION,
  },
  {
    method: 'post',
    path: '/reception/reschedule-requests/:id/approve',
    owners: RECEPTION,
  },
  {
    method: 'post',
    path: '/reception/reschedule-requests/:id/reject',
    owners: RECEPTION,
  },
  { method: 'get', path: '/admin/appointments', owners: ADMIN },
  { method: 'get', path: '/admin/appointments/:ma', owners: ADMIN },
  {
    method: 'post',
    path: '/admin/appointments/:ma/override-status',
    owners: ADMIN,
  },
  { method: 'get', path: '/admin/reschedule-requests', owners: ADMIN },
  { method: 'get', path: '/admin/reschedule-requests/:id', owners: ADMIN },
  {
    method: 'post',
    path: '/admin/reschedule-requests/:id/approve',
    owners: ADMIN,
  },
  {
    method: 'post',
    path: '/admin/reschedule-requests/:id/reject',
    owners: ADMIN,
  },
];

let h: RefreshHarness;
let fx: BookingFixtures;

beforeAll(async () => {
  h = await openRefreshHarness();
  fx = new BookingFixtures(h.db);
});

beforeEach(async () => {
  await resetTables(h.db);
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(T0);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

afterAll(async () => {
  await resetTables(h.db);
  await h.close();
});

const tokenOf = async (accountId: string) =>
  (await h.sessions.create(accountId)).accessToken;

/** Thế giới Lễ tân (một chi nhánh đủ vai, Bệnh nhân A) cộng một lịch `DaXacNhan` mã `CODE` của Bệnh nhân A ở ô 0, và token của năm vai. */
async function world() {
  const w = await statusWorld(h.db, fx);
  await w.booked('DaXacNhan', 0, { maLichHen: CODE });
  const ids: Record<Role, string> = {
    BenhNhan: w.patientId,
    BacSi: w.doctor.account.taiKhoanId,
    LeTan: w.receptionId,
    QtvChiNhanh: w.branchAdmin.account.taiKhoanId,
    QtvToanHeThong: w.systemAdmin.account.taiKhoanId,
  };
  const tokens = {} as Record<Role, string>;
  for (const role of ROLES) tokens[role] = await tokenOf(ids[role]);
  return tokens;
}

const fill = (path: string, code: string) =>
  path.replace(':ma', code).replace(':id', '999999999');

/** Thân HỢP LỆ theo DTO của từng route POST có mã (QB-09 hỏi về MÃ: thân sai cho 400 của DTO, việc khác, đã có ở e2e từng route) */
const VALID_BODIES: Record<string, object> = {
  '/patient/appointments/:ma/reschedule': { khungGioId: '1' },
  '/reception/appointments/:ma/reschedule': {
    khungGioId: '1',
    lyDo: 'Bệnh nhân gọi điện xin đổi',
  },
  '/reception/appointments/:ma/status': { trangThai: 'VangMat' },
  '/admin/appointments/:ma/override-status': {
    trangThai: 'DaXacNhan',
    lyDo: 'Sửa trạng thái nhập nhầm',
  },
};

const call = (route: Route, code: string, token?: string) => {
  const req = request(h.app.getHttpServer())[route.method](
    fill(route.path, code),
  );
  if (route.method === 'post') req.send(VALID_BODIES[route.path] ?? {});
  return token === undefined
    ? req
    : req.set('Authorization', `Bearer ${token}`);
};

describe('QB-02 ma trận route × vai trò ở MỌI route của module', () => {
  it('chưa đăng nhập ⇒ 401 CHUA_DANG_NHAP ở cả 27 route; mọi vai KHÔNG có quyền ⇒ ĐÚNG 403 KHONG_DU_QUYEN (kể cả mã không tồn tại, thân rỗng: quyền đi trước mọi kiểm tra khác); vai có quyền không bao giờ nhận 401, 403 hay 500', async () => {
    const tokens = await world();
    expect(ROUTES).toHaveLength(27);

    for (const route of ROUTES) {
      const label = `${route.method.toUpperCase()} ${route.path}`;
      expectErrorResponse(await call(route, MISSING), 401, NOT_LOGGED_IN);
      for (const role of ROLES) {
        const res = await call(route, MISSING, tokens[role]);
        if (route.owners.includes(role))
          expect([401, 403, 500], `${label} ${role}`).not.toContain(res.status);
        else {
          expect(res.status, `${label} ${role}`).toBe(403);
          expectErrorResponse(res, 403, FORBIDDEN);
        }
      }
    }
  });
});

describe('QB-08 Cache-Control: no-store ở mọi route của module', () => {
  it('vai có quyền ở cả 27 route (thành công, 400, 404 hay 409 đều do controller xử lý): luôn có `Cache-Control: no-store`', async () => {
    const tokens = await world();
    for (const route of ROUTES) {
      const res = await call(route, MISSING, tokens[route.owners[0]!]);
      expect(
        res.headers['cache-control'],
        `${route.method.toUpperCase()} ${route.path} (${String(res.status)})`,
      ).toBe('no-store');
    }
  });
});

describe('QB-09 maLichHen sai dạng, chữ thường, dài quá ở mọi route có :maLichHen', () => {
  it('sai dạng, dài quá, không tồn tại ⇒ cùng một 404 KHONG_TIM_THAY (không bao giờ 400) ở cả 12 route có mã; mã đúng viết chữ thường hay có khoảng trắng hai đầu ở bốn route chi tiết ⇒ 200 với mã đã chuẩn hoá chữ hoa', async () => {
    const tokens = await world();
    const withCode = ROUTES.filter((route) => route.path.includes(':ma'));
    expect(withCode).toHaveLength(12);

    for (const route of withCode)
      for (const bad of [
        MISSING,
        'sai-dang',
        `${CODE}${'X'.repeat(40)}`,
        'CLX-2026111-QBM01',
      ]) {
        const res = await call(route, bad, tokens[route.owners[0]!]);
        expect(res.status, `${route.path} ${bad}`).toBe(404);
        expectErrorResponse(res, 404, 'KHONG_TIM_THAY');
      }

    for (const route of withCode.filter(
      (r) => r.method === 'get' && r.path.endsWith(':ma'),
    ))
      for (const variant of [CODE.toLowerCase(), `%20${CODE}%20`]) {
        const res = await call(route, variant, tokens[route.owners[0]!]);
        expect(res.status, `${route.path} ${variant}`).toBe(200);
        expect((res.body as { maLichHen: string }).maLichHen).toBe(CODE);
      }
  });
});

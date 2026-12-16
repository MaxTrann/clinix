import request from 'supertest';
import { vi } from 'vitest';
import { CreateAppointmentService } from './../src/appointments/create/create-appointment.service.js';
import { BookingFixtures } from './../src/appointments/testing/booking-fixtures.js';
import { withRowLock } from './../src/appointments/testing/concurrency-harness.js';
import {
  AFTER_ALL_WINDOWS,
  statusWorld,
} from './../src/appointments/testing/status-world.js';
import { T0 } from './../src/auth/testing/otp-int-helpers.js';
import {
  openRefreshHarness,
  type RefreshHarness,
} from './../src/auth/testing/refresh-http-helpers.js';
import { expectErrorResponse } from './../src/common/testing/error-assertions.js';
import { resetTables } from './../src/database/testing/test-database.js';

// Đóng Epic booking (16/12/2026) — BB-01, BB-02, BB-04 (PLAN booking 7.x "Bảo mật"; SOW 3.2, P5 auth, H1, H2) qua HTTP THẬT: AppModule + MySQL thật + configureApp như main.ts. Log được bắt bằng cách
// nghe `process.stdout.write` và `process.stderr.write` (logger của app là `SanitizingLogger`, kế thừa `ConsoleLogger`, ghi ra hai luồng đó) và vẫn ghi tiếp ra màn hình. Dữ liệu giả; các chuỗi
// đánh dấu `ZZBB01…` chỉ để tìm trong log.
const BOOK = '/booking/appointments';
const VISIT_REASON = 'ZZBB01 đau đầu kéo dài ba ngày';
const SECOND_REASON = 'ZZBB01b chóng mặt khi đứng dậy';
const CANCEL_REASON = 'ZZBB01c bận việc gia đình';

let h: RefreshHarness;
let fx: BookingFixtures;
let captured: string[] = [];

beforeAll(async () => {
  h = await openRefreshHarness();
  fx = new BookingFixtures(h.db);
});

beforeEach(async () => {
  await resetTables(h.db);
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(T0);
  captured = [];
  for (const stream of [process.stdout, process.stderr]) {
    const original = stream.write.bind(stream);
    vi.spyOn(stream, 'write').mockImplementation(((
      chunk: unknown,
      ...rest: unknown[]
    ) => {
      captured.push(String(chunk));
      return (original as (...args: unknown[]) => boolean)(chunk, ...rest);
    }) as typeof stream.write);
  }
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
const post = (path: string, token: string, body: object) =>
  request(h.app.getHttpServer())
    .post(path)
    .set('Authorization', `Bearer ${token}`)
    .send(body);

async function world() {
  const w = await statusWorld(h.db, fx);
  const [person] = await h.db.query<{ hoTen: string; sdt: string }[]>(
    'SELECT ho_ten AS hoTen, so_dien_thoai AS sdt FROM tai_khoan WHERE tai_khoan_id = ?',
    [w.patientId],
  );
  return { w, person: person! };
}

describe('BB-01 log không chứa dữ liệu cá nhân', () => {
  it('đặt hai lịch có lý do khám, Bệnh nhân huỷ một lịch có lý do huỷ, Lễ tân đánh Vắng mặt lịch kia, kèm một lần 409: log của cả luồng không có lý do khám, lý do huỷ, họ tên, SĐT của Bệnh nhân', async () => {
    const { w, person } = await world();
    const patient = await tokenOf(w.patientId);

    const first = await post(BOOK, patient, {
      khungGioId: w.slotIds[0],
      lyDoKham: VISIT_REASON,
    });
    expect(first.status).toBe(201);
    const second = await post(BOOK, patient, {
      khungGioId: w.slotIds[2],
      lyDoKham: SECOND_REASON,
    });
    expect(second.status).toBe(201);
    // Đặt lại đúng khung giờ đã đặt: lỗi nghiệp vụ cũng không được ghi lý do khám ra log
    expectErrorResponse(
      await post(BOOK, patient, {
        khungGioId: w.slotIds[0],
        lyDoKham: VISIT_REASON,
      }),
      409,
      'KHUNG_GIO_DA_DAT',
    );

    const secondCode = (second.body as { maLichHen: string }).maLichHen;
    expect(
      (
        await post(`/patient/appointments/${secondCode}/cancel`, patient, {
          lyDo: CANCEL_REASON,
        })
      ).status,
    ).toBe(200);

    vi.setSystemTime(AFTER_ALL_WINDOWS);
    const firstCode = (first.body as { maLichHen: string }).maLichHen;
    const reception = await tokenOf(w.receptionId);
    const noShow = await post(
      `/reception/appointments/${firstCode}/status`,
      reception,
      { trangThai: 'VangMat' },
    );
    expect(noShow.status).toBe(200);

    const log = captured.join('');
    for (const secret of [
      VISIT_REASON,
      SECOND_REASON,
      CANCEL_REASON,
      'ZZBB01',
      person.hoTen,
      person.sdt,
    ])
      expect(log.includes(secret), `log chứa "${secret}"`).toBe(false);
  });
});

describe('BB-02, BB-04 lỗi 5xx và lỗi đã lường trước qua HTTP', () => {
  it('BB-04 (1205 hết lượt) giao dịch giả giữ benh_nhan FOR UPDATE: POST tạo lịch chờ hết ba lần thử ⇒ 503 HE_THONG_DANG_BAN (không 500); BB-02 thân chỉ maLoi, thongBao, requestId (UUID), không stack, không SQL; không lịch nào được ghi; log không có lý do khám', async () => {
    const { w } = await world();
    const patient = await tokenOf(w.patientId);

    const res = await withRowLock(
      h.db,
      {
        sql: 'SELECT tai_khoan_id FROM benh_nhan WHERE tai_khoan_id = ? FOR UPDATE',
        params: [w.patientId],
      },
      () =>
        post(BOOK, patient, {
          khungGioId: w.slotIds[0],
          lyDoKham: VISIT_REASON,
        }),
    );

    const body = expectErrorResponse(res, 503, 'HE_THONG_DANG_BAN');
    expect(Object.keys(body).sort()).toStrictEqual([
      'maLoi',
      'requestId',
      'thongBao',
    ]);
    expect(JSON.stringify(body)).not.toMatch(
      /SELECT|FOR UPDATE|benh_nhan|ER_|errno|at \w+ \(/i,
    );
    const [{ n }] = await h.db.query<{ n: string }[]>(
      'SELECT CAST(COUNT(*) AS CHAR) AS n FROM lich_hen',
    );
    expect(n).toBe('0');
    // Đối chứng: bộ bắt log THẬT SỰ nhận log của app (cảnh báo thử lại của withBookingTransaction), nên các khẳng định "không chứa" có nghĩa
    expect(captured.join('')).toMatch(/MySQL 1205/);
    expect(captured.join('').includes(VISIT_REASON)).toBe(false);
  }, 60_000);

  it('BB-02 lỗi lạ trong dịch vụ (Error có câu SQL trong thông điệp) ⇒ 500 LOI_HE_THONG; thân chỉ maLoi, thongBao, requestId; KHÔNG lộ thông điệp, SQL hay stack', async () => {
    const { w } = await world();
    const patient = await tokenOf(w.patientId);
    vi.spyOn(h.app.get(CreateAppointmentService), 'create').mockRejectedValue(
      new Error(
        "ER_PARSE_ERROR: You have an error in your SQL syntax near 'SELECT * FROM lich_hen FOR UPDATE'",
      ),
    );

    const res = await post(BOOK, patient, { khungGioId: w.slotIds[0] });

    const body = expectErrorResponse(res, 500, 'LOI_HE_THONG');
    expect(Object.keys(body).sort()).toStrictEqual([
      'maLoi',
      'requestId',
      'thongBao',
    ]);
    expect(JSON.stringify(body)).not.toMatch(
      /SELECT|lich_hen|ER_PARSE|syntax|at \w+ \(/i,
    );
  });

  it('BB-04 (UNIQUE, FK) Bệnh nhân thứ hai đặt khung giờ đã có lịch ⇒ 409 KHUNG_GIO_DA_DAT; hồ sơ người thân không tồn tại (khoá ngoại) ⇒ 404 có mã; không 500', async () => {
    const { w } = await world();
    const first = await tokenOf(w.patientId);
    const second = await tokenOf(w.secondPatientId);

    expect((await post(BOOK, first, { khungGioId: w.slotIds[0] })).status).toBe(
      201,
    );
    expectErrorResponse(
      await post(BOOK, second, { khungGioId: w.slotIds[0] }),
      409,
      'KHUNG_GIO_DA_DAT',
    );
    const missingProfile = await post(BOOK, second, {
      khungGioId: w.slotIds[1],
      hoSoNguoiThanId: '999999999',
    });
    expect(missingProfile.status).toBe(404);
    expect((missingProfile.body as { maLoi: string }).maLoi).toMatch(
      /^[A-Z_]+$/,
    );
  });
});

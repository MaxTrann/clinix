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
import { moderationWorld } from './../src/doctor/examination/testing/moderation-stack.js';
import { SearchFixtures } from './../src/search/testing/search-fixtures.js';

// search BS-02 — `GET /public/doctors/:id/ratings` qua HTTP THẬT: AppModule + MySQL thật + configureApp như main.ts. Mã ca DGC-11 `[đề xuất]`.
// Phần SQL và dữ liệu: src/search/ratings/public-rating.int-spec.ts. Dữ liệu giả; mọi giá trị mong đợi viết tay.
const NOW = new Date('2026-11-10T09:00:00+07:00');
const HIDDEN_COMMENT = 'NHAN-XET-AN-4410 Quảng cáo dịch vụ bên ngoài';
const HIDDEN_REASON = 'LY-DO-RIENG-9068 nội dung không phù hợp';

let h: RefreshHarness;
let fx: BookingFixtures;

beforeAll(async () => {
  h = await openRefreshHarness();
  fx = new BookingFixtures(h.db);
});

beforeEach(async () => {
  await resetTables(h.db);
  h.mail.reset();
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

const get = (path: string, token?: string) => {
  const call = request(h.app.getHttpServer()).get(path);
  return token ? call.auth(token, { type: 'bearer' }) : call;
};

/** Bác sĩ A có: một đánh giá có chữ, một chỉ có sao, một đã ẩn. */
async function setup() {
  vi.setSystemTime(NOW);
  const m = await moderationWorld(h.db, fx, await statusWorld(h.db, fx));
  const shown = await m.seed({
    soSao: 4,
    nhanXet: 'Bác sĩ giải thích kỹ',
    at: '2026-11-09 23:30:00',
  });
  await m.seed({ soSao: 5, nhanXet: null, at: '2026-11-08 10:00:00' });
  await m.seed({
    soSao: 1,
    nhanXet: HIDDEN_COMMENT,
    hiddenReason: HIDDEN_REASON,
    at: '2026-11-07 10:00:00',
  });
  return { m, shown, id: m.doctors.a.account.taiKhoanId };
}

describe('DGC-11 `[đề xuất]` route công khai đọc nhận xét', () => {
  it('không token ⇒ 200, no-store, đúng khoá, đúng số; không lộ họ tên đầy đủ, email, SĐT, mã lịch, nhận xét đã ẩn', async () => {
    const t = await setup();
    const response = await get(`/public/doctors/${t.id}/ratings`).expect(200);
    expect(response.headers['cache-control']).toBe('no-store');
    expect(response.body).toEqual({
      diemTrungBinh: '4.5',
      soDanhGia: 2,
      phanBo: [
        { soSao: 5, soLuot: 1 },
        { soSao: 4, soLuot: 1 },
        { soSao: 3, soLuot: 0 },
        { soSao: 2, soLuot: 0 },
        { soSao: 1, soLuot: 0 },
      ],
      items: [
        {
          tenRutGon: 'Nguyễn A.',
          soSao: 4,
          ngay: '2026-11-09',
          nhanXet: 'Bác sĩ giải thích kỹ',
        },
      ],
      total: 1,
      page: 1,
      pageSize: 5,
    });
    const [account] = await h.db.query<
      { hoTen: string; email: string; soDienThoai: string }[]
    >(
      'SELECT ho_ten AS hoTen, email, so_dien_thoai AS soDienThoai FROM tai_khoan WHERE tai_khoan_id = ?',
      [t.m.buyers.one],
    );
    const text = JSON.stringify(response.body);
    for (const secret of [
      account?.hoTen,
      account?.email,
      account?.soDienThoai,
      t.shown.maLichHen,
      HIDDEN_COMMENT,
      HIDDEN_REASON,
    ]) {
      expect(secret).toBeTruthy();
      expect(text).not.toContain(secret);
    }
  });

  it('token Bệnh nhân hay token sai đều cho cùng thân phản hồi', async () => {
    const t = await setup();
    const path = `/public/doctors/${t.id}/ratings`;
    const anonymous = await get(path).expect(200);
    const token = (await h.sessions.create(t.m.buyers.one)).accessToken;
    expect((await get(path, token).expect(200)).body).toEqual(anonymous.body);
    expect((await get(path, 'khong.phai.token').expect(200)).body).toEqual(
      anonymous.body,
    );
  });

  it('tham số sai hay lạ ⇒ 400; trang vượt quá ⇒ 200 rỗng', async () => {
    const t = await setup();
    const path = `/public/doctors/${t.id}/ratings`;
    for (const query of [
      'page=0',
      'pageSize=101',
      'pageSize=abc',
      `benhNhanId=${t.m.buyers.one}`,
    ]) {
      expectErrorResponse(
        await get(`${path}?${query}`),
        400,
        'DU_LIEU_KHONG_HOP_LE',
      );
    }
    const far = await get(`${path}?page=2&pageSize=100`).expect(200);
    expect(far.body).toMatchObject({ items: [], total: 1, page: 2 });
  });

  it('bác sĩ không công khai, không tồn tại hay id sai dạng ⇒ 404 cùng thân với chi tiết; không có route ghi', async () => {
    const t = await setup();
    const suspended = await new SearchFixtures(h.db).suspendedDoctor(
      t.m.branches.a,
    );
    const detail = expectErrorResponse(
      await get('/public/doctors/999999999'),
      404,
      'KHONG_TIM_THAY',
    );
    for (const id of [suspended.account.taiKhoanId, '999999999', 'abc', '-1']) {
      const body = expectErrorResponse(
        await get(`/public/doctors/${id}/ratings`),
        404,
        'KHONG_TIM_THAY',
      );
      expect(body).toEqual(detail);
    }
    await request(h.app.getHttpServer())
      .post(`/public/doctors/${t.id}/ratings`)
      .send({ soSao: 5 })
      .expect(404);
  });
});

import request from 'supertest';
import { vi } from 'vitest';
import { T0 } from './../src/auth/testing/otp-int-helpers.js';
import {
  openRefreshHarness,
  type RefreshHarness,
} from './../src/auth/testing/refresh-http-helpers.js';
import type { ChatActor } from './../src/chat/core/chat-access.policy.js';
import {
  buildChatWorld,
  newSendId,
  type ChatWorld,
} from './../src/chat/testing/chat-world.js';
import { resetTables } from './../src/database/testing/test-database.js';

// chat B6, đổi 01/12/2026 (Trung quyết, chờ Đại duyệt đổi Q11): tin nhắn KHÔNG vào Trung tâm thông báo. Qua HTTP THẬT (AppModule dựng cổng `CHAT_NOTIFIER`
// đang gắn): gửi tin không tạo thông báo; dòng `TinNhanMoi:` CŨ (ghi trước ngày đổi) không hiện ở danh sách, số đếm, chi tiết; thông báo khác vẫn hiện.
// Mã ca TBC-10, TBC-11 là `[đề xuất]`.
let h: RefreshHarness;
let w: ChatWorld;

beforeAll(async () => {
  h = await openRefreshHarness();
});
beforeEach(async () => {
  await resetTables(h.db);
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(T0);
  w = await buildChatWorld(h.db);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});
afterAll(async () => {
  await h.close();
});

const server = () => request(h.app.getHttpServer());
const tokenOf = async (actor: ChatActor) =>
  (await h.sessions.create(actor.taiKhoanId)).accessToken;
const get = (path: string, token: string) =>
  server().get(path).set('Authorization', `Bearer ${token}`);
const post = (path: string, body: object, token: string) =>
  server().post(path).send(body).set('Authorization', `Bearer ${token}`);

describe('chat B6 — tin nhắn không vào Trung tâm thông báo (01/12/2026)', () => {
  it('TBC-10: Bệnh nhân gửi qua REST ⇒ Bác sĩ KHÔNG có thông báo nào, số chưa đọc của Trung tâm là 0; không ghi dòng `thong_bao` nào', async () => {
    const patient = await tokenOf(w.patientA);
    const doctor = await tokenOf(w.doctorA);
    await post(
      `/chat/doctors/${w.doctorA.taiKhoanId}/messages`,
      { noiDung: 'Chào bác sĩ', maGui: newSendId() },
      patient,
    ).expect(201);
    const list = await get('/notifications', doctor).expect(200);
    expect((list.body as { total: number }).total).toBe(0);
    const unread = await get('/notifications/unread-count', doctor).expect(200);
    expect(unread.body).toEqual({ soChuaDoc: 0 });
    const [{ n }] = (await h.db.query(
      "SELECT COUNT(*) AS n FROM thong_bao WHERE loai_su_kien LIKE 'TinNhanMoi:%'",
    )) as { n: string | number }[];
    expect(Number(n)).toBe(0);
  });

  it('TBC-11: dòng `TinNhanMoi:` CŨ (chưa đọc) bị ẩn khỏi danh sách, số đếm, chi tiết (404); thông báo loại khác của cùng tài khoản vẫn hiện', async () => {
    const doctor = await tokenOf(w.doctorA);
    await h.db.query(
      `INSERT INTO thong_bao (tai_khoan_id, noi_dung, loai_su_kien, trang_thai_doc, thoi_diem_tao)
       VALUES (?, 'Bạn có tin nhắn mới.', 'TinNhanMoi:1', 0, NOW()), (?, 'Bạn có thông báo khác.', 'KhoaDatLichNoShow', 0, NOW())`,
      [w.doctorA.taiKhoanId, w.doctorA.taiKhoanId],
    );
    const [{ id: chatId }] = (await h.db.query(
      "SELECT CAST(thong_bao_id AS CHAR) AS id FROM thong_bao WHERE loai_su_kien = 'TinNhanMoi:1'",
    )) as { id: string }[];
    const list = await get('/notifications', doctor).expect(200);
    const body = list.body as { items: { loai: string }[]; total: number };
    expect([body.total, body.items.map((item) => item.loai)]).toEqual([
      1,
      ['KhoaDatLichNoShow'],
    ]);
    const unread = await get('/notifications/unread-count', doctor).expect(200);
    expect(unread.body).toEqual({ soChuaDoc: 1 });
    await get(`/notifications/${chatId}`, doctor).expect(404);
  });
});

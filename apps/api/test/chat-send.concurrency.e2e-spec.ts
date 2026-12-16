import type { AddressInfo } from 'node:net';
import { io, type Socket as ClientSocket } from 'socket.io-client';
import request from 'supertest';
import { AdminFixtures } from './../src/admin/testing/admin-fixtures.js';
import { TEST_AUTH_ENV } from './../src/auth/testing/auth-test-env.js';
import {
  openRefreshHarness,
  type RefreshHarness,
} from './../src/auth/testing/refresh-http-helpers.js';
import { assertChatInvariants } from './../src/chat/testing/chat-invariants.js';
import {
  buildChatWorld,
  newSendId,
  type ChatWorld,
} from './../src/chat/testing/chat-world.js';
import { resetTables } from './../src/database/testing/test-database.js';

// chat X2 — CCH-05 (PLAN chat 7.12; chạy MỘT mình): gửi qua socket (`chat:gui`) và qua REST CÙNG mã gửi CÙNG lúc, trên AppModule thật + MySQL thật. Hai đường gọi chung
// lõi gửi (HCH-04) nên kết quả phải là MỘT dòng: một bên tạo (socket ack `ok`, REST 201), bên kia nhận lại đúng tin đó (REST 200 hay ack `ok` cùng id); Bác sĩ nhận đúng
// MỘT lần đẩy. Sau mỗi vòng: IVC-01…IVC-07. Đếm số 503 (REST 503, ack `HE_THONG_DANG_BAN`). 30 vòng `[đề xuất]`.
const ROUNDS = 30;
const ORIGIN = TEST_AUTH_ENV.WEB_ORIGIN;
let h: RefreshHarness;
let w: ChatWorld;
let url: string;
const opened: ClientSocket[] = [];

beforeAll(async () => {
  h = await openRefreshHarness();
  const { port } = h.app.getHttpServer().address() as AddressInfo;
  url = `http://127.0.0.1:${String(port)}`;
});
beforeEach(async () => {
  await resetTables(h.db);
  w = await buildChatWorld(h.db);
});
afterEach(() => {
  for (const s of opened.splice(0)) s.disconnect();
});
afterAll(async () => {
  await h.close();
});

interface Pushed {
  tinNhan: { id: string };
}
type Ack =
  | { ok: true; hoiThoaiId: string; tinNhan: { id: string } }
  | { ok: false; maLoi: string };

async function connect(token: string, pushes: string[]): Promise<ClientSocket> {
  const socket = io(url, {
    path: '/socket.io',
    transports: ['websocket'],
    reconnection: false,
    forceNew: true,
    auth: { token },
    extraHeaders: { Origin: ORIGIN },
  });
  opened.push(socket);
  socket.on('chat:tin-moi', (p: Pushed) => pushes.push(p.tinNhan.id));
  await new Promise<void>((resolve, reject) => {
    socket.once('connect', () => resolve());
    socket.once('connect_error', reject);
  });
  return socket;
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe('chat X2 — socket × REST cùng mã gửi', () => {
  it('CCH-05: socket và REST cùng mã cùng lúc ⇒ một dòng; một bên tạo, bên kia nhận lại cùng tin (Duplicate); Bác sĩ nhận một lần đẩy; 0 lần 503', async () => {
    const fx = new AdminFixtures(h.db);
    const doctorPushes: string[] = [];
    await connect(
      (await h.sessions.create(w.doctorA.taiKhoanId)).accessToken,
      doctorPushes,
    );
    const winners = { socket: 0, rest: 0 };
    let unavailable = 0;
    for (let round = 1; round <= ROUNDS; round++) {
      // Mỗi vòng một Bệnh nhân mới: giới hạn 20 tin/60 giây theo người gửi không dính giữa các vòng (đồng hồ thật)
      const patient = (
        await fx.patient({
          email: `x2.cch05.${String(round)}@example.com`,
          soDienThoai: `06${String(round).padStart(8, '0')}`,
        })
      ).account.taiKhoanId;
      const token = (await h.sessions.create(patient)).accessToken;
      const open = await request(h.app.getHttpServer())
        .post(`/chat/doctors/${w.doctorA.taiKhoanId}/messages`)
        .set('Authorization', `Bearer ${token}`)
        .send({ noiDung: 'Tin mở đầu', maGui: newSendId() });
      expect(open.status).toBe(201);
      const hoiThoaiId = (open.body as { hoiThoaiId: string }).hoiThoaiId;
      const openId = (open.body as { tinNhan: { id: string } }).tinNhan.id;
      // Chờ lần đẩy của tin mở đầu tới rồi mới đếm: lần đẩy đến sau phản hồi 201
      await vi.waitFor(() => expect(doctorPushes).toContain(openId));
      const socket = await connect(token, []);
      const pushesBefore = doctorPushes.length;

      const body = {
        noiDung: `CCH-05 vòng ${String(round)}`,
        maGui: newSendId(),
      };
      const [ack, res] = await Promise.all([
        socket
          .timeout(10_000)
          .emitWithAck('chat:gui', { hoiThoaiId, ...body }) as Promise<Ack>,
        request(h.app.getHttpServer())
          .post(`/chat/conversations/${hoiThoaiId}/messages`)
          .set('Authorization', `Bearer ${token}`)
          .send(body),
      ]);
      if (res.status === 503 || (!ack.ok && ack.maLoi === 'HE_THONG_DANG_BAN'))
        unavailable += 1;
      expect(ack.ok, `vòng ${String(round)}: ack lỗi`).toBe(true);
      expect([200, 201]).toContain(res.status);
      if (!ack.ok) throw new Error('ack lỗi');
      expect((res.body as { tinNhan: { id: string } }).tinNhan.id).toBe(
        ack.tinNhan.id,
      );
      if (res.status === 201) winners.rest += 1;
      else winners.socket += 1;

      const rows = (await h.db.query(
        'SELECT COUNT(*) AS n FROM tin_nhan WHERE nguoi_gui_id = ? AND ma_gui = ?',
        [patient, body.maGui],
      )) as { n: string }[];
      expect(Number(rows[0]?.n)).toBe(1);
      await vi.waitFor(() =>
        expect(doctorPushes.length).toBe(pushesBefore + 1),
      );
      await sleep(100);
      // Đúng MỘT lần đẩy cho tin đua (bên Duplicate không đẩy lần hai)
      expect(doctorPushes.slice(pushesBefore)).toEqual([ack.tinNhan.id]);
      await assertChatInvariants(h.db);
      socket.disconnect();
    }
    process.stdout.write(
      `[X2-CCH-05] ${String(ROUNDS)} vòng; bên tạo ${JSON.stringify(winners)}; 503 ${String(unavailable)}\n`,
    );
    expect(unavailable).toBe(0);
  }, 300_000);
});

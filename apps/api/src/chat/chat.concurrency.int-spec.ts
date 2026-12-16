import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { DataSource } from 'typeorm';
import { vi } from 'vitest';
import { buildLockServices } from '../admin/account-lock/testing/lock-testkit.js';
import { AdminFixtures } from '../admin/testing/admin-fixtures.js';
import {
  runRounds,
  tallyOutcomes,
  type Tally,
} from '../appointments/testing/concurrency-harness.js';
import { retryStats } from '../appointments/testing/concurrency-report.js';
import { useIntegrationHooks } from '../auth/testing/int-hooks.js';
import { T0 } from '../auth/testing/otp-int-helpers.js';
import { NotificationCenterRepository } from '../notification/center/notification-center.repository.js';
import { NotificationCenterService } from '../notification/center/notification-center.service.js';
import { LocalDiskChatFileStore } from './attachments/local-disk-chat-file-store.js';
import { CHAT_RATE_LIMIT_MESSAGES } from './chat.constants.js';
import type { ChatActor } from './core/chat-access.policy.js';
import type {
  SendMessageService,
  SendOutcome,
  SendTarget,
} from './core/send-message.service.js';
import type { ChatSendService } from './rest/chat-send.service.js';
import { pdf, storedKeys } from './testing/chat-files.js';
import { assertChatInvariants } from './testing/chat-invariants.js';
import {
  buildChatNotifier,
  buildChatSendService,
  buildChatWorld,
  buildReadService,
  buildSendService,
  newSendId,
  openConversation,
  userOf,
  type ChatWorld,
} from './testing/chat-world.js';

// chat X2 — ca ĐỒNG THỜI của nhắn tin trên MySQL 8.4 THẬT (PLAN chat 5.4 bảng "Đồng thời", 7.12; chạy MỘT mình như mọi ca đồng thời của repo): CCH-01…CCH-04, CCH-06…CCH-11.
// CCH-05 (socket × REST) cần socket thật nên ở `test/chat-send.concurrency.e2e-spec.ts`. Mọi bên dùng lớp THẬT: lõi gửi (khoá, `withBookingTransaction` READ COMMITTED thử lại
// 1213/1205 tối đa 3 lần rồi 503), cổng thông báo thật (ghi `thong_bao`), service đọc thật, Trung tâm thông báo thật, khoá tài khoản thật của admin; cổng đẩy là `Noop`.
// Sau MỖI vòng: IVC-01…IVC-07 (`testing/chat-invariants.ts`), CCH-11 thêm IVC-08. Mỗi ca IN số lần thử lại 1213, 1205 (từ log của `withBookingTransaction`), số 503 và
// số lỗi sót ra ngoài; khẳng định 0 lần 503 và 0 lỗi lạ. Số vòng: CCH-01 300 (PLAN 7.12); ca khác 50, ca có tệp 30 `[đề xuất]`.
// DỰ ĐOÁN (ghi TRƯỚC khi chạy, theo bảng khoá PLAN 5.4 và số đo X1 M5, M6): 0 lần 503 ở mọi ca; 0 lần 1213 ở ca chỉ gửi (khoá tài khoản Bệnh nhân rồi hội thoại, cùng
// thứ tự); CCH-06 có thể có 1213 ở upsert mốc (PLAN 5.4 "đánh dấu × đánh dấu") và được thử lại.

let db: DataSource;
let logs: string[];
let w: ChatWorld;
let fx: AdminFixtures;
let core: SendMessageService;

useIntegrationHooks((d, l) => {
  db = d;
  logs = l;
});
beforeEach(async () => {
  w = await buildChatWorld(db);
  fx = new AdminFixtures(db);
  core = buildSendService(db, { notifier: buildChatNotifier() });
});

let counter = 0;
const identity = () => {
  counter += 1;
  return {
    email: `x2.cch.${String(counter)}@example.com`,
    soDienThoai: `07${String(counter).padStart(8, '0')}`,
  };
};
const newPatient = async (): Promise<ChatActor> => ({
  vaiTro: 'BenhNhan',
  taiKhoanId: (await fx.patient(identity())).account.taiKhoanId,
});
const newReceptionist = async (): Promise<ChatActor> => ({
  vaiTro: 'LeTan',
  taiKhoanId: (await fx.receptionist(w.accounts.branchA, identity())).account
    .taiKhoanId,
  chiNhanhId: w.branchA,
});
/** Mỗi vòng sang một giờ mới: cửa sổ giới hạn 20 tin/60 giây của vòng trước không dính vòng sau. */
const nextHour = (round: number) =>
  vi.setSystemTime(new Date(T0.getTime() + round * 3600_000));
const send = (actor: ChatActor, target: SendTarget, maGui = newSendId()) =>
  core.send({ actor, target, noiDung: 'Tin đồng thời', maGui });
const count = async (sql: string, params: unknown[] = []) =>
  Number(((await db.query(sql, params)) as { n: string }[])[0]?.n ?? 0);
const messagesIn = (hoiThoaiId: string) =>
  count('SELECT COUNT(*) AS n FROM tin_nhan WHERE hoi_thoai_id = ?', [
    hoiThoaiId,
  ]);
const kinds = (results: PromiseSettledResult<SendOutcome>[]) =>
  results.map((r) => (r.status === 'fulfilled' ? r.value.kind : 'NÉM'));

function addTally(total: Tally, part: Tally): void {
  total.total += part.total;
  total.ok += part.ok;
  total.deadlocks += part.deadlocks;
  total.lockTimeouts += part.lockTimeouts;
  for (const [code, n] of Object.entries(part.byCode))
    total.byCode[code] = (total.byCode[code] ?? 0) + n;
  total.other.push(...part.other);
}
const emptyTally = (): Tally => ({
  total: 0,
  ok: 0,
  byCode: {},
  deadlocks: 0,
  lockTimeouts: 0,
  other: [],
});

/**
 * Chạy `rounds` vòng, kiểm IVC sau mỗi vòng, rồi IN một dòng số liệu `[X2-CCH-nn]` và khẳng định: 0 lần hết lượt thử lại (503), 0 lỗi sót ra ngoài
 * (1213, 1205 không được thử lại, lỗi lạ, 503 `HE_THONG_DANG_BAN`). Lần THỬ LẠI 1213/1205 chỉ in ra (ghi TRACKING), không khẳng định 0.
 */
async function race<Context, T>(input: {
  tag: string;
  rounds: number;
  setup: (round: number) => Promise<Context>;
  race: (context: Context) => readonly (() => Promise<T>)[];
  check: (
    context: Context,
    results: PromiseSettledResult<T>[],
  ) => Promise<void> | void;
  fileRoot?: string;
}): Promise<void> {
  const total = emptyTally();
  const started = performance.now();
  await runRounds({
    rounds: input.rounds,
    setup: input.setup,
    race: (context) => input.race(context),
    check: async (context, results) => {
      addTally(total, tallyOutcomes(results));
      await input.check(context, results);
      await assertChatInvariants(db, input.fileRoot);
    },
  });
  const { retries, exhausted } = retryStats(logs);
  process.stdout.write(
    `[X2-${input.tag}] ${String(input.rounds)} vòng, ${String(total.total)} yêu cầu, ${((performance.now() - started) / 1000).toFixed(1)} giây; ` +
      `thử lại ${JSON.stringify(retries)}; hết lượt (503) ${String(exhausted)}; lỗi sót: 1213 ${String(total.deadlocks)}, 1205 ${String(total.lockTimeouts)}, ` +
      `mã ${JSON.stringify(total.byCode)}, lạ ${String(total.other.length)}\n`,
  );
  expect(exhausted, `${input.tag}: có yêu cầu hết lượt thử lại (503)`).toBe(0);
  expect(total.byCode).toEqual({});
  expect(total.deadlocks + total.lockTimeouts).toBe(0);
  expect(total.other).toEqual([]);
}

describe('chat X2 — đồng thời của nhắn tin (chạy MỘT mình)', () => {
  it('CCH-01: hai tin đầu cùng cặp (Bệnh nhân, Bác sĩ) cùng lúc, 300 vòng ⇒ một hội thoại, hai tin; 0 lần 503', async () => {
    await race({
      tag: 'CCH-01',
      rounds: 300,
      setup: async (round) => {
        nextHour(round);
        return newPatient();
      },
      race: (patient) => [
        () => send(patient, { bacSiId: w.doctorA.taiKhoanId }),
        () => send(patient, { bacSiId: w.doctorA.taiKhoanId }),
      ],
      check: async (patient, results) => {
        expect(kinds(results)).toEqual(['Sent', 'Sent']);
        const ids = new Set(
          results.map((r) =>
            r.status === 'fulfilled' && r.value.kind === 'Sent'
              ? r.value.tinNhan.hoiThoaiId
              : '',
          ),
        );
        expect(ids.size).toBe(1);
        expect(
          await count(
            'SELECT COUNT(*) AS n FROM hoi_thoai WHERE nguoi_tao_id = ?',
            [patient.taiKhoanId],
          ),
        ).toBe(1);
        expect(await messagesIn([...ids][0]!)).toBe(2);
      },
    });
  }, 600_000);

  it('CCH-02: tin đầu tới bác sĩ và tới chi nhánh cùng lúc ⇒ hai hội thoại (một mỗi loại)', async () => {
    await race({
      tag: 'CCH-02',
      rounds: 50,
      setup: async (round) => {
        nextHour(round);
        return newPatient();
      },
      race: (patient) => [
        () => send(patient, { bacSiId: w.doctorA.taiKhoanId }),
        () => send(patient, { chiNhanhId: w.branchA }),
      ],
      check: async (patient, results) => {
        expect(kinds(results)).toEqual(['Sent', 'Sent']);
        const rows = (await db.query(
          'SELECT loai FROM hoi_thoai WHERE nguoi_tao_id = ? ORDER BY loai',
          [patient.taiKhoanId],
        )) as { loai: string }[];
        expect(rows.map((r) => r.loai)).toEqual([
          'BenhNhan_BacSi',
          'BenhNhan_LeTan',
        ]);
      },
    });
  }, 600_000);

  it('CCH-03: mở hội thoại mới × gửi vào hội thoại khác của cùng Bệnh nhân × Bác sĩ trả lời ⇒ không 503, mọi tin được lưu', async () => {
    await race({
      tag: 'CCH-03',
      rounds: 50,
      setup: async (round) => {
        nextHour(round);
        const patient = await newPatient();
        const open = await openConversation(core, patient, {
          bacSiId: w.doctorA.taiKhoanId,
        });
        return { patient, hoiThoaiId: open.hoiThoaiId };
      },
      race: ({ patient, hoiThoaiId }) => [
        () => send(patient, { chiNhanhId: w.branchA }),
        () => send(patient, { hoiThoaiId }),
        () => send(w.doctorA, { hoiThoaiId }),
      ],
      check: async ({ patient, hoiThoaiId }, results) => {
        expect(kinds(results)).toEqual(['Sent', 'Sent', 'Sent']);
        expect(await messagesIn(hoiThoaiId)).toBe(3);
        expect(
          await count(
            `SELECT COUNT(*) AS n FROM tin_nhan t JOIN hoi_thoai h ON h.hoi_thoai_id = t.hoi_thoai_id
              WHERE h.nguoi_tao_id = ? AND h.loai = 'BenhNhan_LeTan'`,
            [patient.taiKhoanId],
          ),
        ).toBe(1);
      },
    });
  }, 600_000);

  it('CCH-04: Bác sĩ gửi 20 tin liên tục, Bệnh nhân hỏi bù liên tục bằng `sau` ⇒ người đọc nhận đủ mọi tin, đúng thứ tự, không sót', async () => {
    const read = buildReadService(db);
    const N = CHAT_RATE_LIMIT_MESSAGES;
    await race({
      tag: 'CCH-04',
      rounds: 50,
      setup: async (round) => {
        nextHour(round);
        const patient = await newPatient();
        const open = await openConversation(core, patient, {
          bacSiId: w.doctorA.taiKhoanId,
        });
        return { patient, ...open, seen: [] as string[] };
      },
      race: ({ patient, hoiThoaiId, tinNhanId, seen }) => {
        let sending = true;
        // Bốn luồng gửi song song (5 tin mỗi luồng, nối tiếp trong luồng): tin của các luồng xen nhau như nhiều tab
        const senders = Array.from({ length: 4 }, () => async () => {
          for (let i = 0; i < N / 4; i++) {
            const outcome = await send(w.doctorA, { hoiThoaiId });
            if (outcome.kind !== 'Sent')
              throw new Error(`gửi lỗi ${outcome.kind}`);
          }
        });
        const reader = async () => {
          let cursor = tinNhanId;
          // Hỏi bù liên tục cho tới khi bên gửi xong, rồi thêm MỘT lượt cuối (giống web tải bù khi nối lại)
          for (let last = false; ;) {
            const page = await read.messages(userOf(patient), hoiThoaiId, {
              sau: cursor,
              limit: 50,
            });
            for (const item of page.items) seen.push(item.id);
            if (page.items.length > 0) cursor = page.items.at(-1)!.id;
            if (last) return;
            if (!sending) last = true;
          }
        };
        return [
          async () => {
            await Promise.all(senders.map((s) => s()));
            sending = false;
          },
          reader,
        ];
      },
      check: async ({ hoiThoaiId, tinNhanId, seen }) => {
        const rows = (await db.query(
          'SELECT tin_nhan_id AS id FROM tin_nhan WHERE hoi_thoai_id = ? AND tin_nhan_id > ? ORDER BY tin_nhan_id',
          [hoiThoaiId, tinNhanId],
        )) as { id: string }[];
        expect(rows).toHaveLength(N);
        expect(seen).toEqual(rows.map((r) => String(r.id)));
      },
    });
  }, 600_000);

  it('CCH-06: hai lần đánh dấu đã đọc của cùng người với hai id khác nhau cùng lúc ⇒ mốc là id lớn hơn, không lùi', async () => {
    const read = buildReadService(db);
    await race({
      tag: 'CCH-06',
      rounds: 50,
      setup: async (round) => {
        nextHour(round);
        const patient = await newPatient();
        const open = await openConversation(core, patient, {
          bacSiId: w.doctorA.taiKhoanId,
        });
        const a = await send(w.doctorA, { hoiThoaiId: open.hoiThoaiId });
        const b = await send(w.doctorA, { hoiThoaiId: open.hoiThoaiId });
        if (a.kind !== 'Sent' || b.kind !== 'Sent') throw new Error('dựng lỗi');
        return {
          patient,
          hoiThoaiId: open.hoiThoaiId,
          low: a.tinNhan.tinNhanId,
          high: b.tinNhan.tinNhanId,
        };
      },
      race: ({ patient, hoiThoaiId, low, high }) => [
        () => read.markRead(userOf(patient), hoiThoaiId, high),
        () => read.markRead(userOf(patient), hoiThoaiId, low),
      ],
      check: async ({ patient, hoiThoaiId, high }) => {
        const rows = (await db.query(
          'SELECT tin_nhan_cuoi_da_doc_id AS moc FROM tai_khoan_hoi_thoai WHERE tai_khoan_id = ? AND hoi_thoai_id = ?',
          [patient.taiKhoanId, hoiThoaiId],
        )) as { moc: string }[];
        expect(String(rows[0]?.moc)).toBe(String(high));
        // Đọc hết ⇒ thông báo tin mới của hội thoại (của Bệnh nhân) đã đọc
        expect(
          await count(
            'SELECT COUNT(*) AS n FROM thong_bao WHERE tai_khoan_id = ? AND loai_su_kien = ? AND trang_thai_doc = 0',
            [patient.taiKhoanId, `TinNhanMoi:${hoiThoaiId}`],
          ),
        ).toBe(0);
      },
    });
  }, 600_000);

  it('CCH-07: Bệnh nhân gửi × Bác sĩ đánh dấu đọc × Bác sĩ "đánh dấu tất cả" ở Trung tâm thông báo ⇒ IVC-06 đúng, không 503', async () => {
    const read = buildReadService(db);
    const center = new NotificationCenterService(
      db,
      new NotificationCenterRepository(),
    );
    await race({
      tag: 'CCH-07',
      rounds: 50,
      setup: async (round) => {
        nextHour(round);
        const patient = await newPatient();
        const open = await openConversation(core, patient, {
          bacSiId: w.doctorA.taiKhoanId,
        });
        return { patient, ...open };
      },
      race: ({ patient, hoiThoaiId, tinNhanId }) => [
        () => send(patient, { hoiThoaiId }),
        () => send(patient, { hoiThoaiId }),
        (): Promise<unknown> =>
          read.markRead(userOf(w.doctorA), hoiThoaiId, tinNhanId),
        (): Promise<unknown> => center.markAllRead(w.doctorA.taiKhoanId),
      ],
      check: async ({ hoiThoaiId }) => {
        expect(await messagesIn(hoiThoaiId)).toBe(3);
        // Bác sĩ đọc tới tin đầu, còn hai tin sau chưa đọc (nếu chúng commit sau lần đánh dấu): khi đó PHẢI còn đúng một thông báo chưa đọc
        // (trừ khi "đánh dấu tất cả" chạy SAU cả hai tin). Không bao giờ hai (IVC-06 kiểm ở `race`).
        const unread = await count(
          'SELECT COUNT(*) AS n FROM thong_bao WHERE tai_khoan_id = ? AND loai_su_kien = ? AND trang_thai_doc = 0',
          [w.doctorA.taiKhoanId, `TinNhanMoi:${hoiThoaiId}`],
        );
        expect(unread).toBeLessThanOrEqual(1);
      },
    });
  }, 600_000);

  it('CCH-08: Bác sĩ gửi × Quản trị viên khoá tài khoản Bệnh nhân (người nhận) ⇒ hoặc tin lưu trước khi khoá, hoặc RecipientInactive (409); không nửa vời', async () => {
    const { service: locks } = buildLockServices(db);
    const sysAdminId = w.accounts.sysAdmin.account.taiKhoanId;
    const tally = { savedThenLocked: 0, rejected: 0 };
    await race({
      tag: 'CCH-08',
      rounds: 50,
      setup: async (round) => {
        nextHour(round);
        const patient = await newPatient();
        const open = await openConversation(core, patient, {
          bacSiId: w.doctorA.taiKhoanId,
        });
        // Tin mở đầu của Bệnh nhân chỉ báo cho Bác sĩ: thông báo tin mới CỦA Bệnh nhân bắt đầu từ 0
        return { patient, ...open };
      },
      race: ({ patient, hoiThoaiId }) => [
        (): Promise<unknown> => send(w.doctorA, { hoiThoaiId }),
        () =>
          locks.lock(
            { kind: 'ToanHeThong' },
            sysAdminId,
            patient.taiKhoanId,
          ) as Promise<unknown>,
      ],
      check: async ({ patient, hoiThoaiId }, results) => {
        const sent = results[0]!;
        expect(sent.status).toBe('fulfilled');
        expect(results[1]!.status).toBe('fulfilled');
        const kind =
          sent.status === 'fulfilled'
            ? (sent.value as SendOutcome).kind
            : 'NÉM';
        const messages = await messagesIn(hoiThoaiId);
        const notices = await count(
          'SELECT COUNT(*) AS n FROM thong_bao WHERE tai_khoan_id = ? AND loai_su_kien = ?',
          [patient.taiKhoanId, `TinNhanMoi:${hoiThoaiId}`],
        );
        if (kind === 'Sent') {
          tally.savedThenLocked += 1;
          expect([messages, notices]).toEqual([2, 1]);
        } else {
          tally.rejected += 1;
          expect(kind).toBe('RecipientInactive');
          expect([messages, notices]).toEqual([1, 0]);
        }
        expect(
          await count(
            "SELECT COUNT(*) AS n FROM tai_khoan WHERE tai_khoan_id = ? AND trang_thai = 'DangHoatDong'",
            [patient.taiKhoanId],
          ),
        ).toBe(0);
      },
    });
    process.stdout.write(`[X2-CCH-08] kết quả: ${JSON.stringify(tally)}\n`);
  }, 600_000);

  it('CCH-09: hai Lễ tân cùng chi nhánh trả lời cùng lúc một hộp thư ⇒ hai tin, hai dòng thành viên Lễ tân', async () => {
    let second: ChatActor;
    await race({
      tag: 'CCH-09',
      rounds: 50,
      setup: async (round) => {
        nextHour(round);
        second ??= await newReceptionist();
        const patient = await newPatient();
        const open = await openConversation(core, patient, {
          chiNhanhId: w.branchA,
        });
        return { patient, ...open };
      },
      race: ({ hoiThoaiId }) => [
        () => send(w.receptionistA, { hoiThoaiId }),
        () => send(second, { hoiThoaiId }),
      ],
      check: async ({ hoiThoaiId }, results) => {
        expect(kinds(results)).toEqual(['Sent', 'Sent']);
        expect(await messagesIn(hoiThoaiId)).toBe(3);
        expect(
          await count(
            'SELECT COUNT(*) AS n FROM tai_khoan_hoi_thoai WHERE hoi_thoai_id = ? AND tai_khoan_id IN (?, ?)',
            [hoiThoaiId, w.receptionistA.taiKhoanId, second.taiKhoanId],
          ),
        ).toBe(2);
      },
    });
  }, 600_000);

  it('CCH-10: 25 tin cùng lúc của một người vào một hội thoại ⇒ đúng 20 được nhận, 5 RateLimited', async () => {
    await race({
      tag: 'CCH-10',
      rounds: 50,
      setup: async (round) => {
        nextHour(round);
        const patient = await newPatient();
        const open = await openConversation(core, patient, {
          bacSiId: w.doctorA.taiKhoanId,
        });
        // Tin mở đầu nằm ở cửa sổ 60 giây TRƯỚC: không tính vào lô 25 tin
        vi.setSystemTime(new Date(Date.now() + 61_000));
        return { patient, ...open };
      },
      race: ({ patient, hoiThoaiId }) =>
        Array.from({ length: 25 }, () => () => send(patient, { hoiThoaiId })),
      check: async ({ hoiThoaiId }, results) => {
        const k = kinds(results);
        expect(k.filter((x) => x === 'Sent')).toHaveLength(20);
        expect(k.filter((x) => x === 'RateLimited')).toHaveLength(5);
        expect(await messagesIn(hoiThoaiId)).toBe(21);
      },
    });
  }, 600_000);

  describe('có tệp (kho đĩa thật, thư mục tạm riêng)', () => {
    let root: string;
    let withStore: ChatSendService;
    beforeEach(async () => {
      root = await mkdtemp(join(tmpdir(), 'clinix-chat-x2-'));
      withStore = buildChatSendService(
        db,
        core,
        new LocalDiskChatFileStore(root),
      );
    });
    afterEach(async () => {
      await rm(root, { recursive: true, force: true });
    });

    it('CCH-11: hai lượt tải tệp cùng mã gửi cùng lúc ⇒ một dòng, một tệp trên đĩa; bên kia nhận lại đúng tin đó', async () => {
      const file = pdf(200_000);
      await race({
        tag: 'CCH-11',
        rounds: 30,
        setup: async (round) => {
          nextHour(round);
          const patient = await newPatient();
          const open = await openConversation(core, patient, {
            bacSiId: w.doctorA.taiKhoanId,
          });
          return { patient, ...open, maGui: newSendId() };
        },
        race: ({ patient, hoiThoaiId, maGui }) =>
          [0, 1].map(
            () => () =>
              withStore.sendWithFile(
                userOf(patient),
                { hoiThoaiId },
                'Kèm tệp',
                maGui,
                {
                  buffer: file,
                  originalname: 'ket-qua.pdf',
                },
              ),
          ),
        check: async ({ hoiThoaiId }, results) => {
          const values = results.map((r) => {
            if (r.status !== 'fulfilled') throw r.reason;
            return r.value;
          });
          expect(values.map((v) => v.status).sort((a, b) => a - b)).toEqual([
            200, 201,
          ]);
          expect(values[0]!.body.tinNhan.id).toBe(values[1]!.body.tinNhan.id);
          expect(await messagesIn(hoiThoaiId)).toBe(2);
          const keys = (await db.query(
            'SELECT tep_dinh_kem AS khoa FROM tin_nhan WHERE hoi_thoai_id = ? AND tep_dinh_kem IS NOT NULL',
            [hoiThoaiId],
          )) as { khoa: string }[];
          expect(keys).toHaveLength(1);
          const onDisk = await storedKeys(root);
          // Kho chỉ có tệp của các tin đã lưu (mỗi vòng một): tệp của bên thua đã được dọn
          expect(onDisk).toContain(keys[0]!.khoa);
          expect(onDisk).toHaveLength(
            await count(
              'SELECT COUNT(*) AS n FROM tin_nhan WHERE tep_dinh_kem IS NOT NULL',
            ),
          );
          await assertChatInvariants(db, root);
        },
      });
    }, 600_000);
  });
});

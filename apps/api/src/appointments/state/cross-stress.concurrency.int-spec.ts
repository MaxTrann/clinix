import type { DataSource } from 'typeorm';
import { useIntegrationHooks } from '../../auth/testing/int-hooks.js';
import { AppException } from '../../common/errors/app.exception.js';
import { BookingFixtures } from '../testing/booking-fixtures.js';
import {
  createGate,
  runRounds,
  tallyOutcomes,
} from '../testing/concurrency-harness.js';
import { createAppointmentWorld } from '../testing/create-appointment-world.js';
import { assertBookingInvariants } from '../testing/invariants.js';
import {
  fakePayment,
  resetBookingRound,
} from '../testing/payment-doctor-fakes.js';
import {
  AFTER_ALL_WINDOWS,
  createStatusStack,
  runNoShow,
  setNoShow,
} from '../testing/status-world.js';

// Đóng Epic booking (16/12/2026) — DT-14 (PLAN booking 7.10, H2): stress CHÉO trên CÙNG một tập khung giờ, ≥ 100 vòng, MySQL 8.4 THẬT. Mỗi vòng dựng lại: lịch A `ChoThanhToan` (ô 1) và lịch B
// `DaXacNhan` (ô 2) của Bệnh nhân 1. Bảy việc cùng xuất phát qua một cổng, thứ tự xuất phát xoay vòng: Bệnh nhân 2 TẠO lịch ở ô 1 và ô 2 (`CreateAppointmentService` thật, có hết hạn lười),
// Bệnh nhân 1 HUỶ A và HUỶ B (`AppointmentCancellationService` thật), job HẾT HẠN A (`expire` thật), payment XÁC NHẬN đã thu cọc A (`confirmPaid` thật trong giao dịch của bản payment giả,
// như DT-03) và job đánh VẮNG MẶT B (`markNoShow` thật, actor HeThong). Sau mỗi vòng: INV-01…INV-05 (`assertBookingInvariants`). Sau cả ca: 0 lỗi 1213 hay 1205 còn sót (sau thử lại của
// `withBookingTransaction`), 0 lỗi lạ (sẽ là 500). Từ chối nghiệp vụ (`AppException`: khung giờ đã đặt, lịch đã huỷ…) là kết quả hợp lệ và được đếm theo mã. Chạy MỘT MÌNH (nhạy với tải máy).
const ROUNDS = 100;
const TIMEOUT = 600_000;
const DEPOSIT = '150000.00';

let db: DataSource;
let fx: BookingFixtures;
useIntegrationHooks((d) => {
  db = d;
  fx = new BookingFixtures(d);
});

/** Lời từ chối nghiệp vụ là GIÁ TRỊ (không phải lỗi); 1213, 1205 và lỗi lạ vẫn ném để `tallyOutcomes` đếm. */
const business = <T>(promise: Promise<T>) =>
  promise.then(
    (value) => value,
    (error: unknown) => {
      if (error instanceof AppException) return { refused: error.maLoi };
      throw error;
    },
  );

const states = async (ids: readonly string[]) => {
  const rows = await db.query<{ id: string; trangThai: string }[]>(
    'SELECT CAST(lich_hen_id AS CHAR) AS id, trang_thai AS trangThai FROM lich_hen WHERE lich_hen_id IN (?)',
    [ids],
  );
  return Object.fromEntries(rows.map((row) => [row.id, row.trangThai]));
};

describe('DT-14 stress chéo: tạo + huỷ + hết hạn + Vắng mặt + confirmPaid trên cùng tập khung giờ (≥ 100 vòng)', () => {
  it(
    `${String(ROUNDS)} vòng: INV-01…INV-05 đúng sau mỗi vòng; A kết thúc ở DaHuy hoặc DaXacNhan, B ở DaHuy hoặc VangMat; 0 deadlock, 0 hết giờ chờ khoá còn sót, 0 lỗi lạ`,
    async () => {
      const w = await createAppointmentWorld(db, fx);
      await w.deposit(DEPOSIT);
      const other = await fx.admin.patient();
      const otherId = other.account.taiKhoanId;
      const stack = createStatusStack(db);
      const finals: Record<string, number> = {};
      // Bên thắng của từng việc (kết quả có `kind` thành công, hoặc mã từ chối): chứng minh mọi nhánh đều đã chạy thật, không chỉ một thứ tự
      const wins: Record<string, number> = {};
      const count = (label: string, value: unknown) => {
        const v = value as {
          kind?: string;
          refused?: string;
          maLichHen?: string;
        };
        const what =
          v.refused ?? v.kind ?? (v.maLichHen === undefined ? '?' : 'Created');
        const key = `${label}:${what}`;
        wins[key] = (wins[key] ?? 0) + 1;
        return value;
      };

      const results = await runRounds({
        rounds: ROUNDS,
        setup: async () => {
          await resetBookingRound(db);
          await setNoShow(db, w.patientId, { soLan: 0, khoa: false });
          const a = await w.book('ChoThanhToan', 1);
          const b = await w.book('DaXacNhan', 2);
          return { a, b };
        },
        race: ({ a, b }, round) => {
          const cancelOf = (label: string, maLichHen: string) => () =>
            business(
              stack.cancellation.cancel({
                maLichHen,
                actor: { kind: 'BenhNhan', accountId: w.patientId },
                reason: 'BenhNhanHuy',
              }),
            ).then((value) => count(label, value));
          const tasks: (() => Promise<unknown>)[] = [
            () =>
              business(w.create(1, {}, otherId)).then((v) =>
                count('tạo ô 1', v),
              ),
            () =>
              business(w.create(2, {}, otherId)).then((v) =>
                count('tạo ô 2', v),
              ),
            cancelOf('huỷ A', a.maLichHen),
            cancelOf('huỷ B', b.maLichHen),
            () =>
              stack.transition
                .expire({ lichHenId: a.lichHenId, now: AFTER_ALL_WINDOWS })
                .then((v) => count('hết hạn A', v)),
            () =>
              business(
                fakePayment(db, stack.transition, {
                  lichHenId: a.lichHenId,
                  taiKhoanId: w.patientId,
                  soTienDaThu: DEPOSIT,
                }),
              ).then((v) => count('confirmPaid A', v)),
            () =>
              business(
                runNoShow(db, stack.transition, {
                  lichHenId: b.lichHenId,
                  now: AFTER_ALL_WINDOWS,
                  config: w.config,
                  actor: 'HeThong',
                  isDue: () => Promise.resolve(true),
                }),
              ).then((v) => count('Vắng mặt B', v)),
          ];
          // Xoay thứ tự xuất phát mỗi vòng để mọi cặp đều có lúc đi trước
          const shift = round % tasks.length;
          const rotated = [...tasks.slice(shift), ...tasks.slice(0, shift)];
          const gate = createGate(rotated.length);
          return rotated.map((task) => async () => {
            await gate.arrive();
            return task();
          });
        },
        check: async ({ a, b }) => {
          await assertBookingInvariants(db);
          const now = await states([a.lichHenId, b.lichHenId]);
          expect(['DaHuy', 'DaXacNhan']).toContain(now[a.lichHenId]);
          expect(['DaHuy', 'VangMat']).toContain(now[b.lichHenId]);
          const key = `A=${String(now[a.lichHenId])} B=${String(now[b.lichHenId])}`;
          finals[key] = (finals[key] ?? 0) + 1;
        },
      });

      const sum = tallyOutcomes(results.flat());
      expect(sum).toMatchObject({
        total: ROUNDS * 7,
        deadlocks: 0,
        lockTimeouts: 0,
        other: [],
      });
      // Hết lượt thử lại sẽ là 503 HE_THONG_DANG_BAN: cũng phải bằng 0
      expect(sum.byCode['HE_THONG_DANG_BAN'] ?? 0).toBe(0);
      // Mỗi nhánh thành công của năm thao tác phải xảy ra ít nhất một lần (nếu không, stress chỉ chạy một thứ tự và ca vô nghĩa)
      for (const key of [
        'confirmPaid A:Confirmed',
        'hết hạn A:Expired',
        'Vắng mặt B:NoShowed',
        'huỷ A:Cancelled',
        'huỷ B:Cancelled',
      ])
        expect(wins[key] ?? 0, key).toBeGreaterThan(0);
      process.stderr.write(
        `[DT-14] ${String(ROUNDS)} vòng × 7 việc: kết cục ${JSON.stringify(finals)}; từng việc ${JSON.stringify(wins)}\n`,
      );
    },
    TIMEOUT,
  );
});

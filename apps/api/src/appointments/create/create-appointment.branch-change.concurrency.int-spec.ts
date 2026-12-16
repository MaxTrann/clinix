import type { DataSource } from 'typeorm';
import { useIntegrationHooks } from '../../auth/testing/int-hooks.js';
import { AppException } from '../../common/errors/app.exception.js';
import { waitForLockWaiterOn } from '../../patient/testing/relatives-deactivate-helpers.js';
import { BOOKING_ERROR_CODES } from '../appointments.constants.js';
import { BookingFixtures } from '../testing/booking-fixtures.js';
import {
  createGate,
  holdRowLock,
  runRounds,
  tallyOutcomes,
  withRowLock,
} from '../testing/concurrency-harness.js';
import {
  createAppointmentWorld,
  lichHenRows,
  resetBookingData,
  type CreateWorld,
} from '../testing/create-appointment-world.js';
import { assertBookingInvariants } from '../testing/invariants.js';

// Đóng Epic booking (16/12/2026) — DT-12 (PLAN booking 7.10, H6): tạo lịch đua với việc Quản trị viên đổi chi nhánh bác sĩ, trên MySQL 8.4 THẬT. Bên "admin" là giao dịch GIẢ LẬP
// (`bac_si` X: `SELECT … FOR UPDATE` rồi `UPDATE bac_si SET chi_nhanh_id`), đúng như mô tả của ca; dịch vụ đổi chi nhánh thật của admin còn chặn khi bác sĩ có ca từ hôm nay
// (`DOI_CHI_NHANH_BI_CHAN`) nên không dựng được cảnh đua bằng nó. Bên booking là `CreateAppointmentService` THẬT (`bac_si FOR SHARE` ở tầng 4, rồi so chi nhánh của ca với
// chi nhánh HIỆN TẠI của bác sĩ, luật D12). Mong đợi: lịch nào được tạo thì `lich_hen.chi_nhanh_id` bằng chi nhánh của bác sĩ lúc tạo commit; đổi chi nhánh đã commit trước thì
// tạo bị 409 `KHUNG_GIO_KHONG_HOP_LE` và không ghi gì. Ca nhạy với tải máy: chạy một mình.
const ROUNDS = 30;
const TIMEOUT = 180_000;
const LOCK_DOCTOR_SQL =
  'SELECT tai_khoan_id FROM bac_si WHERE tai_khoan_id = ? FOR UPDATE';
const MOVE_DOCTOR_SQL =
  'UPDATE bac_si SET chi_nhanh_id = ? WHERE tai_khoan_id = ?';

let db: DataSource;
let fx: BookingFixtures;
useIntegrationHooks((d) => {
  db = d;
  fx = new BookingFixtures(d);
});

const sleepMs = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

async function doctorBranchOf(doctorId: string): Promise<string> {
  const [row] = await db.query<{ id: string }[]>(
    'SELECT CAST(chi_nhanh_id AS CHAR) AS id FROM bac_si WHERE tai_khoan_id = ?',
    [doctorId],
  );
  return row!.id;
}

/**
 * Thế giới đặt được cộng một chi nhánh thứ hai (đích của việc đổi chi nhánh). Chi nhánh đích CÓ dịch vụ khám của bác sĩ: bác sĩ vẫn "khả dụng" ở đó, nên lời từ chối đến
 * đúng từ luật "ca phải thuộc chi nhánh hiện tại của bác sĩ" (D12) chứ không phải từ `BAC_SI_KHONG_KHA_DUNG` (luật đứng trước, lần chạy đầu 16/12/2026 vấp đúng chỗ này).
 */
async function world() {
  const w = await createAppointmentWorld(db, fx);
  const other = await fx.admin.branch({ ten: 'Chi nhánh đích DT-12' });
  await db.query(
    'INSERT INTO chi_nhanh_dich_vu_kham (chi_nhanh_id, dich_vu_kham_id) VALUES (?, ?)',
    [other.chiNhanhId, w.dichVuKhamId],
  );
  return {
    w,
    homeId: w.branch.chiNhanhId,
    otherId: other.chiNhanhId,
  };
}

/** Kết quả của MỘT lần tạo: mã lịch hoặc mã lỗi nghiệp vụ (lỗi khác ném tiếp để ca đỏ). */
const outcomeOf = (w: CreateWorld) =>
  w.create(0).then(
    (created) => ({ kind: 'created' as const, ma: created.maLichHen }),
    (error: unknown) => {
      if (error instanceof AppException)
        return { kind: 'rejected' as const, code: error.maLoi };
      throw error;
    },
  );

describe('DT-12 tạo lịch đua với đổi chi nhánh bác sĩ (bac_si X giả lập)', () => {
  it('admin giữ bac_si FOR UPDATE: tạo ĐỨNG CHỜ ở bac_si (FOR SHARE); admin đổi chi nhánh rồi commit ⇒ tạo 409 KHUNG_GIO_KHONG_HOP_LE, không lịch, khung giờ vẫn ConTrong', async () => {
    const { w, otherId } = await world();

    await withRowLock(
      db,
      { sql: LOCK_DOCTOR_SQL, params: [w.doctorId] },
      async (held) => {
        const pending = outcomeOf(w);
        await waitForLockWaiterOn(db, 'bac_si');
        await held.manager.query(MOVE_DOCTOR_SQL, [otherId, w.doctorId]);
        await held.release('commit');

        expect(await pending).toStrictEqual({
          kind: 'rejected',
          code: BOOKING_ERROR_CODES.SLOT_INVALID,
        });
      },
    );

    expect(await lichHenRows(db)).toHaveLength(0);
    expect((await fx.slotState(w.slot(0))).trangThai).toBe('ConTrong');
    await w.expectSettled(0);
  });

  it('admin giữ bac_si FOR UPDATE rồi hoàn tác (không đổi) ⇒ tạo chờ xong thì thành công; lịch mang chi nhánh CŨ, đúng chi nhánh bác sĩ lúc commit', async () => {
    const { w, homeId } = await world();

    await withRowLock(
      db,
      { sql: LOCK_DOCTOR_SQL, params: [w.doctorId] },
      async (held) => {
        const pending = outcomeOf(w);
        await waitForLockWaiterOn(db, 'bac_si');
        await held.release('rollback');
        expect((await pending).kind).toBe('created');
      },
    );

    const rows = await lichHenRows(db);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.chiNhanhId).toBe(homeId);
    expect(await doctorBranchOf(w.doctorId)).toBe(homeId);
    await w.expectSettled(0);
  });

  it(
    `vòng tự do (${String(ROUNDS)} vòng, xen kẽ ai đến trước): tạo thành công ⇒ lịch mang chi nhánh cũ (admin chỉ đổi SAU khi tạo commit); tạo bị từ chối ⇒ ĐÚNG KHUNG_GIO_KHONG_HOP_LE và bác sĩ đã ở chi nhánh mới; 0 lỗi lạ, INV-01…INV-05`,
    async () => {
      const { w, homeId, otherId } = await world();
      const seen = { created: 0, rejected: 0 };

      const results = await runRounds<CreateWorld, unknown>({
        rounds: ROUNDS,
        setup: async () => {
          await resetBookingData(db);
          await db.query(MOVE_DOCTOR_SQL, [homeId, w.doctorId]);
          return w;
        },
        race: (_w, round) => {
          const gate = createGate(2);
          const delay = [0, 1, 3, 6, 10][round % 5]!;
          return [
            async () => {
              await gate.arrive();
              if (round % 2 === 0 && delay > 0) await sleepMs(delay);
              return outcomeOf(w);
            },
            async () => {
              await gate.arrive();
              if (round % 2 === 1 && delay > 0) await sleepMs(delay);
              const held = await holdRowLock(db, LOCK_DOCTOR_SQL, [w.doctorId]);
              try {
                await held.manager.query(MOVE_DOCTOR_SQL, [
                  otherId,
                  w.doctorId,
                ]);
                await held.release('commit');
              } finally {
                await held.release('rollback');
              }
              return { kind: 'moved' as const };
            },
          ];
        },
        check: async (_w, settled, round) => {
          const [creating, moving] = settled;
          expect(moving?.status, `vòng ${String(round)} admin`).toBe(
            'fulfilled',
          );
          if (creating?.status !== 'fulfilled')
            throw new Error(`tạo lỗi lạ: ${String(creating?.reason)}`);
          const outcome = creating.value as Awaited<
            ReturnType<typeof outcomeOf>
          >;
          const rows = await lichHenRows(db);
          // admin luôn commit nên cuối vòng bác sĩ ở chi nhánh mới
          expect(await doctorBranchOf(w.doctorId)).toBe(otherId);
          if (outcome.kind === 'created') {
            seen.created += 1;
            expect(rows).toHaveLength(1);
            expect(rows[0]!.chiNhanhId).toBe(homeId);
          } else {
            seen.rejected += 1;
            expect(outcome).toStrictEqual({
              kind: 'rejected',
              code: BOOKING_ERROR_CODES.SLOT_INVALID,
            });
            expect(rows).toHaveLength(0);
          }
          await assertBookingInvariants(db);
        },
      });

      const sum = tallyOutcomes(results.flat());
      expect(sum).toMatchObject({ deadlocks: 0, lockTimeouts: 0, other: [] });
      process.stderr.write(
        `[DT-12] ${String(ROUNDS)} vòng: tạo trước=${String(seen.created)} đổi chi nhánh trước=${String(seen.rejected)}\n`,
      );
    },
    TIMEOUT,
  );
});

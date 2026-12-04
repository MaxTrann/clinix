import type { DataSource } from 'typeorm';
import { BOOKING_NOTIFICATION_EVENTS } from '../../appointments/appointments.constants.js';
import { AppointmentQueries } from '../../appointments/queries/appointment-queries.js';
import { BookingFixtures } from '../../appointments/testing/booking-fixtures.js';
import {
  DEPOSIT,
  REFUND_POLICY,
} from '../../appointments/testing/cancel-world.js';
import {
  createOutbox,
  createRealNotifierStack,
  emailOf,
  readEmails,
  readThongBao,
} from '../../appointments/testing/notification-world.js';
import { emptyEmailOutboxSummary } from '../../appointments/notifications/email-outbox.service.js';
import { useIntegrationHooks } from '../../auth/testing/int-hooks.js';
import {
  createLeaveServices,
  leaveSetup,
  SYSTEM,
} from '../testing/leave-approval-world.js';
import { BookingCancellationAdapter } from './booking-cancellation.adapter.js';

// Duyệt nghỉ phép ⇒ Bệnh nhân có lịch trong khoảng nghỉ nhận THÔNG BÁO và THƯ huỷ lịch, chạy TRỌN chuỗi trên MySQL 8.4 thật:
// `AdminLeaveApproveService` → `LeaveCancellationRunner` → `BookingCancellationAdapter` → `AppointmentCancellationService` → `BookingNotifier` THẬT → worker `EmailOutboxService` THẬT với `FakeMailService`
// (không gửi thư thật). `admin-leave-approve.service.int-spec.ts` dùng thông báo GIẢ của booking nên không phủ chuỗi này. Cổng hoàn tiền, tiền đã thu, danh sách chờ vẫn là bản giả.
// Đồng hồ giả T0 = 08:00 ngày 02/11/2026; lịch ở khung giờ 08:00 ngày 10/11/2026 (còn ở tương lai nên bị huỷ).
let db: DataSource;
let fx: BookingFixtures;
useIntegrationHooks((d) => {
  db = d;
  fx = new BookingFixtures(d);
});

/** Lý do xin nghỉ của Bác sĩ: KHÔNG được lộ ra thông báo hay thư của Bệnh nhân (doctor Q33). */
const SECRET_REASON = 'Điều trị bệnh riêng bí mật';

describe('Duyệt nghỉ phép ⇒ thông báo và thư huỷ lịch tới Bệnh nhân (chuỗi thật)', () => {
  it('lịch DaXacNhan đã thu cọc: một thong_bao LichHenDaHuy và một thư tới tài khoản ĐẶT, câu "do bác sĩ nghỉ phép", hoàn 100%, không lộ lý do xin nghỉ', async () => {
    const { w, doctorId, adminId } = await leaveSetup(db, fx);
    const lich = await w.booked('DaXacNhan', 0, {
      coc: DEPOSIT,
      policy: REFUND_POLICY,
    });
    const id = await fx.doctor.leaveRequest({
      bacSiId: doctorId,
      batDau: '2026-11-10',
      lyDo: SECRET_REASON,
    });
    // Cổng huỷ THẬT nối dịch vụ huỷ dùng `BookingNotifier` thật (thay cho bản giả mặc định của `createLeaveServices`)
    const stack = createRealNotifierStack(db);
    stack.ports.paymentSummary.paid({ [lich.lichHenId]: DEPOSIT });
    const port = new BookingCancellationAdapter(
      db,
      new AppointmentQueries(),
      stack.cancellation,
    );

    const result = await createLeaveServices(db, port).approval.approve(
      SYSTEM,
      adminId,
      id,
    );
    expect(result.huyLichHen).toMatchObject({ hoanTat: true, daHuy: 1 });

    // 1. Thông báo trong ứng dụng: đúng một dòng cho Bệnh nhân đặt, gắn đúng lịch
    const expectedText = `Lịch hẹn ${lich.maLichHen} đã bị hủy do bác sĩ nghỉ phép. Hoàn dự kiến 100.000 VNĐ (100% tiền cọc).`;
    const cancelled = await readThongBao(
      db,
      BOOKING_NOTIFICATION_EVENTS.CANCELLED,
    );
    expect(cancelled).toHaveLength(1);
    expect(cancelled[0]).toMatchObject({
      taiKhoanId: w.patientId,
      lichHenId: lich.lichHenId,
      noiDung: expectedText,
    });

    // 2. Hộp thư đi: dòng thư của thông báo huỷ ở `ChoGui` (cạnh thư "đã duyệt" của Bác sĩ)
    const emails = await readEmails(db);
    expect(emails).toContainEqual(
      expect.objectContaining({
        thongBaoId: cancelled[0]!.thongBaoId,
        trangThai: 'ChoGui',
        soLanThu: 0,
      }),
    );

    // 3. Worker gửi: thư huỷ tới email của Bệnh nhân, in câu lý do; không lộ lý do xin nghỉ của Bác sĩ
    const { mail, service } = createOutbox(db);
    const summary = emptyEmailOutboxSummary();
    await service.sweep(new Date('2026-11-02T08:01:00+07:00'), summary);
    expect(summary).toMatchObject({ failed: 0, notConfigured: false });

    const patientEmail = await emailOf(db, w.patientId);
    const toPatient = mail.sent.filter((m) => m.to === patientEmail);
    expect(toPatient).toHaveLength(1);
    expect(toPatient[0]?.subject).toBe('[CLINIX] Lịch hẹn đã bị hủy');
    expect(toPatient[0]?.text).toContain(expectedText);
    for (const body of [toPatient[0]?.text ?? '', toPatient[0]?.html ?? ''])
      expect(body).not.toContain(SECRET_REASON);
    expect(
      (await readEmails(db)).find(
        (e) => e.thongBaoId === cancelled[0]!.thongBaoId,
      ),
    ).toMatchObject({ trangThai: 'DaGui', soLanThu: 1 });
  });
});

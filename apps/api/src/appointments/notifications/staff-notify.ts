import type { EntityManager } from 'typeorm';
import { toSingleLine } from '../../mail/mail-safety.js';
import { nowVN, toSecond } from '../../common/time/time.js';
import {
  STAFF_APPOINTMENT_NOTIFICATION_EVENTS,
  type StaffAppointmentNotificationEvent,
} from '../appointments.constants.js';
import type { AppointmentEvent } from '../ports/appointment-notifier.port.js';
import { formatVnDateTime } from './mail-format.js';
import type { NotificationContext } from './notification-context.query.js';
import { NOTIFICATION_MAX_LENGTH } from './notification-text.js';
import {
  insertThongBao,
  insertYeuCauThongBao,
} from './thong-bao-insert.query.js';

// Thông báo cho NHÂN SỰ về lịch hẹn (Đại chốt 17/12/2026): Lễ tân biết có yêu cầu đổi lịch mới; Bác sĩ biết lịch của mình bị hủy hay đổi giờ. `BookingNotifier` gọi sau khi đã đọc ngữ cảnh.
// CHỈ trong ứng dụng (không dòng `email_thong_bao`), ghi bằng `em` CỦA NGƯỜI GỌI nên cùng commit và cùng hoàn tác với hành động gốc.
// Chữ không có lý do của bệnh nhân, lý do khám, lý do hủy, SĐT hay email: chỉ mã lịch và giờ.

const { REQUEST_NEW, DOCTOR_CANCELLED, DOCTOR_RESCHEDULED } =
  STAFF_APPOINTMENT_NOTIFICATION_EVENTS;

const STAFF_EVENTS: ReadonlySet<string> = new Set(
  Object.values(STAFF_APPOINTMENT_NOTIFICATION_EVENTS),
);

/** Tài khoản đang khóa hay chờ kích hoạt không nhận thông báo. Đọc thường, không khoá. */
const ACTIVE_ACCOUNT_SQL =
  "SELECT 1 FROM tai_khoan WHERE tai_khoan_id = ? AND trang_thai = 'DangHoatDong'";

/** `loaiSuKien` là sự kiện gửi nhân sự? (thu hẹp kiểu để `BookingNotifier` rẽ nhánh) */
export function isStaffEvent(
  loai: AppointmentEvent['loaiSuKien'],
): loai is StaffAppointmentNotificationEvent {
  return STAFF_EVENTS.has(loai);
}

/** `noi_dung`: một dòng, ≤ 500 ký tự (mọi phần đều ngắn và cố định nên không bao giờ bị cắt). Thiếu dữ kiện của sự kiện là lỗi lập trình: NÉM. */
export function buildStaffText(
  event: AppointmentEvent,
  loai: StaffAppointmentNotificationEvent,
  context: NotificationContext,
): string {
  const ma = toSingleLine(context.maLichHen, 20);
  const current = `${context.gio} ngày ${context.ngay}`;
  let text: string;
  switch (loai) {
    case REQUEST_NEW: {
      if (event.yeuCau === undefined)
        throw new Error(`thiếu yeuCau khi ghi thông báo ${loai}`);
      text = `Có yêu cầu đổi lịch mới cho lịch hẹn ${ma} (đang hẹn ${current}). Giờ mong muốn: ${formatVnDateTime(event.yeuCau.thoiGianMongMuon)}.`;
      break;
    }
    case DOCTOR_CANCELLED:
      text = `Lịch khám ${ma} lúc ${current} đã bị hủy.`;
      break;
    case DOCTOR_RESCHEDULED: {
      // Ngữ cảnh đọc theo lịch MỚI nên `ma` là mã mới
      if (event.doiLich === undefined)
        throw new Error(`thiếu doiLich khi ghi thông báo ${loai}`);
      const { maLichHenCu, thoiGianCu, thoiGianMoi } = event.doiLich;
      text = `Lịch khám ${toSingleLine(maLichHenCu, 20)} đã đổi giờ: ${formatVnDateTime(thoiGianCu)} → ${formatVnDateTime(thoiGianMoi)}. Mã lịch mới: ${ma}.`;
      break;
    }
  }
  return toSingleLine(text, NOTIFICATION_MAX_LENGTH);
}

export async function notifyStaff(
  em: EntityManager,
  event: AppointmentEvent,
  loai: StaffAppointmentNotificationEvent,
  context: NotificationContext,
): Promise<void> {
  const active = await em.query<unknown[]>(ACTIVE_ACCOUNT_SQL, [
    event.taiKhoanId,
  ]);
  if (active.length === 0) return;
  const common = {
    taiKhoanId: event.taiKhoanId,
    noiDung: buildStaffText(event, loai, context),
    loaiSuKien: loai,
    thoiDiemTao: toSecond(nowVN()),
  };
  // Yêu cầu đổi lịch gắn id YÊU CẦU (một lịch có thể có nhiều yêu cầu); hai loại của Bác sĩ gắn id lịch. Cả hai có UNIQUE chống ghi trùng.
  if (loai === REQUEST_NEW) {
    if (event.yeuCau === undefined)
      throw new Error(`thiếu yeuCau khi ghi thông báo ${loai}`);
    await insertYeuCauThongBao(em, {
      ...common,
      yeuCauId: event.yeuCau.yeuCauId,
    });
    return;
  }
  await insertThongBao(em, { ...common, lichHenId: event.lichHenId });
}

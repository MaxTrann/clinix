import { Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import { nowVN, toSecond } from '../../common/time/time.js';
import {
  BOOKING_NOTIFICATION_EVENTS,
  type BookingNotificationEvent,
} from '../appointments.constants.js';
import type {
  AppointmentEvent,
  AppointmentNotifier,
} from '../ports/appointment-notifier.port.js';
import {
  readNoShowFacts,
  readNotificationContext,
  type NotificationContext,
} from './notification-context.query.js';
import {
  buildNotificationText,
  type NotificationTextInput,
} from './notification-text.js';
import { BOOKING_MAIL_EVENTS } from './notifications.constants.js';
import { isRescheduleEvent, notifyReschedule } from './reschedule-notify.js';
import { isStaffEvent, notifyStaff } from './staff-notify.js';
import { insertEmailRow, insertThongBao } from './thong-bao-insert.query.js';

// Loại của booking CÓ thư (B15); `LichHenDaTiepDon` (notification B6) chỉ trong ứng dụng
const BOOKING_MAIL_LOAI: ReadonlySet<string> = new Set(
  Object.values(BOOKING_MAIL_EVENTS),
);

/**
 * `AppointmentNotifier` THẬT (task B15; PLAN booking 5.12; thay bản `Noop` của P2). Ghi MỘT dòng `thong_bao` cho tài khoản ĐẶT (`event.taiKhoanId` = `lich_hen.benh_nhan_id`, không phải người thân) và MỘT dòng
 * `email_thong_bao` `ChoGui` cho worker, bằng `em` CỦA NGƯỜI GỌI, nên cùng commit và cùng hoàn tác với lần đổi trạng thái (DL-27, HL-16, CG-02): lỗi ghi NỔI LÊN, không bị nuốt.
 *
 * Thứ tự khoá (PLAN 5.3): cả năm điểm gọi đã khoá lịch xong (tầng 6, hoặc `benh_nhan` rồi `lich_hen` ở `markNoShow`) TRƯỚC khi gọi `notify`; ở đây chỉ có các câu `SELECT` thường (không khoá) rồi hai câu `INSERT`, mà
 * `INSERT thong_bao` xin khoá S trên hàng cha `tai_khoan` và `lich_hen` (khoá ngoại; hàng `lich_hen` đã là X của chính giao dịch), `INSERT email_thong_bao` xin S trên hàng `thong_bao` vừa chèn của chính mình.
 * Không gọi mạng, không gửi thư trong giao dịch (việc của worker, sau commit).
 *
 * Sự kiện ghi lần hai cho cùng (lịch, tài khoản, loại) đụng UNIQUE của P7 ⇒ "đã có": không lỗi, không dòng email thứ hai (`insertThongBao`). Hết hạn giữ chỗ KHÔNG đi qua đây (Q6): `expire` không gọi `notify`.
 * Không log gì: mọi dữ liệu ở đây là dữ liệu cá nhân (H12).
 *
 * Sự kiện tiếp đón `LichHenDaTiepDon` (notification B6; PLAN notification 5.8, Q7): người nhận là BÁC SĨ phụ trách (người gọi truyền `lich_hen.bac_si_id` ở `taiKhoanId`), CHỈ ghi `thong_bao`, không dòng thư.
 *
 * Bốn sự kiện của đổi lịch và yêu cầu đổi lịch (reschedule B3; `RESCHEDULE_NOTIFICATION_EVENTS`) cũng đi qua cổng này nhưng ghi ở `reschedule-notify.ts` (thông báo của yêu cầu gắn `yeu_cau_…_id`, không gắn lịch).
 * Ba sự kiện gửi nhân sự (17/12/2026; `STAFF_APPOINTMENT_NOTIFICATION_EVENTS`) ghi ở `staff-notify.ts`, chỉ trong ứng dụng.
 */
@Injectable()
export class BookingNotifier implements AppointmentNotifier {
  async notify(em: EntityManager, event: AppointmentEvent): Promise<void> {
    const context = await readNotificationContext(em, event.lichHenId);
    if (context === null)
      throw new Error(
        `lịch hẹn ${event.lichHenId} không có khi ghi thông báo ${event.loaiSuKien}`,
      );
    const loai = event.loaiSuKien;
    if (isRescheduleEvent(loai)) {
      await notifyReschedule(em, event, loai, context);
      return;
    }
    if (isStaffEvent(loai)) {
      await notifyStaff(em, event, loai, context);
      return;
    }
    const now = toSecond(nowVN());
    const noiDung = buildNotificationText(
      await textInputOf(em, event, loai, context, now),
    );
    const inserted = await insertThongBao(em, {
      taiKhoanId: event.taiKhoanId,
      noiDung,
      loaiSuKien: event.loaiSuKien,
      lichHenId: event.lichHenId,
      thoiDiemTao: now,
    });
    if (inserted.kind === 'AlreadyExists') return;
    if (BOOKING_MAIL_LOAI.has(loai))
      await insertEmailRow(em, inserted.thongBaoId);
  }
}

// Số lần vắng mặt và ngưỡng đọc bằng `em` (đã thấy bản cộng của chính giao dịch): không cần thêm trường vào `AppointmentEvent` (TRACKING 3.37 B15-E)
async function textInputOf(
  em: EntityManager,
  event: AppointmentEvent,
  loai: BookingNotificationEvent,
  context: NotificationContext,
  now: Date,
): Promise<NotificationTextInput> {
  switch (loai) {
    case BOOKING_NOTIFICATION_EVENTS.CONFIRMED:
      return { loai, context };
    case BOOKING_NOTIFICATION_EVENTS.CANCELLED:
      return { loai, context, huy: event.huy };
    case BOOKING_NOTIFICATION_EVENTS.NO_SHOW:
    case BOOKING_NOTIFICATION_EVENTS.NO_SHOW_LOCK:
      return {
        loai,
        context,
        ...(await readNoShowFacts(em, event.taiKhoanId)),
      };
    case BOOKING_NOTIFICATION_EVENTS.CHECKED_IN:
      return { loai, context, tiepDonLuc: now };
  }
}

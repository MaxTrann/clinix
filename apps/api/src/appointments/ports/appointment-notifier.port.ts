import type { EntityManager } from 'typeorm';
import type {
  BookingNotificationEvent,
  RescheduleNotificationEvent,
  StaffAppointmentNotificationEvent,
} from '../appointments.constants.js';
import type { CancelReason } from '../cancel/cancel.types.js';
import { NoopPort } from './noop-warning.js';

// Cổng thông báo (PLAN booking 5.10 B, 5.12; Q29). Ghi `thong_bao` TRONG giao dịch đổi trạng thái (người gọi truyền `em`); gửi thư là việc của worker
// (notification/admin B9). Bản thật: B15.

/**
 * Sự kiện tối thiểu `[đề xuất]`: gửi cho tài khoản đặt (`lich_hen.benh_nhan_id`) theo 5.12; riêng tiếp đón gửi Bác sĩ phụ trách (xem `taiKhoanId`). B10 và B15 thêm trường TUỲ CHỌN khi cần (biến thể huỷ theo `reason`,
 * `hoanDuKien`) mà không phá bản Fake.
 */
export interface AppointmentEvent {
  loaiSuKien:
    | BookingNotificationEvent
    | RescheduleNotificationEvent
    | StaffAppointmentNotificationEvent;
  /**
   * Lịch hẹn mà thông báo nói về. Với `LichHenDaDoiLich` là lịch MỚI (ghi vào `thong_bao.lich_hen_id`). Với ba loại yêu cầu đổi lịch là lịch CŨ của yêu cầu: chỉ để đọc mã và giờ hiện tại,
   * KHÔNG ghi vào `thong_bao.lich_hen_id` (thông báo của yêu cầu gắn `yeuCau.yeuCauId`, reschedule B3, Q5).
   */
  lichHenId: string;
  /**
   * NGƯỜI NHẬN thông báo. Mọi sự kiện của luồng đặt lịch và đổi lịch: tài khoản ĐẶT (`lich_hen.benh_nhan_id`). Riêng `LichHenDaTiepDon` (notification B6, Q7): BÁC SĨ phụ trách
   * (`lich_hen.bac_si_id`, cũng là `tai_khoan_id` của bác sĩ). Sự kiện nhân sự (17/12/2026): Bác sĩ phụ trách, hoặc MỘT Lễ tân (người gọi gọi một lần cho mỗi người).
   */
  taiKhoanId: string;
  /**
   * Chỉ `LichHenDaXacNhan` (task B11, Q20, Q46): tổng tiền `payment` đã thu thật cho lịch, chuỗi decimal (H11), để thư dựng "Tổng giá, cọc, còn lại" mà KHÔNG đọc bảng của
   * `payment` (`confirmPaid` chạy TRƯỚC khi `payment` ghi `giao_dich_thanh_toan`, nên lúc `notify` chưa có dòng nào để đọc). Còn lại = `gia_snapshot` trừ số này.
   */
  daThu?: string;
  /**
   * Chỉ có ở `LichHenDaHuy` (B10; TRACKING 3.23 B10-F): lý do huỷ để B15 chọn một trong ba biến thể thư (Figma 676:2) và số hoàn mà lần huỷ này TÍNH RA (`null` khi chưa thu đồng nào).
   * Là số tính lúc huỷ, không phải số đã vào ví: thư hoàn tiền thực tế do `wallet` gửi (5.12).
   */
  huy?: {
    reason: CancelReason;
    hoanCoc: { tyLe: number; soTien: string } | null;
  };
  /**
   * Có ở `LichHenDaDoiLich` và `LichHenDaDoiLichGuiBacSi` (reschedule B3; PLAN reschedule 5.10): `via` là đường đổi (`TuDoi` Bệnh nhân tự đổi, `DoiHo` Lễ tân đổi hộ, kèm `lyDo` bắt buộc ở đường này, Q9). Giờ là thời điểm tuyệt đối,
   * chữ in ra theo giờ Việt Nam. Người nhận là tài khoản ĐẶT do người gọi truyền ở `taiKhoanId`.
   */
  doiLich?: {
    maLichHenCu: string;
    thoiGianCu: Date;
    thoiGianMoi: Date;
    via: 'TuDoi' | 'DoiHo';
    lyDo?: string;
  };
  /**
   * Có ở ba loại `YeuCauDoiLich…` của Bệnh nhân (reschedule B3) và ở `YeuCauDoiLichMoi` của Lễ tân. `ghiChu` là ghi chú xử lý của nhân sự (duyệt, từ chối; Q10: gửi nguyên văn cho bệnh nhân), `maLichHenMoi` và `thoiGianMoi` chỉ khi DUYỆT
   * (giờ mới có thể khác `thoiGianMongMuon` vì người duyệt được chọn khung giờ thay thế, Q7 (g)). KHÔNG mang `ly_do_yeu_cau` (lý do của bệnh nhân không vào thông báo hay thư).
   */
  yeuCau?: {
    yeuCauId: string;
    ghiChu?: string;
    maLichHenMoi?: string;
    thoiGianMongMuon: Date;
    thoiGianMoi?: Date;
  };
}

export interface AppointmentNotifier {
  notify(em: EntityManager, event: AppointmentEvent): Promise<void>;
}
export const APPOINTMENT_NOTIFIER = Symbol('APPOINTMENT_NOTIFIER');

export class NoopAppointmentNotifier
  extends NoopPort
  implements AppointmentNotifier
{
  protected readonly noopMessage =
    'AppointmentNotifier đang dùng bản Noop (chưa có thông báo thật, task B15): không ghi thông báo.';

  notify(): Promise<void> {
    this.warnOnce();
    return Promise.resolve();
  }
}

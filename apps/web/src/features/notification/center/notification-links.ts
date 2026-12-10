import type { VaiTro } from '../../auth';
import { ADMIN_APPROVALS_PATH, DOCTOR_PATHS } from '../../doctor';
import {
  PATIENT_APPOINTMENTS_PATH,
  adminAppointmentDetailPath,
  doctorAppointmentDetailPath,
  patientAppointmentDetailPath,
  receptionAppointmentDetailPath,
} from '../../../shared/routes/booking-paths';
import {
  ADMIN_UNPOSTED_TOPUPS_PATH,
  PATIENT_WALLET_PATH,
} from '../../../shared/routes/wallet-paths';
import {
  DOCTOR_CHAT_PATH,
  PATIENT_CHAT_PATH,
  RECEPTION_CHAT_PATH,
  chatConversationPath,
} from '../../../shared/routes/chat-paths';
import type { NotificationLink } from '../api/notification-types';

// Bảng (kiểu liên kết × vai trò) ⇒ đường dẫn của nút trong panel chi tiết (notification F2, PLAN 5.10; WTB-11). Đường dẫn lấy từ `shared/routes` và từ
// `features/doctor/index.ts` (nghỉ phép, Duyệt yêu cầu: hằng của module doctor), không viết cứng. Ô không có đích ⇒ `null` (không hiện nút).
// Trang đích tự xử lý 404 (lịch đã bị xoá hay không thuộc phạm vi).

type LinkTable = {
  [K in NotificationLink['kieu']]: Partial<
    Record<VaiTro, (link: Extract<NotificationLink, { kieu: K }>) => string>
  >;
};

const LINKS: LinkTable = {
  LichHen: {
    BenhNhan: (link) => patientAppointmentDetailPath(link.maLichHen),
    LeTan: (link) => receptionAppointmentDetailPath(link.maLichHen),
    BacSi: (link) => doctorAppointmentDetailPath(link.maLichHen),
    QuanTriVien: (link) => adminAppointmentDetailPath(link.maLichHen),
  },
  Vi: {
    BenhNhan: () => PATIENT_WALLET_PATH,
    // Quản trị viên chỉ tới đây từ `NapViCanXuLy` (xử lý ở tab "Nạp ví chưa cộng"). `HoanCocCanXuLy` gắn lịch hẹn nên API trả liên kết `LichHen`, không qua đây;
    // yêu cầu rút tiền không gửi thông báo cho Quản trị viên. Thêm loại thông báo ví mới cho Quản trị viên thì phải xem lại ô này
    QuanTriVien: () => ADMIN_UNPOSTED_TOPUPS_PATH,
  },
  NghiPhep: {
    BacSi: () => DOCTOR_PATHS.leave,
    QuanTriVien: () => ADMIN_APPROVALS_PATH,
  },
  // Quản trị viên: "trang chi nhánh" của PLAN 5.10 chưa có hằng đường dẫn chung `[cần điền]` (notification F3 chốt cùng khung Admin)
  ThayDoiChiNhanh: {
    BenhNhan: () => PATIENT_APPOINTMENTS_PATH,
  },
  // chat F1 (TBC-08, PLAN chat 5.10): trang Tin nhắn của vai trò, mở đúng hội thoại (`?hoiThoai=`). Quản trị viên không có trang Tin nhắn ⇒ không nút
  HoiThoai: {
    BenhNhan: (link) =>
      chatConversationPath(PATIENT_CHAT_PATH, link.hoiThoaiId),
    LeTan: (link) => chatConversationPath(RECEPTION_CHAT_PATH, link.hoiThoaiId),
    BacSi: (link) => chatConversationPath(DOCTOR_CHAT_PATH, link.hoiThoaiId),
  },
};

export function notificationLinkPath(
  link: NotificationLink | null,
  vaiTro: VaiTro,
): string | null {
  if (link === null) return null;
  const build = LINKS[link.kieu][vaiTro] as
    ((value: NotificationLink) => string) | undefined;
  return build ? build(link) : null;
}

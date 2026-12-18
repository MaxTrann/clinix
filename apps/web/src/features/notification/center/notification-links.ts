import type { VaiTro } from '../../auth';
import { ADMIN_APPROVALS_PATH, DOCTOR_PATHS } from '../../doctor';
import {
  PATIENT_APPOINTMENTS_PATH,
  adminAppointmentDetailPath,
  doctorAppointmentDetailPath,
  patientAppointmentDetailPath,
  receptionAppointmentDetailPath,
  receptionRescheduleRequestDetailPath,
} from '../../../shared/routes/booking-paths';
import { ADMIN_BRANCH_CHANGES_PATH } from '../../../shared/routes/clinic-info-paths';
import {
  ADMIN_UNPOSTED_TOPUPS_PATH,
  ADMIN_WITHDRAWALS_PATH,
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
// Trang đích tự xử lý 404 (lịch đã bị xoá hay không thuộc phạm vi). `loai` (mã sự kiện) chỉ dùng ở ô cùng kiểu liên kết mà hai loại thông báo đi hai nơi.

type LinkTable = {
  [K in NotificationLink['kieu']]: Partial<
    Record<
      VaiTro,
      (
        link: Extract<NotificationLink, { kieu: K }>,
        loai: string | undefined,
      ) => string
    >
  >;
};

const LINKS: LinkTable = {
  LichHen: {
    BenhNhan: (link) => patientAppointmentDetailPath(link.maLichHen),
    LeTan: (link) => receptionAppointmentDetailPath(link.maLichHen),
    BacSi: (link) => doctorAppointmentDetailPath(link.maLichHen),
    QuanTriVien: (link) => adminAppointmentDetailPath(link.maLichHen),
  },
  // Chỉ Lễ tân nhận thông báo yêu cầu đổi lịch mới; trang chi tiết tự báo khi yêu cầu đã được người khác xử lý
  YeuCauDoiLich: {
    LeTan: (link) => receptionRescheduleRequestDetailPath(link.yeuCauId),
  },
  LichLamViec: {
    BacSi: () => DOCTOR_PATHS.schedule,
  },
  Vi: {
    BenhNhan: () => PATIENT_WALLET_PATH,
    // Hai loại thông báo ví của Quản trị viên tới đây: `RutTienChoDuyet` (tab "Yêu cầu rút tiền") và `NapViCanXuLy` (tab "Nạp ví chưa cộng"). `HoanCocCanXuLy` gắn lịch hẹn nên API
    // trả liên kết `LichHen`, không qua đây. Thêm loại thông báo ví mới cho Quản trị viên thì phải xem lại ô này
    QuanTriVien: (_link, loai) =>
      loai === 'RutTienChoDuyet'
        ? ADMIN_WITHDRAWALS_PATH
        : ADMIN_UNPOSTED_TOPUPS_PATH,
  },
  NghiPhep: {
    BacSi: () => DOCTOR_PATHS.leave,
    QuanTriVien: () => ADMIN_APPROVALS_PATH,
  },
  // Quản trị viên: tab Chi nhánh của Thông tin phòng khám, nơi có khối yêu cầu thay đổi chi nhánh (sửa UI trước demo, 17/12/2026)
  ThayDoiChiNhanh: {
    BenhNhan: () => PATIENT_APPOINTMENTS_PATH,
    QuanTriVien: () => ADMIN_BRANCH_CHANGES_PATH,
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
  loai?: string,
): string | null {
  if (link === null) return null;
  const build = LINKS[link.kieu][vaiTro] as
    ((value: NotificationLink, code: string | undefined) => string) | undefined;
  return build ? build(link, loai) : null;
}

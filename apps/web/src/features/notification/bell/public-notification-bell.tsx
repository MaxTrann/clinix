import { useAuth } from '../../auth';
import { PATIENT_NOTIFICATIONS_PATH } from '../../../shared/routes/notification-paths';
import { BELL_TEXT } from '../center/notification-text';
import { useUnreadCount } from '../unread/use-unread-count';
import { NotificationBell } from './notification-bell';

// Chuông ở header công khai (trang chủ, tìm kiếm, đặt lịch) cho Bệnh nhân đã đăng nhập (Q10 đổi ngày 15/12/2026, Đại đồng ý).
// Router truyền component này vào `PublicLayout` qua prop, nên `features/search` không import `features/notification` (WTB-16).
// Vai trò khác (nhân viên đang xem trang công khai) và khách vãng lai: không có chuông, không thăm dò.

export function PublicNotificationBell() {
  const { user } = useAuth();
  if (user?.vaiTro !== 'BenhNhan') return null;
  // Tách component để chỉ thăm dò số chưa đọc khi đúng là Bệnh nhân (hook không gọi có điều kiện được)
  return <PatientPublicBell />;
}

function PatientPublicBell() {
  const { announce } = useUnreadCount();
  return (
    <>
      <NotificationBell
        to={PATIENT_NOTIFICATIONS_PATH}
        // Cao 40 px như nút "Mở menu" và nút đặt lịch của header công khai
        triggerClassName="relative flex size-10 shrink-0 items-center justify-center rounded-[0.625rem] text-gray-700 hover:bg-gray-50"
      />
      {/* Vùng đọc khi số chưa đọc tăng (WTB-03), như ở khung vai trò */}
      <p aria-live="polite" className="sr-only">
        {announce ? BELL_TEXT.announce : ''}
      </p>
    </>
  );
}

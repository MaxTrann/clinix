import { useLocation } from 'react-router';
import { appointmentBackState } from '../../../shared/routes/appointment-back';

// `state` cho liên kết từ trang Tổng quan (Bác sĩ, Lễ tân) tới chi tiết lịch hẹn: trang chi tiết có nút "Quay lại" về Tổng quan (góp ý khảo sát 18/12/2026, mở rộng góp ý của Trung). Kèm `search` của
// Tổng quan để giữ nguyên nếu sau này trang có query. Bảng đích nằm ở trang chi tiết của từng vai trò (`booking/appointments/<vai trò>/detail/detail-messages.ts`), không ở đây.
export function useOverviewBackState() {
  const { search } = useLocation();
  return appointmentBackState('TongQuan', search);
}

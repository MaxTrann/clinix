import type { PatientAppointmentListItem } from './api/patient-appointment-types';

// Luật chọn nút hay chữ cho một dòng danh sách "Lịch hẹn của tôi" (góp ý khảo sát 18/12/2026, G5 mục 3c). Cờ `daDanhGia` do API tính (mục 3b, chỉ ở danh sách): web CHỈ đọc, không tự suy từ chỗ nào khác.
//   HoanThanh và `daDanhGia === false` ⇒ nút "Đánh giá bác sĩ"; HoanThanh và `daDanhGia === true` ⇒ chữ nhỏ "Đã đánh giá" và sao vàng (KHÔNG phải nút);
//   mọi trường hợp khác (trạng thái khác; khoá vắng = chưa biết) ⇒ không thêm gì. Phần vẽ ở `appointment-rating-action.tsx` (bảng và thẻ dùng chung).
export type RatingAction = 'rate' | 'rated' | null;

export function ratingActionOf(
  appointment: Pick<PatientAppointmentListItem, 'trangThai' | 'daDanhGia'>,
): RatingAction {
  if (appointment.trangThai !== 'HoanThanh') return null;
  if (appointment.daDanhGia === false) return 'rate';
  if (appointment.daDanhGia === true) return 'rated';
  return null;
}

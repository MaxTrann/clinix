// Nhãn hiển thị dùng chung cho các trang Tổng quan (dashboard F4; PLAN MH13). Bản nhỏ RIÊNG của dashboard vì `features/` không import chéo:
//  - nhãn trạng thái lịch hẹn: cùng chữ với `APPOINTMENT_STATE_LABELS` của booking (MH13);
//  - nhãn quan hệ người thân: bản chép thứ năm của bảng 8 mã (`booking/api/booking-labels.ts`, `patient/relatives/relative-labels.ts`, …), quyết định của Trung
//    29/11/2026, ghi ở TECH_DEBT. Test `labels.test.ts` so TỪNG mã với bản của booking nên hai nơi không thể lệch mà test vẫn xanh.
// Dùng `Map` để mã lạ như "constructor" không trúng khoá của nguyên mẫu.

const APPOINTMENT_STATE_LABELS = new Map<string, string>([
  ['ChoThanhToan', 'Chờ thanh toán'],
  ['DaXacNhan', 'Đã xác nhận'],
  ['DaTiepDon', 'Đã tiếp đón'],
  ['HoanThanh', 'Hoàn thành'],
  ['DaHuy', 'Đã hủy'],
  ['VangMat', 'Vắng mặt'],
]);

/** Mã lạ: nhãn trung tính, không lộ mã thô (nếp booking). */
export const UNKNOWN_STATE_LABEL = 'Chưa xác định';

export function appointmentStateLabel(code: string): string {
  return APPOINTMENT_STATE_LABELS.get(code) ?? UNKNOWN_STATE_LABEL;
}

const RELATIONSHIPS = new Map<string, string>([
  ['Cha', 'Cha'],
  ['Me', 'Mẹ'],
  ['Vo', 'Vợ'],
  ['Chong', 'Chồng'],
  ['Con', 'Con'],
  ['AnhChiEm', 'Anh/Chị/Em'],
  ['OngBa', 'Ông/Bà'],
  ['Khac', 'Khác'],
]);

export const UNKNOWN_RELATIONSHIP_LABEL = 'Người thân';

/** Mã quan hệ của người khám; `BanThan` (khám cho chính người đặt) ⇒ `null` (không hiện quan hệ). Mã lạ ⇒ "Người thân". */
export function relationshipLabel(code: string): string | null {
  if (code === 'BanThan') return null;
  return RELATIONSHIPS.get(code) ?? UNKNOWN_RELATIONSHIP_LABEL;
}

/** Danh sách mã đã biết, để test so với bản của module khác. */
export const KNOWN_STATE_CODES = [...APPOINTMENT_STATE_LABELS.keys()];
export const KNOWN_RELATIONSHIP_CODES = [...RELATIONSHIPS.keys()];

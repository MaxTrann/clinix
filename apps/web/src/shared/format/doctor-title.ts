// Nhãn chức danh bác sĩ và hai cách ghép với họ tên. Bảng nằm ở `shared/` vì đặt lịch (`features/booking`) và Tổng quan Bệnh nhân (`features/dashboard`)
// cùng dùng mà `features/` không import chéo. Tra cứu, trợ lý AI, khám bệnh và quản trị vẫn giữ bảng riêng (TECH_DEBT 109, 152).

// Mã của ENUM `bac_si.chuc_danh` (7 giá trị). Dùng `Map` (không phải đối tượng thường) để mã lạ như "constructor" không trúng khoá của nguyên mẫu.
const DOCTOR_TITLES = new Map<string, string>([
  ['BS', 'BS'],
  ['BS_CKI', 'BS.CKI'],
  ['BS_CKII', 'BS.CKII'],
  ['ThS_BS', 'ThS.BS'],
  ['TS_BS', 'TS.BS'],
  ['PGS_TS_BS', 'PGS.TS.BS'],
  ['GS_TS_BS', 'GS.TS.BS'],
]);

/** Mã lạ (API thêm chức danh mới) hiện nguyên mã thay vì vỡ trang. */
export function doctorTitleLabel(code: string): string {
  return DOCTOR_TITLES.get(code) ?? code;
}

// "ThS.BS Nguyễn Minh Anh": KHÔNG chấm sau chức danh (TQ-03, Đại chốt: thẻ, bảng lịch hẹn và Tổng quan Bệnh nhân).
export function doctorNameWithTitle(chucDanh: string, hoTen: string): string {
  const label = doctorTitleLabel(chucDanh);
  return label === '' ? hoTen : `${label} ${hoTen}`;
}

// "ThS.BS. Nguyễn Minh Anh" nhưng "BS.CKII Trần Quốc Huy": chấm sau chức danh trừ số La Mã CKI, CKII (Figma Make, phiếu hẹn Bước 6).
// Mã lạ cũng chấm; chức danh rỗng thì chỉ còn họ tên (không để dấu chấm đứng đầu).
export function doctorNameWithDottedTitle(
  chucDanh: string,
  hoTen: string,
): string {
  const label = doctorTitleLabel(chucDanh);
  if (label === '') return hoTen;
  return /CKI{1,2}$/.test(label) ? `${label} ${hoTen}` : `${label}. ${hoTen}`;
}

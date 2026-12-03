// Nhãn của ENUM `bac_si.hoc_vi` ở trang Thông tin cá nhân của Bác sĩ. BẢN CHÉP của `DEGREE_LABELS` bên màn hồ sơ bác sĩ của
// Quản trị viên (features không import chéo); ca PW-102 khoá hai bảng bằng nhau. Dùng `Map` để mã lạ như "constructor" không
// trúng khoá của nguyên mẫu.
export const DOCTOR_DEGREES = new Map<string, string>([
  ['BS', 'Bác sĩ'],
  ['ThS', 'Thạc sĩ'],
  ['TS', 'Tiến sĩ'],
  ['PGS', 'Phó giáo sư'],
  ['GS', 'Giáo sư'],
]);

/** Mã lạ (API thêm học vị mới) hiện nguyên mã thay vì để trống. */
export function degreeLabel(code: string): string {
  return DOCTOR_DEGREES.get(code) ?? code;
}

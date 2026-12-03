// Nhãn hiển thị của luồng đặt lịch (booking F4; F5 dùng lại cho Bước 5). Bảng quan hệ là bản nhỏ riêng của booking vì `features/` không import chéo (cùng nội
// dung với `patient/relatives/relative-labels.ts`; TECH_DEBT dòng 109); bảng chức danh ở `shared/format/doctor-title.ts`, dùng chung với Tổng quan Bệnh nhân.
// Dùng `Map` (không phải đối tượng thường) để mã lạ như "constructor" không trúng khoá của nguyên mẫu.
import { doctorTitleLabel } from '../../../shared/format/doctor-title';

// Mã của ENUM `ho_so_nguoi_than.moi_quan_he` (8 giá trị, thứ tự của Q15) và nhãn. Mã lạ ⇒ "Người thân" [đề xuất] (không đoán, không lộ mã thô).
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

export function relationshipLabel(code: string): string {
  return RELATIONSHIPS.get(code) ?? UNKNOWN_RELATIONSHIP_LABEL;
}

export { doctorTitleLabel };

// "ThS.BS. Nguyễn Minh Anh" (Figma `449:2`): nhãn chức danh, dấu chấm, họ tên
export function doctorDisplayName(chucDanh: string, hoTen: string): string {
  return `${doctorTitleLabel(chucDanh)}. ${hoTen}`;
}

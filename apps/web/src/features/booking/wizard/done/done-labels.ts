import {
  UNKNOWN_RELATIONSHIP_LABEL,
  doctorTitleLabel,
  relationshipLabel,
} from '../../api/booking-labels';
import { DONE_TEXT } from './done-messages';

// Chữ ghép cho phiếu hẹn Bước 6 (booking UI6; Figma Make `BookingWizard.tsx:1388`, `:1309`). Hàm thuần; nhãn từng mã lấy từ `booking-labels.ts` (không sao chép bảng mã).

// Tên bác sĩ theo Make: chức danh rồi họ tên ("ThS.BS. Nguyễn Minh Anh", "BS. Lê Thảo Vy"), nhưng KHÔNG chấm sau số La Mã CKI, CKII ("BS.CKII Trần Quốc Huy").
// `doctorDisplayName` của booking chấm sau MỌI chức danh (ra "BS.CKII. Trần…", lệch Make; TECH_DEBT 152) nên phiếu này tự ghép bằng `doctorTitleLabel`.
// Mã lạ (API thêm chức danh mới) hiện nguyên mã rồi chấm như `doctorTitleLabel` quy định; chức danh rỗng thì chỉ còn họ tên (không để dấu chấm đứng đầu).
export function doctorFullName(chucDanh: string, hoTen: string): string {
  const label = doctorTitleLabel(chucDanh);
  if (label === '') return hoTen;
  return /CKI{1,2}$/.test(label) ? `${label} ${hoTen}` : `${label}. ${hoTen}`;
}

// Người khám "<tên> · <quan hệ>": bản thân ghi "Bản thân", người thân ghi nhãn của mã quan hệ (8 mã); mã lạ hay thiếu mã ⇒ "Người thân", không lộ mã thô.
export function examineeLine(person: {
  hoTen: string;
  laBanThan: boolean;
  moiQuanHe: string | null;
}): string {
  if (person.laBanThan) return `${person.hoTen} · ${DONE_TEXT.ownPerson}`;
  const relation =
    person.moiQuanHe === null
      ? UNKNOWN_RELATIONSHIP_LABEL
      : relationshipLabel(person.moiQuanHe);
  return `${person.hoTen} · ${relation}`;
}

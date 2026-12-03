import {
  UNKNOWN_RELATIONSHIP_LABEL,
  relationshipLabel,
} from '../../api/booking-labels';
import { DONE_TEXT } from './done-messages';

// Chữ ghép cho phiếu hẹn Bước 6 (booking UI6; Figma Make `BookingWizard.tsx:1388`, `:1309`). Hàm thuần; không sao chép bảng mã: chức danh ở
// `shared/format/doctor-title.ts`, quan hệ ở `booking-labels.ts`.

// Tên bác sĩ theo Make: chấm sau chức danh trừ số La Mã CKI, CKII (xem `shared/format/doctor-title.ts`). `doctorDisplayName` của booking chấm sau MỌI
// chức danh (ra "BS.CKII. Trần…", lệch Make; TECH_DEBT 152) nên phiếu này không dùng nó.
export { doctorNameWithDottedTitle as doctorFullName } from '../../../../shared/format/doctor-title';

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

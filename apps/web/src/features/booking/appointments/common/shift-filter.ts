import { COMMON_LIST_TEXT } from './list-text';
import type { SegmentedOption } from './segmented-control';

// Bộ lọc "Ca khám" của ba trang danh sách: chỉ có Sáng và Chiều (chi nhánh chỉ khai giờ hai buổi này; Đại chốt 11/12/2026). API vẫn nhận `CaToi` nhưng giao diện không bao giờ gửi:
// URL cũ mang `ca=CaToi` được đọc như không lọc ca, để người dùng không gặp danh sách rỗng mà không nút nào cho biết vì sao.
export type ShiftFilter = 'CaSang' | 'CaChieu';

export type ShiftChoice = ShiftFilter | 'all';

export const SHIFT_CHOICES: readonly SegmentedOption<ShiftChoice>[] = [
  { id: 'all', label: COMMON_LIST_TEXT.allDay },
  { id: 'CaSang', label: COMMON_LIST_TEXT.morning },
  { id: 'CaChieu', label: COMMON_LIST_TEXT.afternoon },
];

// Giá trị `ca` đọc từ URL (người dùng sửa được): chỉ nhận hai mã mà giao diện có nút
export function readShiftFilter(value: string | null): ShiftFilter | null {
  return value === 'CaSang' || value === 'CaChieu' ? value : null;
}

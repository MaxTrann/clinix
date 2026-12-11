import { presetRange } from '../common/date-presets';
import type { DateRange } from '../common/date-range';
import type { SegmentedOption } from '../common/segmented-control';

// Mốc "Thời gian khám" của trang Quản trị viên (Đại duyệt hình 11/12/2026). Mốc KHÔNG nằm trên URL và không có state riêng: bấm mốc chỉ đặt `Từ ngày`, `Đến ngày`; nút sáng được suy ngược
// từ hai ngày đó, nên tự gõ một khoảng khác thì không nút nào sáng và URL cũ vẫn đọc được. `Tất cả` là không giới hạn ngày.
export type AdminPeriod = 'all' | 'today' | 'week' | 'month';

export const ADMIN_PERIODS: readonly SegmentedOption<AdminPeriod>[] = [
  { id: 'all', label: 'Tất cả' },
  { id: 'today', label: 'Hôm nay' },
  { id: 'week', label: 'Tuần này' },
  { id: 'month', label: 'Tháng này' },
];

const EMPTY_RANGE: DateRange = { from: '', to: '' };

// `today`: ngày Việt Nam `YYYY-MM-DD` (`todayVn()`)
export function adminPeriodRange(
  period: AdminPeriod,
  today: string,
): DateRange {
  return period === 'all'
    ? EMPTY_RANGE
    : presetRange(period, today, EMPTY_RANGE);
}

// `null`: khoảng đang áp dụng không trùng mốc nào
export function adminPeriodOf(
  range: DateRange,
  today: string,
): AdminPeriod | null {
  const match = ADMIN_PERIODS.find((option) => {
    const expected = adminPeriodRange(option.id, today);
    return expected.from === range.from && expected.to === range.to;
  });
  return match?.id ?? null;
}

import { useCallback, useMemo, useState } from 'react';
import { todayVn } from '../../../shared/schedule/week';
import { slotWindow } from './slot-dates';

// Hình dạng chung của "ngày đang xem": `useSlotDate` (state) và `useUrlSlotDate` (URL) cùng trả đúng hình này
export interface SlotDate {
  today: string;
  // Dải 7 ngày `slotWindow(today)`
  dates: string[];
  date: string;
  setDate: (date: string) => void;
  resetToToday: () => void;
}

/**
 * Ngày đang xem của trang chi tiết bác sĩ (tab "Lịch khám") và bộ chọn đổi lịch: mặc định HÔM NAY theo giờ Việt Nam (Q18), tính MỘT lần khi trang gắn.
 * Ngày CHỈ nằm trong state của trang (không lên URL, không ghi storage; Đại duyệt 17/11/2026, vẫn đúng cho hai nơi này).
 * Ba trang DANH SÁCH bác sĩ không còn dùng hook này: Đại chốt 14/12/2026 (góp ý của người dùng thử, bấm Back từ trang bác sĩ phải về đúng ngày đã chọn)
 * đảo quyết định 17/11 cho riêng chúng, ngày nằm trên URL ở `doctors/use-url-slot-date.ts`.
 * `resetToToday` tính lại "hôm nay" (trang để mở qua nửa đêm) và dựng lại dải 7 ngày.
 */
export function useSlotDate(): SlotDate {
  const [today, setToday] = useState(() => todayVn());
  const [date, setDate] = useState(today);
  const dates = useMemo(() => slotWindow(today), [today]);
  const resetToToday = useCallback(() => {
    const now = todayVn();
    setToday(now);
    setDate(now);
  }, []);
  return { today, dates, date, setDate, resetToToday };
}

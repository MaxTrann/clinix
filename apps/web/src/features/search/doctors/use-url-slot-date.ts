import { useCallback, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { todayVn } from '../../../shared/schedule/week';
import { slotWindow } from '../slots/slot-dates';
import type { SlotDate } from '../slots/use-slot-date';
import { readDoctorDate, writeDoctorDate } from './doctor-query-state';

/**
 * Ngày đang xem của MỘT trong ba trang danh sách bác sĩ, nằm trên URL (`ngay=YYYY-MM-DD`; Đại chốt 14/12/2026, góp ý của người dùng thử, đảo quyết định
 * "ngày chỉ nằm trong state" của 17/11/2026) để bấm Back từ trang bác sĩ về đúng ngày đã chọn. Hình dạng trả về y hệt `useSlotDate`.
 * Mặc định là HÔM NAY theo giờ Việt Nam (tính một lần khi trang gắn); hôm nay không ghi lên URL. `ngay` chỉ có hiệu lực khi nằm trong dải 7 ngày
 * `slotWindow(today)`: sai dạng, đã qua hay quá xa (kể cả liên kết cũ mở hôm sau) thì về hôm nay. Đổi bằng `replace` nên không đẩy mục lịch sử; không ghi storage.
 * Trang chi tiết bác sĩ và bộ chọn đổi lịch vẫn dùng `useSlotDate` (chỉ state, không lên URL).
 */
export function useUrlSlotDate(): SlotDate {
  const [params, setParams] = useSearchParams();
  const [today, setToday] = useState(() => todayVn());
  const dates = useMemo(() => slotWindow(today), [today]);
  const requested = readDoctorDate(params);
  const date =
    requested !== null && dates.includes(requested) ? requested : today;

  // Không có gì đổi thì không điều hướng (không ghi lại cùng một URL)
  const write = useCallback(
    (value: string | null) => {
      const next = writeDoctorDate(params, value);
      if (next.toString() !== params.toString()) {
        setParams(next, { replace: true });
      }
    },
    [params, setParams],
  );
  const setDate = useCallback(
    (value: string) => write(value === today ? null : value),
    [write, today],
  );
  // Trang để mở qua nửa đêm: tính lại "hôm nay", dải 7 ngày dựng lại và bỏ `ngay` khỏi URL
  const resetToToday = useCallback(() => {
    setToday(todayVn());
    write(null);
  }, [write]);

  return { today, dates, date, setDate, resetToToday };
}

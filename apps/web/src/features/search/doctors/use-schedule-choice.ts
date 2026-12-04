import { useState } from 'react';
import { useSlotDate, type SlotDate } from '../slots/use-slot-date';

/**
 * Ngày đang xem và ô đang chọn của tab "Lịch khám" ở chi tiết bác sĩ (BS-01). Gọi ở TRANG nên đổi tab rồi quay lại vẫn giữ cả hai;
 * đổi ngày thì bỏ chọn, như Make. Chọn giờ chưa giữ chỗ: chỉ là state của trang, không lên URL, không ghi storage.
 * "Xem lịch hôm nay" không cần bỏ chọn: mã khung giờ của ngày cũ không có trong dữ liệu ngày mới nên thanh tự mất.
 */
export function useScheduleChoice() {
  const days = useSlotDate();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const slotDate: SlotDate = {
    ...days,
    setDate: (date) => {
      setSelectedId(null);
      days.setDate(date);
    },
  };
  return { slotDate, selectedId, select: setSelectedId };
}

export type ScheduleChoice = ReturnType<typeof useScheduleChoice>;

import { CalendarX } from 'lucide-react';
import { PICK_OTHER_DAY } from './slot-text';

// Ngày không có khung giờ nào để hiện (Figma 446:422). Kiểu theo B3-08 (Đại chốt 01/12/2026 theo ảnh dựng thử, lệch Figma có chủ ý): khối giữa cột cả ngang và dọc,
// nền gray-50 (BS-08, Đại chốt 03/12/2026: nhạt một bậc so với B3-08), biểu tượng 36 px, câu chính 15 px đậm vừa, câu phụ 13 px (viết bằng px vì gốc `html` là 15 px). Hai câu
// dùng gray-700 và gray-600. `data-slot-empty`: thẻ bác sĩ dựa vào đó để tô nền cả cột phải (`doctor-card.tsx`). Chọn câu chính: `slotDayNoticeTitle` ở `slot-text.ts`.
export function SlotDayNotice({ title }: { title: string }) {
  return (
    <div
      data-slot-empty=""
      className="flex flex-1 flex-col items-center justify-center gap-2 rounded-[15px] bg-gray-50 px-4 py-8 text-center"
    >
      <CalendarX className="size-[36px] text-gray-500" aria-hidden="true" />
      <p className="text-[15px] font-semibold text-gray-700">{title}</p>
      <p className="text-[13px] text-gray-600">{PICK_OTHER_DAY}</p>
    </div>
  );
}

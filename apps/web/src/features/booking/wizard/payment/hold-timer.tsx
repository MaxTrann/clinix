import { Clock } from 'lucide-react';
import { useId } from 'react';
import { formatHoldTime, holdLevel, type HoldLevel } from './hold-countdown';
import { PAYMENT_TEXT } from './payment-messages';

// Màu theo token (ADR 0004): nền `brand-soft` bình thường; từ 60 giây trở xuống nền `warning-soft` (chữ `warning` 4,85:1 trên nền đó). Màu chỉ là phụ: từ 60 giây có CHỮ "Sắp hết thời gian giữ chỗ"
// cạnh số (không chỉ màu). `ended` không vẽ ở đây (trang chuyển sang thông báo hết hạn); giữ khoá cho đủ kiểu.
const TONE: Record<HoldLevel, string> = {
  plenty: 'border-cyan-200 bg-brand-soft',
  within5: 'border-cyan-200 bg-brand-soft',
  within1: 'border-warning-line bg-warning-soft',
  ended: 'border-warning-line bg-warning-soft',
};

// Màu SỐ theo mốc (TT-03, Đại chốt 02/12/2026): xanh đậm của thương hiệu khi còn trên 60 giây; từ 60 giây đổi sang màu cảnh báo như nền thẻ (như trước, chỉ khác màu chữ gốc đen sang xanh).
const NUMBER_TONE: Record<HoldLevel, string> = {
  plenty: 'text-brand-strong',
  within5: 'text-brand-strong',
  within1: 'text-warning',
  ended: 'text-warning',
};

// Thẻ đồng hồ "Thời gian giữ chỗ còn lại" (booking F6; Figma `452:2`: "mm:ss" ở đầu cột trái). TT-03 (02/12/2026; Figma mã thiết kế dòng 155–176): biểu tượng đồng hồ cạnh nhãn, số `text-5xl`,
// câu giải thích hết giờ thì lịch tự hủy; CHƯA làm thanh thời gian (TT-04). `role="timer"` KHÔNG đọc từng giây (mặc định của `timer` là `aria-live="off"`); câu cho trình đọc màn hình
// ở mốc 5 phút, 1 phút, hết giờ do vùng `aria-live="polite"` ở `payment-panel.tsx`. `tabular-nums`: mọi chữ số cùng bề rộng nên ô không nhảy bề rộng khi số đổi (đo ở trình duyệt, T3).
export function HoldTimer({ remaining }: { remaining: number }) {
  const labelId = useId();
  const level = holdLevel(remaining);
  return (
    <section className={`rounded-2xl border p-5 text-center ${TONE[level]}`}>
      <p
        id={labelId}
        className="flex items-center justify-center gap-2 text-sm font-medium text-gray-700"
      >
        <Clock aria-hidden="true" className="size-4 shrink-0" />
        {PAYMENT_TEXT.timerLabel}
      </p>
      <p
        role="timer"
        aria-labelledby={labelId}
        className={`pt-1 text-5xl font-bold tabular-nums ${NUMBER_TONE[level]}`}
      >
        {formatHoldTime(remaining)}
      </p>
      {level === 'within1' && (
        <p className="pt-1 text-sm font-semibold text-warning">
          {PAYMENT_TEXT.hurry}
        </p>
      )}
      <p className="pt-3 text-sm text-gray-700">{PAYMENT_TEXT.timerNote}</p>
    </section>
  );
}

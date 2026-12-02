import type { LucideIcon } from 'lucide-react';

// Thẻ số dùng chung cho các trang Tổng quan (dashboard F1 dựng; F3 chuyển vào `common/` để Lễ tân, Bác sĩ, Bệnh nhân dùng lại, PLAN 5.19 (c); Figma `507:338` KpiCard): ô biểu tượng màu nhạt, nhãn nhỏ, số đậm, dòng giải thích. Là một mục `<li>` có tiêu đề để
// trình đọc màn hình đọc theo cặp "nhãn: số" (PLAN 5.11). Kích thước Figma (13,125; 11,25; 18,75 px) là bản thu 0,9375 lần nên dùng thang Tailwind gần nhất.
// Kiểu `emphasis` (Figma 477:2, thẻ số của Lễ tân; 01/12/2026): số to tô màu theo tông, nhãn nằm DƯỚI số. Thứ tự đọc vẫn "nhãn rồi số" (đổi chỗ bằng `order`, không đổi thứ tự DOM).

export type MetricTone =
  'blue' | 'cyan' | 'red' | 'indigo' | 'emerald' | 'orange';

// Lớp HẰNG (Tailwind chỉ sinh lớp viết nguyên văn trong mã, không ghép chuỗi)
const TONE_CLASS: Record<MetricTone, string> = {
  blue: 'bg-blue-50 text-blue-600',
  cyan: 'bg-cyan-50 text-cyan-600',
  red: 'bg-red-50 text-red-500',
  indigo: 'bg-indigo-50 text-indigo-500',
  emerald: 'bg-emerald-50 text-emerald-600',
  orange: 'bg-orange-50 text-orange-500',
};

// Màu số ở kiểu `emphasis`: bậc 700 để chữ số to vẫn đủ tương phản trên nền trắng
const TONE_VALUE_CLASS: Record<MetricTone, string> = {
  blue: 'text-blue-700',
  cyan: 'text-cyan-700',
  red: 'text-red-700',
  indigo: 'text-indigo-700',
  emerald: 'text-emerald-700',
  orange: 'text-orange-700',
};

export interface MetricCardProps {
  label: string;
  value: string;
  icon: LucideIcon;
  tone: MetricTone;
  /** Dòng giải thích mẫu số hay số khoản (R5) */
  note?: string;
  /** Dòng cảnh báo màu đỏ (khoản hoàn đang lỗi) */
  warning?: string;
  /** Số to tô màu theo tông, nhãn dưới số (Figma 477:2) */
  emphasis?: boolean;
  /** Lớp đặt chỗ trong lưới của trang (ví dụ `lg:col-span-5`) */
  className?: string;
}

export function MetricCard({
  label,
  value,
  icon: Icon,
  tone,
  note,
  warning,
  emphasis = false,
  className = '',
}: MetricCardProps) {
  if (emphasis)
    return (
      <li
        className={`flex items-start gap-3 rounded-[15px] border border-gray-100 bg-white p-4 shadow-sm ${className}`}
      >
        <span
          aria-hidden="true"
          className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${TONE_CLASS[tone]}`}
        >
          <Icon className="size-5" />
        </span>
        <div className="flex min-w-0 flex-col">
          <h3 className="order-2 text-xs font-normal text-gray-500">{label}</h3>
          <p
            className={`order-1 text-2xl leading-8 font-bold ${TONE_VALUE_CLASS[tone]}`}
          >
            {value}
          </p>
          {note && (
            <p className="order-3 mt-0.5 text-[11px] text-text-muted">{note}</p>
          )}
        </div>
      </li>
    );
  return (
    <li
      className={`flex items-start gap-3 rounded-2xl border border-gray-100 bg-white p-4 ${className}`}
    >
      <span
        aria-hidden="true"
        className={`mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-2xl ${TONE_CLASS[tone]}`}
      >
        <Icon className="size-5" />
      </span>
      <div className="min-w-0">
        <h3 className="text-xs font-normal text-gray-500">{label}</h3>
        <p className="mt-1 text-xl font-bold text-text-primary">{value}</p>
        {note && <p className="mt-1 text-xs text-text-muted">{note}</p>}
        {warning && (
          <p className="mt-1 text-xs font-medium text-danger">{warning}</p>
        )}
      </div>
    </li>
  );
}

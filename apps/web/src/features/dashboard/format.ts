import {
  formatDate,
  formatWeekdayDate,
  isoWeekday,
} from '../../shared/schedule/week';

// Định dạng hiển thị của dashboard (dashboard F1). Chỉ ĐỊNH DẠNG số máy chủ trả, không tính lại (T5).

const WEEKDAY_NAMES = [
  'Thứ Hai',
  'Thứ Ba',
  'Thứ Tư',
  'Thứ Năm',
  'Thứ Sáu',
  'Thứ Bảy',
  'Chủ Nhật',
];

/** 33.3 ⇒ "33,3%"; 100 ⇒ "100,0%"; `null` ⇒ "—" (mẫu số 0). Dấu phẩy thập phân theo tiếng Việt (Figma ghi "0.0%" là chữ mẫu). */
export function formatPercent(value: number | null): string {
  if (value === null) return '—';
  return `${value.toLocaleString('vi-VN', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })}%`;
}

/** Số đếm có dấu chấm ngăn nghìn: 12500 ⇒ "12.500". */
export function formatCount(value: number): string {
  return value.toLocaleString('vi-VN');
}

/** "2026-10-18" ⇒ "Chủ Nhật, 18 tháng 10, 2026" (dòng dưới tiêu đề, Figma `507:307`). */
export function formatLongDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('-');
  const weekday = WEEKDAY_NAMES[isoWeekday(isoDate) - 1] ?? '';
  return `${weekday}, ${Number(day)} tháng ${Number(month)}, ${year}`;
}

/** "12/10/2026 – 18/10/2026" (Figma `507:334`). */
export function formatRange(tuNgay: string, denNgay: string): string {
  return `${formatDate(tuNgay)} – ${formatDate(denNgay)}`;
}

// `hourCycle: 'h23'` (không dùng `hour12: false`: một số bản ICU ra "24:30" lúc nửa đêm). Giờ Việt Nam cố định, không theo múi giờ máy.
const VN_PARTS = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Ho_Chi_Minh',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** Tách mốc ISO thành ngày, tháng, năm, giờ, phút theo giờ Việt Nam. Nơi gọi kiểm chuỗi là ngày giờ hợp lệ trước (`Intl` ném lỗi với ngày sai). */
function vnParts(iso: string): Record<string, string> {
  const parts: Record<string, string> = {};
  for (const part of VN_PARTS.formatToParts(new Date(iso))) {
    parts[part.type] = part.value;
  }
  return parts;
}

/** Mốc ISO 8601 UTC của API ⇒ "08:30" theo giờ Việt Nam. */
export function formatVnTime(iso: string): string {
  const { hour, minute } = vnParts(iso);
  return `${hour}:${minute}`;
}

/** ⇒ "04/12/2026 08:30" theo giờ Việt Nam (dashboard F5, lịch sắp tới). */
export function formatVnDateTime(iso: string): string {
  const { day, month, year, hour, minute } = vnParts(iso);
  return `${day}/${month}/${year} ${hour}:${minute}`;
}

/** ⇒ "08:30 04/12" theo giờ Việt Nam (dashboard F5, hạn thanh toán; không năm). */
export function formatVnTimeDayMonth(iso: string): string {
  const { day, month, hour, minute } = vnParts(iso);
  return `${hour}:${minute} ${day}/${month}`;
}

/** ⇒ "Thứ 7, 05/12/2026" theo giờ Việt Nam (dashboard F5, thẻ lịch sắp tới theo Figma 408:2). */
export function formatVnWeekdayDate(iso: string): string {
  const { day, month, year } = vnParts(iso);
  return formatWeekdayDate(`${year}-${month}-${day}`);
}

/** ⇒ "05/12/2026" theo giờ Việt Nam. */
export function formatVnDate(iso: string): string {
  const { day, month, year } = vnParts(iso);
  return `${day}/${month}/${year}`;
}

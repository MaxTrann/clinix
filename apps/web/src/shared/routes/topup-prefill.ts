// Số tiền còn thiếu đi cùng liên kết "Nạp tiền vào ví" sang trang ví để ô "Số tiền nạp" được điền sẵn (góp ý khảo sát 18/12/2026, G2 nhẹ). Hai nơi gửi (hộp "Ví còn thiếu" ở Bước 5 của đặt lịch, trang thanh toán cọc)
// và một nơi nhận (trang ví) nằm ở ba module khác nhau (booking, payment, wallet), nên cách dựng và đọc nằm ở `shared/` như `appointment-back.ts`; file này KHÔNG import module nào.
//  - Chỉ ở `location.state` của liên kết (lịch sử trình duyệt của tab này): KHÔNG URL, `localStorage`, `sessionStorage`, console (WVI-06). Còn sau khi tải lại trang hay bấm Back trong cùng tab; mất khi đóng tab.
//    Số này là số máy chủ đã hiện trên màn hình lúc bấm, nên lộ thêm chỉ là suy ra được số dư; mức độ nhẹ.
//  - `state` đi qua lịch sử nên không tin: đọc NGHIÊM. Đúng MỘT khoá `soTienThieu`, giá trị là chuỗi decimal không âm của máy chủ (`^\d+(\.\d+)?$`); sai bất cứ điều gì ⇒ không điền gì.
//  - Chỉ trả PHẦN NGUYÊN đồng (cắt phần lẻ, không làm tròn; dữ liệu thật là đồng nguyên). So với hạn mức nạp là việc của `prefillAmount` (`payment/topup/topup-form.ts`), không phải của file này.

const KEY = 'soTienThieu';
const DECIMAL = /^\d+(\.\d+)?$/;

/** `state` cho `<Link state={...}>` tới trang ví; `shortfall` là chuỗi máy chủ trả. Chuỗi sai dạng hay vắng ⇒ `undefined` (liên kết như cũ, không đính state). */
export function topupPrefillState(
  shortfall: string | null | undefined,
): { soTienThieu: string } | undefined {
  return typeof shortfall === 'string' && DECIMAL.test(shortfall)
    ? { [KEY]: shortfall }
    : undefined;
}

/** Đọc NGHIÊM `location.state` bất kỳ: phần nguyên đồng của số còn thiếu (chuỗi chữ số, có thể "0"), hoặc `null` nếu state không đúng dạng. */
export function readTopupPrefill(state: unknown): string | null {
  if (typeof state !== 'object' || state === null || Array.isArray(state))
    return null;
  const keys = Object.keys(state);
  if (keys.length !== 1 || keys[0] !== KEY) return null;
  const value = (state as Record<string, unknown>)[KEY];
  if (typeof value !== 'string' || !DECIMAL.test(value)) return null;
  return value.split('.')[0] ?? null;
}

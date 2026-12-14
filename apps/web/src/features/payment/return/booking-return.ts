import {
  bookingConfirmPath,
  type BookingChoice,
} from '../../../shared/routes/booking-paths';

// Nhớ "nơi quay lại đặt lịch" qua lần nạp ví (Đại chọn "cách Figma, chỉnh cho app thật" 13/12/2026; Đại duyệt 14/12/2026 cho quay THẲNG Bước 5, nhớ cả hồ sơ người khám và lý do khám).
// Vì sao phải nhớ ở trình duyệt: nạp qua VNPay là chuyển nguyên trang (bộ nhớ của trang mất), còn địa chỉ VNPay quay về là cấu hình CỐ ĐỊNH của máy chủ nên không mang được tham số.
// Chỉ-web thì chỉ còn `sessionStorage`. Đây là NGOẠI LỆ CÓ CHỦ Ý với nếp "không nhớ ở trình duyệt" (`resume/held-appointment-api.ts`, `booking-draft-context.ts`; WVI-06, WZ-09, BB-05). Giữ HẸP:
//  - CHỈ ghi khi người dùng bấm "Nạp tiền vào ví" ở Bước 5 (`booking/wizard/confirm/shortfall-notice.tsx`); không ghi ở bước nào khác (ca XNS-08: mở Bước 5 mà không bấm thì kho trống).
//  - Lưu: `khungGioId`, `nhomId`, `dichVuId`, `hoSoNguoiThanId` (hoặc null = bản thân), `lyDoKham` (hoặc null) và `luuLuc` (mốc giờ); thêm `chuSoHuu` (nhãn so sánh, xem dưới). KHÔNG lưu tên, SĐT, số dư, mã lịch, địa chỉ đầy đủ.
//    `lyDoKham` là thông tin sức khoẻ: nó chỉ nằm ở kho từ lúc bấm "Nạp tiền vào ví" đến lúc Bước 5 khôi phục xong (khôi phục là XOÁ NGAY, `booking/wizard/use-restored-draft.ts`), tối đa 30 phút.
//  - Một khoá duy nhất; hết hạn sau 30 phút [đề xuất]; xoá khi Bước 5 khôi phục xong, khi người dùng khác tài khoản đọc, khi dữ liệu hỏng hay hết hạn, và khi tạo lịch hẹn thành công.
//  - Khi đọc, kho coi là DỮ LIỆU KHÔNG TIN ĐƯỢC (người dùng sửa tay được): kiểm JSON, kiểm từng id, kiểm hạn; sai là xoá và coi như không có. Địa chỉ luôn DỰNG LẠI bằng `bookingConfirmPath`
//    từ id đã kiểm, không bao giờ dùng chuỗi đọc từ kho làm địa chỉ (chống sửa tay thành `//evil.com`). Chữ `lyDoKham` do BOOKING kiểm lại bằng luật của Bước 4 trước khi dùng (payment không import booking).
// `chuSoHuu` là NHÃN SO SÁNH "cùng hay khác tài khoản", KHÔNG phải xác thực: web không biết id tài khoản (`/auth/me` chỉ trả vaiTro, hoTen, daXacMinhEmail), nên nhãn là dấu băm FNV-1a 32 bit của `hoTen`
// đã chuẩn hoá NFC (không lưu tên nguyên văn cạnh lý do khám). Băm không đảo ngược được nhưng RẤT yếu về mật mã (đoán tên rồi băm thử được); nó chỉ để chặn nhầm tài khoản chứ không chống kẻ tấn công.
// GIỚI HẠN đã nêu với Đại: hai tài khoản TRÙNG họ tên dùng nối tiếp trong CÙNG MỘT TAB trong 30 phút vẫn khôi phục được chữ lý do khám của nhau (hồ sơ người thân thì API chặn ở bước `checks`).
// Siết chặt: PR riêng thêm `taiKhoanId` vào `/auth/me` (API + `features/auth`) rồi đổi đúng hàm `ownerLabel` dưới đây.
// Đăng xuất không xoá khoá này (xoá được thì phải sửa `features/auth`, ngoài phạm vi): chỉ dựa vào hạn 30 phút và nhãn tài khoản.
export const BOOKING_RETURN_KEY = 'clinix.quayLaiDatLich';
export const BOOKING_RETURN_MAX_AGE_MS = 30 * 60 * 1000;

// Cùng luật với `TXN_REF` và id khung giờ: số nguyên dương dạng chuỗi, không số 0 đứng đầu, tối đa 19 chữ số
const ID_PATTERN = /^[1-9]\d{0,18}$/;
const isId = (value: unknown): value is string =>
  typeof value === 'string' && ID_PATTERN.test(value);

// FNV-1a 32 bit trên các đơn vị UTF-16 của chuỗi, ra 8 chữ số hex. Đồng bộ, không phụ thuộc gì; chỉ làm nhãn so sánh (xem chú thích đầu file)
function fnv1a(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

// Nhãn của tài khoản đang đăng nhập (từ `hoTen`); null khi chưa biết tên (không có nhãn thì không ghi và không khôi phục)
export function ownerLabel(hoTen: string | null | undefined): string | null {
  if (typeof hoTen !== 'string') return null;
  const name = hoTen.normalize('NFC');
  return name === '' ? null : fnv1a(name);
}

export interface BookingReturnInput {
  khungGioId: string;
  choice: BookingChoice | null;
  // null = bản thân
  hoSoNguoiThanId: string | null;
  // Chuỗi đã chuẩn hoá của Bước 4, hoặc null = không nhập (KHÔNG bao giờ '')
  lyDoKham: string | null;
  // `hoTen` của tài khoản đang đăng nhập
  hoTen: string | null | undefined;
}

// Thứ đã kiểm CẤU TRÚC khi đọc từ kho (id đúng dạng, còn hạn); chữ `lyDoKham` chưa được kiểm luật: nơi dùng (booking) kiểm
export interface SavedBookingReturn {
  khungGioId: string;
  nhomId: string | null;
  dichVuId: string | null;
  hoSoNguoiThanId: string | null;
  lyDoKham: string | null;
  chuSoHuu: string;
}

// Kho bị chặn hay đầy (chế độ riêng tư, quota) chỉ làm mất đường quay lại, không được làm hỏng luồng nạp ví: mọi lệnh đọc, ghi, xoá đều bọc `try`
export function rememberBookingReturn(
  input: BookingReturnInput,
  nowMs: number = Date.now(),
): void {
  const { khungGioId, choice, hoSoNguoiThanId, lyDoKham, hoTen } = input;
  const chuSoHuu = ownerLabel(hoTen);
  if (chuSoHuu === null) return;
  const ids = choice
    ? [khungGioId, choice.groupId, choice.serviceId]
    : [khungGioId];
  if (!ids.every(isId)) return;
  if (hoSoNguoiThanId !== null && !isId(hoSoNguoiThanId)) return;
  if (lyDoKham !== null && (typeof lyDoKham !== 'string' || lyDoKham === ''))
    return;
  try {
    window.sessionStorage.setItem(
      BOOKING_RETURN_KEY,
      JSON.stringify({
        khungGioId,
        nhomId: choice?.groupId ?? null,
        dichVuId: choice?.serviceId ?? null,
        hoSoNguoiThanId,
        lyDoKham,
        chuSoHuu,
        luuLuc: nowMs,
      }),
    );
  } catch {
    // Không ghi được thì thôi: trang Ví chỉ không có dải quay lại
  }
}

export function clearBookingReturn(): void {
  try {
    window.sessionStorage.removeItem(BOOKING_RETURN_KEY);
  } catch {
    // Kho bị chặn thì cũng không có gì để xoá
  }
}

// Kiểm cấu trúc và hạn của chuỗi đọc từ kho. `nhomId` và `dichVuId` phải cùng có hoặc cùng `null` (lối vào không qua Bước 3 thì không có lựa chọn)
function parseSaved(raw: string, nowMs: number): SavedBookingReturn | null {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof value !== 'object' || value === null || Array.isArray(value))
    return null;
  const {
    khungGioId,
    nhomId,
    dichVuId,
    hoSoNguoiThanId,
    lyDoKham,
    chuSoHuu,
    luuLuc,
  } = value as Record<string, unknown>;
  if (!isId(khungGioId)) return null;
  if (typeof luuLuc !== 'number' || !Number.isFinite(luuLuc)) return null;
  const age = nowMs - luuLuc;
  if (age < 0 || age > BOOKING_RETURN_MAX_AGE_MS) return null;
  const bothNull = nhomId === null && dichVuId === null;
  if (!bothNull && !(isId(nhomId) && isId(dichVuId))) return null;
  if (hoSoNguoiThanId !== null && !isId(hoSoNguoiThanId)) return null;
  if (lyDoKham !== null && (typeof lyDoKham !== 'string' || lyDoKham === ''))
    return null;
  if (typeof chuSoHuu !== 'string' || chuSoHuu === '') return null;
  return {
    khungGioId,
    nhomId: bothNull ? null : (nhomId as string),
    dichVuId: bothNull ? null : (dichVuId as string),
    hoSoNguoiThanId,
    lyDoKham,
    chuSoHuu,
  };
}

// Kết quả ĐỌC thuần (không xoá, không ghi): để Bước 5 đọc ngay lúc render rồi tự quyết xoá trong effect. `none` = không có khoá; `invalid` = có mà sai hay hết hạn
export type BookingReturnRead =
  | { status: 'none' }
  | { status: 'invalid' }
  | { status: 'ok'; saved: SavedBookingReturn };

export function readBookingReturn(
  nowMs: number = Date.now(),
): BookingReturnRead {
  let raw: string | null;
  try {
    raw = window.sessionStorage.getItem(BOOKING_RETURN_KEY);
  } catch {
    return { status: 'none' };
  }
  if (raw === null) return { status: 'none' };
  const saved = parseSaved(raw, nowMs);
  return saved === null ? { status: 'invalid' } : { status: 'ok', saved };
}

// Cùng tài khoản? Gọi ở MỌI nơi so sánh để luật nằm một chỗ; không biết tên (null) thì coi là khác
export function isSameOwner(
  saved: SavedBookingReturn,
  hoTen: string | null | undefined,
): boolean {
  const label = ownerLabel(hoTen);
  return label !== null && label === saved.chuSoHuu;
}

// Đường dẫn BƯỚC 5 cho dải ở trang Ví và nút ở trang kết quả nạp; null nếu không có, sai, hết hạn hay của tài khoản khác (hai trường hợp sau và dữ liệu sai thì XOÁ khoá).
// Bước 5 tự khôi phục bản nháp từ kho; không khôi phục được thì nó đưa về Bước 4 của đúng khung giờ (giữ nhóm và dịch vụ trên đường dẫn).
export function readBookingReturnPath(
  hoTen: string | null | undefined,
  nowMs: number = Date.now(),
): string | null {
  const read = readBookingReturn(nowMs);
  if (read.status === 'none') return null;
  if (read.status === 'invalid' || !isSameOwner(read.saved, hoTen)) {
    clearBookingReturn();
    return null;
  }
  const { khungGioId, nhomId, dichVuId } = read.saved;
  return bookingConfirmPath(
    khungGioId,
    nhomId !== null && dichVuId !== null
      ? { groupId: nhomId, serviceId: dichVuId }
      : null,
  );
}

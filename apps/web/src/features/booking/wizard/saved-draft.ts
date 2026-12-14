import { isSameOwner, readBookingReturn } from '../../payment';
import type { BookingDraft } from './booking-draft-context';
import { checkVisitReason } from './info/visit-reason-rules';

// Khôi phục bản nháp của Bước 4 từ chỗ nhớ "quay lại đặt lịch" (Đại duyệt 14/12/2026; hàm thuần, KHÔNG xoá, KHÔNG ghi: `use-restored-draft.ts` lo xoá). Nơi ghi là `payment/return/booking-return.ts`
// (bấm "Nạp tiền vào ví" ở Bước 5), nơi đọc kiểm cấu trúc và hạn; ở đây kiểm thêm những thứ chỉ booking biết, theo ĐÚNG bốn điều kiện, thiếu một là KHÔNG khôi phục:
//  1. khoá hợp lệ và còn hạn (do `readBookingReturn`);
//  2. `khungGioId` trong kho TRÙNG khung giờ trên URL của Bước 5 (kho của khung giờ khác không được đổ vào đây);
//  3. cùng tài khoản đang đăng nhập (`isSameOwner`: so `taiKhoanId` của `/auth/me`; nhãn so sánh phía trình duyệt, KHÔNG phải xác thực, xem `booking-return.ts`);
//  4. `lyDoKham` là `null` hoặc đúng thứ Bước 4 lưu: đã chuẩn hoá, 1 đến 500 điểm mã, không ký tự điều khiển (`checkVisitReason`; nếu chuẩn hoá lại mà ra chữ khác thì chuỗi bị sửa tay, bỏ).
// `hoSoNguoiThanId` đã được kiểm dạng id khi đọc. Hồ sơ đó còn thuộc tài khoản này hay không thì API kiểm ở `POST /booking/checks` của Bước 5 (quyền kiểm ở backend), web chỉ chuyển id.
export type SavedDraftLookup =
  // Không có khoá: không làm gì, KHÔNG chạm kho (ca XNS-08)
  | { kind: 'none' }
  // Có khoá nhưng không dùng được (sai, hết hạn, khác khung giờ, khác tài khoản, lý do hỏng): người gọi xoá khoá rồi rơi về Bước 4 như khi thiếu bản nháp
  | { kind: 'rejected' }
  | { kind: 'restored'; draft: BookingDraft };

export const NO_SAVED_DRAFT: SavedDraftLookup = { kind: 'none' };

export function lookupSavedDraft(
  khungGioId: string,
  taiKhoanId: string | null | undefined,
  nowMs: number = Date.now(),
): SavedDraftLookup {
  const read = readBookingReturn(nowMs);
  if (read.status === 'none') return NO_SAVED_DRAFT;
  if (read.status === 'invalid') return { kind: 'rejected' };
  const { saved } = read;
  if (saved.khungGioId !== khungGioId) return { kind: 'rejected' };
  if (!isSameOwner(saved, taiKhoanId)) return { kind: 'rejected' };
  if (saved.lyDoKham !== null) {
    const check = checkVisitReason(saved.lyDoKham);
    if (!check.ok || check.value !== saved.lyDoKham) {
      return { kind: 'rejected' };
    }
  }
  return {
    kind: 'restored',
    draft: {
      khungGioId,
      hoSoNguoiThanId: saved.hoSoNguoiThanId,
      lyDoKham: saved.lyDoKham,
    },
  };
}

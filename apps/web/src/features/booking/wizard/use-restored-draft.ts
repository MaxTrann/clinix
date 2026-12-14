import { useEffect, useMemo } from 'react';
import { useAuth } from '../../auth';
import { clearBookingReturn } from '../../payment';
import { useBookingDraft, type BookingDraft } from './booking-draft-context';
import { NO_SAVED_DRAFT, lookupSavedDraft } from './saved-draft';

// Bản nháp mà Bước 5 dùng (Đại duyệt 14/12/2026). Có bản nháp đúng khung giờ trong bộ nhớ thì dùng nó và KHÔNG chạm kho. Thiếu hay lệch khung giờ (như khi VNPay chuyển nguyên trang rồi quay về) thì
// thử khôi phục từ chỗ nhớ của nút "Nạp tiền vào ví" (`saved-draft.ts` nêu các điều kiện):
//  - Đọc KHI RENDER bằng hàm thuần (`useMemo`), nên khôi phục được thì Bước 5 hiện luôn, không nháy sang Bước 4; không khôi phục được thì trả bản nháp cũ (null hoặc lệch) và `BookingConfirmPage` đưa về Bước 4.
//  - XOÁ khoá trong effect, ngay khi đã dùng (đúng) hoặc đã loại (sai/hết hạn/khác khung giờ/khác tài khoản): kho chỉ phục vụ MỘT lần, lý do khám nằm ở kho từ lúc bấm nạp tới lúc quay lại Bước 5.
//    Effect chạy hai lần ở StrictMode cũng vô hại (đặt lại cùng bản nháp, xoá khoá đã xoá).
//  - Kho TRỐNG thì không gọi gì cả (không `removeItem`, ca XNS-08).
export function useRestoredDraft(
  khungGioId: string | null,
): BookingDraft | null {
  const { draft, setDraft } = useBookingDraft();
  const taiKhoanId = useAuth().user?.taiKhoanId;
  const needed =
    khungGioId !== null && (draft === null || draft.khungGioId !== khungGioId);
  const found = useMemo(
    () =>
      khungGioId !== null && needed
        ? lookupSavedDraft(khungGioId, taiKhoanId)
        : NO_SAVED_DRAFT,
    [khungGioId, needed, taiKhoanId],
  );
  useEffect(() => {
    if (found.kind === 'none') return;
    if (found.kind === 'restored') setDraft(found.draft);
    clearBookingReturn();
  }, [found, setDraft]);
  return found.kind === 'restored' ? found.draft : draft;
}

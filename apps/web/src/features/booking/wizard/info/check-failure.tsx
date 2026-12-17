import { ListFailure } from '../../appointments/common/list-failure';
import { isOwnSlotError, knownBookingError } from '../../api/booking-errors';
import { blockerOfError } from '../blocker';
import {
  BLOCKER_LINK_CLASS,
  BookingBlockerNotice,
} from '../booking-blocker-notice';

// Thông báo khi `POST /booking/checks` lỗi (Bước 4; F5 dùng lại cho Bước 5): chọn câu theo `maLoi` ở bảng chung `knownBookingError` (A2, A3, A6, ngừng hồ sơ, A4), KHÔNG
// theo mã HTTP. Bốn nhóm lỗi chặn có tiêu đề và nút (lỗi của KHUNG GIỜ: nút chọn lại, đổi hồ sơ không cứu được); lỗi đáng thử lại có `Thử lại`. Lỗi không có trong bảng
// (mạng, quá giờ, 5xx, thân lạ, mã lạ, phiên hết hạn) dùng câu chung của `ListFailure` (kèm `Thử lại`, trừ phiên hết hạn và không đủ quyền).
export function CheckFailure({
  error,
  onRetry,
  main,
}: {
  error: unknown;
  onRetry: () => void;
  // Bước 5: cả bước phụ thuộc kết quả kiểm tra; ở Bước 4 đây là thẻ phụ bên cạnh biểu mẫu nên không truyền
  main?: boolean;
}) {
  const known = knownBookingError(error);
  if (known === undefined) {
    return <ListFailure main={main} error={error} onRetry={onRetry} />;
  }
  const blocker = blockerOfError(error);
  return (
    <BookingBlockerNotice
      blocker={blocker}
      title={known.title}
      message={known.message}
      ownSlot={isOwnSlotError(error)}
      inCard={!main}
    >
      {known.retryable && (
        <button
          type="button"
          className={
            blocker ? BLOCKER_LINK_CLASS : 'mt-2 block font-medium underline'
          }
          onClick={onRetry}
        >
          Thử lại
        </button>
      )}
    </BookingBlockerNotice>
  );
}

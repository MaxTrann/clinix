import { RequestAbortedError } from '../../../shared/api/errors';
import { isSystemFailure } from '../../../shared/ui/error-variant';
import { PageLoadError } from '../../../shared/ui/page-load-error';
import { describeLoadFailure } from './account-errors';

// Lỗi khi TẢI danh sách hay chi tiết: 403 và 404 có câu riêng (PLAN 5.9), còn lại là câu chung (mạng, hết hạn chờ). Luôn có "Thử lại".
// Cùng kiểu dáng với `ErrorState` dùng chung; không dùng thẳng vì thành phần đó không phân biệt mã lỗi.

export function AccountLoadError({
  error,
  onRetry,
  main,
}: {
  error: unknown;
  onRetry: () => void;
  // Đây là danh sách chính của trang: lỗi hệ thống hay kết nối ra màn lỗi lớn (ngăn chi tiết và dữ liệu cho form thì không truyền)
  main?: boolean;
}) {
  // Nơi gọi tự huỷ thì không có gì để báo cho người dùng
  if (error instanceof RequestAbortedError) return null;
  if (main && isSystemFailure(error))
    return <PageLoadError error={error} onRetry={onRetry} />;
  return (
    <div
      role="alert"
      className="my-2 rounded-xl border border-danger-line bg-danger-soft px-3 py-2 text-sm text-danger-strong"
    >
      <p>{describeLoadFailure(error)}</p>
      <button
        type="button"
        className="mt-2 block font-medium underline"
        onClick={onRetry}
      >
        Thử lại
      </button>
    </div>
  );
}

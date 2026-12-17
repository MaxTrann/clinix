import { ErrorState } from '../../../../shared/ui/error-state';
import { MainLoadError } from '../../../../shared/ui/page-load-error';
import { isNotFoundError, PATIENT_TEXT } from './patient-exam-text';

// Hộp lỗi của trang "Hồ sơ khám bệnh" (doctor-exam F5; WXH-06). Câu theo LOẠI lỗi (`errorMessageFor` của `shared`: mất mạng, hết giờ, chung) kèm `Thử lại` chạy lại ĐÚNG bước vừa lỗi; phản hồi sai hình dạng
// (`UnexpectedResponseError`) ra câu chung, không vẽ dữ liệu dở dang. Riêng 404 `KHONG_TIM_THAY` của chi tiết: câu riêng KHÔNG có `Thử lại` (thử lại không đổi được kết quả); cùng kiểu hộp với `ErrorState` (token `danger-*` của ADR 0004).
export function FailureBox({
  error,
  onRetry,
  main,
}: {
  error: unknown;
  onRetry: () => void;
  // Lỗi của dữ liệu chính (chưa vẽ được gì của trang): lỗi hệ thống hay kết nối ra màn lỗi lớn
  main?: boolean;
}) {
  if (!isNotFoundError(error)) {
    const Fallback = main ? MainLoadError : ErrorState;
    return <Fallback error={error} onRetry={onRetry} />;
  }
  return (
    <p
      role="alert"
      className="my-2 rounded-xl border border-danger-line bg-danger-soft px-3 py-2 text-sm text-danger-strong"
    >
      {PATIENT_TEXT.notFound}
    </p>
  );
}

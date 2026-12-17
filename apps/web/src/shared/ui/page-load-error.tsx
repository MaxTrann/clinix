import { useLocation } from 'react-router';
import { useAuth } from '../../features/auth/auth-store';
import { homeDestinationFor } from '../../features/auth/roles';
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from './error-page-card';
import { ErrorState } from './error-state';
import {
  ERROR_VARIANTS,
  errorVariantOf,
  isSystemFailure,
  pageMessageFor,
} from './error-variant';
import { HomeLink } from './home-link';

/**
 * Lỗi tải DỮ LIỆU CHÍNH của trang (danh sách ở trang danh sách, bản ghi ở trang chi tiết; chốt 16/12/2026). Lỗi hệ thống hay kết nối ⇒ màn lỗi lớn
 * thay phần kết quả; lỗi còn lại (nghiệp vụ, phía client) giữ hộp nhỏ `ErrorState` như trước. Khối phụ KHÔNG dùng thành phần này mà dùng `ErrorState`.
 */
export function MainLoadError({
  error,
  onRetry,
}: {
  error: unknown;
  onRetry: () => void;
}) {
  if (isSystemFailure(error))
    return <PageLoadError error={error} onRetry={onRetry} />;
  return <ErrorState error={error} onRetry={onRetry} />;
}

// Màn lỗi lớn NẰM TRONG khung (chốt 16/12/2026): thay vùng nội dung khi trang không tải được gì, còn thanh bên và tiêu đề trang. Không dùng
// `ErrorPageCard` vì nó dựng `<main>` và `h1`, mà khung đã có `<main>` và trang đã có `h1`. `role="alert"` chỉ bọc phần chữ (không bọc nút),
// không giật focus (khối có thể hiện giữa lúc người dùng đang thao tác). Chữ và icon chọn theo LOẠI lỗi, không in chi tiết lỗi.
export function PageLoadError({
  error,
  onRetry,
}: {
  error: unknown;
  onRetry: () => void;
}) {
  const { icon: Icon, title } = ERROR_VARIANTS[errorVariantOf(error)];
  const { status, user } = useAuth();
  const { pathname } = useLocation();
  // Đang đứng ở đúng chỗ mà `HomeLink` sẽ đưa tới thì không hiện nó
  const home = homeDestinationFor(
    status === 'authenticated' ? user?.vaiTro : undefined,
  );

  return (
    <div className="grid min-h-[50vh] place-items-center py-6">
      <div className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-8 text-center shadow-sm">
        <span className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-danger-soft text-danger">
          <Icon aria-hidden="true" className="size-6" />
        </span>
        <div role="alert">
          <h2 className="text-xl font-semibold text-gray-900">{title}</h2>
          <p className="mt-2 text-sm text-gray-600">{pageMessageFor(error)}</p>
        </div>
        <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
          <button type="button" className={PRIMARY_BUTTON} onClick={onRetry}>
            Thử lại
          </button>
          {pathname !== home.to && <HomeLink className={SECONDARY_BUTTON} />}
        </div>
      </div>
    </div>
  );
}

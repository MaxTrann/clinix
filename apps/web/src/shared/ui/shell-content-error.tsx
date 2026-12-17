import { useRouteError } from 'react-router';
import { PageLoadError } from './page-load-error';

// `errorElement` của route bọc các trang con trong một khung: trang con lỗi thì thanh bên, thanh trên và nút Đăng xuất vẫn còn.
// Dùng màn lỗi lớn trong khung (chốt 16/12/2026), không có `<main>` riêng (khung đã có) và không lộ chi tiết lỗi (chỉ câu chung).
// "Thử lại" tải lại trang: thoát chắc chắn cả lỗi nạp chunk `lazy` mà trình duyệt đã nhớ là hỏng (như `RouteErrorElement`).
export function ShellContentError() {
  const error = useRouteError();
  return (
    <PageLoadError error={error} onRetry={() => window.location.reload()} />
  );
}

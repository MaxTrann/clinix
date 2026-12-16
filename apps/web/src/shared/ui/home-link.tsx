import { Link } from 'react-router';
import { useAuth } from '../../features/auth/auth-store';
import { homeDestinationFor } from '../../features/auth/roles';

// Đọc kho phiên trực tiếp để dùng được cả ở errorElement gốc (RootLayout đã bị thay bằng màn lỗi).
export function HomeLink({ className }: { className: string }) {
  const { status, user } = useAuth();
  const destination = homeDestinationFor(
    status === 'authenticated' ? user?.vaiTro : undefined,
  );
  return (
    <Link to={destination.to} className={className}>
      {destination.label}
    </Link>
  );
}

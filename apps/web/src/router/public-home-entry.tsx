import type { ReactNode } from 'react';
import { Navigate } from 'react-router';
import { homeDestinationFor, useAuth } from '../features/auth';
import { LoadingState } from '../shared/ui/loading-state';

// Chỉ áp dụng cho /: các trang công khai khác vẫn xem được bằng tài khoản nhân sự.
export function PublicHomeEntry({ children }: { children: ReactNode }) {
  const { status, user } = useAuth();
  if (status === 'checking') return <LoadingState />;
  const destination = homeDestinationFor(
    status === 'authenticated' ? user?.vaiTro : undefined,
  );
  if (destination.to !== '/') return <Navigate to={destination.to} replace />;
  return children;
}

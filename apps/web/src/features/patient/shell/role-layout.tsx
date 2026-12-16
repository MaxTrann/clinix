import { Outlet } from 'react-router';
import {
  RoleShell,
  type RoleNavItem,
  type RoleShellNotifications,
} from '../../../shared/ui/role-shell';
import {
  LOGOUT_FAILED_MESSAGE,
  ROLE_LABELS,
  homeDestinationFor,
  useAuth,
  useLogout,
  type VaiTro,
} from '../../auth';

// Phần chung của khung Bệnh nhân và khung Lễ tân (patient F2): nối người dùng và đăng xuất vào RoleShell.
// Chỉ dùng trong module (không xuất qua index.ts); bên ngoài dùng PatientLayout, ReceptionLayout.
export interface RoleLayoutProps {
  vaiTro: VaiTro;
  // Tên truy cập của thanh bên, ví dụ "Điều hướng Bệnh nhân"
  navLabel: string;
  items: RoleNavItem[];
  footerItems?: RoleNavItem[];
  // notification F1: chuông và số đếm do router thăm dò rồi truyền xuống (module này không import `features/notification`, WTB-16)
  notifications?: RoleShellNotifications;
  // booking HC-01: lớp của khối bọc trang con (khung Bệnh nhân chừa khoảng trống đáy cho nút nổi); vắng thì trang con nằm thẳng trong `main`
  contentClassName?: string;
}

export function RoleLayout({
  vaiTro,
  navLabel,
  items,
  footerItems,
  notifications,
  contentClassName,
}: RoleLayoutProps) {
  const { user } = useAuth();
  // MỘT hook cho nút Đăng xuất (chỉ còn ở thanh trên từ 14/12/2026) và dải lỗi/"Thử lại" của nó: dùng chung `pending`/`failed`, bấm lại vẫn một request
  const { run, pending, failed } = useLogout();

  // Cổng RequireAuth chỉ render khung khi đã đăng nhập; dòng này chỉ để kiểu không còn null
  if (!user) return null;

  return (
    <RoleShell
      navLabel={navLabel}
      userName={user.hoTen}
      userSubtitle={ROLE_LABELS[vaiTro]}
      homePath={homeDestinationFor(user.vaiTro).to}
      items={items}
      footerItems={footerItems}
      notifications={notifications}
      logout={{
        onLogout: () => void run(),
        pending,
        failed,
        failedMessage: LOGOUT_FAILED_MESSAGE,
      }}
    >
      {contentClassName ? (
        <div className={contentClassName}>
          <Outlet />
        </div>
      ) : (
        <Outlet />
      )}
    </RoleShell>
  );
}

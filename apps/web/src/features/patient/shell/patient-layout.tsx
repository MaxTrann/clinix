import { PATIENT_PAGE_LAUNCHER_CLEARANCE } from '../../../shared/ui/floating-panels';
import type {
  RoleNavItem,
  RoleShellNotifications,
} from '../../../shared/ui/role-shell';
import { RoleLayout } from './role-layout';

export interface PatientLayoutProps {
  // Cấu hình menu do lớp router giữ (router/role-nav.ts, Q21d): module khác thêm `to` ở đó, không sửa file này
  items: RoleNavItem[];
  footerItems?: RoleNavItem[];
  // notification F1: chuông và số đếm, router truyền (TECH_DEBT 62)
  notifications?: RoleShellNotifications;
}

// Khung Bệnh nhân (patient F1). Phần nối người dùng và đăng xuất nằm ở RoleLayout, dùng chung với khung Lễ tân (F2).
export function PatientLayout({
  items,
  footerItems,
  notifications,
}: PatientLayoutProps) {
  return (
    <RoleLayout
      vaiTro="BenhNhan"
      navLabel="Điều hướng Bệnh nhân"
      items={items}
      footerItems={footerItems}
      notifications={notifications}
      // HC-01: chỉ khung Bệnh nhân có nút nổi "Trợ lý AI" (khung nhân sự không), nên chỉ khung này chừa khoảng trống ở đáy
      contentClassName={PATIENT_PAGE_LAUNCHER_CLEARANCE}
    />
  );
}

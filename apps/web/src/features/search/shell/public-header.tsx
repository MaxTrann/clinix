import { CalendarDays } from 'lucide-react';
import { BrandMark } from '../../../shared/ui/brand-mark';
import type { ReactNode } from 'react';
import { Link, NavLink } from 'react-router';
import type { RoleShellLogout } from '../../../shared/ui/role-shell';
import { AccountMenu } from './account-menu';
import { NOT_IMPLEMENTED_TITLE, type PublicNavItem } from './public-nav-types';
import { PUBLIC_CONTAINER } from '../layout';
import { ServiceMenu, type ServiceGroupLink } from './service-menu';

export interface PublicHeaderUser {
  name: string;
  homePath: string;
  logout: RoleShellLogout;
}

export interface PublicHeaderProps {
  navItems: PublicNavItem[];
  bookingItem: PublicNavItem;
  loginPath: string;
  // null = Khách vãng lai ("Đăng nhập"); có giá trị = nút họ tên + menu tài khoản
  user: PublicHeaderUser | null;
  serviceGroups?: ServiceGroupLink[];
  // Bộ chọn chi nhánh, đặt bên trái nút "Đặt lịch khám" (Q19a)
  branchPicker?: ReactNode;
  menuButton?: ReactNode;
  // Chuông thông báo của người đã đăng nhập (Q10 đổi 15/12/2026). Đứng cạnh nút họ tên ở thanh rộng, cạnh nút "Mở menu" ở thanh hẹp;
  // không đặt trong ngăn kéo vì hộp thả xuống của chuông không hợp với ngăn kéo cuộn dọc
  notificationBell?: ReactNode;
}

// Số đo theo Figma `257:6` (gốc 15px): cao 60px (`h-16`), mục py 7,5px px 11,25px, bo 7,375px, khe 3,75px.
// Lệch Figma có chủ ý từ khi bỏ mục "Liên hệ": chữ menu 14px thay 13,125px (15px làm tên chi nhánh và họ tên bị cắt khi đã đăng nhập),
// và menu dồn về phía bộ chọn chi nhánh (`ml-auto`).
// `whitespace-nowrap shrink-0`: Figma để mỗi mục MỘT dòng; thiếu hai lớp này thì khi chật mục bị xuống hai dòng (search F14, UIS-02).
const ITEM_CLASS =
  'shrink-0 whitespace-nowrap rounded-[0.5rem] px-3 py-2 text-[0.9375rem] font-medium';
const DISABLED_CLASS = `${ITEM_CLASS} text-gray-500`;
// Thanh hẹp (dưới 1280 px) chỉ đủ chỗ cho nhãn ngắn; ngăn kéo vẫn ghi đủ "Đặt lịch khám" (Make `PublicHeader.tsx:301–317`; CC-04, Đại 03/12/2026)
const SHORT_BOOKING_LABEL = 'Đặt lịch';
// Màu nút đặt lịch, dùng chung cho thanh rộng và thanh hẹp (test `cta-token`: mỗi file khai màu cam một lần). Figma: chữ trắng trên cam không đạt
// tương phản (2,13:1) nên dùng chữ gray-900 trên nền cam token `cta` (10,30:1; search UI PR-A, G1)
const CTA_COLORS = 'bg-cta text-gray-900 hover:bg-cta-hover';

function DisabledItem({ item }: { item: PublicNavItem }) {
  return (
    <button
      type="button"
      disabled
      title={NOT_IMPLEMENTED_TITLE}
      className={DISABLED_CLASS}
    >
      {item.label}
      <span className="sr-only"> (chưa được triển khai)</span>
    </button>
  );
}

export function NavEntry({
  item,
  serviceGroups,
}: {
  item: PublicNavItem;
  serviceGroups?: ServiceGroupLink[];
}) {
  if (item.hasMenu) {
    return (
      <ServiceMenu
        item={item}
        groups={serviceGroups}
        itemClassName={ITEM_CLASS}
      />
    );
  }
  if (!item.to) return <DisabledItem item={item} />;
  return (
    <NavLink
      to={item.to}
      end={item.end}
      className={({ isActive }) =>
        `${ITEM_CLASS} ${
          // Figma `#007595` trên `#ecfeff` đạt 4,5:1 trở lên
          isActive
            ? 'bg-brand-soft text-cyan-800'
            : 'text-gray-600 hover:bg-gray-50'
        }`
      }
    >
      {item.label}
    </NavLink>
  );
}

export function PublicActions({
  bookingItem,
  loginPath,
  user,
  branchPicker,
  notificationBell,
  compact = false,
}: Pick<
  PublicHeaderProps,
  'bookingItem' | 'loginPath' | 'user' | 'branchPicker' | 'notificationBell'
> & { compact?: boolean }) {
  // Hàng ngang: `min-w-0` (cả hộp này và hộp bọc bộ chọn, menu tài khoản) để nhãn `truncate` co lại khi chật; thiếu nó,
  // `whitespace-nowrap` của nhãn làm bề rộng tối thiểu bằng cả chuỗi và hàng tràn khung (đo 1280 px, search F14 M5).
  // Trần bề rộng (180 và 210 px) đặt ở hộp bọc, còn nút dùng `max-w-full`: <button> co theo nội dung chứ không theo hộp bọc.
  // `gap-3` (11,25 px, Figma không có ba hành động này): tổng bề rộng đã đăng nhập, tên ngắn, từ 1202 xuống 1194,5 ≤ 1200.
  return (
    <div
      className={`flex ${compact ? 'flex-col items-stretch gap-4' : 'min-w-0 items-center gap-3'}`}
    >
      {branchPicker}
      {bookingItem.to ? (
        <Link
          to={bookingItem.to}
          className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[0.625rem] px-4 py-2 text-sm font-medium ${CTA_COLORS}`}
        >
          <CalendarDays className="size-4" aria-hidden="true" />
          {bookingItem.label}
        </Link>
      ) : (
        <button
          type="button"
          disabled
          title={NOT_IMPLEMENTED_TITLE}
          className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[0.625rem] bg-gray-100 px-4 py-2 text-sm font-medium text-gray-500"
        >
          <CalendarDays className="size-4" aria-hidden="true" />
          {bookingItem.label}
          <span className="sr-only"> (chưa được triển khai)</span>
        </button>
      )}
      {!compact && notificationBell}
      {user ? (
        <AccountMenu
          userName={user.name}
          homePath={user.homePath}
          logout={user.logout}
        />
      ) : (
        <Link
          to={loginPath}
          className="shrink-0 whitespace-nowrap rounded-[0.625rem] border border-gray-200 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
        >
          Đăng nhập
        </Link>
      )}
    </div>
  );
}

export function PublicHeader({
  navItems,
  bookingItem,
  loginPath,
  user,
  serviceGroups,
  branchPicker,
  menuButton,
  notificationBell,
}: PublicHeaderProps) {
  return (
    <header className="border-b border-gray-100 bg-white shadow-sm">
      <div
        className={`${PUBLIC_CONTAINER} flex h-16 items-center justify-between gap-4`}
      >
        <Link to="/" className="flex items-center gap-2.5 rounded-[0.625rem]">
          <BrandMark className="size-8" />
          <span className="text-xl font-semibold text-gray-900">CLINIX</span>
        </Link>

        {!menuButton && (
          <nav
            aria-label="Điều hướng chính"
            // Đã đăng nhập: nút họ tên rộng hơn "Đăng nhập" nên bỏ khe giữa các mục để tên chi nhánh và họ tên không bị cắt
            className={`ml-auto flex items-center ${user ? '' : 'mr-2 gap-1'}`}
          >
            {navItems.map((item) => (
              <NavEntry
                key={item.label}
                item={item}
                serviceGroups={serviceGroups}
              />
            ))}
          </nav>
        )}

        {!menuButton && (
          <PublicActions
            bookingItem={bookingItem}
            loginPath={loginPath}
            user={user}
            branchPicker={branchPicker}
            notificationBell={notificationBell}
          />
        )}
        {menuButton && (
          <div className="flex shrink-0 items-center gap-1">
            {bookingItem.to && (
              <Link
                to={bookingItem.to}
                className={`flex h-10 items-center gap-1.5 whitespace-nowrap rounded-[0.625rem] px-3 text-sm font-medium ${CTA_COLORS}`}
              >
                <CalendarDays className="size-4" aria-hidden="true" />
                {SHORT_BOOKING_LABEL}
              </Link>
            )}
            {notificationBell}
            {menuButton}
          </div>
        )}
      </div>
    </header>
  );
}

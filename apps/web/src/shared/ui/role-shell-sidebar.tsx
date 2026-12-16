import { ChevronRight, User } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link, NavLink } from 'react-router';
import { AvatarImage } from '../avatar/avatar-image';
import { useMyAvatar } from '../avatar/my-avatar-context';
import { BrandMark } from './brand-mark';
import type { RoleNavItem, RoleShellLogout } from './role-shell';
import {
  messagesUnreadLabel,
  unreadBadgeText,
  unreadLabel,
} from './unread-badge';

// Thân thanh bên của RoleShell (tách ở patient F11): dùng nguyên cho thanh bên màn rộng (trong `aside`) và cho ngăn kéo màn hẹp
// (trong `role="dialog"`), nên lúc nào trang cũng chỉ có MỘT bản. Chỉ dùng trong `role-shell.tsx`.
// Số đo và token: docs/features/patient/TRACKING.md F1-C. Mọi giá trị `[...]` dưới đây là chỗ thang Tailwind trên gốc 15px không khớp Figma.

const NOT_IMPLEMENTED_TITLE = 'Chưa được triển khai';

// [...]: bo 9,375px của Figma nằm giữa rounded-lg (7,5px) và rounded-xl (11,25px)
const ITEM_BASE =
  'flex h-10 w-full items-center gap-3 rounded-[0.625rem] px-3 text-left text-sm';

/** Số và tên truy cập của mục có `badge`; `null` khi không có số để hiện (0, hay khung không truyền số). */
function itemBadge(
  item: RoleNavItem,
  unread: number | undefined,
): { text: string; label: string } | null {
  // notification F1: số chưa đọc trên mục "Thông báo" (ẩn khi 0 hay khi khung không có `notifications`)
  if (item.badge === 'notifications' && unread !== undefined) {
    const text = unreadBadgeText(unread);
    return text === null ? null : { text, label: unreadLabel(unread) };
  }
  // chat F1: số hội thoại chưa đọc trên mục "Tin nhắn" (ẩn khi 0 hay khi router chưa điền `count`)
  if (item.badge === 'messages' && item.count !== undefined) {
    const text = unreadBadgeText(item.count);
    return text === null
      ? null
      : { text, label: messagesUnreadLabel(item.count) };
  }
  return null;
}

function NavItemLink({ item, unread }: { item: RoleNavItem; unread?: number }) {
  const Icon = item.icon;
  const counted = itemBadge(item, unread);
  const badge = counted?.text ?? null;
  if (!item.to) {
    // `disabled` như AdminSidebar: không vào được bằng Tab nên chữ ẩn đọc cho trình đọc màn hình
    return (
      <button
        type="button"
        disabled
        title={NOT_IMPLEMENTED_TITLE}
        className={`${ITEM_BASE} text-gray-500`}
      >
        <Icon className="size-4 shrink-0" aria-hidden="true" />
        <span>{item.label}</span>
        <span className="sr-only"> (chưa được triển khai)</span>
      </button>
    );
  }
  return (
    <NavLink
      to={item.to}
      end={item.end}
      // Có số: tên của liên kết là "Thông báo, N chưa đọc" (như chuông) hay "Tin nhắn, N hội thoại chưa đọc"; số hiển thị bên dưới ẩn với trình đọc màn hình
      aria-label={counted?.label}
      className={({ isActive }) =>
        `${ITEM_BASE} ${
          // Figma `#0092b8` chữ trắng chỉ 3,62:1, dùng brand-strong 5,28:1 (ADR 0004)
          isActive
            ? 'bg-brand-strong text-white'
            : 'text-gray-600 hover:bg-gray-50'
        }`
      }
    >
      {({ isActive }) => (
        <>
          <Icon className="size-4 shrink-0" aria-hidden="true" />
          <span className="min-w-0 truncate">{item.label}</span>
          {badge !== null && (
            <>
              <span
                aria-hidden="true"
                className={`ml-auto min-w-5 shrink-0 rounded-full px-1 text-center text-xs leading-5 font-semibold ${
                  // Trên nền mục đang mở (brand-strong) dùng nền trắng chữ brand-strong; còn lại chữ trắng trên `danger`
                  isActive
                    ? 'bg-white text-brand-strong'
                    : 'bg-danger text-white'
                }`}
              >
                {badge}
              </span>
            </>
          )}
          {isActive && (
            <ChevronRight
              className={`${badge !== null ? 'ml-1' : 'ml-auto'} size-3 shrink-0`}
              aria-hidden="true"
            />
          )}
        </>
      )}
    </NavLink>
  );
}

function NavItemList({
  items,
  unread,
}: {
  items: RoleNavItem[];
  unread?: number;
}) {
  return (
    <ul className="flex flex-col gap-0.5">
      {items.map((item) => (
        <li key={item.label}>
          <NavItemLink item={item} unread={unread} />
        </li>
      ))}
    </ul>
  );
}

// Hộp lỗi đăng xuất (G5): luôn là dải dưới thanh trên, ở cả màn rộng lẫn màn hẹp (bỏ nút ở thanh bên ngày 14/12/2026, thay F11-E)
export function LogoutAlert({
  logout,
  className = '',
}: {
  logout: RoleShellLogout;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={`rounded-xl border border-danger-line bg-danger-soft px-3 py-2 text-sm text-danger-strong ${className}`.trim()}
    >
      <p>{logout.failedMessage}</p>
      <button
        type="button"
        disabled={logout.pending}
        onClick={logout.onLogout}
        className="mt-1 py-1 font-medium underline"
      >
        Thử lại
      </button>
    </div>
  );
}

export interface RoleShellSidebarProps {
  userName: string;
  userSubtitle: string;
  homePath: string;
  items: RoleNavItem[];
  footerItems: RoleNavItem[];
  // Nút "Đóng menu" của ngăn kéo, đặt ở góc phải khối logo; màn rộng không có
  closeButton?: ReactNode;
  // notification F1: số chưa đọc cho mục có `badge`; không có = khung không có chuông
  unread?: number;
}

export function RoleShellSidebar({
  userName,
  userSubtitle,
  homePath,
  items,
  footerItems,
  closeButton,
  unread,
}: RoleShellSidebarProps) {
  const { image } = useMyAvatar();
  return (
    <>
      <div
        className={
          closeButton
            ? 'flex items-center justify-between border-b border-gray-100 p-4'
            : 'border-b border-gray-100 p-4'
        }
      >
        <Link
          to={homePath}
          aria-label={
            homePath === '/' ? 'CLINIX – Trang chủ' : 'CLINIX – Tổng quan'
          }
          className="flex w-fit items-center gap-2 rounded-[0.625rem]"
        >
          <BrandMark className="size-7" />
          <span className="text-base font-semibold text-gray-900">CLINIX</span>
        </Link>
        {closeButton}
      </div>

      <div className="border-b border-gray-100 p-3">
        <div className="flex items-center gap-3 rounded-[0.625rem] bg-brand-soft p-2">
          <span className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand">
            {image ? (
              <AvatarImage blob={image} className="size-full object-cover" />
            ) : (
              <User className="size-4 text-white" aria-hidden="true" />
            )}
          </span>
          <span className="flex min-w-0 flex-col">
            <span
              className="truncate text-sm font-medium text-gray-900"
              title={userName}
            >
              {userName}
            </span>
            {/* Figma `#0092b8` trên brand-soft chỉ 3,48:1, dùng brand-strong 5,07:1 */}
            <span className="truncate text-xs text-brand-strong">
              {userSubtitle}
            </span>
          </span>
        </div>
      </div>

      <nav aria-label="Menu chính" className="flex-1 overflow-y-auto p-3">
        <NavItemList items={items} unread={unread} />
      </nav>

      {/* Nút Đăng xuất chỉ còn ở thanh trên. Không có mục cuối (Lễ tân, Bác sĩ) thì không dựng cả khối: tránh viền và đệm của một dải rỗng */}
      {footerItems.length > 0 && (
        <div className="border-t border-gray-100 p-3">
          <NavItemList items={footerItems} />
        </div>
      )}
    </>
  );
}

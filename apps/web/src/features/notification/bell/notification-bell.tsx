import { Bell } from 'lucide-react';
import { useEffect, useId, useSyncExternalStore } from 'react';
import { Link, useNavigate } from 'react-router';
import { useAuth } from '../../auth';
import { useDismissible } from '../../../shared/hooks/use-dismissible';
import { useRemote } from '../../../shared/hooks/use-remote';
import { unreadBadgeText, unreadLabel } from '../../../shared/ui/unread-badge';
import {
  BELL_PREVIEW_SIZE,
  getNotifications,
  markNotificationRead,
} from '../api/notification-api';
import type { NotificationItem } from '../api/notification-types';
import { notificationLinkPath } from '../center/notification-links';
import { NotificationRow } from '../center/notification-row';
import {
  BELL_TEXT,
  CENTER_TEXT,
  EMPTY_TEXT,
  loadErrorMessage,
} from '../center/notification-text';
import {
  getUnreadSnapshot,
  setUnreadCount,
  subscribeUnread,
} from '../unread/unread-store';

// Chuông có hộp thả xuống (Q14 đổi ngày 15/12/2026, Đại đồng ý): bấm chuông mở 5 thông báo mới nhất và "Xem tất cả", theo `NotificationPanel` của Figma Make.
// Số chưa đọc đọc từ kho dùng chung (`unread-store`), nên chuông, mục menu và trang Thông báo luôn cùng một số. Component này KHÔNG thăm dò:
// nơi gắn chuông tự gọi `useUnreadCount()` một lần (khung vai trò ở router, header công khai ở `PublicNotificationBell`).
// Hộp là vùng (`region`) mở bằng nút có `aria-expanded`, không phải `role="menu"`: bên trong là danh sách nút và một liên kết, Tab đi qua bình thường.
// Đóng khi bấm Esc (trả tiêu điểm về chuông), bấm ra ngoài hay tiêu điểm rời hộp (`useDismissible`).

const TRIGGER_CLASS =
  'relative flex size-8 items-center justify-center rounded-lg text-gray-600 hover:bg-gray-50';

export interface NotificationBellProps {
  /** Trang Thông báo của vai trò: đích của "Xem tất cả", và của thông báo không có trang liên quan */
  to: string;
  /** Kiểu nút chuông theo khung đang gắn (header công khai cao hơn khung vai trò). Phải có `relative` để đặt số đếm */
  triggerClassName?: string;
}

export function NotificationBell({
  to,
  triggerClassName = TRIGGER_CLASS,
}: NotificationBellProps) {
  const { open, setOpen, containerRef, triggerRef } = useDismissible();
  const { unread } = useSyncExternalStore(subscribeUnread, getUnreadSnapshot);
  // Chưa có lần đọc nào thành công ⇒ 0 (ẩn số), không hiện số giả
  const count = unread ?? 0;
  const badge = unreadBadgeText(count);
  const panelId = useId();

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        // Tên truy cập kèm số; số hiển thị ẩn với trình đọc màn hình để không đọc hai lần
        aria-label={unreadLabel(count)}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => setOpen((value) => !value)}
        className={triggerClassName}
      >
        <Bell className="size-5" aria-hidden="true" />
        {badge !== null && (
          // Chữ trắng trên `danger` (red-600) đạt 4,83:1
          <span
            aria-hidden="true"
            className="absolute -top-1 -right-1 min-w-5 rounded-full bg-danger px-1 text-center text-xs leading-5 font-semibold text-white"
          >
            {badge}
          </span>
        )}
      </button>
      {/* Chỉ gắn khi mở: mỗi lần mở tải lại 5 dòng mới nhất, đóng thì huỷ yêu cầu đang chạy */}
      {open && (
        <BellPanel
          id={panelId}
          to={to}
          unread={count}
          onClose={() => setOpen(false)}
        />
      )}
    </div>
  );
}

function BellPanel({
  id,
  to,
  unread,
  onClose,
}: {
  id: string;
  to: string;
  unread: number;
  onClose: () => void;
}) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { increases } = useSyncExternalStore(
    subscribeUnread,
    getUnreadSnapshot,
  );
  // Số chưa đọc TĂNG (thăm dò) lúc hộp đang mở ⇒ tải lại để thông báo mới hiện ngay, như trang 1 của trang Thông báo
  const { state, retry } = useRemote(
    async (signal) => ({
      page: await getNotifications(
        { page: 1, filter: 'tat-ca', pageSize: BELL_PREVIEW_SIZE },
        signal,
      ),
      // Mốc "bây giờ" cho thời gian tương đối, lấy cùng lúc với dữ liệu
      now: Date.now(),
    }),
    [increases],
  );
  const data = state.status === 'ready' ? state.data : null;

  // Đồng bộ chuông với số của máy chủ trả kèm danh sách
  useEffect(() => {
    if (data) setUnreadCount(data.page.soChuaDoc);
  }, [data]);

  const select = (item: NotificationItem) => {
    // Đánh dấu đã đọc rồi đi luôn, không chờ: lỗi thì thông báo vẫn "chưa đọc" và người dùng đánh dấu lại ở trang Thông báo
    if (!item.daDoc)
      markNotificationRead(item.id).then(
        (result) => setUnreadCount(result.soChuaDoc),
        () => undefined,
      );
    onClose();
    const target = user
      ? notificationLinkPath(item.lienKet, user.vaiTro, item.loai)
      : null;
    void navigate(target ?? to);
  };

  return (
    <div
      id={id}
      role="region"
      aria-label={BELL_TEXT.panelLabel}
      // Rộng 337,5 px (gốc 15 px), canh phải theo chuông. Dưới `sm` (40rem = 640 px: media query tính rem theo 16 px của trình duyệt) chuông không sát mép phải (khung vai trò còn nút Đăng xuất bên phải),
      // nên hộp canh phải theo chuông sẽ lòi ra mép trái (đo 375 px: lệch -92 px). Khi đó hộp dính màn hình, cách hai mép 15 px, ngay dưới thanh trên (cao ≤ 60 px)
      className="absolute top-full right-0 z-40 mt-2 flex w-[22.5rem] flex-col overflow-hidden rounded-xl border border-gray-100 bg-white shadow-lg max-sm:fixed max-sm:inset-x-4 max-sm:top-16 max-sm:mt-0 max-sm:w-auto"
    >
      <div className="flex items-center justify-between gap-2 border-b border-gray-100 px-4 py-3">
        <span className="text-sm font-semibold text-gray-900">
          {BELL_TEXT.heading}
        </span>
        {unread > 0 && (
          <span className="text-xs font-medium text-gray-500">
            {BELL_TEXT.unreadCount(unread)}
          </span>
        )}
      </div>

      {state.status === 'loading' && (
        <p
          role="status"
          className="px-4 py-6 text-center text-sm text-gray-500"
        >
          {CENTER_TEXT.loading}…
        </p>
      )}
      {state.status === 'error' && (
        <div
          role="alert"
          className="flex flex-col items-center gap-2 px-4 py-6 text-center text-sm text-gray-600"
        >
          <p>{loadErrorMessage(state.error)}</p>
          <button
            type="button"
            onClick={retry}
            className="rounded-lg border border-gray-200 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            {CENTER_TEXT.retry}
          </button>
        </div>
      )}
      {data && data.page.items.length === 0 && (
        <p className="px-4 py-6 text-center text-sm text-gray-500">
          {EMPTY_TEXT['tat-ca']}
        </p>
      )}
      {data && data.page.items.length > 0 && (
        // Năm hàng có thể cao (nội dung 3 dòng): cuộn trong hộp để "Xem tất cả" luôn thấy
        <ul
          aria-label={BELL_TEXT.panelLabel}
          className="max-h-[min(60vh,30rem)] divide-y divide-gray-100 overflow-y-auto"
        >
          {data.page.items.map((item) => (
            <li key={item.id}>
              <NotificationRow
                item={item}
                read={item.daDoc}
                selected={false}
                now={data.now}
                onSelect={() => select(item)}
                buttonRef={null}
              />
            </li>
          ))}
        </ul>
      )}

      <Link
        to={to}
        onClick={onClose}
        className="border-t border-gray-100 px-4 py-3 text-center text-sm font-medium text-cyan-800 hover:bg-gray-50"
      >
        {BELL_TEXT.viewAll}
      </Link>
    </div>
  );
}

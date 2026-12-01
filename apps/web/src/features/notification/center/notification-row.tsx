import type { Ref } from 'react';
import type { NotificationItem } from '../api/notification-types';
import { GROUP_ICON_COLORS, GROUP_ICONS } from './notification-icons';
import { CENTER_TEXT } from './notification-text';
import { formatAbsolute, formatRelative } from './notification-time';

// Một hàng của danh sách (notification F2, PLAN 5.10; WTB-06, WTB-13): là NÚT chọn hàng (Tab, Enter, Space). Hàng chưa đọc có chấm, nền xanh rất nhạt, chữ
// đậm hơn và chữ ẩn "Chưa đọc" cho trình đọc màn hình. Nội dung là chữ thường (React tự thoát ký tự), không `dangerouslySetInnerHTML` (WTB-12).
// Kiểu theo Figma 412:2 (chỉnh 01/12/2026): biểu tượng tròn nền trắng có màu theo nhóm, dòng chọn có viền trái brand.

/** Thời gian ở hàng: tương đối như Figma ("2 giờ trước"); quá 7 ngày thì giờ tuyệt đối. Giờ tuyệt đối luôn có ở `title` và `dateTime`. */
export function NotificationTime({ iso, now }: { iso: string; now: number }) {
  const absolute = formatAbsolute(iso);
  return (
    <time
      dateTime={iso}
      title={absolute}
      className="text-[11px] leading-[16.5px] font-medium text-gray-400"
    >
      {formatRelative(iso, now) ?? absolute}
    </time>
  );
}

export function NotificationRow({
  item,
  read,
  selected,
  now,
  onSelect,
  buttonRef,
}: {
  item: NotificationItem;
  read: boolean;
  selected: boolean;
  now: number;
  onSelect: () => void;
  buttonRef: Ref<HTMLButtonElement>;
}) {
  const group = item.nhom ?? 'Khac';
  const Icon = GROUP_ICONS[group];
  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={onSelect}
      aria-current={selected ? 'true' : undefined}
      className={`flex w-full min-w-0 items-start gap-[11.25px] border-l-2 py-[13.125px] pr-[15px] pl-[13px] text-left ${
        selected
          ? 'border-brand bg-cyan-50/60'
          : read
            ? 'border-transparent bg-white hover:bg-gray-50'
            : 'border-transparent bg-cyan-50/30 hover:bg-cyan-50/60'
      }`}
    >
      <span
        className={`mt-[1.875px] flex size-[33.75px] shrink-0 items-center justify-center rounded-full border bg-white shadow-sm ${
          selected ? 'border-cyan-200' : 'border-gray-100'
        }`}
      >
        <Icon
          className={`size-[15px] ${GROUP_ICON_COLORS[group]}`}
          aria-hidden="true"
        />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span
          className={`text-[13.125px] leading-[18px] break-words ${
            read ? 'font-medium text-gray-600' : 'font-semibold text-gray-900'
          }`}
        >
          {!read && <span className="sr-only">{CENTER_TEXT.unreadMark}. </span>}
          {item.tieuDe}
        </span>
        <span className="line-clamp-3 pt-[1.875px] text-[11.25px] leading-[18.281px] font-medium break-words text-gray-500">
          {item.noiDung}
        </span>
        <span className="pt-[3.75px]">
          <NotificationTime iso={item.thoiDiemTao} now={now} />
        </span>
      </span>
      {!read && (
        // Chấm chưa đọc (Figma #00b8db = cyan-500)
        <span
          aria-hidden="true"
          data-testid="unread-dot"
          className="mt-[7.5px] size-[7.5px] shrink-0 rounded-full bg-cyan-500"
        />
      )}
    </button>
  );
}

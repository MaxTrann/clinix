import { useEffect, useState, useSyncExternalStore } from 'react';
import { isBookingInfoOrLaterPath } from '../routes/booking-paths';

// Các bảng nổi ở góc dưới phải (Trợ lý AI của chatbot, Tin nhắn của chat) nằm chồng cùng một chỗ, nên mỗi lúc chỉ MỘT bảng được mở `[đề xuất]`.
// Kho nhỏ trong bộ nhớ (không kho trình duyệt): ghi tên bảng đang mở; bảng khác mở thì bảng đang mở tự đóng. Đặt ở `shared/` để hai module
// không import nhau (chat chỉ được import `shared/` và `auth`).

// Vị trí và cỡ CHUNG của hai bảng nổi ở màn rộng (từ 640 px), Trung yêu cầu 30/11/2026: bảng nằm BÊN TRÁI cột nút (không đè lên nút "Tin nhắn",
// "Trợ lý AI"), đáy ngang đáy nút dưới cùng, hai bảng cùng một chỗ. Cột nút: mép phải 1 rem, rộng 48 px (nút tròn ở mọi cỡ màn hình, Đại chốt 17/12/2026;
// trước đó từ 640 px là nút có chữ rộng 8,5 rem); bảng cách cột 0,75 rem ⇒ mép phải 1,75 rem + 48 px. Bề rộng tối đa chừa thêm 1 rem lề trái.
// Neo CHUNG (vị trí, chiều cao, bề rộng tối đa) của hai bảng; bề rộng riêng từng bảng: Trợ lý AI 520 px, Tin nhắn 680 px (Trung yêu cầu nới bảng Tin nhắn 01/12/2026,
// vì có cột hội thoại bên trái). Hai bảng cùng mép phải nên vẫn cùng một chỗ.
export const FLOATING_PANEL_WIDE_ANCHOR =
  'fixed right-[calc(1.75rem+48px)] bottom-4 z-40 h-[500px] max-h-[calc(100dvh-2rem)] max-w-[calc(100vw-2.75rem-48px)]';
export const FLOATING_PANEL_WIDE_POSITION = `${FLOATING_PANEL_WIDE_ANCHOR} w-[520px]`;
export const CHAT_PANEL_WIDE_POSITION = `${FLOATING_PANEL_WIDE_ANCHOR} w-[680px]`;

// Cỡ và đáy của hai nút mở bảng (gốc chữ 15 px nên `bottom-4` = 1 rem = 15 px). Tailwind cần chuỗi lớp viết TRỌN trong mã, không ghép lúc chạy.
export const FLOATING_LAUNCHER_SIZE = 'size-[48px]';
export const CHATBOT_LAUNCHER_BOTTOM = 'bottom-4';
// Ngay trên nút "Trợ lý AI": 4,75 rem = 71,25 px, cách đỉnh nút dưới (15 + 48 = 63 px) một khe 8,25 px
export const BUBBLE_LAUNCHER_BOTTOM = 'bottom-[4.75rem]';

// HC-01 (Đại chốt 02/12/2026): cổng Bệnh nhân chỉ có nút "Trợ lý AI" (bong bóng Tin nhắn ẩn ở cổng, `bubble-visibility.ts`), nên cuối trang
// chừa đúng đáy + cỡ của MỘT nút; đệm đáy sẵn có của `main` làm khe. Ca NUT-04 khoá con số này khớp hai hằng ở trên.
export const PATIENT_PAGE_LAUNCHER_CLEARANCE = 'pb-[calc(1rem+48px)]';

/** A-04 (Đại chốt 01/12/2026): ở Bước 4, 5, Thanh toán, 6 của đặt lịch, hai nút nổi ẩn dưới 640 px. CSS thuần nên xoay màn hình tự đổi theo. */
export function floatingLauncherNarrowClass(pathname: string): string {
  return isBookingInfoOrLaterPath(pathname) ? 'max-sm:hidden' : '';
}

// Nút nổi tự ẩn khi người dùng cuộn xuống để đọc, khỏi che nội dung (Đại chốt 17/12/2026). Hiện lại khi cuộn lên, ở đầu hay cuối trang, khi đổi trang và khi mở
// hay đóng bảng; trang không cuộn được thì không có sự kiện cuộn nên luôn hiện. Đang mở bảng chat (`openPanel` khác null) thì không bao giờ ẩn.
const SCROLL_THRESHOLD = 4; // px; cuộn ít hơn chừng này thì chờ cộng dồn, để nút không giật
const SCROLL_EDGE = 8; // px; cách đầu hay cuối trang trong khoảng này coi là ở mép

export function useLauncherHiddenByScroll(
  pathname: string,
  openPanel: string | null,
): boolean {
  const resetKey = `${pathname}\n${openPanel ?? ''}`;
  const [scrolledDown, setScrolledDown] = useState(false);
  const [seenKey, setSeenKey] = useState(resetKey);
  if (seenKey !== resetKey) {
    setSeenKey(resetKey);
    setScrolledDown(false);
  }

  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      const bottom = document.documentElement.scrollHeight - window.innerHeight;
      if (y <= SCROLL_EDGE || y >= bottom - SCROLL_EDGE) {
        setScrolledDown(false);
      } else if (Math.abs(y - last) > SCROLL_THRESHOLD) {
        setScrolledDown(y > last);
      } else {
        return;
      }
      last = y;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return scrolledDown && openPanel === null;
}

// Lớp của nút nổi theo trạng thái cuộn. Lúc ẩn: trượt xuống, mờ đi, không bắt chuột; vẫn Tab tới được và có tiêu điểm bàn phím thì hiện lại.
// `prefers-reduced-motion`: không chuyển động.
export function floatingLauncherScrollClass(hidden: boolean): string {
  const motion =
    'motion-safe:transition-[translate,opacity] motion-safe:duration-200';
  return hidden
    ? `${motion} pointer-events-none translate-y-24 opacity-0 focus-visible:pointer-events-auto focus-visible:translate-y-0 focus-visible:opacity-100`
    : motion;
}

let current: string | null = null;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const snapshot = () => current;

/**
 * Báo bảng `owner` đang mở hay đóng, và gọi `closeSilently` khi một bảng KHÁC vừa mở. `closeSilently` chỉ đổi state, không dời tiêu điểm
 * (tiêu điểm đang ở bảng vừa mở). Trả tên bảng đang mở (hoặc null) để nút mở tự ẩn khi bảng khác che chỗ của nó.
 */
export function useExclusiveFloatingPanel(
  owner: string,
  open: boolean,
  closeSilently: () => void,
): string | null {
  const active = useSyncExternalStore(subscribe, snapshot);

  useEffect(() => {
    if (!open) return;
    current = owner;
    emit();
    return () => {
      // Chỉ xoá khi vẫn là mình: bảng khác có thể đã ghi đè trước khi mình đóng
      if (current === owner) {
        current = null;
        emit();
      }
    };
  }, [open, owner]);

  // Đọc biến `current` của module chứ không đọc `active` của lần render: effect trên vừa ghi `current = owner` trong cùng lượt commit,
  // còn `active` có thể vẫn là tên bảng cũ, đọc nhầm sẽ tự đóng chính mình.
  useEffect(() => {
    if (open && current !== null && current !== owner) closeSilently();
  }, [active, open, owner, closeSilently]);

  return active;
}

/** Chỉ cho test: trả kho về trạng thái ban đầu giữa các ca. */
export function resetFloatingPanelsForTest() {
  current = null;
  emit();
}

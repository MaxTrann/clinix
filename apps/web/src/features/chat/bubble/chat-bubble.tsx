import { MessageSquare } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type RefObject,
} from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { useMediaQuery } from '../../../shared/hooks/use-media-query';
import { CHAT_BUBBLE_OPEN_HASH } from '../../../shared/routes/chat-paths';
import {
  BUBBLE_LAUNCHER_BOTTOM,
  FLOATING_LAUNCHER_SIZE,
  floatingLauncherNarrowClass,
  floatingLauncherScrollClass,
  useExclusiveFloatingPanel,
  useLauncherHiddenByScroll,
} from '../../../shared/ui/floating-panels';
import { LOGIN_PATH, REGISTER_PATH, useAuth } from '../../auth';
import { useChatUnreadCount } from '../unread/use-chat-unread-count';
import { BUBBLE_OWNER, BUBBLE_WIDE_QUERY, bubbleLabel } from './bubble-text';
import { isBubbleVisible } from './bubble-visibility';
import { BubblePanelShell, MiniChat } from './mini-chat';

// Bong bóng "Tin nhắn" ở trang công khai và các bước đặt lịch (Figma: biểu tượng tin nhắn, chấm đỏ số chưa đọc, ở mọi trang công khai).
// Gắn MỘT lần ở `router/root-layout.tsx` (nếp khung Trợ lý AI) nên hội thoại đang mở trong bảng theo được sang trang khác ở màn rộng.
// - Khách: bảng mời đăng nhập (MH7); đăng nhập xong quay lại ĐÚNG trang đang xem và tự mở khung chat (dấu `CHAT_BUBBLE_OPEN_HASH`, `returnPathFor` của auth nhận dấu này).
// - Bệnh nhân: khung chat thu nhỏ (`mini-chat.tsx`).
// - Đặt ngay trên nút "Trợ lý AI" (cùng mép phải). Mỗi lúc chỉ một bảng nổi mở (`shared/ui/floating-panels.ts`); hai bảng mở ra cùng một chỗ bên trái cột nút, không che nút nào.
// - Kiểu nút ĐỒNG BỘ với nút "Trợ lý AI" (Trung yêu cầu 29/11/2026): cùng cỡ 48 px, cùng màu `bg-brand-strong`, cùng bóng đổ, cùng ẩn/hiện khi cuộn.
//   Từ 17/12/2026 (Đại đổi quyết định, chờ Trung duyệt PR): tròn chỉ có biểu tượng ở mọi cỡ màn hình; trước đó từ 640 px có thêm chữ (Trung yêu cầu 29/11/2026).
//   Figma vẽ nút tròn 52 px màu #49BCE2; không theo vì hai nút nằm chồng nhau phải cùng kiểu, và biểu tượng trắng trên #49BCE2 chỉ khoảng 2,3 : 1 (dưới 3 : 1, WCAG 1.4.11).

export function ChatBubble() {
  const { status, user } = useAuth();
  const { pathname } = useLocation();
  const visible = isBubbleVisible({ status, vaiTro: user?.vaiTro, pathname });
  if (!visible) return null;
  // Đổi người dùng (khách đăng nhập, Bệnh nhân đăng xuất) là gắn lại từ đầu: bảng đóng, hội thoại và nháp của người trước mất theo
  const isPatient = status === 'authenticated';
  return isPatient ? (
    <PatientBubble key="patient" />
  ) : (
    <BubbleLauncherAndPanel key="guest" unread={0} />
  );
}

// Tách riêng để chỉ Bệnh nhân mới thăm dò số chưa đọc (khách gọi API chat sẽ bị 401)
function PatientBubble() {
  const unread = useChatUnreadCount();
  return <BubbleLauncherAndPanel unread={unread} patient />;
}

function BubbleLauncherAndPanel({
  unread,
  patient = false,
}: {
  unread: number;
  patient?: boolean;
}) {
  const location = useLocation();
  const { key } = location;
  const navigate = useNavigate();
  const wide = useMediaQuery(BUBBLE_WIDE_QUERY);
  // `openKey` = khoá vị trí lúc mở; null = đóng. Màn hẹp: đổi trang (bấm "Nhắn bác sĩ", liên kết...) thì đóng; màn rộng: giữ mở (nếp khung Trợ lý AI)
  const [openKey, setOpenKey] = useState<string | null>(null);

  // Vừa đăng nhập từ bong bóng: địa chỉ mang dấu mở. Bước 1 (effect) xoá dấu bằng `replace` (tải lại trang không tự mở nữa);
  // bước 2 (lúc vẽ) khi dấu đã mất mới mở, vì xoá dấu đổi `key` của vị trí, mở trước thì màn hẹp sẽ coi là đổi trang và đóng ngay.
  const openRequested = patient && location.hash === CHAT_BUBBLE_OPEN_HASH;
  const [pendingOpen, setPendingOpen] = useState(openRequested);
  useEffect(() => {
    if (!openRequested) return;
    void navigate(
      { pathname: location.pathname, search: location.search },
      { replace: true, state: location.state as unknown },
    );
  }, [
    openRequested,
    navigate,
    location.pathname,
    location.search,
    location.state,
  ]);
  if (pendingOpen && !openRequested) {
    setPendingOpen(false);
    setOpenKey(key);
  }

  if (openKey !== null) {
    if (!wide && openKey !== key) setOpenKey(null);
    else if (openKey !== key) setOpenKey(key);
  }
  const open = openKey !== null && (wide || openKey === key);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  const closeSilently = useCallback(() => setOpenKey(null), []);
  const close = useCallback(() => {
    setOpenKey(null);
    launcherRef.current?.focus();
  }, []);
  // Mở bảng này thì bảng Trợ lý AI đóng (hai bảng cùng một chỗ). Bảng nằm bên trái cột nút nên không che bong bóng (30/11/2026); nút chỉ tự ẩn khi cuộn xuống lúc không mở bảng nào
  const openPanel = useExclusiveFloatingPanel(
    BUBBLE_OWNER,
    open,
    closeSilently,
  );
  const hiddenByScroll = useLauncherHiddenByScroll(
    location.pathname,
    openPanel,
  );

  return (
    <>
      <button
        ref={launcherRef}
        type="button"
        aria-label={bubbleLabel(unread)}
        title={bubbleLabel(unread)}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => (open ? close() : setOpenKey(key))}
        // Cùng lớp với nút Trợ lý AI (`chatbot-widget.tsx`), chỉ khác đáy: ngay trên nút đó. Ẩn dưới 640 px từ Bước 4 của đặt lịch (A-04)
        className={`fixed right-4 ${BUBBLE_LAUNCHER_BOTTOM} z-30 inline-flex ${FLOATING_LAUNCHER_SIZE} items-center justify-center rounded-full bg-brand-strong text-white shadow-lg hover:bg-cyan-800 ${floatingLauncherScrollClass(hiddenByScroll)} ${floatingLauncherNarrowClass(location.pathname)}`}
      >
        <MessageSquare aria-hidden="true" className="size-6 shrink-0" />
        {unread > 0 && (
          <span
            aria-hidden="true"
            className="absolute -top-1 -right-1 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-white bg-danger px-1 text-[10px] leading-none font-bold text-white"
          >
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>
      {open &&
        (patient ? (
          <MiniChat
            id={panelId}
            wide={wide}
            launcherRef={launcherRef}
            onClose={close}
          />
        ) : (
          <GuestPanel
            id={panelId}
            wide={wide}
            launcherRef={launcherRef}
            onClose={close}
          />
        ))}
    </>
  );
}

// Nhắn tin bắt buộc đăng nhập vai Bệnh nhân (2.4.20, 2.4.21 TĐK). Khách thấy lời mời; đăng nhập (hay đăng ký rồi đăng nhập) xong quay lại trang đang xem
// và bong bóng tự mở (MH7).
function GuestPanel({
  id,
  wide,
  launcherRef,
  onClose,
}: {
  id: string;
  wide: boolean;
  launcherRef: RefObject<HTMLButtonElement | null>;
  onClose: () => void;
}) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const { pathname, search } = useLocation();
  const returnTo = { from: `${pathname}${search}${CHAT_BUBBLE_OPEN_HASH}` };
  return (
    <BubblePanelShell
      id={id}
      wide={wide}
      launcherRef={launcherRef}
      headingRef={headingRef}
      onClose={onClose}
    >
      <div className="m-auto flex max-w-sm flex-col items-center gap-4 p-6 text-center">
        <MessageSquare
          aria-hidden="true"
          className="size-10 text-brand-strong"
        />
        <p className="text-sm text-gray-700">
          Đăng nhập bằng tài khoản Bệnh nhân để nhắn tin với bác sĩ hoặc lễ tân
          của CLINIX.
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          <Link
            to={LOGIN_PATH}
            state={returnTo}
            className="inline-flex min-h-11 items-center rounded-xl bg-brand-strong px-5 text-sm font-semibold text-white hover:bg-cyan-800"
          >
            Đăng nhập
          </Link>
          <Link
            to={REGISTER_PATH}
            state={returnTo}
            className="inline-flex min-h-11 items-center rounded-xl border border-gray-300 px-5 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            Đăng ký
          </Link>
        </div>
      </div>
    </BubblePanelShell>
  );
}

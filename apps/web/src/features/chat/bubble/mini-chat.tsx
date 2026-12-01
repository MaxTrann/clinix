import { Plus, X } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react';
import { Link } from 'react-router';
import { getSelectedBranch } from '../../../shared/branch-selection';
import {
  PATIENT_CHAT_PATH,
  chatConversationPath,
} from '../../../shared/routes/chat-paths';
import type { ConversationListItem } from '../api/chat-types';
import {
  useChatConnection,
  useChatConnectionStatus,
} from '../realtime/chat-connection';
import { BranchPickerInline } from '../start/branch-picker-dialog';
import { StartThread } from '../start/start-thread';
import { unreadText } from '../workspace/chat-format';
import { MessageThread } from '../workspace/message-thread';
import { PartnerAvatar } from '../workspace/partner-avatar';
import { useConversationList } from '../workspace/use-conversation-list';
import { NarrowBubbleFrame, WideBubbleFrame } from './bubble-frames';
import { MINI_CHAT_TITLE } from './bubble-text';

// Khung chat thu nhỏ mở từ bong bóng `[đề xuất]` (Figma chỉ vẽ bong bóng, không vẽ bảng khi mở; Trung chốt hành vi 29/11/2026):
// - MẶC ĐỊNH mở hội thoại với lễ tân của "chi nhánh đang chọn" ở trang chủ (`shared/branch-selection`); "Toàn quốc" hay chưa chọn ⇒ chọn chi nhánh ngay trong khung.
//   Chưa có hội thoại thì là khung trước tin đầu (`StartThread`: mở khung KHÔNG tạo hội thoại; đã có thì mở thẳng hội thoại đó).
// - Chỉ liệt kê các hội thoại ĐÃ CÓ (một CỘT dọc bên trái khung tin, không bộ lọc, không ô tìm; Trung đổi từ dải chip ngang 01/12/2026 vì cột dễ dùng hơn);
//   việc tìm, lọc, nhắn bác sĩ làm ở trang Tin nhắn đầy đủ.
// - Dùng lại `MessageThread`, `StartThread` của trang Tin nhắn: cùng API, cùng luật gửi lại `maGui`, cùng tệp đính kèm. Hội thoại đang mở giữ trong state
//   (không trên đường dẫn), để đổi trang công khai không mất hội thoại và không chèn tham số lạ vào đường dẫn của trang khác.
type View =
  | { kind: 'choose-branch' }
  | { kind: 'start'; chiNhanhId: string }
  | { kind: 'thread'; id: string };

/** Hội thoại lễ tân mặc định: chi nhánh đang chọn, hoặc phải chọn khi đang ở "Toàn quốc". */
function receptionView(): View {
  const chiNhanhId = getSelectedBranch()?.chiNhanhId ?? null;
  return chiNhanhId === null
    ? { kind: 'choose-branch' }
    : { kind: 'start', chiNhanhId };
}

const viewKey = (view: View): string =>
  view.kind === 'thread'
    ? view.id
    : view.kind === 'start'
      ? `cn:${view.chiNhanhId}`
      : 'chon-chi-nhanh';

interface PanelShellProps {
  id: string;
  wide: boolean;
  launcherRef: RefObject<HTMLButtonElement | null>;
  headingRef: RefObject<HTMLHeadingElement | null>;
  onClose: () => void;
  /** Đường "Mở trang Tin nhắn" (Bệnh nhân); khách không có. */
  fullPagePath?: string;
  children: ReactNode;
}

/** Khung chung của bảng (khách và Bệnh nhân). Đầu bảng cùng kiểu với bảng Trợ lý AI: tiêu đề, (liên kết mở trang đầy đủ), nút đóng. */
export function BubblePanelShell({
  id,
  wide,
  launcherRef,
  headingRef,
  onClose,
  fullPagePath,
  children,
}: PanelShellProps) {
  const body = (
    <>
      <header className="flex shrink-0 items-center gap-2 border-b border-gray-200 bg-white px-3 py-2">
        <h2
          ref={headingRef}
          tabIndex={-1}
          className="min-w-0 flex-1 text-base font-semibold text-gray-900"
        >
          {MINI_CHAT_TITLE}
        </h2>
        {fullPagePath && (
          <Link
            to={fullPagePath}
            className="text-sm font-medium text-brand-strong underline-offset-2 hover:underline"
          >
            Mở trang Tin nhắn
          </Link>
        )}
        <button
          type="button"
          aria-label="Đóng khung tin nhắn"
          onClick={onClose}
          className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg text-gray-600 hover:bg-gray-100"
        >
          <X aria-hidden="true" className="size-5" />
        </button>
      </header>
      <div className="flex min-h-0 flex-1 flex-col">{children}</div>
    </>
  );
  return wide ? (
    <WideBubbleFrame
      id={id}
      label={MINI_CHAT_TITLE}
      focusRef={headingRef}
      onClose={onClose}
    >
      {body}
    </WideBubbleFrame>
  ) : (
    <NarrowBubbleFrame
      id={id}
      label={MINI_CHAT_TITLE}
      focusRef={headingRef}
      returnFocusRef={launcherRef}
      onClose={onClose}
    >
      {body}
    </NarrowBubbleFrame>
  );
}

interface MiniChatProps {
  id: string;
  wide: boolean;
  launcherRef: RefObject<HTMLButtonElement | null>;
  onClose: () => void;
}

/** Bảng của Bệnh nhân. Chỉ gắn khi bảng mở. */
export function MiniChat({ id, wide, launcherRef, onClose }: MiniChatProps) {
  // Socket chỉ mở khi bảng mở (một kết nối mỗi tab, đếm nơi giữ; chat F2). Bảng đóng thì nhả, bong bóng vẫn có số chưa đọc nhờ thăm dò.
  useChatConnection();
  const connection = useChatConnectionStatus();
  // Đọc chi nhánh đang chọn MỘT lần lúc mở bảng; đổi chi nhánh ở trang chủ khi bảng đang mở không giật hội thoại đang xem
  const [view, setView] = useState<View>(receptionView);
  const list = useConversationList('tat-ca', '');
  const { refresh, markRowRead } = list;
  // Nháp theo hội thoại chỉ trong bộ nhớ của bảng (WCH-17: không kho trình duyệt)
  const [drafts] = useState(() => new Map<string, string>());
  const panelHeading = useRef<HTMLHeadingElement>(null);
  const threadHeading = useRef<HTMLHeadingElement>(null);
  const key = viewKey(view);
  const firstRender = useRef(true);

  // Đổi hội thoại ⇒ tiêu điểm về tiêu đề khung tin. Lần vẽ đầu để khung bảng tự đặt tiêu điểm vào tiêu đề bảng.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    threadHeading.current?.focus();
  }, [key]);

  const onActivity = useCallback(() => {
    void refresh().catch(() => {
      // Làm tươi lỗi thì giữ dải hội thoại cũ; lượt thăm dò sau thử lại
    });
  }, [refresh]);
  const selectedId = view.kind === 'thread' ? view.id : null;
  const onRead = useCallback(() => {
    if (selectedId !== null) markRowRead(selectedId);
  }, [markRowRead, selectedId]);
  const onDraftChange = useCallback(
    (text: string) => {
      if (text === '') drafts.delete(key);
      else drafts.set(key, text);
    },
    [drafts, key],
  );
  // Tin đầu đã gửi (hay đã có sẵn hội thoại với chi nhánh đó): thay khung trước tin đầu bằng hội thoại thật
  const openConversation = useCallback(
    (hoiThoaiId: string) => {
      setView({ kind: 'thread', id: hoiThoaiId });
      onActivity();
    },
    [onActivity],
  );

  const items = list.state.status === 'ready' ? list.state.data.items : [];

  return (
    <BubblePanelShell
      id={id}
      wide={wide}
      launcherRef={launcherRef}
      headingRef={panelHeading}
      onClose={onClose}
      fullPagePath={
        selectedId === null
          ? PATIENT_CHAT_PATH
          : chatConversationPath(PATIENT_CHAT_PATH, selectedId)
      }
    >
      {/* Hai cột: danh sách hội thoại bên trái, khung tin bên phải (cùng bố cục với trang Tin nhắn) */}
      <div className="flex min-h-0 flex-1">
        <ConversationColumn
          items={items}
          wide={wide}
          loading={list.state.status === 'loading'}
          failed={list.state.status === 'error'}
          selectedId={selectedId}
          receptionActive={view.kind !== 'thread'}
          onReception={() => setView(receptionView())}
          onSelect={(hoiThoaiId) => setView({ kind: 'thread', id: hoiThoaiId })}
          onRetry={list.retry}
        />
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          {connection.everConnected && connection.status !== 'connected' && (
            <p role="status" className="px-3 pt-2 text-xs text-gray-600">
              Đang nối lại, tin mới có thể đến chậm.
            </p>
          )}
          {/* `grid`: khối con (khung tin) giãn đầy phần còn lại của bảng */}
          <div className="grid min-h-0 flex-1">
            {view.kind === 'choose-branch' && (
              <BranchPickerInline
                onConfirm={(chiNhanhId) =>
                  setView({ kind: 'start', chiNhanhId })
                }
              />
            )}
            {view.kind === 'start' && (
              <StartThread
                key={key}
                target={{ kind: 'branch', chiNhanhId: view.chiNhanhId }}
                headingRef={threadHeading}
                initialDraft={drafts.get(key) ?? ''}
                onDraftChange={onDraftChange}
                onOpenConversation={openConversation}
                onBack={null}
                compact
              />
            )}
            {view.kind === 'thread' && (
              <MessageThread
                key={view.id}
                hoiThoaiId={view.id}
                role="BenhNhan"
                headingRef={threadHeading}
                initialDraft={drafts.get(view.id) ?? ''}
                onDraftChange={onDraftChange}
                onActivity={onActivity}
                onRead={onRead}
                onBack={null}
                compact
              />
            )}
          </div>
        </div>
      </div>
    </BubblePanelShell>
  );
}

// Một dòng của cột: dòng đang mở có viền trái và nền brand nhạt như trang Tin nhắn. Màn hẹp (bảng phủ toàn màn hình điện thoại) cột chỉ còn ảnh đại diện
// để chừa chỗ cho khung tin; tên vẫn nằm trong nút (ẩn với mắt) nên tên truy cập không đổi, và hiện khi rê chuột (`title`).
const rowTone = (active: boolean) =>
  active ? 'border-brand bg-brand-soft' : 'border-transparent hover:bg-gray-50';

/**
 * Cột các hội thoại đã có (cuộn dọc). Dòng đầu "Tin nhắn mới" (với lễ tân) đưa về khung lễ tân mặc định của chi nhánh đang chọn, và CHỈ hiện khi chưa có hội thoại lễ tân
 * nào: có rồi thì dòng đó trùng với hội thoại sẵn có (bấm vào chỉ mở lại đúng hội thoại ấy, trông như không có gì; Trung báo 01/12/2026). Nhắn lễ tân chi nhánh
 * khác thì dùng "Mở trang Tin nhắn".
 */
function ConversationColumn({
  items,
  wide,
  loading,
  failed,
  selectedId,
  receptionActive,
  onReception,
  onSelect,
  onRetry,
}: {
  items: ConversationListItem[];
  wide: boolean;
  loading: boolean;
  failed: boolean;
  selectedId: string | null;
  receptionActive: boolean;
  onReception: () => void;
  onSelect: (hoiThoaiId: string) => void;
  onRetry: () => void;
}) {
  const row = `flex w-full min-w-0 items-center gap-2 border-l-3 py-2 text-left ${
    wide ? 'px-2.5' : 'justify-center px-1'
  }`;
  const showReception = !items.some((item) => item.loai === 'BenhNhan_LeTan');
  const name = wide
    ? 'line-clamp-2 min-w-0 flex-1 text-[13px] leading-[18px] break-words'
    : 'sr-only';
  return (
    <nav
      aria-label="Hội thoại của bạn"
      className={`flex shrink-0 flex-col overflow-y-auto border-r border-gray-200 ${
        wide ? 'w-44' : 'w-16'
      }`}
    >
      {showReception && (
        <button
          type="button"
          aria-pressed={receptionActive}
          onClick={onReception}
          title="Tin nhắn mới với lễ tân"
          className={`${row} ${rowTone(receptionActive)}`}
        >
          {/* Biểu tượng "+" (không phải toà nhà) để khác các hội thoại chi nhánh đã có: đây là bắt đầu hội thoại mới */}
          <span
            aria-hidden="true"
            className="flex size-[33.75px] shrink-0 items-center justify-center rounded-full bg-violet-100 text-violet-600"
          >
            <Plus className="size-[15px]" />
          </span>
          <span className={`${name} font-semibold text-gray-900`}>
            Tin nhắn mới
          </span>
        </button>
      )}
      {items.map((item) => {
        const active = item.id === selectedId;
        const unread = unreadText(item.soTinChuaDoc);
        return (
          <button
            key={item.id}
            type="button"
            aria-pressed={active}
            onClick={() => onSelect(item.id)}
            title={item.doiTac.tenHienThi}
            className={`${row} ${rowTone(active)}`}
          >
            <span className="relative shrink-0">
              <PartnerAvatar
                vaiTro={item.doiTac.vaiTro}
                name={item.doiTac.tenHienThi}
                size="sm"
              />
              {unread && !wide && (
                // Màn hẹp: số chưa đọc nằm ở góc ảnh đại diện (số đọc được nằm ở nhãn ẩn bên dưới)
                <span
                  aria-hidden="true"
                  className="absolute -top-1 -right-1 rounded-full bg-red-500 px-1 text-[10px] leading-4 font-bold text-white"
                >
                  {unread}
                </span>
              )}
            </span>
            <span className={`${name} text-gray-800`}>
              {item.doiTac.tenHienThi}
            </span>
            {unread && (
              <span
                className={
                  wide
                    ? 'shrink-0 rounded-full bg-red-500 px-1.5 text-[11px] leading-[16.5px] font-bold text-white'
                    : 'sr-only'
                }
              >
                <span className="sr-only">, chưa đọc </span>
                {unread}
              </span>
            )}
          </button>
        );
      })}
      {loading && (
        <span className="px-2.5 py-2 text-xs text-gray-500">
          {wide ? 'Đang tải hội thoại…' : '…'}
        </span>
      )}
      {failed && (
        <button
          type="button"
          onClick={onRetry}
          className="px-2.5 py-2 text-left text-xs font-medium text-brand-strong underline"
        >
          {wide ? 'Không tải được hội thoại · Thử lại' : 'Thử lại'}
        </button>
      )}
    </nav>
  );
}

import { X } from 'lucide-react';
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
import { useConversationList } from '../workspace/use-conversation-list';
import { NarrowBubbleFrame, WideBubbleFrame } from './bubble-frames';
import { MINI_CHAT_TITLE } from './bubble-text';

// Khung chat thu nhỏ mở từ bong bóng `[đề xuất]` (Figma chỉ vẽ bong bóng, không vẽ bảng khi mở; Trung chốt hành vi 29/11/2026):
// - MẶC ĐỊNH mở hội thoại với lễ tân của "chi nhánh đang chọn" ở trang chủ (`shared/branch-selection`); "Toàn quốc" hay chưa chọn ⇒ chọn chi nhánh ngay trong khung.
//   Chưa có hội thoại thì là khung trước tin đầu (`StartThread`: mở khung KHÔNG tạo hội thoại; đã có thì mở thẳng hội thoại đó).
// - Chỉ liệt kê các hội thoại ĐÃ CÓ (một dải chip ở trên, không bộ lọc, không ô tìm); việc tìm, lọc, nhắn bác sĩ làm ở trang Tin nhắn đầy đủ.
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
      <ConversationStrip
        items={items}
        loading={list.state.status === 'loading'}
        failed={list.state.status === 'error'}
        selectedId={selectedId}
        receptionActive={view.kind !== 'thread'}
        onReception={() => setView(receptionView())}
        onSelect={(hoiThoaiId) => setView({ kind: 'thread', id: hoiThoaiId })}
        onRetry={list.retry}
      />
      {connection.everConnected && connection.status !== 'connected' && (
        <p role="status" className="px-3 pt-2 text-xs text-gray-600">
          Đang nối lại, tin mới có thể đến chậm.
        </p>
      )}
      {/* `grid`: khối con (khung tin) giãn đầy phần còn lại của bảng */}
      <div className="grid min-h-0 flex-1">
        {view.kind === 'choose-branch' && (
          <BranchPickerInline
            onConfirm={(chiNhanhId) => setView({ kind: 'start', chiNhanhId })}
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
          />
        )}
      </div>
    </BubblePanelShell>
  );
}

const CHIP =
  'inline-flex min-h-9 max-w-[12rem] shrink-0 items-center gap-1.5 rounded-full border px-3 text-sm';
const chipTone = (active: boolean) =>
  active
    ? 'border-brand-strong bg-brand-strong text-white'
    : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50';

/** Dải các hội thoại đã có (cuộn ngang). Chip đầu "Lễ tân" luôn đưa về hội thoại lễ tân mặc định của chi nhánh đang chọn. */
function ConversationStrip({
  items,
  loading,
  failed,
  selectedId,
  receptionActive,
  onReception,
  onSelect,
  onRetry,
}: {
  items: ConversationListItem[];
  loading: boolean;
  failed: boolean;
  selectedId: string | null;
  receptionActive: boolean;
  onReception: () => void;
  onSelect: (hoiThoaiId: string) => void;
  onRetry: () => void;
}) {
  return (
    <nav
      aria-label="Hội thoại của bạn"
      className="flex shrink-0 items-center gap-2 overflow-x-auto border-b border-gray-200 px-3 py-2"
    >
      <button
        type="button"
        aria-pressed={receptionActive}
        onClick={onReception}
        className={`${CHIP} ${chipTone(receptionActive)}`}
      >
        Lễ tân
      </button>
      {items.map((item) => {
        const active = item.id === selectedId;
        const unread = unreadText(item.soTinChuaDoc);
        return (
          <button
            key={item.id}
            type="button"
            aria-pressed={active}
            onClick={() => onSelect(item.id)}
            className={`${CHIP} ${chipTone(active)}`}
          >
            <span className="truncate">{item.doiTac.tenHienThi}</span>
            {unread && (
              <span className="shrink-0 rounded-full bg-danger px-1.5 text-xs font-semibold text-white">
                <span className="sr-only">, chưa đọc </span>
                {unread}
              </span>
            )}
          </button>
        );
      })}
      {loading && (
        <span className="shrink-0 text-xs text-gray-500">
          Đang tải hội thoại…
        </span>
      )}
      {failed && (
        <button
          type="button"
          onClick={onRetry}
          className="shrink-0 text-xs font-medium text-brand-strong underline"
        >
          Không tải được hội thoại · Thử lại
        </button>
      )}
    </nav>
  );
}

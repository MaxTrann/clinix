import { SquarePen, X } from 'lucide-react';
import { useRef, useState, type RefObject } from 'react';
import { flushSync } from 'react-dom';
import type { Conversation } from '../state/use-conversation';
import { CHATBOT_TEXT } from './chatbot-text';
import { Composer } from './composer';
import { MessageList } from './message-list';
import { NewChatSheet } from './new-chat-sheet';
import { Banner } from './notice-banner';

const HEADER_BUTTON_CLASS =
  'inline-flex size-10 items-center justify-center rounded-lg text-gray-600 hover:bg-gray-100';

// Thân khung chat, đứng trong `WideFrame` hay `NarrowFrame`. Thứ tự (PLAN 5.14): tiêu đề, banner (luôn ghim), danh sách tin, ô nhập.
// Lịch sử và bản nháp nằm ở `ChatbotWidget`, nên đổi giữa màn rộng và màn hẹp không mất gì. Riêng bảng hỏi lại nằm ở đây để tự mất
// khi khung đóng hay đăng xuất.
export function ChatbotPanel({
  conversation,
  draft,
  focusRef,
  trapTab,
  onDraftChange,
  onSend,
  onQuick,
  onClear,
  onClose,
}: {
  conversation: Conversation;
  draft: string;
  focusRef: RefObject<HTMLElement | null>;
  // true ở màn hẹp (khung là hộp modal)
  trapTab: boolean;
  onDraftChange: (value: string) => void;
  onSend: () => void;
  onQuick: (question: string) => void;
  onClear: () => void;
  onClose: () => void;
}) {
  const [asking, setAsking] = useState(false);
  const newChatRef = useRef<HTMLButtonElement>(null);

  // Cả hai lối đóng bảng dùng `flushSync`: vẽ lại NGAY để gỡ `inert` rồi mới đặt tiêu điểm, vì trình duyệt bỏ qua `focus()` vào vùng còn `inert`
  function keepChat() {
    flushSync(() => setAsking(false));
    newChatRef.current?.focus();
  }

  function startNewChat() {
    flushSync(() => {
      onClear();
      setAsking(false);
    });
    focusRef.current?.focus();
  }

  return (
    <>
      {/* Bảng hỏi lại mở thì mọi thứ phía sau không nhận tiêu điểm và không bấm được */}
      <div inert={asking} className="flex min-h-0 flex-1 flex-col">
        <header className="flex shrink-0 items-center justify-between gap-2 border-b border-gray-200 bg-white px-3 py-2">
          <h2 className="text-base font-semibold text-gray-900">
            {CHATBOT_TEXT.title}
          </h2>
          <div className="flex items-center gap-2">
            {conversation.exchanges.length > 0 && (
              <button
                ref={newChatRef}
                type="button"
                aria-label={CHATBOT_TEXT.newChat}
                title={CHATBOT_TEXT.newChat}
                onClick={() => setAsking(true)}
                className={HEADER_BUTTON_CLASS}
              >
                <SquarePen aria-hidden="true" className="size-5" />
              </button>
            )}
            <button
              type="button"
              aria-label={CHATBOT_TEXT.close}
              onClick={onClose}
              className={HEADER_BUTTON_CLASS}
            >
              <X aria-hidden="true" className="size-5" />
            </button>
          </div>
        </header>
        <Banner />
        <MessageList
          exchanges={conversation.exchanges}
          quickEnabled={!conversation.busy}
          onQuick={onQuick}
          onRetry={() => void conversation.retry()}
        />
        <Composer
          draft={draft}
          busy={conversation.busy}
          focusRef={focusRef}
          onDraftChange={onDraftChange}
          onSend={onSend}
        />
      </div>
      {asking && (
        <NewChatSheet
          trapTab={trapTab}
          onConfirm={startNewChat}
          onKeep={keepChat}
        />
      )}
    </>
  );
}

import { useEffect, useId, useRef, type KeyboardEvent } from 'react';
import { CHATBOT_TEXT } from './chatbot-text';

// Bảng hỏi lại ở ĐÁY khung chat trước khi bắt đầu cuộc trò chuyện mới (Đại chốt 17/12/2026). Chỉ che khung chat, không che trang.
// `Esc` và `Tab` được bắt ngay trên bảng rồi `stopPropagation`: khung rộng nghe `Esc` ở hộp bao ngoài, khung hẹp (`useModalDialog`)
// nghe ở `document`. Để lọt lên đó thì `Esc` đóng cả khung chat, còn vòng Tab của khung hẹp đưa tiêu điểm vào vùng đang `inert`.
export function NewChatSheet({
  trapTab,
  onConfirm,
  onKeep,
}: {
  // Khung hẹp là hộp modal nên Tab đi vòng trong bảng; khung rộng không chặn trang nên không bẫy Tab
  trapTab: boolean;
  onConfirm: () => void;
  onKeep: () => void;
}) {
  const titleId = useId();
  const textId = useId();
  const confirmRef = useRef<HTMLButtonElement>(null);
  const keepRef = useRef<HTMLButtonElement>(null);

  // Tiêu điểm đầu ở lựa chọn KHÔNG xoá gì: lỡ bấm Enter cũng không mất hội thoại
  useEffect(() => {
    keepRef.current?.focus();
  }, []);

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      onKeep();
      return;
    }
    if (event.key !== 'Tab' || !trapTab) return;
    event.stopPropagation();
    // Hai nút: đang ở nút mà phía đi tới vẫn còn nút kia thì để trình duyệt tự đi, ngoài ra đưa vòng về đầu bên kia
    const [from, to] = event.shiftKey
      ? [keepRef.current, keepRef]
      : [confirmRef.current, confirmRef];
    if (event.target === from) return;
    event.preventDefault();
    to.current?.focus();
  }

  return (
    // Vùng mờ: bấm ra ngoài bảng là giữ cuộc đang có
    <div
      className="absolute inset-0 z-10 flex items-end bg-gray-900/35"
      onClick={(event) => {
        if (event.target === event.currentTarget) onKeep();
      }}
    >
      {/* `tabIndex={-1}`: bấm vào chữ thì tiêu điểm ở lại bảng, không rơi về `body`, nên `Esc` vẫn bắt được ở đây */}
      <div
        role="alertdialog"
        aria-labelledby={titleId}
        aria-describedby={textId}
        tabIndex={-1}
        onKeyDown={handleKeyDown}
        className="w-full rounded-t-2xl bg-white px-4 pt-5 pb-3 shadow-2xl"
      >
        <h3 id={titleId} className="text-base font-semibold text-gray-900">
          {CHATBOT_TEXT.newChatTitle}
        </h3>
        <p id={textId} className="mt-1 text-sm text-gray-600">
          {CHATBOT_TEXT.newChatText}
        </p>
        <button
          ref={confirmRef}
          type="button"
          onClick={onConfirm}
          className="mt-4 flex min-h-11 w-full items-center justify-center rounded-xl bg-brand-strong px-4 text-sm font-semibold text-white hover:bg-cyan-800"
        >
          {CHATBOT_TEXT.newChat}
        </button>
        <button
          ref={keepRef}
          type="button"
          onClick={onKeep}
          className="mt-1 flex min-h-11 w-full items-center justify-center rounded-xl px-4 text-sm font-semibold text-gray-700 hover:bg-gray-100"
        >
          {CHATBOT_TEXT.newChatKeep}
        </button>
      </div>
    </div>
  );
}

import {
  useEffect,
  useRef,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import { createPortal } from 'react-dom';
import { useInertBackground } from '../../../shared/hooks/use-inert-background';
import { useModalDialog } from '../../../shared/hooks/use-modal-dialog';
import { CHAT_PANEL_WIDE_POSITION } from '../../../shared/ui/floating-panels';

interface BubbleFrameProps {
  id: string;
  label: string;
  // Phần tử nhận tiêu điểm khi mở (tiêu đề của bảng)
  focusRef: RefObject<HTMLElement | null>;
  onClose: () => void;
  children: ReactNode;
}

// Màn rộng (từ 640 px): bảng 520 × 500 nằm bên trái cột nút, KHÔNG chặn trang (không `aria-modal`, không bẫy Tab), giống bảng Trợ lý AI
// (PLAN chatbot 5.14) để hai bảng nổi cư xử như nhau. Esc đóng khi tiêu điểm ở trong bảng.
export function WideBubbleFrame({
  id,
  label,
  focusRef,
  onClose,
  children,
}: BubbleFrameProps) {
  useEffect(() => {
    focusRef.current?.focus();
  }, [focusRef]);

  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === 'Escape') {
      event.preventDefault();
      onClose();
    }
  }

  return (
    <section
      id={id}
      role="dialog"
      aria-label={label}
      onKeyDown={onKeyDown}
      // Cùng chỗ với bảng Trợ lý AI (bên trái cột nút), rộng hơn vì có cột hội thoại (`CHAT_PANEL_WIDE_POSITION`)
      className={`${CHAT_PANEL_WIDE_POSITION} flex flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xl`}
    >
      {children}
    </section>
  );
}

// Màn hẹp (dưới 640 px): toàn màn hình, modal thật (nền `inert`, khoá cuộn, bẫy Tab, Esc đóng, trả tiêu điểm về bong bóng).
// Thứ tự hai hook theo chú thích của `useInertBackground`: gỡ `inert` trước rồi mới trả tiêu điểm.
export function NarrowBubbleFrame({
  id,
  label,
  focusRef,
  returnFocusRef,
  onClose,
  children,
}: BubbleFrameProps & { returnFocusRef: RefObject<HTMLElement | null> }) {
  const sheetRef = useRef<HTMLDivElement>(null);
  useInertBackground(sheetRef);
  useModalDialog({
    open: true,
    dialogRef: sheetRef,
    initialFocusRef: focusRef,
    returnFocusRef,
    onClose,
  });
  return createPortal(
    <div
      ref={sheetRef}
      id={id}
      role="dialog"
      aria-modal="true"
      aria-label={label}
      className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-white"
    >
      {children}
    </div>,
    document.body,
  );
}

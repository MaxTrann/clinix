// Hằng và chữ của bong bóng Tin nhắn (tách khỏi file component theo luật fast refresh: file component chỉ export component).

/** Tên bảng ở kho bảng nổi dùng chung (`shared/ui/floating-panels.ts`). */
export const BUBBLE_OWNER = 'chat';
export const BUBBLE_LABEL = 'Tin nhắn';
export const MINI_CHAT_TITLE = 'Tin nhắn';
// Ngưỡng màn rộng bằng khung Trợ lý AI (PLAN chatbot 5.14): từ 640 px là bảng nổi không chặn trang, hẹp hơn là toàn màn hình
export const BUBBLE_WIDE_QUERY = '(min-width: 640px)';

/** Nhãn đọc to của bong bóng, kèm số hội thoại chưa đọc nếu có. */
export function bubbleLabel(unread: number): string {
  return unread > 0
    ? `${BUBBLE_LABEL}, ${unread} hội thoại chưa đọc`
    : BUBBLE_LABEL;
}

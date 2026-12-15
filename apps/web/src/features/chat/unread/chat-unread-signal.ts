// Bộ phát tin "số hội thoại chưa đọc có thể đã đổi" (chat L-04, 14/12/2026). Số ở menu và ở bong bóng do `useChatUnreadCount` giữ trong STATE của hook và chỉ
// thăm dò 30 giây một lần, nên đánh dấu đã đọc xong mà số vẫn cũ tới 30 giây. Khung hội thoại gọi `notifyChatUnreadChanged()` ngay sau khi máy chủ nhận mốc
// đã đọc; mỗi hook đang gắn (menu, bong bóng) đã đăng ký sẽ hỏi lại số của CHÍNH nó ngay.
// Bộ phát chỉ giữ danh sách nơi nhận, KHÔNG giữ số: số vẫn ở state của hook, nên khung gỡ (đăng xuất, đổi vai trò) là số mất theo, không rò số sang tài khoản sau.

type Listener = () => void;

const listeners = new Set<Listener>();

/** Đăng ký nhận tin; trả hàm huỷ đăng ký (gọi khi gỡ khung). */
export function subscribeChatUnreadChanged(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Số nơi đang nhận tin. Chỉ để test chứng minh khung gỡ là bỏ đăng ký (không rò nơi nhận), không dùng ở mã chạy. */
export function countChatUnreadListeners(): number {
  return listeners.size;
}

/** Báo "số chưa đọc có thể đã đổi". Một nơi nhận ném lỗi không được làm hỏng nơi gọi hay các nơi nhận còn lại. */
export function notifyChatUnreadChanged(): void {
  // Sao chép trước khi duyệt: nơi nhận huỷ đăng ký ngay trong lúc nhận tin không làm lệch vòng duyệt
  for (const listener of [...listeners]) {
    try {
      listener();
    } catch {
      // Bỏ qua: nơi nhận tự giữ số cũ khi hỏi lại lỗi
    }
  }
}

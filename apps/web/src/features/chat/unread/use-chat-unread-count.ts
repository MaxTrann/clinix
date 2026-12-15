import { useCallback, useEffect, useRef, useState } from 'react';
import { usePolling } from '../../../shared/hooks/use-polling';
import { getChatUnreadCount } from '../api/chat-api';
import { subscribeChatMessages } from '../realtime/chat-connection';
import { subscribeChatUnreadChanged } from './chat-unread-signal';

// Số hội thoại có tin chưa đọc cho mục "Tin nhắn" ở menu (chat F1, PLAN chat 5.9, 5.13; Q15). Thăm dò 30 giây bằng vòng dùng chung với chuông (T10):
// tab ẩn tạm dừng, focus gọi ngay, mất mạng dừng, lỗi giữ số cũ. Router gọi MỘT lần cho khung đang mở rồi truyền số xuống menu, để `features/patient`
// và `features/doctor` không import `features/chat`. Số sống trong state của hook nên khung gỡ (đăng xuất, đổi vai trò) là số mất theo.
// L-04 (14/12/2026): ngoài vòng 30 giây, hook còn hỏi lại NGAY khi khung hội thoại báo đã đánh dấu đã đọc (`chat-unread-signal.ts`), để số ở menu hết trễ.

/** Nhịp thăm dò, bằng chuông thông báo (X1 M2 của chat đo ở 30 giây). */
export const CHAT_UNREAD_POLL_MS = 30_000;

/** Tin của người khác đến qua kết nối thời gian thực: hỏi lại số sau chừng này, nhiều tin liên tiếp gộp thành MỘT lần hỏi. */
export const CHAT_PUSH_REFRESH_MS = 500;

/** Chưa có lần đọc nào thành công ⇒ 0 (ẩn số, không hiện số giả). */
export function useChatUnreadCount(): number {
  const [count, setCount] = useState(0);
  // Số thứ tự lời gọi: vòng thăm dò và lần hỏi ngay cùng ghi vào một state, nên lời gọi CŨ về chậm (sau một lời gọi mới hơn đã ghi) không được đè số mới.
  const issued = useRef(0);
  const applied = useRef(0);

  const load = useCallback(async (signal: AbortSignal) => {
    issued.current += 1;
    const sequence = issued.current;
    const value = await getChatUnreadCount(signal);
    // Hook đã gỡ (signal bị huỷ), hay đã có lời gọi mới hơn ghi rồi: bỏ kết quả này
    if (signal.aborted || sequence < applied.current) return;
    applied.current = sequence;
    setCount(value);
  }, []);
  usePolling(load, CHAT_UNREAD_POLL_MS);

  useEffect(() => {
    const controller = new AbortController();
    const unsubscribe = subscribeChatUnreadChanged(() => {
      // Hỏi lỗi thì giữ số cũ, không hộp lỗi (như vòng thăm dò); vòng 30 giây vẫn chạy tiếp
      load(controller.signal).catch(() => undefined);
    });
    // Tin của người khác đến qua socket thì số hội thoại chưa đọc có thể tăng. Tin thứ hai trở đi trong cùng cửa sổ chờ bị bỏ qua (đã có lần hỏi hẹn sẵn)
    let timer: ReturnType<typeof setTimeout> | undefined;
    const unlisten = subscribeChatMessages(({ tinNhan }) => {
      if (tinNhan.laCuaToi || timer !== undefined) return;
      timer = setTimeout(() => {
        timer = undefined;
        load(controller.signal).catch(() => undefined);
      }, CHAT_PUSH_REFRESH_MS);
    });
    return () => {
      // Gỡ khung: bỏ đăng ký, bỏ hẹn giờ và huỷ lời gọi đang bay, nên không có `setState` sau khi gỡ
      unsubscribe();
      unlisten();
      clearTimeout(timer);
      controller.abort();
    };
  }, [load]);

  return count;
}

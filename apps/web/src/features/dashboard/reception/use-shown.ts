import { useState } from 'react';
import type { RemoteState } from '../../../shared/hooks/use-remote';

// Đang tải LẠI sau một kết quả tốt thì vẫn hiện bản đang có: thẻ và bảng không nhấp nháy sau mỗi thao tác, nút vừa bấm không bị gỡ khỏi trang. Lần tải đầu, lỗi và
// lần thử lại sau lỗi giữ nguyên trạng thái của `useRemote` (không hiện lại số cũ sau khi máy chủ đã từ chối). `refreshing`: bản đang hiện sắp được thay.
export function useShown<T>(state: RemoteState<T>): {
  shown: RemoteState<T>;
  refreshing: boolean;
} {
  // Kết quả đã xong gần nhất (tốt hoặc lỗi), cập nhật ngay trong lúc render (mẫu "state từ lần render trước" của React). `useRemote` giữ nguyên tham chiếu của
  // kết quả đã xong, còn "đang tải" là đối tượng mới mỗi lần nên không được đem so
  const [settled, setSettled] = useState<RemoteState<T>>(state);
  if (state.status !== 'loading' && state !== settled) setSettled(state);
  const refreshing = state.status === 'loading' && settled.status === 'ready';
  return { shown: refreshing ? settled : state, refreshing };
}

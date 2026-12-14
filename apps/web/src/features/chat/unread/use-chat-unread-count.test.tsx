import { act, renderHook } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setApiAuthHooks } from '../../../shared/api/auth-hooks';
import { fakeSocketIo } from '../../../test/fake-socket-io';
import { useChatConnection } from '../realtime/chat-connection';
import { message } from '../testing/fake-chat-api';
import {
  countChatUnreadListeners,
  notifyChatUnreadChanged,
  subscribeChatUnreadChanged,
} from './chat-unread-signal';
import {
  CHAT_PUSH_REFRESH_MS,
  CHAT_UNREAD_POLL_MS,
  useChatUnreadCount,
} from './use-chat-unread-count';

// chat L-04 (14/12/2026) — số "Tin nhắn" ở menu và bong bóng làm mới NGAY sau khi đánh dấu đã đọc (WCH-21; mã ca CUN-nn là [đề xuất]). Hook được thử riêng với
// `fetch` do test điều khiển từng lời gọi (trả lời theo thứ tự tuỳ ý), đồng hồ giả. Phần nối với khung hội thoại thật ở `workspace/chat-unread-menu.test.tsx`.

interface PendingCall {
  signal: AbortSignal | null | undefined;
  settle: (reply: Response | Error) => void;
}

let calls: PendingCall[];
let consoleError: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  vi.useFakeTimers();
  fakeSocketIo.reset();
  calls = [];
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    get: () => 'visible',
  });
  Object.defineProperty(navigator, 'onLine', {
    configurable: true,
    get: () => true,
  });
  setApiAuthHooks({
    getAccessToken: () => 'token-gia',
    recoverFromUnauthorized: async () => false,
  });
  vi.stubGlobal(
    'fetch',
    vi.fn(
      (_input: RequestInfo | URL, init?: RequestInit) =>
        new Promise<Response>((resolve, reject) => {
          calls.push({
            signal: init?.signal,
            settle: (reply) =>
              reply instanceof Error ? reject(reply) : resolve(reply),
          });
          // Huỷ thì lời gọi bay kết thúc bằng AbortError như trình duyệt thật
          init?.signal?.addEventListener('abort', () =>
            reject(new DOMException('Aborted', 'AbortError')),
          );
        }),
    ),
  );
  consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  setApiAuthHooks(null);
  Reflect.deleteProperty(document, 'visibilityState');
  Reflect.deleteProperty(navigator, 'onLine');
});

const counted = (count: number) =>
  new Response(JSON.stringify({ soHoiThoaiChuaDoc: count }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });

const failed = () =>
  new Response(JSON.stringify({ maLoi: 'LOI_HE_THONG', thongBao: 'Lỗi' }), {
    status: 500,
    headers: { 'Content-Type': 'application/json' },
  });

async function flush(ms = 0) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

/** Trả lời lời gọi thứ `index` (0 = lời gọi đầu tiên) rồi chờ hook xử lý. */
async function reply(index: number, outcome: Response | Error) {
  calls[index]!.settle(outcome);
  await flush();
}

async function notify() {
  await act(async () => {
    notifyChatUnreadChanged();
    await vi.advanceTimersByTimeAsync(0);
  });
}

/** Gắn hook rồi trả lời lời gọi đầu bằng `first` (nếu có). */
async function mount(first: number | null = null) {
  const view = renderHook(() => useChatUnreadCount());
  await flush();
  if (first !== null) await reply(0, counted(first));
  return view;
}

describe('useChatUnreadCount — vòng thăm dò cũ vẫn giữ (WCH-01)', () => {
  it('WCH-21 CUN-01 gọi ngay khi gắn, rồi đúng mỗi 30 giây; chưa đủ 30 giây thì không gọi; chưa đọc được lần nào ⇒ 0', async () => {
    const { result } = await mount();
    expect(calls).toHaveLength(1);
    expect(result.current).toBe(0);
    await reply(0, counted(3));
    expect(result.current).toBe(3);
    await flush(CHAT_UNREAD_POLL_MS - 1);
    expect(calls).toHaveLength(1);
    await flush(1);
    expect(calls).toHaveLength(2);
  });
});

describe('useChatUnreadCount — làm mới ngay khi có tin báo (WCH-21, L-04)', () => {
  it('WCH-21 CUN-02 báo "số chưa đọc đã đổi" ⇒ đúng MỘT lời gọi mới ngay (đồng hồ giả không tiến); số mới hiện ra, và vòng 30 giây vẫn tiếp tục', async () => {
    const { result } = await mount(1);
    expect(calls).toHaveLength(1);
    await notify();
    expect(calls).toHaveLength(2);
    expect(result.current).toBe(1);
    await reply(1, counted(0));
    expect(result.current).toBe(0);
    expect(calls).toHaveLength(2);
    await flush(CHAT_UNREAD_POLL_MS);
    expect(calls).toHaveLength(3);
  });

  it('WCH-21 CUN-03 ca âm: hỏi lại lỗi (500 hay mất mạng) ⇒ giữ số cũ, không ném lỗi ra ngoài, không hộp lỗi; lần báo sau vẫn hỏi lại được', async () => {
    const { result } = await mount(2);
    await notify();
    await reply(1, failed());
    expect(result.current).toBe(2);
    await notify();
    await reply(2, new TypeError('Failed to fetch'));
    expect(result.current).toBe(2);
    await notify();
    await reply(3, counted(0));
    expect(result.current).toBe(0);
    expect(consoleError).not.toHaveBeenCalled();
  });

  it('WCH-21 CUN-04 hai phản hồi về sai thứ tự ⇒ giữ giá trị của lời gọi MỚI hơn; đúng thứ tự thì cái mới thắng; lời gọi mới lỗi thì lời gọi cũ hơn vẫn được dùng', async () => {
    // (a) lời gọi thăm dò (cũ) còn bay, lời gọi hỏi ngay (mới) về trước ⇒ lời gọi cũ về sau không đè
    const first = await mount();
    await notify();
    expect(calls).toHaveLength(2);
    await reply(1, counted(0));
    expect(first.result.current).toBe(0);
    await reply(0, counted(5));
    expect(first.result.current).toBe(0);
    first.unmount();

    // (b) đúng thứ tự: cũ về trước rồi mới tới mới ⇒ giá trị mới là giá trị cuối
    calls = [];
    const second = await mount();
    await notify();
    await reply(0, counted(4));
    expect(second.result.current).toBe(4);
    await reply(1, counted(1));
    expect(second.result.current).toBe(1);
    second.unmount();

    // (c) lời gọi mới LỖI, lời gọi cũ hơn thành công ⇒ vẫn dùng số của lời gọi cũ (không có gì mới hơn để đè)
    calls = [];
    const third = await mount();
    await notify();
    await reply(1, failed());
    await reply(0, counted(7));
    expect(third.result.current).toBe(7);
  });

  it('WCH-21 CUN-05 gỡ khung ⇒ bỏ đăng ký (báo sau đó không gọi API) và huỷ lời gọi đang bay (phản hồi về sau không `setState`, không cảnh báo)', async () => {
    const registered = countChatUnreadListeners();
    const { unmount } = await mount(1);
    expect(countChatUnreadListeners()).toBe(registered + 1);
    await notify();
    expect(calls).toHaveLength(2);
    const pending = calls[1]!;
    unmount();
    expect(pending.signal?.aborted).toBe(true);
    // Nơi nhận bị rò thì lần báo sau vẫn gọi vào hook đã gỡ (lời gọi với tín hiệu đã huỷ không ra tới `fetch`, nên phải đếm nơi nhận)
    expect(countChatUnreadListeners()).toBe(registered);
    await notify();
    expect(calls).toHaveLength(2);
    pending.settle(counted(9));
    await flush();
    await flush(CHAT_UNREAD_POLL_MS * 2);
    expect(calls).toHaveLength(2);
    expect(consoleError).not.toHaveBeenCalled();
  });

  it('WCH-21 CUN-06 `StrictMode` (effect chạy hai lần) ⇒ mỗi lần báo chỉ MỘT lời gọi hỏi lại', async () => {
    const registered = countChatUnreadListeners();
    const { unmount } = renderHook(() => useChatUnreadCount(), {
      wrapper: StrictMode,
    });
    await flush();
    expect(countChatUnreadListeners()).toBe(registered + 1);
    const before = calls.length;
    await notify();
    expect(calls.length - before).toBe(1);
    unmount();
    expect(countChatUnreadListeners()).toBe(registered);
  });

  it('WCH-21 CUN-07 menu và bong bóng cùng gắn ⇒ mỗi hook hỏi lại số của chính nó và cả hai cập nhật', async () => {
    const menu = renderHook(() => useChatUnreadCount());
    const bubble = renderHook(() => useChatUnreadCount());
    await flush();
    await reply(0, counted(1));
    await reply(1, counted(1));
    expect(menu.result.current).toBe(1);
    expect(bubble.result.current).toBe(1);
    await notify();
    expect(calls).toHaveLength(4);
    await reply(2, counted(0));
    await reply(3, counted(0));
    expect(menu.result.current).toBe(0);
    expect(bubble.result.current).toBe(0);
  });

  it('WCH-21 CUN-08 đăng xuất rồi tài khoản khác đăng nhập (khung cũ gỡ, khung mới gắn) ⇒ khung mới KHÔNG thấy số của người trước, kể cả lúc lời gọi của nó còn chờ', async () => {
    const before = await mount(3);
    expect(before.result.current).toBe(3);
    await notify();
    before.unmount();
    const after = renderHook(() => useChatUnreadCount());
    await flush();
    // Lời gọi đầu của khung mới còn treo: số phải là 0, không phải 3 của người trước
    expect(after.result.current).toBe(0);
    await reply(calls.length - 1, counted(2));
    expect(after.result.current).toBe(2);
  });
});

// Mục 2.B.4 của phiếu (phiên kiểm cho phép 14/12/2026): tin của người khác đến qua socket cũng làm mới số ở menu, không đợi vòng 30 giây.
describe('useChatUnreadCount — tin đến qua kết nối thời gian thực (WCH-21)', () => {
  /**
   * Nối kết nối như router: một nơi giữ socket riêng (`useChatConnection`) cạnh hook thử, rồi đưa socket giả vào trạng thái đã nối.
   * Nơi giữ riêng để gỡ hook thử mà socket vẫn mở (tin đẩy còn tới được các nơi nghe còn sót).
   */
  async function mountConnected(first = 0) {
    renderHook(() => useChatConnection());
    const view = renderHook(() => useChatUnreadCount());
    await flush();
    act(() => fakeSocketIo.last().serverAccept());
    await reply(0, counted(first));
    return view;
  }
  const pushFrom = (laCuaToi: boolean) =>
    act(() =>
      fakeSocketIo.last().push('chat:tin-moi', {
        hoiThoaiId: '1',
        tinNhan: message({ laCuaToi }),
      }),
    );

  it('WCH-21 CUN-10 nhiều tin của người khác đến liên tiếp ⇒ gộp thành ĐÚNG MỘT lần hỏi lại sau cửa sổ chờ (không một yêu cầu cho mỗi tin); số mới hiện; tin đến sau cửa sổ ⇒ lần hỏi mới', async () => {
    const { result } = await mountConnected(0);
    const before = calls.length;
    pushFrom(false);
    pushFrom(false);
    await flush(CHAT_PUSH_REFRESH_MS - 1);
    pushFrom(false);
    expect(calls.length - before).toBe(0);
    await flush(1);
    expect(calls.length - before).toBe(1);
    await reply(calls.length - 1, counted(3));
    expect(result.current).toBe(3);
    // Hết cửa sổ rồi: tin kế tiếp mở cửa sổ mới
    pushFrom(false);
    await flush(CHAT_PUSH_REFRESH_MS);
    expect(calls.length - before).toBe(2);
  });

  it('WCH-21 CUN-11 ca âm: tin của chính mình (tab khác) không làm mới; gỡ hook rồi tin đến ⇒ không còn nơi nghe (không hẹn giờ mới, không gọi API)', async () => {
    const { unmount } = await mountConnected(0);
    const before = calls.length;
    pushFrom(true);
    await flush(CHAT_PUSH_REFRESH_MS * 2);
    expect(calls.length - before).toBe(0);
    unmount();
    const timers = vi.getTimerCount();
    pushFrom(false);
    // Nơi nghe bị rò thì tin này đặt một hẹn giờ mới (gọi vào hook đã gỡ)
    expect(vi.getTimerCount()).toBe(timers);
    await flush(CHAT_PUSH_REFRESH_MS * 2);
    expect(calls.length - before).toBe(0);
    expect(consoleError).not.toHaveBeenCalled();
  });

  it('WCH-21 CUN-12 gỡ hook khi lần hỏi lại còn đang chờ ⇒ bỏ hẹn giờ (không để hẹn giờ mồ côi), không gọi API, không cảnh báo', async () => {
    const first = await mountConnected(0);
    first.unmount();
    await flush();
    // Số hẹn giờ còn lại khi gỡ hook KHÔNG có lần hỏi chờ; gỡ hook CÓ lần hỏi chờ phải còn đúng bằng ấy
    const clean = vi.getTimerCount();
    const before = calls.length;
    const second = renderHook(() => useChatUnreadCount());
    await flush();
    await reply(calls.length - 1, counted(0));
    pushFrom(false);
    second.unmount();
    await flush();
    expect(vi.getTimerCount()).toBe(clean);
    await flush(CHAT_PUSH_REFRESH_MS * 2);
    expect(calls.length - before).toBe(1);
    expect(consoleError).not.toHaveBeenCalled();
  });
});

describe('chat-unread-signal — bộ phát tin', () => {
  it('WCH-21 CUN-09 nơi nhận ném lỗi không làm hỏng nơi gọi hay nơi nhận khác; huỷ đăng ký rồi thì không nhận nữa; huỷ ngay trong lúc nhận tin vẫn đủ nơi còn lại', () => {
    const received: string[] = [];
    const offThrowing = subscribeChatUnreadChanged(() => {
      throw new Error('nơi nhận hỏng');
    });
    const offA = subscribeChatUnreadChanged(() => {
      received.push('a');
      offB();
    });
    const offB = subscribeChatUnreadChanged(() => received.push('b'));
    expect(() => notifyChatUnreadChanged()).not.toThrow();
    // `a` huỷ `b` ngay lúc nhận: danh sách sao chép trước khi duyệt nên `b` vẫn nhận lượt này, lượt sau thì không
    expect(received).toEqual(['a', 'b']);
    received.length = 0;
    notifyChatUnreadChanged();
    expect(received).toEqual(['a']);
    offA();
    offThrowing();
    notifyChatUnreadChanged();
    expect(received).toEqual(['a']);
  });
});

import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  apiError,
  cleanUpFakeChatApi,
  installFakeChatApi,
  message,
} from '../testing/fake-chat-api';
import { useChatUnreadCount } from '../unread/use-chat-unread-count';
import { ChatWorkspace } from './chat-workspace';

// chat L-04 (14/12/2026) — số "Tin nhắn" ở menu làm mới NGAY khi khung hội thoại đánh dấu đã đọc thành công, không đợi vòng 30 giây (WCH-21; mã ca CUM-nn là [đề xuất]).
// Giả lập đúng cách router nối: MỘT `useChatUnreadCount()` cho cả khung (menu) và trang Tin nhắn thật ở cạnh nó. API giả theo hợp đồng PLAN chat 5.6; số chưa đọc
// do test đặt bằng `replyNext('GET /chat/unread-count', …)`. Đồng hồ giả KHÔNG tiến 30 giây ở các ca làm mới. Hook riêng (thứ tự phản hồi, gỡ khung, đăng xuất):
// `unread/use-chat-unread-count.test.tsx`; bong bóng: CBB-14 ở `bubble/chat-bubble.test.tsx`.
const PATH = '/benh-nhan/tin-nhan';
const NOW = new Date('2026-12-14T03:00:00.000Z');

let api: ReturnType<typeof installFakeChatApi>;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    get: () => 'visible',
  });
  Object.defineProperty(navigator, 'onLine', {
    configurable: true,
    get: () => true,
  });
  api = installFakeChatApi();
});

afterEach(() => {
  vi.useRealTimers();
  cleanUpFakeChatApi();
  Reflect.deleteProperty(document, 'visibilityState');
  Reflect.deleteProperty(navigator, 'onLine');
});

async function flush(ms = 0) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

// "Menu" giả: chỉ hiện số mà router sẽ truyền xuống mục "Tin nhắn"
function Shell() {
  const count = useChatUnreadCount();
  return (
    <>
      <p data-testid="menu-count">{count}</p>
      <ChatWorkspace role="BenhNhan" />
    </>
  );
}

async function renderShell() {
  const router = createMemoryRouter([{ path: PATH, element: <Shell /> }], {
    initialEntries: [PATH],
  });
  render(<RouterProvider router={router} />);
  await flush();
}

const menuCount = () => screen.getByTestId('menu-count');
const rows = () =>
  within(
    screen.getByRole('list', { name: 'Danh sách hội thoại' }),
  ).getAllByRole('button');
const unreadCalls = () => api.callsTo('GET', '/chat/unread-count');
const readCalls = (id = '1') =>
  api.callsTo('POST', `/chat/conversations/${id}/read`);
const unreadBody = (count: number) => ({
  body: { soHoiThoaiChuaDoc: count },
});

/** Hội thoại `id` có một tin chưa đọc của bác sĩ. */
function seedUnread(id = '1') {
  api.seed(id, {
    row: { soTinChuaDoc: 1 },
    messages: [message({ id: '100', noiDung: 'Chào bạn' })],
  });
}

describe('chat L-04 — số ở menu làm mới ngay sau khi đọc (WCH-21)', () => {
  it('WCH-21 CUM-01 menu đang hiện 1, mở hội thoại chưa đọc ⇒ `POST …/read` xong thì ĐÚNG MỘT lời gọi `/chat/unread-count` ngay (đồng hồ không tiến 30 giây) và số ở menu về 0', async () => {
    seedUnread();
    api.replyNext('GET /chat/unread-count', unreadBody(1));
    await renderShell();
    expect(menuCount()).toHaveTextContent('1');
    expect(unreadCalls()).toHaveLength(1);

    api.replyNext('GET /chat/unread-count', unreadBody(0));
    fireEvent.click(rows()[0]!);
    await flush();
    expect(readCalls()).toHaveLength(1);
    expect(unreadCalls()).toHaveLength(2);
    expect(menuCount()).toHaveTextContent('0');
    expect(Date.now()).toBe(NOW.getTime());
  });

  it('WCH-21 CUM-02 ca âm: đánh dấu đã đọc LỖI ⇒ không gọi làm mới, số ở menu giữ nguyên', async () => {
    seedUnread();
    api.replyNext('GET /chat/unread-count', unreadBody(1));
    api.replyNext(
      'POST /chat/conversations/1/read',
      apiError(500, 'LOI_HE_THONG'),
    );
    await renderShell();
    fireEvent.click(rows()[0]!);
    await flush();
    expect(readCalls()).toHaveLength(1);
    expect(unreadCalls()).toHaveLength(1);
    expect(menuCount()).toHaveTextContent('1');
  });

  it('WCH-21 CUM-03 ca âm: làm mới LỖI (500) ⇒ giữ số cũ, không hộp lỗi', async () => {
    seedUnread();
    api.replyNext('GET /chat/unread-count', unreadBody(1));
    await renderShell();
    api.replyNext('GET /chat/unread-count', apiError(500, 'LOI_HE_THONG'));
    fireEvent.click(rows()[0]!);
    await flush();
    expect(unreadCalls()).toHaveLength(2);
    expect(menuCount()).toHaveTextContent('1');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('WCH-21 CUM-04 gửi trả lời (id tin cuối đổi ⇒ đánh dấu đọc lần nữa) cũng làm mới số ở menu; số lấy theo máy chủ, không tự trừ ở web', async () => {
    seedUnread();
    api.replyNext('GET /chat/unread-count', unreadBody(1));
    await renderShell();
    api.replyNext('GET /chat/unread-count', unreadBody(0));
    fireEvent.click(rows()[0]!);
    await flush();
    expect(unreadCalls()).toHaveLength(2);

    // Máy chủ báo còn một hội thoại khác chưa đọc sau khi mình trả lời
    api.replyNext('GET /chat/unread-count', unreadBody(2));
    fireEvent.change(screen.getByLabelText('Nội dung tin nhắn'), {
      target: { value: 'Dạ vâng ạ' },
    });
    fireEvent.keyDown(screen.getByLabelText('Nội dung tin nhắn'), {
      key: 'Enter',
    });
    await flush();
    expect(api.callsTo('POST', '/chat/conversations/1/messages')).toHaveLength(
      1,
    );
    expect(readCalls()).toHaveLength(2);
    expect(unreadCalls()).toHaveLength(3);
    expect(menuCount()).toHaveTextContent('2');
  });

  it('WCH-21 CUM-05 người dùng đã chuyển sang hội thoại khác trước khi `POST …/read` về ⇒ vẫn làm mới số ở menu (số chưa đọc của cả tài khoản đã đổi trên máy chủ)', async () => {
    seedUnread('1');
    // Hội thoại 2 chưa có tin: mở nó không đánh dấu đọc, nên mọi lần làm mới sau đó chỉ có thể đến từ hội thoại 1
    api.seed('2', { row: { soTinChuaDoc: 0 }, messages: [] });
    api.replyNext('GET /chat/unread-count', unreadBody(1));
    api.replyNext('POST /chat/conversations/1/read', { hold: true });
    await renderShell();

    fireEvent.click(rows()[0]!);
    await flush();
    expect(readCalls('1')).toHaveLength(1);
    fireEvent.click(rows()[1]!);
    await flush();
    expect(screen.getByText('Chưa có tin nhắn nào.')).toBeInTheDocument();
    expect(unreadCalls()).toHaveLength(1);

    api.replyNext('GET /chat/unread-count', unreadBody(0));
    api.release({ body: { tinNhanCuoiDaDocId: '100' } });
    await flush();
    expect(readCalls('2')).toHaveLength(0);
    expect(unreadCalls()).toHaveLength(2);
    expect(menuCount()).toHaveTextContent('0');
  });
});

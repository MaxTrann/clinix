import { act, fireEvent, screen, within } from '@testing-library/react';
import { setAuthState } from '../../auth/auth-store';
import type { ChatbotReply } from '../api/chatbot-types';
import { createFakeChatbotApi, deferred } from '../testing/fake-chatbot-api';
import { traLoi } from '../testing/reply-fixtures';
import {
  composer,
  launcher,
  newChatButton,
  newChatSheet,
  openAndAsk,
  openWidget,
  pressKey,
  queryNewChatButton,
  queryNewChatSheet,
  renderWidget,
  resetWidgetTest,
  sheetButton,
  typeQuestion,
} from '../testing/render-widget';

// Nút "Trò chuyện mới" ở đầu khung và bảng hỏi lại ở đáy khung (Đại chốt 17/12/2026). WTL-07 (xoá hội thoại) và WTL-09 (bàn phím, tiêu điểm).
// happy-dom không chặn bấm hay tiêu điểm ở vùng `inert`: ở đây khoá thuộc tính `inert` và THỨ TỰ (gỡ `inert` rồi mới đặt tiêu điểm);
// việc trình duyệt chặn thật kiểm bằng tay.
afterEach(resetWidgetTest);

const dialog = () => screen.getByRole('dialog', { name: 'Trợ lý AI' });
const isInert = (element: Element) => element.closest('[inert]') !== null;
const closeButton = () =>
  // Gồm cả nút đang nằm trong vùng `inert`
  screen.getByRole('button', { name: 'Đóng Trợ lý AI' });

// Mở khung, hỏi một câu, chờ trả lời và gõ dở một bản nháp
async function chatWithDraft(width?: number) {
  const fake = createFakeChatbotApi({ answers: [traLoi('Đáp A')] });
  const view = renderWidget({ fake, width });
  openAndAsk('Câu A');
  await screen.findByText('Đáp A');
  typeQuestion('Nháp dở');
  return view;
}

function expectChatKept() {
  expect(queryNewChatSheet()).toBeNull();
  expect(dialog()).toBeInTheDocument();
  expect(screen.getByText('Câu A')).toBeInTheDocument();
  expect(screen.getByText('Đáp A')).toBeInTheDocument();
  expect(composer()).toHaveValue('Nháp dở');
  expect(isInert(composer())).toBe(false);
  expect(document.activeElement).toBe(newChatButton());
}

// Ghi lại, TẠI LÚC gọi `focus()`, phần tử đích có còn nằm trong vùng `inert` không: trình duyệt thật bỏ qua `focus()` như vậy
function watchFocusIntoInert(): string[] {
  const ignored: string[] = [];
  const original = HTMLElement.prototype.focus;
  vi.spyOn(HTMLElement.prototype, 'focus').mockImplementation(function (
    this: HTMLElement,
    options?: FocusOptions,
  ) {
    if (isInert(this)) ignored.push(this.outerHTML);
    original.call(this, options);
  });
  return ignored;
}

describe('nút "Trò chuyện mới" ở đầu khung (WTL-07)', () => {
  it('WTL-07 chưa có lượt nào thì không có nút, kể cả khi đang có bản nháp', () => {
    renderWidget();
    openWidget();
    expect(queryNewChatButton()).toBeNull();

    typeQuestion('Chỉ mới gõ');
    expect(queryNewChatButton()).toBeNull();
  });

  it('WTL-07 có một lượt (kể cả đang chờ) thì có nút, có tên và `title`, đứng bên trái nút đóng', () => {
    renderWidget({
      fake: createFakeChatbotApi({
        answers: [deferred<ChatbotReply>().promise],
      }),
    });
    openAndAsk('Câu A');

    expect(newChatButton()).toHaveAttribute('title', 'Trò chuyện mới');
    expect(newChatButton().querySelector('svg')).not.toBeNull();
    expect(
      newChatButton().compareDocumentPosition(closeButton()) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).not.toBe(0);
  });

  it('WTL-07 không còn đường dẫn "Xoá hội thoại" dưới ô nhập', async () => {
    await chatWithDraft();
    expect(screen.queryByRole('button', { name: 'Xoá hội thoại' })).toBeNull();
    expect(screen.queryByText('Xoá hội thoại')).toBeNull();
  });
});

describe('bảng hỏi lại (WTL-07, WTL-09)', () => {
  it('WTL-07 bấm nút: bảng đúng chữ, chưa xoá gì; tiêu điểm đầu ở "Tiếp tục cuộc này"; phần còn lại của khung `inert`', async () => {
    await chatWithDraft();

    fireEvent.click(newChatButton());

    const sheet = newChatSheet();
    expect(
      within(sheet).getByText('Các tin nhắn đang có sẽ được xoá.'),
    ).toBeInTheDocument();
    expect(sheet).toHaveAccessibleDescription(
      'Các tin nhắn đang có sẽ được xoá.',
    );
    expect(dialog()).toContainElement(sheet);
    expect(document.activeElement).toBe(sheetButton('Tiếp tục cuộc này'));
    expect(isInert(screen.getByText('Đáp A'))).toBe(true);
    expect(isInert(composer())).toBe(true);
    expect(isInert(closeButton())).toBe(true);
    expect(isInert(sheet)).toBe(false);
  });

  it('WTL-07 nút xác nhận màu chính, không nút nào màu đỏ', async () => {
    await chatWithDraft();
    fireEvent.click(newChatButton());

    expect(sheetButton('Trò chuyện mới').className).toContain(
      'bg-brand-strong',
    );
    expect(newChatSheet().innerHTML).not.toMatch(/danger|red-/);
  });

  it('WTL-07 "Trò chuyện mới": xoá lượt và bản nháp, gỡ bảng và nút, tiêu điểm về ô nhập (sau khi gỡ `inert`)', async () => {
    await chatWithDraft();
    fireEvent.click(newChatButton());
    const ignored = watchFocusIntoInert();

    fireEvent.click(sheetButton('Trò chuyện mới'));

    expect(queryNewChatSheet()).toBeNull();
    expect(screen.queryByText('Câu A')).toBeNull();
    expect(screen.queryByText('Đáp A')).toBeNull();
    expect(composer()).toHaveValue('');
    expect(queryNewChatButton()).toBeNull();
    expect(document.activeElement).toBe(composer());
    expect(ignored).toEqual([]);
  });

  it('WTL-07 "Tiếp tục cuộc này": giữ hội thoại và bản nháp, tiêu điểm về nút ở đầu khung (sau khi gỡ `inert`)', async () => {
    await chatWithDraft();
    fireEvent.click(newChatButton());
    const ignored = watchFocusIntoInert();

    fireEvent.click(sheetButton('Tiếp tục cuộc này'));

    expectChatKept();
    expect(ignored).toEqual([]);
  });

  it('WTL-07 bấm vùng mờ thì đóng bảng, giữ nguyên; bấm vào chữ trong bảng thì KHÔNG đóng', async () => {
    await chatWithDraft();
    fireEvent.click(newChatButton());

    fireEvent.click(screen.getByText('Các tin nhắn đang có sẽ được xoá.'));
    expect(newChatSheet()).toBeInTheDocument();

    // Vùng mờ là phần tử bọc ngoài bảng
    fireEvent.click(newChatSheet().parentElement!);
    expectChatKept();
  });

  it('WTL-07 xác nhận khi đang chờ trả lời: huỷ lời gọi, kết quả muộn không hiện', async () => {
    const pending = deferred<ChatbotReply>();
    const fake = createFakeChatbotApi({
      ignoreAbort: true,
      answers: [pending.promise],
    });
    renderWidget({ fake });
    openAndAsk('Câu A');
    fireEvent.click(newChatButton());
    expect(fake.calls[0]!.signal.aborted).toBe(false);

    fireEvent.click(sheetButton('Trò chuyện mới'));

    expect(fake.calls[0]!.signal.aborted).toBe(true);
    await act(async () => pending.resolve(traLoi('Đáp muộn')));
    expect(screen.queryByText('Đáp muộn')).toBeNull();
  });

  it.each([
    ['rộng', 1024],
    ['hẹp', 375],
  ])(
    'WTL-09 màn %s: `Esc` chỉ đóng bảng, khung chat còn nguyên, tiêu điểm về nút ở đầu khung',
    async (_name, width) => {
      await chatWithDraft(width);
      fireEvent.click(newChatButton());

      pressKey(document.activeElement!, 'Escape');

      expectChatKept();
    },
  );

  it.each([
    ['rộng', 1024],
    ['hẹp', 375],
  ])(
    'WTL-09 màn %s: `Esc` sau khi bấm vào chữ trong bảng (tiêu điểm ở chính bảng) cũng chỉ đóng bảng',
    async (_name, width) => {
      await chatWithDraft(width);
      fireEvent.click(newChatButton());
      // Trình duyệt đặt tiêu điểm vào tổ tiên nhận được tiêu điểm gần nhất khi bấm vào chữ: bảng phải là tổ tiên đó, không phải `body`
      const sheet = newChatSheet();
      expect(sheet).toHaveAttribute('tabindex', '-1');
      act(() => sheet.focus());

      pressKey(sheet, 'Escape');

      expectChatKept();
    },
  );

  it('WTL-09 màn hẹp: Tab đi vòng trong bảng, không sang phần `inert`', async () => {
    await chatWithDraft(375);
    fireEvent.click(newChatButton());
    const confirm = sheetButton('Trò chuyện mới');
    const keep = sheetButton('Tiếp tục cuộc này');

    // Ở nút cuối, Tab quay về nút đầu
    expect(fireEvent.keyDown(keep, { key: 'Tab' })).toBe(false);
    expect(document.activeElement).toBe(confirm);
    // Ở nút đầu, Shift+Tab quay về nút cuối
    expect(fireEvent.keyDown(confirm, { key: 'Tab', shiftKey: true })).toBe(
      false,
    );
    expect(document.activeElement).toBe(keep);
    // Ở giữa thì để trình duyệt tự đi (không chặn, không dời)
    expect(fireEvent.keyDown(confirm, { key: 'Tab' })).toBe(true);
    expect(fireEvent.keyDown(keep, { key: 'Tab', shiftKey: true })).toBe(true);
  });

  it('WTL-09 màn hẹp: Tab khi tiêu điểm ở chính bảng đưa về nút trong bảng', async () => {
    await chatWithDraft(375);
    fireEvent.click(newChatButton());
    const sheet = newChatSheet();

    act(() => sheet.focus());
    expect(fireEvent.keyDown(sheet, { key: 'Tab' })).toBe(false);
    expect(document.activeElement).toBe(sheetButton('Trò chuyện mới'));

    act(() => sheet.focus());
    expect(fireEvent.keyDown(sheet, { key: 'Tab', shiftKey: true })).toBe(
      false,
    );
    expect(document.activeElement).toBe(sheetButton('Tiếp tục cuộc này'));
  });

  it('WTL-09 màn rộng: không bẫy Tab (trang phía sau vẫn dùng được)', async () => {
    await chatWithDraft(1024);
    fireEvent.click(newChatButton());

    expect(
      fireEvent.keyDown(sheetButton('Tiếp tục cuộc này'), { key: 'Tab' }),
    ).toBe(true);
  });

  it('WTL-07 đóng khung khi bảng đang mở rồi mở lại: không còn bảng, hội thoại còn', async () => {
    await chatWithDraft();
    fireEvent.click(newChatButton());

    fireEvent.click(launcher());
    openWidget();

    expect(queryNewChatSheet()).toBeNull();
    expect(screen.getByText('Đáp A')).toBeInTheDocument();
    expect(isInert(composer())).toBe(false);
  });

  it('WTL-07 đăng xuất khi bảng đang mở: mở lại không còn bảng', async () => {
    const fake = createFakeChatbotApi({ answers: [traLoi('Đáp A')] });
    renderWidget({ fake, role: 'BenhNhan' });
    openAndAsk('Câu A');
    await screen.findByText('Đáp A');
    fireEvent.click(newChatButton());

    act(() => setAuthState({ status: 'unauthenticated', user: null }));
    openWidget();

    expect(queryNewChatSheet()).toBeNull();
    expect(screen.queryByText('Câu A')).toBeNull();
    expect(isInert(composer())).toBe(false);
  });
});

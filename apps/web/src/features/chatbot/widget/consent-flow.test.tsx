import { fireEvent, screen } from '@testing-library/react';
import { createFakeChatbotApi } from '../testing/fake-chatbot-api';
import { traLoi } from '../testing/reply-fixtures';
import {
  askQuestion,
  composer,
  launcher,
  openAndAsk,
  openWidget,
  renderWidget,
  resetWidgetTest,
  sendButton,
  startNewChat,
} from '../testing/render-widget';

// Chatbot F1, WTL-02: mở khung lần đầu có banner một đoạn, lời chào, ba câu gợi ý và ô nhập dùng được ngay.
// Không còn khối đồng ý "Tôi hiểu" (Đại chốt 17/12/2026, đảo Q5); danh sách tin nằm ở đầu khi chưa có lượt nào.
const BANNER =
  'Chỉ tư vấn sơ bộ, không chẩn đoán, không kê đơn, không thay thế khám trực tiếp. Cấp cứu: 115.';
const GREETING =
  'Xin chào! Tôi là trợ lý AI của CLINIX. Bạn cần tư vấn về chuyên khoa, bác sĩ hay lịch khám?';
const QUICK = [
  'Phòng khám có những chuyên khoa nào?',
  'Giờ nhận khám của phòng khám là mấy giờ?',
  'Tôi muốn khám tổng quát, nên chọn chuyên khoa nào?',
];

afterEach(resetWidgetTest);

describe('khung chat: lần đầu mở', () => {
  it('WTL-02 khung đóng thì chỉ có nút nổi; mở ra thấy hộp thoại có tên "Trợ lý AI"', () => {
    renderWidget();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(launcher()).toHaveAttribute('aria-expanded', 'false');

    openWidget();

    expect(
      screen.getByRole('dialog', { name: 'Trợ lý AI' }),
    ).toBeInTheDocument();
    expect(launcher()).toHaveAttribute('aria-expanded', 'true');
    expect(
      screen.getByRole('heading', { name: 'Trợ lý AI CLINIX' }),
    ).toBeInTheDocument();
    expect(screen.getByText(GREETING)).toBeInTheDocument();
  });

  it('WTL-02 banner là MỘT đoạn đủ bốn ý của b1, không biểu tượng; "Cấp cứu: 115." đậm, đỏ, không tách dòng', () => {
    renderWidget();
    openWidget();

    const emergency = screen.getByText('Cấp cứu: 115.');
    const paragraph = emergency.parentElement!;
    expect(paragraph.tagName).toBe('P');
    expect(paragraph.textContent).toBe(BANNER);
    expect(emergency).toHaveClass(
      'whitespace-nowrap',
      'font-semibold',
      'text-danger-strong',
    );
    expect(paragraph.parentElement!.querySelector('svg')).toBeNull();
    // Vừa một dòng ở khung 520 px chỉ đo được trên trình duyệt thật; ở đây khoá lớp siết chữ làm nên điều đó
    expect(paragraph.parentElement).toHaveClass('tracking-tight');
  });

  it('WTL-02 không còn khối đồng ý: không nút "Tôi hiểu", không chữ nhà cung cấp hay độ tuổi', () => {
    renderWidget();
    openWidget();

    expect(screen.queryByRole('button', { name: 'Tôi hiểu' })).toBeNull();
    const text = screen.getByRole('dialog').textContent;
    for (const word of [
      'Tôi hiểu',
      'Groq',
      'Google',
      'bên thứ ba',
      '18 tuổi',
    ]) {
      expect(text).not.toContain(word);
    }
  });

  it('WTL-02 ô nhập và ba câu gợi ý dùng được ngay; tiêu điểm đầu ở ô nhập; chữ mờ nhắc đừng ghi thông tin cá nhân', () => {
    renderWidget();
    openWidget();

    expect(composer()).toBeEnabled();
    expect(document.activeElement).toBe(composer());
    expect(composer()).toHaveAttribute(
      'placeholder',
      'Nhập câu hỏi (đừng ghi thông tin cá nhân)',
    );
    // Chưa gõ gì thì nút gửi vẫn khoá
    expect(sendButton()).toBeDisabled();
    for (const question of QUICK) {
      expect(screen.getByRole('button', { name: question })).toBeEnabled();
    }
  });

  it('WTL-02 gợi ý nhanh: bấm ngay khi vừa mở là gửi đúng câu đó, rồi các nút gợi ý biến mất', async () => {
    const fake = createFakeChatbotApi({
      answers: [traLoi('Có nhiều chuyên khoa.')],
    });
    renderWidget({ fake });
    openWidget();

    fireEvent.click(screen.getByRole('button', { name: QUICK[0]! }));

    await screen.findByText('Có nhiều chuyên khoa.');
    expect(fake.calls).toHaveLength(1);
    expect(fake.calls[0]!.body.cauHoi).toBe(QUICK[0]);
    for (const question of QUICK) {
      expect(screen.queryByRole('button', { name: question })).toBeNull();
    }
  });

  it('WTL-02 đóng rồi mở lại và "Trò chuyện mới" đều không chặn gì: gõ được ngay, gợi ý hiện lại', async () => {
    renderWidget({
      fake: createFakeChatbotApi({ answers: [traLoi('Đáp 1')] }),
    });
    openWidget();
    askQuestion('Hỏi 1');
    await screen.findByText('Đáp 1');

    fireEvent.click(screen.getByRole('button', { name: 'Đóng Trợ lý AI' }));
    openWidget();
    expect(composer()).toBeEnabled();

    startNewChat();

    expect(screen.queryByText('Đáp 1')).toBeNull();
    expect(composer()).toBeEnabled();
    for (const question of QUICK) {
      expect(screen.getByRole('button', { name: question })).toBeEnabled();
    }
  });
});

describe('vị trí cuộn của danh sách tin (WTL-02)', () => {
  // happy-dom không dàn trang nên chiều cao nội dung luôn là 0: giả 900 để phân biệt "ở đầu" với "cuộn xuống đáy"
  beforeEach(() => {
    vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockReturnValue(900);
  });

  const log = () => screen.getByRole('log');

  it('WTL-02 chưa có lượt nào thì nằm ở đầu, lời chào không bị che', () => {
    renderWidget();
    openWidget();
    expect(log().scrollTop).toBe(0);
  });

  it('WTL-02 có lượt thì cuộn xuống tin mới, mở lại khung cũng vậy', async () => {
    renderWidget({
      fake: createFakeChatbotApi({ answers: [traLoi('Đáp 1')] }),
    });
    openAndAsk('Hỏi 1');
    await screen.findByText('Đáp 1');
    expect(log().scrollTop).toBe(900);

    fireEvent.click(screen.getByRole('button', { name: 'Đóng Trợ lý AI' }));
    openWidget();
    expect(log().scrollTop).toBe(900);
  });

  it('WTL-02 sau "Trò chuyện mới" danh sách về đầu', async () => {
    renderWidget({
      fake: createFakeChatbotApi({ answers: [traLoi('Đáp 1')] }),
    });
    openAndAsk('Hỏi 1');
    await screen.findByText('Đáp 1');
    expect(log().scrollTop).toBe(900);

    startNewChat();

    expect(log().scrollTop).toBe(0);
  });
});

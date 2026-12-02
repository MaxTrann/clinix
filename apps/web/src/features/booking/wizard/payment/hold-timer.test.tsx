import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { HoldTimer } from './hold-timer';
import { PAYMENT_TEXT } from './payment-messages';

// TT-03 (Đại chốt 02/12/2026): thẻ đồng hồ giữ chỗ. UITT-11 là [đề xuất]. Chỉ kiểm cấu trúc và chữ; màu thật (độ tương phản) và cỡ chữ đo ở trình duyệt, vì happy-dom không có cascade.
const timer = () =>
  screen.getByRole('timer', { name: PAYMENT_TEXT.timerLabel });

describe('HoldTimer (TT-03, UITT-11)', () => {
  it('UITT-11 còn nhiều thời gian: số lớn màu xanh đậm thương hiệu, có biểu tượng đồng hồ (ẩn với trình đọc màn hình), câu hết giờ thì tự hủy, KHÔNG có chữ "Sắp hết"', () => {
    const { container } = render(<HoldTimer remaining={600} />);
    expect(timer()).toHaveTextContent('10:00');
    expect(timer()).toHaveClass('text-5xl', 'text-brand-strong');
    expect(timer()).not.toHaveClass('text-warning');
    const icon = container.querySelector('svg');
    expect(icon).not.toBeNull();
    expect(icon).toHaveAttribute('aria-hidden', 'true');
    expect(
      screen.getByText(
        'Hết giờ mà chưa thanh toán, lịch hẹn tự hủy và khung giờ được trả lại.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(PAYMENT_TEXT.hurry)).toBeNull();
  });

  it('UITT-11 tên của đồng hồ vẫn đúng chữ nhãn (biểu tượng không làm nhiễu tên): "Thời gian giữ chỗ còn lại"', () => {
    render(<HoldTimer remaining={300} />);
    expect(timer()).toBeInTheDocument();
    expect(timer().getAttribute('aria-live')).not.toBe('polite');
  });

  it.each([
    [301, 'text-brand-strong', false],
    [300, 'text-brand-strong', false],
    [61, 'text-brand-strong', false],
    [60, 'text-warning', true],
    [1, 'text-warning', true],
  ])(
    'UITT-11 còn %i giây: số màu %s, chữ "Sắp hết thời gian giữ chỗ" hiện=%s (mốc 60 giây giữ nguyên)',
    (remaining, tone, hurry) => {
      render(<HoldTimer remaining={remaining} />);
      expect(timer()).toHaveClass(tone);
      expect(screen.queryByText(PAYMENT_TEXT.hurry) !== null).toBe(hurry);
      // Câu giải thích luôn có, ở mọi mốc
      expect(screen.getByText(PAYMENT_TEXT.timerNote)).toBeInTheDocument();
    },
  );

  it('UITT-11 CHƯA có thanh thời gian (TT-04 chưa chốt): không có `role="progressbar"`', () => {
    render(<HoldTimer remaining={600} />);
    expect(screen.queryByRole('progressbar')).toBeNull();
  });
});

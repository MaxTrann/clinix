import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BirthDateField } from './profile-field';

// NSL-01 đến NSL-06 [đề xuất] (sửa lỗi 11/12/2026): ô Ngày sinh ở form Hồ sơ và form Người thân trước chỉ là ô chữ, không chọn được
// bằng lịch. Nay dùng ô ngày chung `DateField` (nút "Chọn ngày" mở bộ chọn của trình duyệt), state của form vẫn là chữ dd/mm/yyyy.

function Harness({
  initial = '',
  error,
}: {
  initial?: string;
  error?: string;
}) {
  const [value, setValue] = useState(initial);
  return (
    <>
      <BirthDateField value={value} onChange={setValue} error={error} />
      <output data-testid="state">{value}</output>
    </>
  );
}

const box = () =>
  screen.getByLabelText('Ngày sinh (dd/mm/yyyy)') as HTMLInputElement;
const state = () => screen.getByTestId('state').textContent;
// Ô ngày gốc ẩn (aria-hidden) chỉ để mở bộ chọn; id theo quy ước `${id}-picker` của `DateField`
const picker = () =>
  document.getElementById(`${box().id}-picker`) as HTMLInputElement;

beforeEach(() => {
  // 01:30 ngày 11/12/2026 giờ Việt Nam (vẫn là 10/12 theo UTC): bộ chọn phải chặn theo ngày Việt Nam
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-10T18:30:00Z'));
});

afterEach(() => {
  vi.useRealTimers();
});

describe('BirthDateField: chọn ngày sinh bằng lịch', () => {
  it('NSL-01 có nút "Chọn ngày"; bấm thì mở bộ chọn ngày gốc của trình duyệt', () => {
    render(<Harness />);
    const showPicker = vi.fn();
    Object.defineProperty(picker(), 'showPicker', { value: showPicker });

    fireEvent.click(screen.getByRole('button', { name: 'Chọn ngày' }));

    expect(showPicker).toHaveBeenCalledTimes(1);
    expect(picker()).toHaveAttribute('type', 'date');
  });

  it('NSL-02 chọn một ngày trong lịch ⇒ ô hiện dd/mm/yyyy và state của form là CHỮ dd/mm/yyyy (không phải ISO)', () => {
    render(<Harness />);

    fireEvent.change(picker(), { target: { value: '1990-05-07' } });

    expect(box().value).toBe('07/05/1990');
    expect(state()).toBe('07/05/1990');
    expect(box()).toHaveFocus();
  });

  it('NSL-03 bộ chọn giới hạn từ 01/01/1900 đến HÔM NAY theo giờ Việt Nam (biên: 11/12 chứ không phải 10/12 theo UTC)', () => {
    render(<Harness />);
    expect(picker()).toHaveAttribute('min', '1900-01-01');
    expect(picker()).toHaveAttribute('max', '2026-12-11');
  });

  it('NSL-04 giá trị có sẵn hiện đúng ở ô chữ và ở bộ chọn; gõ dở vẫn đưa CHỮ dở dang ra form (form tự báo "không hợp lệ")', () => {
    render(<Harness initial="15/05/1990" />);
    expect(box().value).toBe('15/05/1990');
    expect(picker().value).toBe('1990-05-15');

    fireEvent.change(box(), { target: { value: '12' } });
    expect(state()).toBe('12');
    expect(box().value).toBe('12');
  });

  it('NSL-05 ngày không có thật (31/02/2000): ô KHÔNG tự hiện câu "Ngày không tồn tại." (form có câu riêng), state giữ chữ đã gõ', () => {
    render(<Harness />);
    fireEvent.change(box(), { target: { value: '31/02/2000' } });

    expect(state()).toBe('31/02/2000');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(box()).not.toHaveAttribute('aria-invalid');
  });

  it('NSL-06 có lỗi từ form ⇒ aria-invalid, câu lỗi nối bằng aria-describedby, viền đỏ; không lỗi thì không có', () => {
    const { rerender } = render(<Harness initial="31/02/2000" />);
    expect(box()).not.toHaveAttribute('aria-describedby');

    rerender(<Harness initial="31/02/2000" error="Ngày sinh không hợp lệ." />);
    expect(box()).toHaveAttribute('aria-invalid', 'true');
    expect(box()).toHaveAccessibleDescription('Ngày sinh không hợp lệ.');
    expect(box().className).toContain('border-danger');
  });
});

import { render, screen, within } from '@testing-library/react';
import { PasswordChecklist } from './password-checklist';

// Góp ý khảo sát 18/12/2026 (G4): hiển thị bốn điều kiện mật khẩu. Mã ca PCL-nn là [đề xuất]. Luật tính trạng thái: `password-checklist-rules.test.ts`.
const LENGTH = 'Từ 8 đến 64 ký tự';
const DIGIT = 'Có ít nhất một chữ số';
const SPECIAL = 'Có ít nhất một ký tự đặc biệt (ví dụ ! @ # $ % .)';
const CHARSET = 'Chỉ dùng chữ không dấu, chữ số, dấu câu và dấu cách';

function show(value: string, flagUnmet = false) {
  render(<PasswordChecklist id="cl" value={value} flagUnmet={flagUnmet} />);
}
const row = (text: string) => {
  const item = screen.getByText(text).closest('li');
  if (item === null) throw new Error(`không có dòng ${text}`);
  return item;
};
const status = (text: string) =>
  within(row(text))
    .getByText(/(chưa đạt|đạt)$/)
    .textContent?.replace(/^:\s*/, '');

describe('PCL-10 cấu trúc và truy cập', () => {
  it('PCL-10 là <ul> có id, bốn <li> đúng thứ tự', () => {
    show('');
    const list = screen.getByRole('list');
    expect(list).toHaveAttribute('id', 'cl');
    expect(
      within(list)
        .getAllByRole('listitem')
        .map((item) => item.textContent?.replace(/:\s*(chưa )?đạt$/, '')),
    ).toStrictEqual([LENGTH, DIGIT, SPECIAL, CHARSET]);
  });

  it('PCL-10 không dùng vùng live (không báo từng ký tự gõ) và biểu tượng chỉ để trang trí', () => {
    const { container } = render(
      <PasswordChecklist id="cl" value="Clinix12" flagUnmet={false} />,
    );
    expect(container.querySelector('[aria-live]')).toBeNull();
    expect(
      container.querySelector('[role="status"], [role="alert"]'),
    ).toBeNull();
    const icons = container.querySelectorAll('svg');
    expect(icons).toHaveLength(4);
    for (const icon of icons)
      expect(icon).toHaveAttribute('aria-hidden', 'true');
  });
});

describe('PCL-11 ba trạng thái, có chữ chứ không chỉ màu', () => {
  it('PCL-11 ô trống: cả bốn dòng "chưa đạt", chữ xám', () => {
    show('');
    for (const text of [LENGTH, DIGIT, SPECIAL, CHARSET]) {
      expect(status(text)).toBe('chưa đạt');
      expect(row(text)).toHaveClass('text-gray-500');
    }
  });

  it('PCL-11 "Clinix12": thiếu ký tự đặc biệt, ba dòng còn lại đạt (xanh)', () => {
    show('Clinix12');
    expect(status(SPECIAL)).toBe('chưa đạt');
    expect(row(SPECIAL)).toHaveClass('text-gray-500');
    for (const text of [LENGTH, DIGIT, CHARSET]) {
      expect(status(text)).toBe('đạt');
      expect(row(text)).toHaveClass('text-success');
    }
  });

  it('PCL-11 "Clinix@12": đủ bốn dòng đạt', () => {
    show('Clinix@12');
    for (const text of [LENGTH, DIGIT, SPECIAL, CHARSET]) {
      expect(status(text)).toBe('đạt');
      expect(row(text)).toHaveClass('text-success');
    }
  });

  it('PCL-11 "Mậtkhẩu1!": chỉ dòng ký tự đỏ (vi phạm), ghi "chưa đạt"; ba dòng kia xanh', () => {
    show('Mậtkhẩu1!');
    expect(row(CHARSET)).toHaveClass('text-danger-strong');
    expect(status(CHARSET)).toBe('chưa đạt');
    for (const text of [LENGTH, DIGIT, SPECIAL])
      expect(row(text)).toHaveClass('text-success');
  });
});

describe('PCL-12 sau khi bấm "Tạo tài khoản" (flagUnmet)', () => {
  it('PCL-12 ô trống: ba dòng chưa đạt chuyển đỏ; dòng ký tự vẫn xám (ô trống không vi phạm)', () => {
    show('', true);
    for (const text of [LENGTH, DIGIT, SPECIAL])
      expect(row(text)).toHaveClass('text-danger-strong');
    expect(row(CHARSET)).toHaveClass('text-gray-500');
    expect(row(CHARSET)).not.toHaveClass('text-danger-strong');
  });

  it('PCL-12 dòng đã đạt giữ xanh; chỉ dòng chưa đạt đỏ', () => {
    show('Clinix12', true);
    expect(row(SPECIAL)).toHaveClass('text-danger-strong');
    for (const text of [LENGTH, DIGIT, CHARSET]) {
      expect(row(text)).toHaveClass('text-success');
      expect(row(text)).not.toHaveClass('text-danger-strong');
    }
  });

  it('PCL-12 không bật cờ thì dòng chưa đạt vẫn xám, không đỏ trước khi bấm gửi', () => {
    show('Clinix12', false);
    expect(row(SPECIAL)).not.toHaveClass('text-danger-strong');
  });
});

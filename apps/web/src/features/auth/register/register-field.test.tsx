import { render, screen } from '@testing-library/react';
import { Lock } from 'lucide-react';
import type { RefObject } from 'react';
import { RegisterFieldInput } from './register-field';

// Góp ý khảo sát 18/12/2026 (G4): hai prop tuỳ chọn mới `invalid` và `describedBy`. Ba form còn lại dùng ô này (đổi mật khẩu, quên mật khẩu, kích hoạt nhân sự) KHÔNG truyền hai prop đó và phải giữ nguyên hành vi.
// Mã ca PCL-nn là [đề xuất].
const ref = { current: null } as RefObject<HTMLInputElement | null>;

function field(
  props: Partial<React.ComponentProps<typeof RegisterFieldInput>> = {},
) {
  render(
    <>
      <RegisterFieldInput
        label="Mật khẩu"
        icon={Lock}
        inputRef={ref}
        value=""
        onChange={() => undefined}
        {...props}
      />
      <ul id="rules">
        <li>Quy tắc</li>
      </ul>
    </>,
  );
  return screen.getByLabelText<HTMLInputElement>('Mật khẩu', { exact: true });
}

describe('PCL-30 không truyền hai prop mới: hành vi như trước', () => {
  it('PCL-30 không lỗi, không gợi ý: không aria-describedby, không aria-invalid, viền thường', () => {
    const input = field();
    expect(input).not.toHaveAttribute('aria-describedby');
    expect(input).not.toHaveAttribute('aria-invalid');
    expect(input.className).not.toContain('border-danger');
  });

  it('PCL-30 có gợi ý: gợi ý là mô tả của ô, chữ xám một dòng', () => {
    const input = field({ hint: 'Câu gợi ý' });
    expect(input).toHaveAccessibleDescription('Câu gợi ý');
    expect(screen.getByText('Câu gợi ý')).toHaveClass('text-gray-500');
    expect(input).not.toHaveAttribute('aria-invalid');
  });

  it('PCL-30 có lỗi: lỗi thay chỗ gợi ý, ô aria-invalid, viền đỏ', () => {
    const input = field({ hint: 'Câu gợi ý', error: 'Câu lỗi' });
    expect(input).toHaveAccessibleDescription('Câu lỗi');
    expect(screen.queryByText('Câu gợi ý')).toBeNull();
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input.className).toContain('border-danger');
  });
});

describe('PCL-31 invalid và describedBy', () => {
  it('PCL-31 invalid: viền đỏ và aria-invalid nhưng KHÔNG sinh câu lỗi nào', () => {
    const input = field({ invalid: true });
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input.className).toContain('border-danger');
    expect(input).not.toHaveAttribute('aria-describedby');
    expect(document.querySelector('[id$="-note"]')).toBeNull();
  });

  it('PCL-31 invalid=false giống không truyền', () => {
    const input = field({ invalid: false });
    expect(input).not.toHaveAttribute('aria-invalid');
    expect(input.className).not.toContain('border-danger');
  });

  it('PCL-31 describedBy một mình: là mô tả duy nhất của ô', () => {
    const input = field({ describedBy: 'rules' });
    expect(input).toHaveAttribute('aria-describedby', 'rules');
    expect(input).toHaveAccessibleDescription('Quy tắc');
  });

  it('PCL-31 describedBy cùng câu lỗi: câu lỗi đứng trước, danh sách sau, đọc cả hai', () => {
    const input = field({ describedBy: 'rules', error: 'Câu lỗi' });
    const ids = input.getAttribute('aria-describedby')?.split(' ') ?? [];
    expect(ids).toHaveLength(2);
    expect(ids[0]).toMatch(/-note$/);
    expect(ids[1]).toBe('rules');
    expect(input).toHaveAccessibleDescription('Câu lỗi Quy tắc');
  });

  it('PCL-31 describedBy cùng gợi ý: đọc cả hai', () => {
    const input = field({ describedBy: 'rules', hint: 'Câu gợi ý' });
    expect(input).toHaveAccessibleDescription('Câu gợi ý Quy tắc');
  });
});

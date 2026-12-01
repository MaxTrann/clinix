import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { initialsOf } from './chat-format';
import { PartnerAvatar } from './partner-avatar';

// Ảnh đại diện đối tác ở khung nhắn tin (Figma 419:2, 474:2, 502:2; chỉnh 01/12/2026). Mã ca CAV-nn là `[đề xuất]`.
describe('PartnerAvatar', () => {
  it('CAV-01 chữ viết tắt từ hai từ cuối, chữ hoa; tên một từ hay thừa khoảng trắng; tên rỗng ⇒ chuỗi rỗng (biên)', () => {
    expect(initialsOf('Nguyễn Văn An')).toBe('VA');
    expect(initialsOf('  đặng   thị   hoà ')).toBe('TH');
    expect(initialsOf('Ánh')).toBe('Á');
    expect(initialsOf('')).toBe('');
  });

  it('CAV-02 bệnh nhân hiện chữ viết tắt; bác sĩ, lễ tân hiện biểu tượng; luôn ẩn với trình đọc màn hình', () => {
    const { container, rerender } = render(
      <PartnerAvatar vaiTro="BenhNhan" name="Nguyễn Văn An" />,
    );
    const avatar = container.firstElementChild;
    expect(avatar).toHaveTextContent('VA');
    expect(avatar).toHaveAttribute('aria-hidden', 'true');
    rerender(<PartnerAvatar vaiTro="BacSi" name="BS. Trần Bình" />);
    expect(container.firstElementChild).toHaveTextContent('');
    expect(container.querySelector('svg')).not.toBeNull();
  });
});

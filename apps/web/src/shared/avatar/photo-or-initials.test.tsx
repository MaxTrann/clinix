import { fireEvent, render, screen } from '@testing-library/react';
import { PhotoOrInitials } from './photo-or-initials';

// Ảnh công khai theo đường dẫn (ảnh đại diện PR3, ảnh Bác sĩ). Mã UIS-14 là [đề xuất]. Link giả, không gọi mạng.
const FIRST = 'https://anh.test/mot.webp';
const SECOND = 'https://anh.test/hai.webp';

const view = (src: string | null | undefined) => (
  <PhotoOrInitials
    src={src}
    className="size-10 object-cover"
    fallback={<span>MA</span>}
  />
);
const image = (container: HTMLElement) => container.querySelector('img');

describe('PhotoOrInitials', () => {
  it('UIS-14 có đường dẫn: ảnh trang trí (alt rỗng), tải lười, đúng lớp; không vẽ khối thay thế', () => {
    const { container } = render(view(FIRST));
    expect(image(container)).toHaveAttribute('src', FIRST);
    expect(image(container)).toHaveAttribute('alt', '');
    expect(image(container)).toHaveAttribute('loading', 'lazy');
    expect(image(container)).toHaveClass('size-10', 'object-cover');
    expect(screen.queryByText('MA')).toBeNull();
  });

  it.each([null, undefined, ''])(
    'UIS-14 không có đường dẫn (%j): khối thay thế, không có thẻ ảnh',
    (src) => {
      const { container } = render(view(src));
      expect(screen.getByText('MA')).toBeInTheDocument();
      expect(image(container)).toBeNull();
    },
  );

  it('UIS-14 ảnh tải hỏng: hiện khối thay thế; đổi đường dẫn thì thử ảnh mới', () => {
    const { container, rerender } = render(view(FIRST));
    fireEvent.error(image(container) as HTMLImageElement);
    expect(screen.getByText('MA')).toBeInTheDocument();
    expect(image(container)).toBeNull();

    rerender(view(SECOND));
    expect(image(container)).toHaveAttribute('src', SECOND);
    expect(screen.queryByText('MA')).toBeNull();
  });
});

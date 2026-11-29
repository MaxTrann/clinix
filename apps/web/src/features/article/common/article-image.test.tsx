import { fireEvent, render } from '@testing-library/react';
import { ArticleImage } from './article-image';

// article F4, ABI-09: thành phần hiển thị ảnh đại diện dùng chung (thẻ bài, trang chi tiết, khối trang chủ, xem trước ở biểu mẫu; PLAN 5.14, T17).
// Ảnh trang trí: `loading="lazy"` và `alt=""` (tiêu đề bài đã là chữ). Chưa có ảnh, ảnh lỗi tải hay URL không phải `https://` ⇒ khung biểu tượng dự phòng.
// Khung LUÔN giữ tỉ lệ 16:9 để bố cục không nhảy khi ảnh tải xong hay lỗi.
const GOOD = 'https://anh.example.test/articles/a.jpg';
const imageOf = (container: HTMLElement) =>
  container.querySelector<HTMLImageElement>('img');
const frameOf = (container: HTMLElement) =>
  container.firstElementChild as HTMLElement;

describe('ArticleImage: có ảnh (ABI-09)', () => {
  it('ABI-09 ảnh `https`: một <img> với `loading="lazy"`, `alt=""`, đúng `src`; khung ẩn khỏi trình đọc màn hình', () => {
    const { container } = render(<ArticleImage src={GOOD} />);
    const img = imageOf(container)!;
    expect(img).not.toBeNull();
    expect(img.getAttribute('src')).toBe(GOOD);
    expect(img.getAttribute('loading')).toBe('lazy');
    expect(img.getAttribute('alt')).toBe('');
    expect(container.querySelectorAll('img')).toHaveLength(1);
    expect(frameOf(container)).toHaveAttribute('aria-hidden', 'true');
  });

  it('ABI-09 có `alt` thật (xem trước ở biểu mẫu) ⇒ ảnh hiện cho trình đọc màn hình (khung không `aria-hidden`), vẫn `lazy`', () => {
    const { container, getByRole } = render(
      <ArticleImage src={GOOD} alt="Xem trước ảnh đại diện" />,
    );
    expect(getByRole('img', { name: 'Xem trước ảnh đại diện' })).toBe(
      imageOf(container),
    );
    expect(frameOf(container)).not.toHaveAttribute('aria-hidden');
    expect(imageOf(container)).toHaveAttribute('loading', 'lazy');
  });

  it('ABI-09 lớp ngoài được cộng thêm (bo góc, lề) mà không mất khung 16:9', () => {
    const { container } = render(
      <ArticleImage src={GOOD} className="mt-6 rounded-2xl" />,
    );
    const classes = frameOf(container).className.split(/\s+/);
    expect(classes).toEqual(
      expect.arrayContaining(['aspect-video', 'mt-6', 'rounded-2xl']),
    );
  });
});

describe('ArticleImage: khung dự phòng (ABI-09)', () => {
  it.each([
    ['null (chưa có ảnh)', null],
    ['chuỗi rỗng', ''],
  ])(
    'ABI-09 %s ⇒ KHÔNG có <img>, có khung biểu tượng ẩn khỏi trình đọc màn hình',
    (_name, src) => {
      const { container } = render(<ArticleImage src={src} />);
      expect(imageOf(container)).toBeNull();
      expect(frameOf(container)).toHaveAttribute('aria-hidden', 'true');
      expect(container.querySelector('svg')).not.toBeNull();
    },
  );

  it('ABI-09 ảnh lỗi tải (`error`) ⇒ <img> được thay bằng khung dự phòng (không để ảnh vỡ)', () => {
    const { container } = render(<ArticleImage src={GOOD} />);
    fireEvent.error(imageOf(container)!);
    expect(imageOf(container)).toBeNull();
    expect(container.querySelector('svg')).not.toBeNull();
    expect(frameOf(container)).toHaveAttribute('aria-hidden', 'true');
  });

  it('ABI-09 ảnh lỗi tải ở chỗ có `alt` thật cũng rơi về khung dự phòng (và khung ẩn khỏi trình đọc màn hình)', () => {
    const { container } = render(<ArticleImage src={GOOD} alt="Có chữ" />);
    fireEvent.error(imageOf(container)!);
    expect(imageOf(container)).toBeNull();
    expect(frameOf(container)).toHaveAttribute('aria-hidden', 'true');
  });

  it('ABI-09 đổi `src` ⇒ thử tải lại (đã lỗi một ảnh không khoá các ảnh sau)', () => {
    const { container, rerender } = render(<ArticleImage src={GOOD} />);
    fireEvent.error(imageOf(container)!);
    expect(imageOf(container)).toBeNull();
    rerender(<ArticleImage src="https://anh.example.test/articles/b.jpg" />);
    expect(imageOf(container)?.getAttribute('src')).toBe(
      'https://anh.example.test/articles/b.jpg',
    );
  });
});

describe('ArticleImage: chỉ nhận `https://` (ABI-09)', () => {
  it.each([
    'javascript:alert(1)',
    'JAVASCRIPT:alert(1)',
    'data:image/png;base64,AAAA',
    'http://anh.example.test/a.jpg',
    '//anh.example.test/a.jpg',
    '/anh/a.jpg',
    'ftp://anh.example.test/a.jpg',
    'blob:https://anh.example.test/uuid',
    ' https://anh.example.test/a.jpg',
    'HTTPS://anh.example.test/a.jpg',
    'https:/anh.example.test/a.jpg',
    'anh.example.test/a.jpg',
  ])('ABI-09 src %j ⇒ KHÔNG vẽ <img> (khung dự phòng)', (src) => {
    const { container } = render(<ArticleImage src={src} />);
    expect(imageOf(container)).toBeNull();
    expect(container.querySelector('svg')).not.toBeNull();
  });

  it('ABI-09 `https://` đứng đầu thì nhận, kể cả có tham số và dấu tiếng Việt đã mã hoá', () => {
    const src = 'https://res.example.test/a%20b.jpg?v=1&w=2';
    const { container } = render(<ArticleImage src={src} />);
    expect(imageOf(container)?.getAttribute('src')).toBe(src);
  });
});

describe('ArticleImage: khung giữ tỉ lệ (ABI-09)', () => {
  it('ABI-09 khung `aspect-video` ở cả ba trạng thái (chưa có ảnh, có ảnh, ảnh lỗi): bố cục không nhảy khi ảnh tải xong hay lỗi', () => {
    const none = render(<ArticleImage src={null} />);
    const ok = render(<ArticleImage src={GOOD} />);
    const broken = render(<ArticleImage src={GOOD} />);
    fireEvent.error(imageOf(broken.container)!);
    for (const view of [none, ok, broken]) {
      expect(frameOf(view.container).className).toContain('aspect-video');
      expect(frameOf(view.container).className).toContain('overflow-hidden');
    }
  });

  it('ABI-09 <img> phủ kín khung (`size-full object-cover`) nên ảnh khác tỉ lệ không làm khung đổi cao', () => {
    const { container } = render(<ArticleImage src={GOOD} />);
    const classes = imageOf(container)!.className.split(/\s+/);
    expect(classes).toEqual(
      expect.arrayContaining(['size-full', 'object-cover']),
    );
  });
});

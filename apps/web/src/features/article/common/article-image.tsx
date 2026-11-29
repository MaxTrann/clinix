import { Newspaper } from 'lucide-react';
import { useState } from 'react';

// Ảnh đại diện của bài viết, dùng chung cho thẻ bài, trang chi tiết, khối trang chủ và xem trước ở biểu mẫu (PLAN article 5.14, T17; ABI-09).
// Đây là nơi DUY NHẤT vẽ thẻ `<img` của module (test `article-image-guard.test.ts` khoá việc đó), nên mọi ảnh đều đi qua hai bước phòng thủ ở đây.
// Ảnh trang trí: `loading="lazy"` và `alt=""` (tiêu đề bài đã là chữ); chỗ cần chữ thay thế (xem trước ở biểu mẫu) truyền `alt`.
// Chưa có ảnh, ảnh lỗi tải hay URL không phải `https://` (ví dụ `javascript:`, `data:`) ⇒ khung biểu tượng dự phòng, không bao giờ có ảnh vỡ.
// Khung LUÔN 16:9 và cắt phần thừa nên bố cục không nhảy khi ảnh tải xong hay lỗi.

// Chỉ tin URL do máy chủ trả về khi nó là `https://`: chặn sớm mọi lược đồ lạ
const usable = (src: string | null): src is string =>
  src !== null && src.startsWith('https://');

function Frame({
  src,
  alt,
  className,
}: {
  src: string | null;
  alt: string;
  className: string;
}) {
  const [failed, setFailed] = useState(false);
  const showImage = usable(src) && !failed;
  return (
    <div
      // khung dự phòng và ảnh trang trí đều ẩn khỏi trình đọc màn hình; ảnh có `alt` thật thì hiện
      aria-hidden={showImage && alt !== '' ? undefined : true}
      className={`flex aspect-video items-center justify-center overflow-hidden bg-brand-soft text-brand-strong ${className}`}
    >
      {showImage ? (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          onError={() => setFailed(true)}
          className="size-full object-cover"
        />
      ) : (
        <Newspaper className="size-10" />
      )}
    </div>
  );
}

export function ArticleImage({
  src,
  alt = '',
  className = '',
}: {
  src: string | null;
  alt?: string;
  // Lớp thêm cho khung (bo góc, lề); khung vẫn giữ tỉ lệ 16:9
  className?: string;
}) {
  // `key` theo `src`: đổi ảnh thì quên trạng thái "đã lỗi" của ảnh trước
  return <Frame key={src ?? ''} src={src} alt={alt} className={className} />;
}

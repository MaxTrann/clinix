import { useState, type ReactNode } from 'react';

/**
 * Ảnh theo đường dẫn công khai (ảnh Bác sĩ, ADR 0008). Không có đường dẫn hoặc ảnh tải hỏng thì vẽ khối thay thế (chữ viết tắt).
 * Ảnh là trang trí vì họ tên đã ở ngay cạnh, nên `alt` rỗng. Ảnh của chính người đăng nhập đi đường khác (`avatar-image.tsx`).
 */
export function PhotoOrInitials({
  src,
  className,
  fallback,
}: {
  src: string | null | undefined;
  className: string;
  fallback: ReactNode;
}) {
  // Nhớ ĐƯỜNG DẪN đã hỏng chứ không nhớ cờ đúng/sai: đổi sang ảnh khác thì được thử lại mà không phải đặt lại state
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  if (!src || failedSrc === src) return fallback;
  return (
    <img
      src={src}
      alt=""
      loading="lazy"
      className={className}
      onError={() => setFailedSrc(src)}
    />
  );
}

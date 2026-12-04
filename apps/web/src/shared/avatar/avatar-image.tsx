import { useEffect, useRef } from 'react';

// Ảnh đại diện từ byte trong bộ nhớ: tạo object URL khi gắn, THU HỒI khi gỡ hay đổi ảnh (cùng cách `ObjectUrlImage` của chat).
// Gán `src` thẳng vào thẻ trong effect nên không cần giữ URL trong state. `alt` rỗng: tên người đã hiện cạnh ảnh.
export function AvatarImage({
  blob,
  className,
}: {
  blob: Blob;
  className?: string;
}) {
  const img = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const element = img.current;
    if (!element) return;
    const url = URL.createObjectURL(blob);
    element.src = url;
    return () => {
      element.removeAttribute('src');
      URL.revokeObjectURL(url);
    };
  }, [blob]);
  return <img ref={img} alt="" className={className} />;
}

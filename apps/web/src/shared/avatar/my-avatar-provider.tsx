import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { MyAvatarContext } from './my-avatar-context';
import { getMyAvatar } from './my-avatar-service';

// Giữ MỘT bản "ảnh của tôi" cho cả ứng dụng (gắn một lần ở router/root-layout.tsx), nên trang hồ sơ và thanh bên luôn giống nhau.
// Chỉ giữ byte; object URL do `AvatarImage` tạo và thu hồi. `signedIn` thành false thì bỏ ảnh ngay, để người đăng nhập sau
// không bao giờ thấy ảnh của người trước. Chưa nơi nào cần hiện ảnh (`requestImage`) thì chưa tải.
export function MyAvatarProvider({
  signedIn,
  children,
}: {
  signedIn: boolean;
  children: ReactNode;
}) {
  const [image, setImage] = useState<Blob | null>(null);
  const [wanted, setWanted] = useState(false);
  // Đã lưu hay bỏ ảnh trong phiên này ⇒ câu trả lời muộn của lần tải đầu không được đè lên
  const replaced = useRef(false);

  useEffect(() => {
    if (!signedIn || !wanted) return;
    replaced.current = false;
    const controller = new AbortController();
    getMyAvatar(controller.signal).then(
      (loaded) => {
        if (!controller.signal.aborted && !replaced.current) setImage(loaded);
      },
      // Mất mạng, 5xx, bị huỷ: giữ biểu tượng cũ, không chặn trang và không báo lỗi
      () => {},
    );
    return () => {
      controller.abort();
      setImage(null);
    };
  }, [signedIn, wanted]);

  const replaceImage = useCallback((next: Blob | null) => {
    replaced.current = true;
    setImage(next);
  }, []);
  const requestImage = useCallback(() => setWanted(true), []);
  const value = useMemo(
    () => ({ image, replaceImage, requestImage }),
    [image, replaceImage, requestImage],
  );

  return (
    <MyAvatarContext.Provider value={value}>
      {children}
    </MyAvatarContext.Provider>
  );
}

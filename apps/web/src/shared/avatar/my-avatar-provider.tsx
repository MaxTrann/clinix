import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { MyAvatarContext } from './my-avatar-context';
import { getMyAvatar } from './my-avatar-service';

// Giữ MỘT bản "ảnh của tôi" cho cả ứng dụng (gắn một lần ở router/root-layout.tsx), nên trang hồ sơ và thanh bên luôn giống nhau.
// Chỉ giữ byte; object URL do `AvatarImage` tạo và thu hồi. `signedIn` thành false thì bỏ ảnh ngay, để người đăng nhập sau
// không bao giờ thấy ảnh của người trước. Chưa nơi nào cần hiện ảnh (`requestImage`) thì chưa tải.
// Ảnh chỉ được đặt lại khi thật sự đổi (xem `store`): câu trả lời "chưa có ảnh" và bước dọn lúc đang không có ảnh không đặt state.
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
  // Ảnh đang giữ, ghi CÙNG LÚC với `setImage` (trong `store`) để chỉ gọi `setImage` khi giá trị thật sự đổi. Gọi `setImage(null)`
  // lúc đang null không đổi gì, nhưng khi Provider còn dấu việc cũ thì React không "bỏ sớm" được mà vẫn xếp một lần cập nhật;
  // lần đó rơi ra ngoài `act()` của test (trả lời "chưa có ảnh" về muộn, đăng xuất) thì in cảnh báo "not wrapped in act".
  const held = useRef<Blob | null>(null);
  const store = useCallback((next: Blob | null) => {
    if (held.current === next) return;
    held.current = next;
    setImage(next);
  }, []);

  useEffect(() => {
    if (!signedIn || !wanted) return;
    replaced.current = false;
    const controller = new AbortController();
    getMyAvatar(controller.signal).then(
      (loaded) => {
        if (!controller.signal.aborted && !replaced.current) store(loaded);
      },
      // Mất mạng, 5xx, bị huỷ: giữ biểu tượng cũ, không chặn trang và không báo lỗi
      () => {},
    );
    return () => {
      controller.abort();
      store(null);
    };
  }, [signedIn, wanted, store]);

  const replaceImage = useCallback(
    (next: Blob | null) => {
      replaced.current = true;
      store(next);
    },
    [store],
  );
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

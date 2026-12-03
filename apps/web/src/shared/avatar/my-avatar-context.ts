import { createContext, useContext, useEffect } from 'react';

export interface MyAvatar {
  // Byte ảnh của người đang đăng nhập; null = chưa có, chưa tải xong hay tải lỗi (nơi hiện giữ chữ viết tắt hoặc biểu tượng cũ)
  image: Blob | null;
  // Ghi ảnh vừa lưu (hoặc null khi vừa bỏ) để mọi nơi đổi theo, không phải tải lại
  replaceImage: (image: Blob | null) => void;
  // Báo "có nơi cần hiện ảnh". Chưa ai báo thì không tải, nên trang công khai không phát sinh lời gọi mang token
  requestImage: () => void;
}

// Không có Provider (test dựng riêng một trang hay một khung) ⇒ không có ảnh và không gọi API
export const MyAvatarContext = createContext<MyAvatar>({
  image: null,
  replaceImage: () => {},
  requestImage: () => {},
});

// Gọi hook này nghĩa là sẽ hiện ảnh, nên nó tự báo cần tải
export function useMyAvatar() {
  const avatar = useContext(MyAvatarContext);
  const { requestImage } = avatar;
  useEffect(() => {
    requestImage();
  }, [requestImage]);
  return avatar;
}

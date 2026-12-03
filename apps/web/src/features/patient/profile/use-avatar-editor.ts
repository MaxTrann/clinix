import { useCallback, useRef, useState } from 'react';
import { useMyAvatar } from '../../../shared/avatar/my-avatar-context';
import {
  deleteMyAvatar,
  uploadMyAvatar,
} from '../../../shared/avatar/my-avatar-service';
import { checkAvatarFile, describeAvatarError } from './avatar-rules';

// Nút nào của khối đổi ảnh nên nhận focus sau một thao tác
export type AvatarFocusTarget = 'picker' | 'save' | 'remove';

// Máy trạng thái của khối đổi ảnh: chọn tệp, xem trước, "Lưu ảnh" hoặc "Hủy", "Bỏ ảnh". Chưa bấm "Lưu ảnh" thì chưa gửi gì.
// Đặt ở cấp trang (không đặt trong thẻ) để ảnh xem trước còn nguyên khi thẻ đổi giữa chế độ xem và chế độ sửa hồ sơ.
export function useAvatarEditor() {
  const { image, replaceImage } = useMyAvatar();
  const [preview, setPreview] = useState<File | null>(null);
  const [pending, setPending] = useState<'save' | 'remove' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  // Chốt đồng bộ: hai cú bấm trong cùng một nhịp đều thấy `pending` cũ vì nút chưa kịp khoá
  const sending = useRef(false);

  // Yêu cầu focus đang chờ. Mỗi nút tự giữ ref của nó và "nhận" yêu cầu sau khi vẽ xong (lúc đang gửi nút còn bị khoá).
  const focusRequest = useRef<AvatarFocusTarget | null>(null);
  const claimFocus = useCallback((target: AvatarFocusTarget) => {
    if (focusRequest.current !== target) return false;
    focusRequest.current = null;
    return true;
  }, []);

  function choose(file: File) {
    const problem = checkAvatarFile(file);
    setSaved(false);
    setError(problem);
    // Tệp bị từ chối thì ảnh đang xem trước (nếu có) vẫn giữ nguyên, như Make
    if (problem === null) setPreview(file);
  }

  function cancel() {
    focusRequest.current = 'picker';
    setPreview(null);
    setError(null);
  }

  async function send(
    kind: 'save' | 'remove',
    call: () => Promise<void>,
    next: Blob | null,
  ) {
    if (sending.current) return;
    sending.current = true;
    setPending(kind);
    setError(null);
    setSaved(false);
    try {
      await call();
      // Nơi giữ ảnh nằm ngoài trang: cập nhật cả khi người dùng đã rời trang giữa chừng
      replaceImage(next);
      focusRequest.current = 'picker';
      setPreview(null);
      setSaved(true);
    } catch (failure) {
      // Giữ ảnh xem trước để bấm lại được; focus về đúng nút vừa bấm
      focusRequest.current = kind;
      setError(describeAvatarError(failure));
    } finally {
      sending.current = false;
      setPending(null);
    }
  }

  function save() {
    if (preview !== null) {
      void send('save', () => uploadMyAvatar(preview), preview);
    }
  }

  function remove() {
    void send('remove', deleteMyAvatar, null);
  }

  return {
    image,
    preview,
    pending,
    error,
    saved,
    // Chỉ bỏ được khi đã có ảnh và không đang xem trước (lúc đó đã có "Hủy")
    canRemove: preview === null && image !== null,
    claimFocus,
    choose,
    cancel,
    save,
    remove,
  };
}

export type AvatarEditor = ReturnType<typeof useAvatarEditor>;

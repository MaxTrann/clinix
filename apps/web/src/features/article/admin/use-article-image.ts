import { useEffect, useRef, useState } from 'react';
import { RequestAbortedError } from '../../../shared/api/errors';
import { useArticleApi } from '../api/article-api-context';
import type { ArticleImageUpload } from '../api/article-types';
import { describeImageFailure } from './article-image-failure';
import { checkImageFile } from './article-image-rules';

// Tải ảnh đại diện lên NGAY khi chọn tệp (PLAN article 5.14; Đại duyệt 29/11/2026): lỗi định dạng hay quá lớn hiện cạnh ô thay vì đợi bấm Lưu.
// Sai loại hay quá 10 MB bị chặn tại chỗ, KHÔNG gọi máy chủ. Ảnh tải xong là `ChuaGan` ở máy chủ (hết hạn sau 24 giờ rồi được dọn): web KHÔNG cố xoá.
// Chốt `inFlight` đặt đồng bộ nên hai lần chọn trong cùng một nhịp chỉ tải một lần (nếp `inFlight` của `use-article-form.ts`); ô chọn cũng bị khoá trong lúc tải,
// nên không bao giờ có hai lần tải cùng bay và kết quả cũ không thể đè kết quả mới. Rời trang giữa chừng ⇒ huỷ lời gọi, bỏ kết quả muộn.
export function useArticleImage(
  onUploaded: (upload: ArticleImageUpload) => void,
) {
  const api = useArticleApi();
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef(false);
  const controller = useRef<AbortController | null>(null);

  useEffect(() => () => controller.current?.abort(), []);

  async function choose(file: File) {
    if (inFlight.current) return;
    const rejected = checkImageFile(file);
    if (rejected !== null) {
      setError(rejected);
      return;
    }
    inFlight.current = true;
    setUploading(true);
    setError(null);
    const own = new AbortController();
    controller.current = own;
    try {
      onUploaded(await api.uploadArticleImage(file, own.signal));
    } catch (failure) {
      // Người dùng đã rời trang: không còn chỗ để báo
      if (!(failure instanceof RequestAbortedError)) {
        setError(describeImageFailure(failure));
      }
    } finally {
      inFlight.current = false;
      setUploading(false);
    }
  }

  return { uploading, error, choose, clearError: () => setError(null) };
}

export type ArticleImageControl = ReturnType<typeof useArticleImage>;

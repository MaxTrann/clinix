import { useId, useRef } from 'react';
import { ArticleImage } from '../common/article-image';
import { IMAGE_ACCEPT } from './article-image-rules';
import {
  BUTTON_SECONDARY_CLASS,
  FIELD_ERROR_CLASS,
  LABEL_CLASS,
} from './article-styles';
import { IMAGE_TEXT } from './article-text';
import type { ArticleImageControl } from './use-article-image';

interface ArticleImageFieldProps {
  // Ảnh đang hiện ở ô (ảnh hiện có hay ảnh vừa tải); `null` = chưa có ảnh
  url: string | null;
  image: ArticleImageControl;
  onRemove: () => void;
  // Lỗi LÚC LƯU gắn vào ô này (ví dụ ảnh đã hết hạn); khác với `image.error` là lỗi lúc chọn hay tải tệp
  error?: string;
  // Đang lưu bài: khoá cả ô, nếu không ảnh chọn giữa chừng sẽ bị bản nháp lấy lại từ máy chủ sau khi lưu đè mất
  disabled?: boolean;
}

// Ô "Ảnh đại diện" của biểu mẫu bài viết (PLAN article 5.14, ABI-08): chọn tệp (nút mở ô tệp ẩn, nếp `message-composer.tsx`), xem trước ảnh đang có hay vừa tải,
// "Đổi ảnh", "Gỡ ảnh". Lỗi tại chỗ và lỗi tải báo ngay dưới ô (`role="alert"`); lỗi lúc lưu cũng dưới ô, kèm `aria-invalid` để `useFocusFirstInvalid` đưa tiêu điểm vào nút chọn.
export function ArticleImageField({
  url,
  image,
  onRemove,
  error,
  disabled = false,
}: ArticleImageFieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const picker = useRef<HTMLInputElement>(null);
  const chooseButton = useRef<HTMLButtonElement>(null);
  const locked = disabled || image.uploading;

  return (
    <div
      role="group"
      aria-labelledby={`${id}-label`}
      className="flex min-w-0 flex-col gap-1.5"
    >
      <span id={`${id}-label`} className={LABEL_CLASS}>
        {IMAGE_TEXT.label}
      </span>
      <p id={hintId} className="text-sm text-gray-600">
        {IMAGE_TEXT.hint}
      </p>
      {url !== null && (
        <ArticleImage
          src={url}
          alt={IMAGE_TEXT.previewAlt}
          className="max-w-sm rounded-xl border border-gray-200"
        />
      )}
      <div className="flex flex-wrap items-center gap-3">
        <input
          ref={picker}
          type="file"
          accept={IMAGE_ACCEPT}
          aria-label={IMAGE_TEXT.fileInputLabel}
          className="sr-only"
          tabIndex={-1}
          disabled={locked}
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            // Cho phép chọn lại đúng tệp vừa chọn (sau lỗi) mà vẫn có sự kiện `change`
            event.currentTarget.value = '';
            if (file !== undefined) void image.choose(file);
          }}
        />
        <button
          ref={chooseButton}
          type="button"
          disabled={locked}
          aria-invalid={error === undefined ? undefined : true}
          aria-describedby={
            error === undefined ? hintId : `${hintId} ${errorId}`
          }
          className={BUTTON_SECONDARY_CLASS}
          onClick={() => picker.current?.click()}
        >
          {url === null ? IMAGE_TEXT.choose : IMAGE_TEXT.change}
        </button>
        {url !== null && (
          <button
            type="button"
            disabled={locked}
            className={BUTTON_SECONDARY_CLASS}
            onClick={() => {
              onRemove();
              // "Gỡ ảnh" biến mất khỏi cây: đưa tiêu điểm về nút chọn (luôn còn) để người dùng bàn phím không bị rơi về đầu trang
              chooseButton.current?.focus();
            }}
          >
            {IMAGE_TEXT.remove}
          </button>
        )}
        {image.uploading && (
          <span role="status" className="text-sm text-gray-600">
            {IMAGE_TEXT.uploading}
          </span>
        )}
      </div>
      {image.error !== null && (
        <p role="alert" className={FIELD_ERROR_CLASS}>
          {image.error}
        </p>
      )}
      {error !== undefined && (
        <p id={errorId} className={FIELD_ERROR_CLASS}>
          {error}
        </p>
      )}
    </div>
  );
}

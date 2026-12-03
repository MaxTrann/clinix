import { Camera } from 'lucide-react';
import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { AvatarImage } from '../../../shared/avatar/avatar-image';
import {
  AVATAR_ACCEPT,
  AVATAR_PREVIEW_NOTE,
  AVATAR_SAVED_MESSAGE,
} from './avatar-rules';
import type { AvatarEditor, AvatarFocusTarget } from './use-avatar-editor';

// Ba mảnh của khối đổi ảnh đại diện (Make: nút tròn có biểu tượng máy ảnh, "Bỏ ảnh" cạnh nhãn, thanh xem trước dưới đầu thẻ).
// Thẻ hồ sơ tự đặt chúng vào đúng chỗ; trạng thái nằm ở `useAvatarEditor`.
const PICKER_LABEL = 'Đổi ảnh đại diện';
const SMALL_BUTTON =
  'min-h-8 rounded-lg border px-3 text-xs transition-colors disabled:opacity-50';

// Ref của một nút, tự focus khi hook yêu cầu. Chạy sau mỗi lần vẽ nên lúc này nút đã bật lại.
function useRequestedFocus(editor: AvatarEditor, target: AvatarFocusTarget) {
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (button.current && editor.claimFocus(target)) button.current.focus();
  });
  return button;
}

// Nút tròn đổi ảnh. `children` là chữ viết tắt, hiện khi chưa có ảnh.
export function AvatarPicker({
  editor,
  sizeClass,
  children,
}: {
  editor: AvatarEditor;
  sizeClass: string;
  children: ReactNode;
}) {
  const button = useRequestedFocus(editor, 'picker');
  const input = useRef<HTMLInputElement>(null);
  const shown = editor.preview ?? editor.image;
  const busy = editor.pending !== null;

  return (
    <div className={`relative shrink-0 ${sizeClass}`}>
      <button
        ref={button}
        type="button"
        aria-label={PICKER_LABEL}
        title={PICKER_LABEL}
        disabled={busy}
        onClick={() => input.current?.click()}
        className="block size-full overflow-hidden rounded-full"
      >
        {shown ? (
          <AvatarImage blob={shown} className="size-full object-cover" />
        ) : (
          children
        )}
      </button>
      {/* Huy hiệu chỉ để trang trí: bấm xuyên qua xuống nút */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -right-0.5 -bottom-0.5 flex size-5 items-center justify-center rounded-full border-2 border-white bg-brand-strong"
      >
        <Camera className="size-2.5 text-white" />
      </span>
      <input
        ref={input}
        type="file"
        accept={AVATAR_ACCEPT}
        hidden
        disabled={busy}
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          // Cho phép chọn lại đúng tệp vừa chọn mà vẫn có sự kiện `change`
          event.currentTarget.value = '';
          if (file) editor.choose(file);
        }}
      />
    </div>
  );
}

export function AvatarRemoveLink({ editor }: { editor: AvatarEditor }) {
  const button = useRequestedFocus(editor, 'remove');
  if (!editor.canRemove) return null;
  return (
    <button
      ref={button}
      type="button"
      disabled={editor.pending !== null}
      onClick={editor.remove}
      // Figma `#aaa` chỉ 2,32:1, dùng gray-500 4,84:1 (ADR 0004)
      className="text-xs text-gray-500 underline disabled:opacity-50"
    >
      Bỏ ảnh
    </button>
  );
}

// Thanh xem trước, câu lỗi và câu thành công. Không có gì để hiện thì không chiếm chỗ.
export function AvatarPanel({
  editor,
  className,
}: {
  editor: AvatarEditor;
  className: string;
}) {
  const saveButton = useRequestedFocus(editor, 'save');
  const busy = editor.pending !== null;
  const hasContent =
    editor.preview !== null || editor.error !== null || editor.saved;

  return (
    <div className={hasContent ? className : undefined}>
      {editor.preview !== null && (
        <div className="flex flex-wrap items-center gap-3 border-t border-gray-100 pt-3">
          <span className="flex-1 text-xs text-gray-500">
            {AVATAR_PREVIEW_NOTE}
          </span>
          <button
            type="button"
            disabled={busy}
            onClick={editor.cancel}
            className={`${SMALL_BUTTON} border-gray-200 bg-white font-medium text-gray-600 hover:bg-gray-50`}
          >
            Hủy
          </button>
          <button
            ref={saveButton}
            type="button"
            disabled={busy}
            onClick={editor.save}
            className={`${SMALL_BUTTON} border-transparent bg-brand-strong font-semibold text-white hover:bg-cyan-800`}
          >
            {editor.pending === 'save' ? 'Đang lưu…' : 'Lưu ảnh'}
          </button>
        </div>
      )}
      {editor.error !== null && (
        <p role="alert" className="mt-2 text-sm text-danger-strong">
          {editor.error}
        </p>
      )}
      {/* Vùng báo có sẵn trong DOM để trình đọc màn hình nghe được câu thành công. Dùng `aria-live`, không `role="status"`:
          trang đã có vùng `status` của việc lưu hồ sơ. */}
      <div aria-live="polite">
        {editor.saved && (
          <p className="mt-2 text-sm text-success">{AVATAR_SAVED_MESSAGE}</p>
        )}
      </div>
    </div>
  );
}

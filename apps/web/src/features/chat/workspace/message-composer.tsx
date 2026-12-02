import { FileText, Paperclip, Send, X } from 'lucide-react';
import {
  useLayoutEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import {
  CHAT_FILE_ACCEPT,
  attachmentError,
  formatFileSize,
  isImageType,
} from '../attachments/attachment-rules';
import { ObjectUrlImage } from '../attachments/object-url-image';
import {
  CHAT_CONTENT_MAX,
  CHAT_COUNTER_FROM,
  contentLength,
} from './chat-format';

// Ô soạn tin (chat F3; PLAN chat 5.13; WCH-09, WCH-10). Enter gửi, Shift+Enter xuống dòng; đang gõ bằng bộ gõ (IME, `isComposing`) thì Enter là chọn chữ,
// không gửi. Bấm gửi là chữ chuyển ngay sang bong bóng "Đang gửi…" (ô trống), nên bấm đúp lần hai gặp ô rỗng và không gửi gì; tin lỗi giữ nguyên nội dung ở
// bong bóng có nút "Gửi lại" (A1). Nháp nằm ở `drafts` của khung (bộ nhớ, theo hội thoại), không ghi kho trình duyệt (WCH-17).
// chat F6 (WCH-14): nút "Đính kèm" chọn MỘT tệp; chặn sớm loại và cỡ (máy chủ vẫn kiểm theo nội dung); xem trước ảnh bằng object URL, PDF, Word hiện tên và cỡ;
// có tệp thì được gửi không kèm chữ. Bấm gửi là tệp cũng chuyển sang bong bóng (ô trống) như chữ. Tệp chỉ nằm trong bộ nhớ, không kho trình duyệt.

// Ô nhập tự giãn theo nội dung như Zalo, Messenger (Trung yêu cầu 30/11/2026): ngắn thì một dòng cao 44 px, KHÔNG thanh cuộn; dài thì cao dần
// tới khoảng 5 dòng (128 px), quá nữa mới hiện thanh cuộn trong ô. Khớp `max-h-32` của lớp CSS.
const COMPOSER_MAX_HEIGHT = 128;

interface MessageComposerProps {
  disabled: boolean;
  /** Lý do khoá ô soạn (hiện dưới ô, nối với ô bằng `aria-describedby`). */
  disabledReason: string | null;
  initialDraft: string;
  onDraftChange: (text: string) => void;
  onSend: (text: string, tep: File | null) => void;
  /** Chữ gợi ý của ô; mặc định "Nhập tin nhắn…". */
  placeholder?: string;
  /** Dòng "Enter để gửi · Shift+Enter xuống dòng"; khung chat thu nhỏ tắt cho gọn (01/12/2026). */
  showKeyHint?: boolean;
}

export function MessageComposer({
  placeholder = 'Nhập tin nhắn…',
  showKeyHint = true,
  disabled,
  disabledReason,
  initialDraft,
  onDraftChange,
  onSend,
}: MessageComposerProps) {
  const [text, setText] = useState(initialDraft);
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  // Giá trị mới nhất đọc được ngay trong cùng một lượt sự kiện (hai lần Enter trước khi React vẽ lại)
  const latest = useRef(initialDraft);
  const latestFile = useRef<File | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const length = contentLength(text);
  const tooLong = length > CHAT_CONTENT_MAX;
  const empty = length === 0 && file === null;

  // Đo lại mỗi khi chữ đổi (gõ, dán, gửi xong ô trống): đặt `auto` để ô co lại được, rồi lấy chiều cao nội dung cộng viền.
  // `useLayoutEffect` để đo trước khi trình duyệt vẽ, ô không nháy cao rồi thấp.
  useLayoutEffect(() => {
    const element = input.current;
    if (!element) return;
    element.style.height = 'auto';
    const border = element.offsetHeight - element.clientHeight;
    const content = element.scrollHeight + border;
    element.style.height = `${Math.min(content, COMPOSER_MAX_HEIGHT)}px`;
    element.style.overflowY = content > COMPOSER_MAX_HEIGHT ? 'auto' : 'hidden';
  }, [text]);

  const update = (next: string) => {
    latest.current = next;
    setText(next);
    onDraftChange(next);
  };

  const attach = (next: File | null) => {
    latestFile.current = next;
    setFile(next);
  };

  const submit = () => {
    const value = latest.current;
    const tep = latestFile.current;
    const size = contentLength(value);
    if (disabled || (size === 0 && tep === null) || size > CHAT_CONTENT_MAX)
      return;
    update('');
    attach(null);
    setFileError(null);
    onSend(value, tep);
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    submit();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (
      event.key !== 'Enter' ||
      event.shiftKey ||
      event.nativeEvent.isComposing
    )
      return;
    event.preventDefault();
    submit();
  };

  const onPick = (event: ChangeEvent<HTMLInputElement>) => {
    const chosen = event.target.files?.[0] ?? null;
    // Cho chọn lại đúng tệp đó sau khi bỏ (ô chọn không bắn `change` nếu giá trị không đổi)
    event.target.value = '';
    if (!chosen) return;
    const error = attachmentError(chosen);
    setFileError(error);
    attach(error ? null : chosen);
  };

  const describedBy =
    [
      disabledReason ? 'chat-composer-reason' : null,
      !disabledReason && length >= CHAT_COUNTER_FROM
        ? 'chat-composer-counter'
        : null,
      fileError ? 'chat-composer-file-error' : null,
    ]
      .filter(Boolean)
      .join(' ') || undefined;

  return (
    <form
      onSubmit={onSubmit}
      className="border-t border-gray-200 px-[15px] py-[11.25px]"
    >
      {file && (
        <div className="mb-2 flex min-w-0 items-center gap-2 rounded-xl border border-gray-200 p-2">
          {isImageType(file.type) ? (
            <ObjectUrlImage
              blob={file}
              alt={`Ảnh sắp gửi: ${file.name}`}
              className="size-14 shrink-0 rounded-lg object-cover"
            />
          ) : (
            <FileText
              className="size-6 shrink-0 text-gray-500"
              aria-hidden="true"
            />
          )}
          <span className="min-w-0 flex-1 break-all text-sm">
            {file.name}
            <span className="text-xs text-gray-500">
              {' '}
              · {formatFileSize(file.size)}
            </span>
          </span>
          <button
            type="button"
            onClick={() => attach(null)}
            aria-label={`Bỏ tệp ${file.name}`}
            className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-gray-300"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      )}
      <label htmlFor="chat-composer" className="sr-only">
        Nội dung tin nhắn
      </label>
      <div className="flex items-end gap-[7.5px]">
        <input
          ref={picker}
          type="file"
          accept={CHAT_FILE_ACCEPT}
          aria-label="Chọn tệp đính kèm"
          className="sr-only"
          tabIndex={-1}
          disabled={disabled}
          onChange={onPick}
        />
        <button
          type="button"
          disabled={disabled}
          onClick={() => picker.current?.click()}
          aria-label="Đính kèm ảnh, PDF hoặc Word"
          className="flex size-11 shrink-0 items-center justify-center rounded-[13.375px] border border-gray-300 text-gray-500 hover:bg-gray-50 disabled:opacity-50"
        >
          <Paperclip className="size-[18px]" aria-hidden="true" />
        </button>
        <textarea
          id="chat-composer"
          ref={input}
          // Bắt đầu một dòng, cao 44 px như hai nút hai bên; chữ dài thì ô tự giãn (`useLayoutEffect` ở trên), hai nút nằm ở đáy
          rows={1}
          value={text}
          disabled={disabled}
          aria-describedby={describedBy}
          aria-invalid={tooLong || undefined}
          placeholder={disabled ? undefined : placeholder}
          onChange={(event) => update(event.target.value)}
          onKeyDown={onKeyDown}
          className="max-h-32 min-h-11 min-w-0 flex-1 resize-none overflow-y-hidden rounded-[13.375px] border border-gray-300 px-[15px] py-[11px] text-[13.125px] leading-5 placeholder:text-gray-400 disabled:bg-gray-100"
        />
        {/* Nút biểu tượng giống nút gửi của Trợ lý AI (`chatbot/widget/composer.tsx`): vuông 44 px, tên đọc được qua `aria-label` */}
        <button
          type="submit"
          aria-label="Gửi"
          disabled={disabled || empty || tooLong}
          // Figma 438:335: nền brand, khoá thì nền cyan nhạt (không chỉ mờ đi)
          className="inline-flex size-11 shrink-0 items-center justify-center rounded-[13.375px] bg-brand text-white hover:bg-brand-hover disabled:bg-cyan-200"
        >
          <Send aria-hidden="true" className="size-[18px]" />
        </button>
      </div>
      {fileError && (
        <p
          id="chat-composer-file-error"
          role="alert"
          className="mt-1 text-sm text-danger-strong"
        >
          {fileError}
        </p>
      )}
      {disabledReason ? (
        <p id="chat-composer-reason" className="mt-2 text-sm text-gray-600">
          {disabledReason}
        </p>
      ) : (
        (showKeyHint || length >= CHAT_COUNTER_FROM) && (
          <div className="flex items-start gap-2 pt-[5.625px]">
            {showKeyHint && (
              // Gợi ý phím (Figma 438:340); chỉ là chữ phụ, không gắn vào `aria-describedby`
              <p className="text-[11px] leading-[16.5px] text-gray-400">
                Enter để gửi · Shift+Enter xuống dòng
              </p>
            )}
            {length >= CHAT_COUNTER_FROM && (
              <p
                id="chat-composer-counter"
                className={`ml-auto text-right text-xs ${tooLong ? 'text-danger-strong' : 'text-gray-500'}`}
              >
                {length}/{CHAT_CONTENT_MAX}
                {tooLong && ' · Tin nhắn tối đa 2000 ký tự.'}
              </p>
            )}
          </div>
        )
      )}
    </form>
  );
}

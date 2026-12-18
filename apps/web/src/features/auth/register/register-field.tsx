import { Eye, EyeOff } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useId, useState } from 'react';
import type { InputHTMLAttributes, RefObject } from 'react';
import { FieldError } from '../auth-form-parts';

interface RegisterFieldInputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  icon: LucideIcon;
  error?: string;
  // Câu hướng dẫn dưới ô; có lỗi thì câu lỗi thay chỗ để không chồng hai câu
  hint?: string;
  // Viền đỏ và `aria-invalid` mà KHÔNG có câu lỗi dưới ô (trang đăng ký, ô mật khẩu: danh sách điều kiện tự báo dòng nào đỏ; góp ý khảo sát 18/12/2026, G4)
  invalid?: boolean;
  // Id của khối mô tả thêm nằm ngay dưới ô (danh sách điều kiện mật khẩu), nối sau câu lỗi hoặc gợi ý trong `aria-describedby`
  describedBy?: string;
  inputRef: RefObject<HTMLInputElement | null>;
  // Ô mật khẩu có nút hiện hoặc ẩn
  secret?: boolean;
  // Cỡ nhỏ của khối "Đổi mật khẩu" trong trang hồ sơ (frame `416:366`, F5): nhãn 11,25px, ô cao 39,5px, biểu tượng 13,125px
  compact?: boolean;
}

export function RegisterFieldInput({
  label,
  icon: Icon,
  error,
  hint,
  invalid,
  describedBy,
  inputRef,
  secret,
  compact,
  ...inputProps
}: RegisterFieldInputProps) {
  const id = useId();
  const iconSize = compact ? 'size-3.5' : 'size-4';
  const [shown, setShown] = useState(false);
  const noteId = error || hint ? `${id}-note` : undefined;
  const flagged = Boolean(error) || invalid === true;
  const describedIds =
    [noteId, describedBy].filter(Boolean).join(' ') || undefined;

  return (
    <div>
      <label
        htmlFor={id}
        className={`block font-medium text-gray-600 ${
          compact ? 'mb-1 text-xs' : 'mb-1.5 text-sm'
        }`}
      >
        {label}
      </label>
      <div className="relative">
        <Icon
          className={`pointer-events-none absolute top-1/2 left-3 ${iconSize} -translate-y-1/2 text-gray-400`}
          aria-hidden="true"
        />
        <input
          {...inputProps}
          ref={inputRef}
          id={id}
          type={secret ? (shown ? 'text' : 'password') : inputProps.type}
          required
          aria-invalid={flagged ? true : undefined}
          aria-describedby={describedIds}
          className={`w-full ${compact ? 'py-2.5 pl-9' : 'py-3 pl-10'} ${
            secret ? (compact ? 'pr-9' : 'pr-10') : 'pr-4'
          } ${flagged ? 'border-danger' : ''}`}
        />
        {secret && (
          <button
            type="button"
            aria-label={`Hiện ${label.toLowerCase()}`}
            aria-pressed={shown}
            onClick={() => setShown((value) => !value)}
            className="absolute top-1/2 right-3 -translate-y-1/2 text-gray-500"
          >
            {shown ? (
              <EyeOff className={iconSize} aria-hidden="true" />
            ) : (
              <Eye className={iconSize} aria-hidden="true" />
            )}
          </button>
        )}
      </div>
      {error && noteId && <FieldError id={noteId}>{error}</FieldError>}
      {!error && hint && (
        <p id={noteId} className="mt-1 text-xs text-gray-500">
          {hint}
        </p>
      )}
    </div>
  );
}

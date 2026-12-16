import type { ReactNode } from 'react';
import type { RemoteState } from '../../../shared/hooks/use-remote';
import { ErrorState } from '../../../shared/ui/error-state';
import { LoadingState } from '../../../shared/ui/loading-state';
import { LOADING_TEXT } from './loading-text';

// Một khối của trang Tổng quan (dashboard F3 dựng cho Lễ tân, Bác sĩ, Bệnh nhân; PLAN T15, T20): vùng có tiêu đề (`<section aria-labelledby>`), tự hiện
// "đang tải" và lỗi kèm "Thử lại" của RIÊNG nguồn mình, nên một nguồn lỗi không làm trắng cả trang (khung, tiêu đề, khối khác vẫn còn).
// Biến thể `card` (chỉnh theo Figma 454:2, 477:2 ngày 01/12/2026): cả khối là MỘT thẻ trắng, tiêu đề và liên kết phụ ("Xem tất cả") nằm ở thanh đầu thẻ,
// đang tải/lỗi/nội dung nằm trong thân thẻ. Biến thể mặc định (tiêu đề ở ngoài) giữ cho khối tự vẽ thẻ riêng (dãy thẻ số).

const CARD_TITLE_CLASS =
  'text-[13.125px] leading-[18.75px] font-semibold text-text-primary';

interface RemoteBlockProps<T> {
  /** `id` duy nhất trong trang, cho `aria-labelledby` */
  id: string;
  title: string;
  /** Ẩn tiêu đề khỏi mắt (vẫn đọc được bằng trình đọc màn hình) khi khối đã có nhãn trực quan khác */
  hideTitle?: boolean;
  /** `card`: khối là một thẻ có thanh đầu (tiêu đề + `action`). */
  variant?: 'plain' | 'card';
  /** Thẻ nổi bật (viền và nền đầu thẻ xanh nhạt): khối "Đã tiếp đón" của Bác sĩ (chỉ biến thể `card`) */
  highlight?: boolean;
  /** Liên kết phụ ở góc phải thanh đầu thẻ (chỉ biến thể `card`) */
  action?: ReactNode;
  state: RemoteState<T>;
  onRetry: () => void;
  children: (data: T) => ReactNode;
}

export function RemoteBlock<T>({
  id,
  title,
  hideTitle = false,
  variant = 'plain',
  highlight = false,
  action,
  state,
  onRetry,
  children,
}: RemoteBlockProps<T>) {
  const body = (
    <>
      {state.status === 'loading' && <LoadingState message={LOADING_TEXT} />}
      {state.status === 'error' && (
        <ErrorState error={state.error} onRetry={onRetry} />
      )}
      {state.status === 'ready' && children(state.data)}
    </>
  );
  if (variant === 'card')
    return (
      <section
        aria-labelledby={id}
        className={`flex min-w-0 flex-col overflow-hidden rounded-[15px] bg-white shadow-sm ${
          highlight ? 'border-2 border-cyan-200' : 'border border-gray-100'
        }`}
      >
        <div
          className={`flex min-h-[48px] items-center justify-between gap-3 border-b border-gray-100 px-[15px] py-0.5${
            highlight ? ' bg-cyan-50' : ''
          }`}
        >
          <h2 id={id} className={CARD_TITLE_CLASS}>
            {title}
          </h2>
          {action}
        </div>
        <div className="flex flex-col gap-3 p-[15px]">{body}</div>
      </section>
    );
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <h2
        id={id}
        className={
          hideTitle ? 'sr-only' : 'text-base font-semibold text-text-primary'
        }
      >
        {title}
      </h2>
      {body}
    </section>
  );
}

import type { ReactNode } from 'react';
import type { RemoteState } from '../../../shared/hooks/use-remote';
import { ErrorState } from '../../../shared/ui/error-state';
import { LoadingState } from '../../../shared/ui/loading-state';
import { LOADING_TEXT } from './loading-text';

// Một khối của trang Tổng quan (dashboard F3 dựng cho Lễ tân, Bác sĩ, Bệnh nhân; PLAN T15, T20): vùng có tiêu đề (`<section aria-labelledby>`), tự hiện
// "đang tải" và lỗi kèm "Thử lại" của RIÊNG nguồn mình, nên một nguồn lỗi không làm trắng cả trang (khung, tiêu đề, khối khác vẫn còn).

interface RemoteBlockProps<T> {
  /** `id` duy nhất trong trang, cho `aria-labelledby` */
  id: string;
  title: string;
  /** Ẩn tiêu đề khỏi mắt (vẫn đọc được bằng trình đọc màn hình) khi khối đã có nhãn trực quan khác */
  hideTitle?: boolean;
  state: RemoteState<T>;
  onRetry: () => void;
  children: (data: T) => ReactNode;
}

export function RemoteBlock<T>({
  id,
  title,
  hideTitle = false,
  state,
  onRetry,
  children,
}: RemoteBlockProps<T>) {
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
      {state.status === 'loading' && <LoadingState message={LOADING_TEXT} />}
      {state.status === 'error' && (
        <ErrorState error={state.error} onRetry={onRetry} />
      )}
      {state.status === 'ready' && children(state.data)}
    </section>
  );
}

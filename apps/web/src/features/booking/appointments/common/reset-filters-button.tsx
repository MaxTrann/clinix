import { RotateCcw } from 'lucide-react';
import { useId } from 'react';
import { activeFiltersLabel, COMMON_LIST_TEXT } from './list-text';

// Nút "Đặt lại bộ lọc" của thẻ lọc lịch hẹn: LUÔN hiện (không làm bố cục nhảy), mờ và `disabled` khi không có gì để đặt lại. `count` là số bộ lọc đang bật (do trang tính);
// số trong chấm chỉ để nhìn, trình đọc màn hình nghe câu "N bộ lọc đang bật" qua `aria-describedby`, còn tên nút không đổi.
export function ResetFiltersButton(props: {
  count: number;
  disabled: boolean;
  onClick: () => void;
}) {
  const noteId = useId();
  return (
    <div className="relative">
      <button
        type="button"
        onClick={props.onClick}
        disabled={props.disabled}
        aria-describedby={props.count > 0 ? noteId : undefined}
        className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-gray-500 bg-white px-4 text-sm font-medium whitespace-nowrap text-gray-800 hover:bg-gray-50 disabled:opacity-50 disabled:hover:bg-white"
      >
        <RotateCcw aria-hidden="true" className="size-4" />
        {COMMON_LIST_TEXT.clearFilters}
        {props.count > 0 && (
          <span
            aria-hidden="true"
            className="min-w-5 rounded-full bg-brand-strong px-1.5 text-center text-xs leading-5 font-semibold text-white"
          >
            {props.count}
          </span>
        )}
      </button>
      {props.count > 0 && (
        <span id={noteId} className="sr-only">
          {activeFiltersLabel(props.count)}
        </span>
      )}
    </div>
  );
}

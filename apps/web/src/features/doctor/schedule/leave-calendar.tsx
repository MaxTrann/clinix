import { ChevronLeft, ChevronRight } from 'lucide-react';
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import {
  addMonths,
  formatMonthLabel,
  isInMonth,
  monthGrid,
  monthStartOf,
} from '../../../shared/schedule/month';
import {
  SHIFT_LABELS,
  SHIFT_ORDER,
  SHIFT_STATUS_LABELS,
  shiftStatusOf,
} from '../../../shared/schedule/shift-labels';
import { formatWeekdayDate, weekdayLabel } from '../../../shared/schedule/week';
import type { DoctorShift } from '../api/schedule-api';
import { isGridKey, moveDay } from './picker-dates';
import { NAV_BUTTON, WEEKDAY_HEADER } from './picker-styles';
import { STATUS_STYLES } from './status-styles';
import { useSchedule } from './use-schedule';

export interface LeaveCalendarProps {
  today: string;
  // Khoảng đang chọn của form (`YYYY-MM-DD` hoặc ''): lịch chỉ tô, không tự giữ khoảng
  tuNgay: string;
  denNgay: string;
  disabled: boolean;
  onPickDay: (day: string) => void;
}

// Chữ cái của ca trên ô ngày, như lưới tháng của trang (Figma `467:2`)
const SHIFT_INITIAL = { CaSang: 'S', CaChieu: 'C' } as const;

const CELL =
  'flex h-12 w-full select-none flex-col items-center justify-start gap-0.5 rounded-lg border pt-1 text-sm transition-colors';

// Lịch tháng bên trái hộp "Yêu cầu nghỉ lịch làm việc" (doctor UX10 [đề xuất], lệch Figma `468:2` có chủ ý; Trung đề xuất, đã thống nhất với Đại 04/12/2026).
// Mỗi ngày hiện ca của chính Bác sĩ (S/C, màu theo trạng thái như lưới tháng) để chọn đúng ngày có ca; bấm ngày đầu rồi ngày cuối để chọn khoảng (`pickLeaveRange`).
// Ngày đã qua không chọn được. Lưới ARIA theo mẫu của `DayPicker` (UX5): ô là `div role="gridcell"` + roving tabindex, KHÔNG phải `button`, để bẫy Tab của `ModalFrame` không thoát hộp.
// Ca chỉ là thông tin giúp chọn: đang tải hay lỗi tải thì lịch vẫn chọn được ngày (server mới là nơi quyết định).
export function LeaveCalendar({
  today,
  tuNgay,
  denNgay,
  disabled,
  onPickDay,
}: LeaveCalendarProps) {
  const [focusDate, setFocusDate] = useState(() =>
    tuNgay !== '' && tuNgay >= today ? tuNgay : today,
  );
  // Ô "Từ ngày" đổi từ bên ngoài (gõ tay, mở sẵn từ Chi tiết ca): lịch nhảy theo tháng của ngày đó. Chỉnh state lúc vẽ khi prop đổi (mẫu của React, không dùng effect)
  const [seenFrom, setSeenFrom] = useState(tuNgay);
  if (tuNgay !== seenFrom) {
    setSeenFrom(tuNgay);
    if (tuNgay !== '' && tuNgay >= today) setFocusDate(tuNgay);
  }
  const gridRef = useRef<HTMLDivElement>(null);
  const moveFocus = useRef(false);
  const captionId = useId();

  const month = monthStartOf(focusDate);
  const { weeks, gridStart, gridEnd } = useMemo(
    () => monthGrid(month),
    [month],
  );
  const { state, retry } = useSchedule(gridStart, gridEnd);
  const byCell = useMemo(() => {
    const shifts = state.status === 'success' ? state.data.ca : [];
    return new Map(
      shifts.map((shift): [string, DoctorShift] => [
        `${shift.ngay}|${shift.ca}`,
        shift,
      ]),
    );
  }, [state]);
  // Không lùi về tháng trước tháng hiện tại: mọi ngày ở đó đều đã qua
  const previousEnabled = month > monthStartOf(today);
  const end = denNgay !== '' && denNgay >= tuNgay ? denNgay : tuNgay;

  useEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    gridRef.current
      ?.querySelector<HTMLElement>(`[data-date="${focusDate}"]`)
      ?.focus();
  }, [focusDate]);

  const pick = (day: string) => {
    if (disabled || day < today) return;
    onPickDay(day);
  };

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const current = (event.target as HTMLElement).dataset.date;
    if (current === undefined) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      pick(current);
      return;
    }
    if (!isGridKey(event.key)) return;
    event.preventDefault();
    const moved = moveDay(current, event.key, event.shiftKey);
    // Phím không đưa focus vào ngày đã qua (ô đó không nhận focus)
    const next = moved === null ? null : moved < today ? today : moved;
    if (next === null || next === current) return;
    moveFocus.current = true;
    setFocusDate(next);
  }

  function describe(day: string): string {
    const parts = SHIFT_ORDER.flatMap((ca) => {
      const shift = byCell.get(`${day}|${ca}`);
      return shift
        ? [
            `${SHIFT_LABELS[ca]}: ${SHIFT_STATUS_LABELS[shiftStatusOf(shift.nghiPhep)]}`,
          ]
        : [];
    });
    const shifts =
      state.status !== 'success'
        ? ''
        : parts.length === 0
          ? ', không có ca'
          : `, ${parts.join(', ')}`;
    return `${formatWeekdayDate(day)}${shifts}`;
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <button
          type="button"
          aria-label="Xem tháng trước"
          aria-disabled={!previousEnabled}
          onClick={() => {
            if (previousEnabled)
              setFocusDate((value) => {
                const target = addMonths(monthStartOf(value), -1);
                return target < today ? today : target;
              });
          }}
          className={NAV_BUTTON}
        >
          <ChevronLeft aria-hidden="true" className="size-4" />
        </button>
        <p
          id={captionId}
          aria-live="polite"
          className="text-sm font-semibold text-gray-900"
        >
          {formatMonthLabel(month)}
        </p>
        <button
          type="button"
          aria-label="Xem tháng sau"
          onClick={() =>
            setFocusDate((value) => addMonths(monthStartOf(value), 1))
          }
          className={NAV_BUTTON}
        >
          <ChevronRight aria-hidden="true" className="size-4" />
        </button>
      </div>

      <div
        ref={gridRef}
        role="grid"
        aria-labelledby={captionId}
        aria-disabled={disabled || undefined}
        onKeyDown={handleKeyDown}
        className="grid gap-y-1"
      >
        <div role="row" className="grid grid-cols-7 gap-x-1">
          {weeks[0].map((day) => (
            <div key={day} role="columnheader" className={WEEKDAY_HEADER}>
              {weekdayLabel(day)}
            </div>
          ))}
        </div>
        {weeks.map((week) => (
          <div key={week[0]} role="row" className="grid grid-cols-7 gap-x-1">
            {week.map((day) => {
              const past = day < today;
              const edge = day === tuNgay || day === end;
              const inRange = tuNgay !== '' && day >= tuNgay && day <= end;
              let tone = 'cursor-pointer text-gray-900 hover:bg-gray-100';
              if (past) tone = 'cursor-not-allowed text-gray-400';
              else if (edge)
                tone =
                  'cursor-pointer bg-brand-strong font-semibold text-white';
              else if (inRange)
                tone =
                  'cursor-pointer bg-brand-soft font-semibold text-brand-strong';
              else if (!isInMonth(day, month))
                tone = 'cursor-pointer text-gray-600 hover:bg-gray-100';
              const border =
                day === today ? 'border-brand-strong' : 'border-transparent';
              return (
                <div
                  key={day}
                  role="gridcell"
                  data-date={day}
                  tabIndex={past ? undefined : day === focusDate ? 0 : -1}
                  aria-label={describe(day)}
                  aria-selected={inRange}
                  aria-disabled={past || undefined}
                  aria-current={day === today ? 'date' : undefined}
                  onClick={() => pick(day)}
                  className={`${CELL} ${tone} ${border}`}
                >
                  <span aria-hidden="true">{Number(day.slice(8, 10))}</span>
                  <span aria-hidden="true" className="flex gap-0.5">
                    {SHIFT_ORDER.map((ca) => {
                      const shift = byCell.get(`${day}|${ca}`);
                      if (!shift) return null;
                      const status = shiftStatusOf(shift.nghiPhep);
                      return (
                        <span
                          key={ca}
                          className={`rounded border px-1 text-[10px] leading-3.5 font-semibold ${STATUS_STYLES[status].chip}`}
                        >
                          {SHIFT_INITIAL[ca]}
                        </span>
                      );
                    })}
                  </span>
                </div>
              );
            })}
          </div>
        ))}
      </div>

      {state.status === 'loading' && (
        <p className="text-xs text-gray-600">Đang tải ca làm việc...</p>
      )}
      {state.status === 'error' && (
        <p className="flex flex-wrap items-center gap-2 text-xs text-danger-strong">
          Không tải được ca làm việc, bạn vẫn chọn ngày được.
          <button
            type="button"
            onClick={retry}
            className="font-semibold text-brand-strong underline"
          >
            Thử lại
          </button>
        </p>
      )}
      <p className="text-xs text-gray-600">
        S: ca sáng, C: ca chiều. Bấm ngày đầu rồi ngày cuối để chọn khoảng nghỉ.
      </p>
    </div>
  );
}

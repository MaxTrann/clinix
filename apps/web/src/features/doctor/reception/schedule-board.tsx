import { useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { Info } from 'lucide-react';
import { EmptyState } from '../../../shared/ui/empty-state';
import { isSystemFailure, retryFailed } from '../../../shared/ui/error-variant';
import { LoadingState } from '../../../shared/ui/loading-state';
import { PageLoadError } from '../../../shared/ui/page-load-error';
import {
  addDays,
  DAYS_IN_WEEK,
  formatWeekRange,
  todayVn,
  weekStartOf,
} from '../../../shared/schedule/week';
import type { ReactNode } from 'react';
import {
  GRID_PAGE_SIZE,
  type GridSource,
  type ReceptionDoctorRow,
  type ReceptionShift,
} from '../api/reception-api';
import {
  SHIFT_ORDER,
  type ShiftCode,
} from '../../../shared/schedule/shift-labels';
import { STATUS_STYLES } from '../schedule/status-styles';
import { DayDrawer, ShiftDrawer } from './reception-drawers';
import {
  ALL,
  ReceptionToolbar,
  type ReceptionFilters,
} from './reception-filters';
import { ReceptionGrid, type GridDoctorRow } from './reception-grid';
import {
  describeReceptionError,
  NO_SCHEDULE_LABEL,
  RECEPTION_STATUS_LABELS,
  RECEPTION_STATUS_ORDER,
  receptionStatusOf,
} from './reception-labels';
import { useReceptionDoctors, useReceptionGrid } from './use-reception-data';

const PAGE_BUTTON =
  'min-h-9 rounded-lg border border-gray-200 bg-white px-3 text-sm font-medium text-gray-900 transition-colors hover:bg-gray-50 disabled:text-gray-400 disabled:hover:bg-white';

export interface ScheduleBoardProps {
  // Nguồn dữ liệu: Lễ tân (`/reception/doctor-schedules`) hoặc Quản trị viên (`/admin/doctor-shifts`); cùng hình dạng, khác phạm vi và mã lỗi
  source: GridSource;
  // Admin Toàn hệ thống: ô lọc chi nhánh, tên chi nhánh ở từng bác sĩ, chi nhánh trong ngăn kéo (Figma `515:2`)
  allBranches?: boolean;
  // Admin (doctor F7): bấm ô trống "+" ⇒ mở hộp Phân công điền sẵn; không truyền ⇒ ô trống để trống
  onAssignCell?: (
    cell: { bacSiId: string; ngay: string; ca: ShiftCode },
    // Ô đã bấm: hộp Phân công trả focus về đây khi đóng (jsdom/Safari không tự focus nút khi bấm nên không dựa vào activeElement)
    trigger: HTMLElement,
  ) => void;
  // Hành động thêm trong ngăn kéo "Chi tiết ca" (Admin: "Gỡ ca"); `close` đóng ngăn kéo, `refresh` tải lại lưới
  shiftActions?: (context: {
    doctor: ReceptionDoctorRow;
    shift: ReceptionShift;
    close: () => void;
    refresh: () => void;
  }) => ReactNode;
  // Đổi giá trị này (từ ngoài) để tải lại lưới, ví dụ sau khi phân công thành công
  refreshToken?: number;
  // Dòng chú thích cuối trang (Lễ tân: "Trang này chỉ để xem…")
  footerNote?: string;
}

// Phần thân dùng chung của trang "Lịch làm việc bác sĩ": bộ lọc, chú giải, lưới tuần, phân trang, hai ngăn kéo (doctor F5 Lễ tân, F6 Admin).
// Bác sĩ đang chọn nằm ở URL (`?bacSiId=`) để dán/chia sẻ được; id ngoài phạm vi làm server trả 403 (Lễ tân) hoặc 404 (Admin, Q40) và trang báo lỗi (A2, Q13).
export function ScheduleBoard({
  source,
  allBranches = false,
  onAssignCell,
  shiftActions,
  refreshToken = 0,
  footerNote,
}: ScheduleBoardProps) {
  const [today] = useState(() => todayVn());
  const [weekStart, setWeekStart] = useState(() => weekStartOf(today));
  const [params, setParams] = useSearchParams();
  const [other, setOther] = useState<Omit<ReceptionFilters, 'bacSiId'>>({
    chiNhanhId: ALL,
    chuyenKhoaId: ALL,
    ca: ALL,
    status: ALL,
  });
  const [page, setPage] = useState(1);
  // Tải lại lưới sau khi gỡ ca trong ngăn kéo (cùng cơ chế với `refreshToken` từ ngoài)
  const [localRefresh, setLocalRefresh] = useState(0);
  const [shiftOpen, setShiftOpen] = useState<{
    doctor: ReceptionDoctorRow;
    shift: ReceptionShift;
  } | null>(null);
  const [dayOpen, setDayOpen] = useState<string | null>(null);
  const triggerRef = useRef<HTMLElement | null>(null);

  const filters: ReceptionFilters = {
    ...other,
    bacSiId: params.get('bacSiId') ?? ALL,
  };
  const doctors = useReceptionDoctors(source);
  const doctorList = useMemo(
    () => (doctors.state.status === 'success' ? doctors.state.data : []),
    [doctors.state],
  );
  const branches = useMemo(
    () =>
      allBranches
        ? [
            ...new Map(
              doctorList.map((d) => [d.chiNhanh.chiNhanhId, d.chiNhanh]),
            ).values(),
          ]
        : undefined,
    [allBranches, doctorList],
  );
  const { state, retry } = useReceptionGrid(
    source,
    {
      tuNgay: weekStart,
      denNgay: addDays(weekStart, DAYS_IN_WEEK - 1),
      page,
      bacSiId: filters.bacSiId === ALL ? undefined : filters.bacSiId,
      chuyenKhoaId:
        filters.chuyenKhoaId === ALL ? undefined : filters.chuyenKhoaId,
      chiNhanhId:
        allBranches && filters.chiNhanhId !== ALL
          ? filters.chiNhanhId
          : undefined,
      ca: filters.ca === ALL ? undefined : filters.ca,
    },
    refreshToken + localRefresh,
  );

  function changeFilters(next: ReceptionFilters) {
    const { bacSiId, ...rest } = next;
    setOther(rest);
    setPage(1);
    setParams(
      (current) => {
        const copy = new URLSearchParams(current);
        if (bacSiId === ALL) copy.delete('bacSiId');
        else copy.set('bacSiId', bacSiId);
        return copy;
      },
      { replace: true },
    );
  }

  // Lọc trạng thái ở giao diện (Q15): mỗi bác sĩ chỉ giữ ca có trạng thái được chọn; ca bị giấu vẫn giữ riêng để lưới không vẽ "+" đè lên
  const rows = useMemo((): readonly GridDoctorRow[] => {
    if (state.status !== 'success') return [];
    if (filters.status === ALL) return state.data.items;
    const matches = (shift: ReceptionShift) =>
      receptionStatusOf(shift.nghiPhep) === filters.status;
    return state.data.items.map((doctor) => ({
      ...doctor,
      ca: doctor.ca.filter(matches),
      hiddenShifts: doctor.ca.filter((shift) => !matches(shift)),
    }));
  }, [state, filters.status]);

  const total = state.status === 'success' ? state.data.total : 0;
  const pageCount = Math.max(1, Math.ceil(total / GRID_PAGE_SIZE));
  // Lưới là dữ liệu chính: lỗi hệ thống hay kết nối ra màn lỗi lớn (thanh lọc và chú giải ở trên giữ nguyên), lỗi còn lại giữ hộp nhỏ theo mã
  const broken =
    state.status === 'error' && isSystemFailure(state.error) ? state : null;
  const failure =
    state.status === 'error' && broken === null
      ? describeReceptionError(state.error)
      : null;
  // Rỗng: không có bác sĩ, hoặc lọc trạng thái mà trang này không còn ca nào. Nhiều trang thì trang khác có thể còn ca nên nói rõ "Trang này"
  const noShiftOnPage =
    filters.status !== ALL && rows.every((doctor) => doctor.ca.length === 0);
  let emptyMessage: string | null = null;
  if (state.status === 'success' && (rows.length === 0 || noShiftOnPage))
    emptyMessage =
      rows.length > 0 && pageCount > 1
        ? 'Trang này không có ca nào khớp bộ lọc.'
        : 'Không có bác sĩ nào phù hợp với bộ lọc.';

  return (
    <>
      <ReceptionToolbar
        filters={filters}
        onChange={changeFilters}
        doctors={doctorList}
        branches={branches}
        weekLabel={formatWeekRange(weekStart)}
        onPreviousWeek={() => {
          setWeekStart((value) => addDays(value, -DAYS_IN_WEEK));
          setPage(1);
        }}
        onNextWeek={() => {
          setWeekStart((value) => addDays(value, DAYS_IN_WEEK));
          setPage(1);
        }}
        onToday={() => {
          setWeekStart(weekStartOf(today));
          setPage(1);
        }}
      />

      <ul
        aria-label="Chú giải"
        className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-gray-600"
      >
        {RECEPTION_STATUS_ORDER.map((status) => (
          <li key={status} className="flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className={`size-2.5 rounded-full border ${STATUS_STYLES[status].dot}`}
            />
            {RECEPTION_STATUS_LABELS[status]}
          </li>
        ))}
        <li className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="size-2.5 rounded-full border border-gray-300 bg-gray-100"
          />
          {NO_SCHEDULE_LABEL}
        </li>
      </ul>

      {state.status === 'loading' && (
        <LoadingState message="Đang tải lịch làm việc bác sĩ..." />
      )}
      {broken !== null && (
        <PageLoadError
          error={broken.error}
          onRetry={() => {
            retry();
            retryFailed(doctors);
          }}
        />
      )}
      {failure !== null && (
        <div
          role="alert"
          className="rounded-xl border border-danger-line bg-danger-soft px-3 py-2 text-sm text-danger-strong"
        >
          <p>{failure.message}</p>
          {failure.retryable && (
            <button
              type="button"
              className="mt-2 block font-medium underline"
              onClick={retry}
            >
              Thử lại
            </button>
          )}
        </div>
      )}
      {emptyMessage !== null && <EmptyState message={emptyMessage} />}
      {state.status === 'success' && emptyMessage === null && (
        <ReceptionGrid
          weekStart={weekStart}
          today={today}
          rows={rows}
          shiftCodes={filters.ca === ALL ? SHIFT_ORDER : [filters.ca]}
          triggerRef={triggerRef}
          onSelectShift={(doctor, shift) => setShiftOpen({ doctor, shift })}
          onSelectDay={setDayOpen}
          showBranch={allBranches}
          onAssignCell={onAssignCell}
        />
      )}
      {state.status === 'success' && pageCount > 1 && (
        <nav
          aria-label="Phân trang danh sách bác sĩ"
          className="flex items-center justify-end gap-3"
        >
          <button
            type="button"
            className={PAGE_BUTTON}
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
          >
            Trang trước
          </button>
          <span className="text-xs text-gray-600">
            Trang {page}/{pageCount}
          </span>
          <button
            type="button"
            className={PAGE_BUTTON}
            disabled={page >= pageCount}
            onClick={() => setPage(page + 1)}
          >
            Trang sau
          </button>
        </nav>
      )}

      {footerNote !== undefined && (
        <p className="flex items-center gap-2 rounded-xl border border-gray-100 bg-white px-4 py-3 text-xs text-gray-500">
          <Info aria-hidden="true" className="size-4 shrink-0" />
          {footerNote}
        </p>
      )}

      {shiftOpen !== null && (
        <ShiftDrawer
          doctor={shiftOpen.doctor}
          shift={shiftOpen.shift}
          showBranch={allBranches}
          withAppointments={source === 'reception'}
          actions={shiftActions?.({
            doctor: shiftOpen.doctor,
            shift: shiftOpen.shift,
            close: () => setShiftOpen(null),
            refresh: () => setLocalRefresh((value) => value + 1),
          })}
          returnFocusRef={triggerRef}
          onClose={() => setShiftOpen(null)}
        />
      )}
      {dayOpen !== null && (
        <DayDrawer
          day={dayOpen}
          rows={rows}
          withAppointments={source === 'reception'}
          returnFocusRef={triggerRef}
          onClose={() => setDayOpen(null)}
        />
      )}
    </>
  );
}

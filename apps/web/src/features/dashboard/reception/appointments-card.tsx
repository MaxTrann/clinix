import {
  Banknote,
  CalendarCheck,
  ChevronRight,
  Search,
  UserCheck,
} from 'lucide-react';
import { useId, type RefObject } from 'react';
import { Link } from 'react-router';
import { useMediaQuery } from '../../../shared/hooks/use-media-query';
import type { RemoteState } from '../../../shared/hooks/use-remote';
import { formatVnd, formatVndDigits } from '../../../shared/money/format-vnd';
import { receptionAppointmentDetailPath } from '../../../shared/routes/booking-paths';
import { ErrorState } from '../../../shared/ui/error-state';
import { LoadingState } from '../../../shared/ui/loading-state';
import type { useKeywordBox } from '../../booking';
import type {
  ReceptionRow,
  ReceptionRows,
  ReceptionTab,
} from '../api/reception-overview-api';
import { LOADING_TEXT } from '../common/loading-text';
import { StatusBadge } from '../common/status-badge';
import { useOverviewBackState } from '../common/use-appointment-back-state';
import { formatCount, formatVnTime } from '../format';
import { arriveFromText, overLimitText, RECEPTION_TEXT } from './overview-text';
import type { CheckInNotice } from './use-check-in';
import { useShown } from './use-shown';

// Khối lịch hôm nay của Tổng quan Lễ tân (làm lại 16/12/2026): ba tab, ô tìm, bảng (màn hẹp là danh sách thẻ) và thao tác ngay trên dòng. Thao tác của từng dòng
// là `thaoTac` MÁY CHỦ trả: ở đây chỉ vẽ nút hay chữ tương ứng, không so giờ, không so trạng thái để quyết định được làm gì.

const WIDE_QUERY = '(min-width: 768px)';

const TABS: readonly { key: ReceptionTab; label: string }[] = [
  { key: 'cho-tiep-don', label: 'Chờ tiếp đón' },
  { key: 'da-tiep-don', label: 'Đã tiếp đón' },
  { key: 'ca-ngay', label: 'Cả ngày' },
];

// Khoá bằng `aria-disabled` chứ không `disabled`: nút đang giữ tiêu điểm (vừa đóng hộp thu tiền) mà bị `disabled` thì tiêu điểm rơi mất
const ACTION_CLASS =
  'inline-flex min-h-11 w-48 shrink-0 items-center justify-center gap-2 rounded-xl border border-cyan-200 bg-cyan-50 px-3 text-[13px] font-semibold whitespace-nowrap text-brand-strong hover:border-brand-strong hover:bg-brand-strong hover:text-white aria-disabled:cursor-not-allowed aria-disabled:opacity-60 aria-disabled:hover:border-cyan-200 aria-disabled:hover:bg-cyan-50 aria-disabled:hover:text-brand-strong';

export interface RowHandlers {
  /** Mã lịch đang gửi "Tiếp đón" */
  sending: string | null;
  onCheckIn: (row: ReceptionRow) => void;
  /** Mở hộp thu tiền; nhận chính nút đã bấm để hộp trả tiêu điểm về */
  onCollect: (row: ReceptionRow, trigger: HTMLButtonElement) => void;
}

// Câu báo sau khi bấm "Tiếp đón": nằm trong thẻ bảng, và đứng riêng phía trên màn lỗi lớn khi tải lại hỏng
export function CheckInNoticeLine({
  notice,
  noticeRef,
  className,
}: {
  notice: CheckInNotice;
  noticeRef: RefObject<HTMLParagraphElement | null>;
  className: string;
}) {
  return (
    <p
      ref={noticeRef}
      tabIndex={-1}
      role={notice.kind === 'error' ? 'alert' : 'status'}
      className={`px-[15px] py-2 text-sm ${className} ${
        notice.kind === 'error'
          ? 'border-danger-line bg-danger-soft text-danger-strong'
          : 'border-emerald-100 bg-emerald-50 text-emerald-800'
      }`}
    >
      {notice.message}
    </p>
  );
}

export function AppointmentsCard({
  state,
  onRetry,
  tab,
  onTab,
  counts,
  search,
  keyword,
  notice,
  noticeRef,
  activeTabRef,
  handlers,
}: {
  state: RemoteState<ReceptionRows>;
  onRetry: () => void;
  tab: ReceptionTab;
  onTab: (tab: ReceptionTab) => void;
  /** Số của cả ngày (không theo ô tìm); `null` khi số chưa tải được */
  counts: Record<ReceptionTab, number> | null;
  search: ReturnType<typeof useKeywordBox>;
  /** Từ khoá đang áp dụng ('' = không tìm) */
  keyword: string;
  notice: CheckInNotice | null;
  noticeRef: RefObject<HTMLParagraphElement | null>;
  activeTabRef: RefObject<HTMLButtonElement | null>;
  handlers: RowHandlers;
}) {
  const headingId = useId();
  const searchId = useId();
  const hintId = useId();
  const wide = useMediaQuery(WIDE_QUERY);
  return (
    <section
      aria-labelledby={headingId}
      className="flex min-w-0 flex-col overflow-hidden rounded-[15px] border border-gray-100 bg-white shadow-sm"
    >
      <h2 id={headingId} className="sr-only">
        {RECEPTION_TEXT.heading}
      </h2>
      <div className="flex flex-wrap items-center gap-2 border-b border-gray-100 p-[15px]">
        <div
          role="group"
          aria-label="Lọc theo trạng thái"
          className="flex flex-wrap gap-2"
        >
          {TABS.map(({ key, label }) => (
            <button
              key={key}
              ref={tab === key ? activeTabRef : undefined}
              type="button"
              aria-pressed={tab === key}
              onClick={() => onTab(key)}
              className={`min-h-11 rounded-xl px-4 text-sm font-semibold ${
                tab === key
                  ? 'bg-brand-strong text-white'
                  : 'border border-gray-200 bg-white text-gray-600 hover:bg-gray-50'
              }`}
            >
              {counts === null
                ? label
                : `${label} (${formatCount(counts[key])})`}
            </button>
          ))}
        </div>
        <form
          role="search"
          className="ml-auto min-w-[220px] flex-1 sm:max-w-[280px]"
          onSubmit={(event) => {
            event.preventDefault();
            search.submit();
          }}
        >
          <label htmlFor={searchId} className="sr-only">
            {RECEPTION_TEXT.search}
          </label>
          <span className="relative block">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-gray-400"
            />
            <input
              id={searchId}
              type="search"
              value={search.input}
              placeholder={RECEPTION_TEXT.search}
              aria-describedby={search.hint ? hintId : undefined}
              onChange={(event) => search.change(event.target.value)}
              onCompositionStart={() => search.setComposing(true)}
              onCompositionEnd={() => search.setComposing(false)}
              className="min-h-11 w-full rounded-xl border border-gray-200 pr-3 pl-9 text-sm"
            />
          </span>
          {search.hint && (
            <p
              id={hintId}
              className={`mt-1 text-xs ${search.hint.error ? 'text-danger' : 'text-gray-500'}`}
            >
              {search.hint.text}
            </p>
          )}
        </form>
      </div>
      {notice !== null && (
        <CheckInNoticeLine
          notice={notice}
          noticeRef={noticeRef}
          className="border-b"
        />
      )}
      {/* Đổi tab hay từ khoá là truy vấn khác: dựng lại thân để không hiện dòng của truy vấn trước */}
      <CardBody
        key={`${tab}|${keyword}`}
        state={state}
        onRetry={onRetry}
        tab={tab}
        keyword={keyword}
        wide={wide}
        handlers={handlers}
      />
    </section>
  );
}

function CardBody({
  state,
  onRetry,
  tab,
  keyword,
  wide,
  handlers,
}: {
  state: RemoteState<ReceptionRows>;
  onRetry: () => void;
  tab: ReceptionTab;
  keyword: string;
  wide: boolean;
  handlers: RowHandlers;
}) {
  const { shown, refreshing } = useShown(state);
  // Mọi nút khoá khi đang gửi "Tiếp đón" HOẶC dữ liệu đang hiện sắp được thay (sau khi thu tiền, tiếp đón, bấm "Tải lại"): không thao tác trên dòng cũ.
  // Tải lại lỗi thì `shown` là lỗi nên cả bảng (cùng nút) không còn
  const rows: RowsHandlers = {
    ...handlers,
    locked: handlers.sending !== null || refreshing,
  };
  if (shown.status === 'error')
    return (
      <div className="p-[15px]">
        <ErrorState error={shown.error} onRetry={onRetry} />
      </div>
    );
  if (shown.status === 'loading')
    return (
      <div className="p-[15px]">
        <LoadingState message={LOADING_TEXT} />
      </div>
    );
  const data = shown.data;
  if (data.items.length === 0)
    return (
      <div className="flex flex-col items-center gap-3 py-12">
        <CalendarCheck aria-hidden="true" className="size-10 text-gray-300" />
        <p role="status" className="text-sm text-gray-500">
          {emptyText(tab, keyword)}
        </p>
      </div>
    );
  return (
    <div aria-busy={refreshing}>
      {wide ? (
        <RowTable rows={data.items} tab={tab} handlers={rows} />
      ) : (
        <RowList rows={data.items} tab={tab} handlers={rows} />
      )}
      {data.total > data.items.length && (
        <p className="border-t border-gray-100 px-[15px] py-2 text-xs text-gray-500">
          {overLimitText(data.items.length, data.total)}
        </p>
      )}
    </div>
  );
}

function emptyText(tab: ReceptionTab, keyword: string): string {
  if (keyword !== '') return RECEPTION_TEXT.emptySearch;
  if (tab === 'cho-tiep-don') return RECEPTION_TEXT.emptyWaiting;
  if (tab === 'da-tiep-don') return RECEPTION_TEXT.emptyArrived;
  return RECEPTION_TEXT.emptyDay;
}

type RowsHandlers = RowHandlers & { locked: boolean };

interface RowsProps {
  rows: readonly ReceptionRow[];
  tab: ReceptionTab;
  handlers: RowsHandlers;
}

function RowTable({ rows, tab, handlers }: RowsProps) {
  // Tab "Đã tiếp đón" không còn việc gì trên dòng nên bỏ cột thao tác
  const withActions = tab !== 'da-tiep-don';
  return (
    <div className="relative overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-gray-50 text-left text-xs font-semibold text-gray-500">
            <th scope="col" className="py-2.5 pr-3 pl-[15px]">
              Giờ
            </th>
            <th scope="col" className="px-3 py-2.5">
              Người khám
            </th>
            <th scope="col" className="px-3 py-2.5">
              Bác sĩ / Chuyên khoa
            </th>
            <th scope="col" className="px-3 py-2.5 text-right">
              Còn phải thu
            </th>
            {withActions && (
              <th scope="col" className="px-3 py-2.5 text-right">
                {tab === 'ca-ngay' ? 'Trạng thái / Thao tác' : 'Thao tác'}
              </th>
            )}
            <th scope="col" className="py-2.5 pr-2">
              <span className="sr-only">Chi tiết</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-50">
          {rows.map((row) => (
            <tr key={row.maLichHen}>
              <td className="py-3 pr-3 pl-[15px] font-semibold text-text-primary tabular-nums">
                {formatVnTime(row.thoiGian)}
              </td>
              {/* `wrap-anywhere`: tên dài viết liền không đẩy cột thao tác ra khỏi khung */}
              <td className="px-3 py-3 wrap-anywhere">
                <p className="font-medium text-text-primary">{row.nguoiKham}</p>
                <p className="text-xs text-gray-500">{row.soDienThoai}</p>
              </td>
              <td className="px-3 py-3">
                {/* Giữ bề rộng tối thiểu: cột người khám có tên rất dài không bóp cột này */}
                <div className="min-w-24">
                  <p className="text-gray-800">{row.bacSi}</p>
                  <p className="text-xs text-gray-500">{row.chuyenKhoa}</p>
                </div>
              </td>
              <td className="px-3 py-3 text-right whitespace-nowrap tabular-nums">
                <Balance amount={row.conPhaiThu} />
              </td>
              {withActions && (
                <td className="px-3 py-3 text-right">
                  <RowAction row={row} tab={tab} handlers={handlers} />
                </td>
              )}
              <td className="py-3 pr-2 text-right">
                <DetailLink row={row} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Điện thoại: mỗi lịch một thẻ, nút thao tác nằm trong tầm mắt, không phải cuộn ngang. */
function RowList({ rows, tab, handlers }: RowsProps) {
  return (
    <ul className="divide-y divide-gray-100">
      {rows.map((row) => (
        <li key={row.maLichHen} className="flex flex-col gap-2 p-[15px]">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 text-sm wrap-anywhere">
              <p className="font-semibold text-text-primary">
                <span className="tabular-nums">
                  {formatVnTime(row.thoiGian)}
                </span>
                {` · ${row.nguoiKham}`}
              </p>
              <p className="text-xs text-gray-500">{row.soDienThoai}</p>
              <p className="text-xs text-gray-600">
                {`${row.bacSi} · ${row.chuyenKhoa}`}
              </p>
            </div>
            <DetailLink row={row} />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-gray-500">
              Còn phải thu: <Balance amount={row.conPhaiThu} />
            </p>
            <RowAction row={row} tab={tab} handlers={handlers} />
          </div>
        </li>
      ))}
    </ul>
  );
}

function Balance({ amount }: { amount: string | null }) {
  if (amount === null)
    return <span className="text-gray-500">{RECEPTION_TEXT.none}</span>;
  if (formatVndDigits(amount) === '0')
    return <span className="text-xs text-gray-500">{RECEPTION_TEXT.paid}</span>;
  return (
    <span className="font-semibold text-text-primary">{formatVnd(amount)}</span>
  );
}

function RowAction({
  row,
  tab,
  handlers,
}: {
  row: ReceptionRow;
  tab: ReceptionTab;
  handlers: RowsHandlers;
}) {
  const { locked } = handlers;
  // Tên đọc của nút bắt đầu bằng đúng chữ đang hiện rồi mới tới người khám, giờ: nhiều dòng cùng chữ vẫn phân biệt được
  const who = `${row.nguoiKham}, ${formatVnTime(row.thoiGian)}`;
  if (row.thaoTac === 'ThuTienTiepDon')
    return (
      <button
        type="button"
        aria-disabled={locked}
        aria-label={`${RECEPTION_TEXT.collect}: ${who}`}
        onClick={(event) => {
          if (!locked) handlers.onCollect(row, event.currentTarget);
        }}
        className={ACTION_CLASS}
      >
        <Banknote aria-hidden="true" className="size-4" />
        {RECEPTION_TEXT.collect}
      </button>
    );
  if (row.thaoTac === 'TiepDon') {
    const label =
      handlers.sending === row.maLichHen
        ? RECEPTION_TEXT.checkingIn
        : RECEPTION_TEXT.checkIn;
    return (
      <button
        type="button"
        aria-disabled={locked}
        aria-label={`${label}: ${who}`}
        onClick={() => {
          if (!locked) handlers.onCheckIn(row);
        }}
        className={ACTION_CLASS}
      >
        <UserCheck aria-hidden="true" className="size-4" />
        {label}
      </button>
    );
  }
  if (row.thaoTac === 'ChuaDenGio' && row.tiepDonTu !== null)
    return (
      <span className="text-xs text-gray-500">
        {arriveFromText(formatVnTime(row.tiepDonTu))}
      </span>
    );
  if (row.thaoTac === 'QuaGio')
    return (
      <span className="text-xs font-semibold text-danger">
        {RECEPTION_TEXT.overdue}
      </span>
    );
  // Tab "Cả ngày": lịch không còn chờ tiếp đón thì cho biết đang ở trạng thái nào
  return tab === 'ca-ngay' && row.trangThai !== 'DaXacNhan' ? (
    <StatusBadge state={row.trangThai} />
  ) : null;
}

function DetailLink({ row }: { row: ReceptionRow }) {
  // `state` để trang chi tiết có nút "Quay lại" về Tổng quan (góp ý khảo sát 18/12/2026)
  const backState = useOverviewBackState();
  return (
    <Link
      to={receptionAppointmentDetailPath(row.maLichHen)}
      state={backState}
      aria-label={`Chi tiết lịch ${formatVnTime(row.thoiGian)} của ${row.nguoiKham}`}
      className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl text-gray-500 hover:bg-gray-100 hover:text-gray-800"
    >
      <ChevronRight aria-hidden="true" className="size-4" />
    </Link>
  );
}

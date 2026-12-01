import { ChevronRight, RefreshCw } from 'lucide-react';
import { Link } from 'react-router';
import { type RemoteState, useRemote } from '../../../shared/hooks/use-remote';
import {
  DOCTOR_APPOINTMENTS_PATH,
  doctorAppointmentDetailPath,
} from '../../../shared/routes/booking-paths';
import { DOCTOR_CHAT_PATH } from '../../../shared/routes/chat-paths';
import {
  formatShiftHours,
  SHIFT_LABELS,
  SHIFT_STATUS_LABELS,
} from '../../../shared/schedule/shift-labels';
import {
  formatDate,
  formatWeekdayDate,
  todayVn,
} from '../../../shared/schedule/week';
import { ErrorState } from '../../../shared/ui/error-state';
import { OfflineBanner } from '../../../shared/ui/offline-banner';
import {
  countCompletedThisWeek,
  countPendingLeaves,
  countUnreadConversations,
  type DoctorToday,
  type DoctorUpcoming,
  getDoctorToday,
  getDoctorTodayShifts,
  getDoctorUpcoming,
  getLatestLeave,
  type LatestLeave,
  TODAY_STATES,
  type TodayAppointment,
  type TodayShift,
} from '../api/doctor-overview-api';
import { CARD_ACTION_CLASS } from '../common/card-action';
import {
  DOCTOR_LEAVE_PATH,
  DOCTOR_SCHEDULE_PATH,
} from '../common/overview-paths';
import { OverviewHeading } from '../common/overview-heading';
import { RemoteBlock } from '../common/remote-block';
import { StatusBadge } from '../common/status-badge';
import { formatCount, formatVnDate, formatVnTime } from '../format';
import { leaveStateLabel, TEXT } from './overview-text';

// Trang Tổng quan của BÁC SĨ tại `/bac-si-portal`, trang mở đầu của khung Bác sĩ (dashboard F4; PLAN 5.17, 5.20; Q16, Q18, MH11, MH13; T15 đến T20).
// Bố cục theo Figma 454:2 và mã Make `DoctorDashboard` (chỉnh 01/12/2026, Trung chọn "bố cục + dữ liệu API sẵn"): bốn thẻ số, cột trái "Lịch hẹn hôm nay"
// và "Lịch sắp tới", cột phải "Ca làm việc hôm nay", "Việc cần chú ý", "Yêu cầu nghỉ gần nhất". Mỗi nguồn một `useRemote`: một nguồn lỗi chỉ làm phần của
// nó hiện lỗi và "Thử lại"; "Tải lại" gọi lại tất cả. "Hôm nay" là `todayVn()` (giờ Việt Nam; T16). Không tự làm mới, không `setInterval`.
// LỆCH CỐ Ý so với Make: "ca chưa hoàn tất hồ sơ" chỉ đếm trong lịch HÔM NAY (API không có số của mọi ngày); giữ nút "Tải lại" (R12).

/** Ca đã tiếp đón hay hoàn thành mà chưa có hồ sơ khám */
const needsRecord = (item: TodayAppointment) =>
  (item.trangThai === 'DaTiepDon' || item.trangThai === 'HoanThanh') &&
  !item.coHoSoKham;

export function DoctorOverviewPage() {
  const today = todayVn();
  const appointments = useRemote(
    (signal) => getDoctorToday(today, signal),
    [today],
  );
  const upcoming = useRemote(
    (signal) => getDoctorUpcoming(today, signal),
    [today],
  );
  const completed = useRemote(
    (signal) => countCompletedThisWeek(today, signal),
    [today],
  );
  const unread = useRemote(
    (signal) => countUnreadConversations(signal),
    [today],
  );
  const shifts = useRemote(
    (signal) => getDoctorTodayShifts(today, signal),
    [today],
  );
  const pendingLeaves = useRemote(
    (signal) => countPendingLeaves(signal),
    [today],
  );
  const latestLeave = useRemote((signal) => getLatestLeave(signal), [today]);
  const sources = [
    appointments,
    upcoming,
    completed,
    unread,
    shifts,
    pendingLeaves,
    latestLeave,
  ];
  const reloadAll = () => {
    for (const source of sources) source.retry();
  };

  return (
    <div className="flex flex-col gap-5">
      <OfflineBanner />
      <OverviewHeading
        subtitle={null}
        actions={
          <div className="flex items-center gap-3">
            <span className="text-sm text-gray-500">
              {formatWeekdayDate(today)}
            </span>
            <button
              type="button"
              onClick={reloadAll}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100"
            >
              <RefreshCw aria-hidden="true" className="size-4" />
              Tải lại
            </button>
          </div>
        }
      />

      <section aria-labelledby="doctor-overview-stats">
        <h2 id="doctor-overview-stats" className="sr-only">
          Số liệu
        </h2>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <KpiCard
            label={TEXT.statToday}
            state={appointments.state}
            onRetry={appointments.retry}
            // Tổng của BỐN trạng thái (MH11): `ChoThanhToan`, `DaHuy` không cộng vào
            value={(data) =>
              TODAY_STATES.reduce((sum, state) => sum + data.counts[state], 0)
            }
          />
          <KpiCard
            label={TEXT.statUpcoming}
            state={upcoming.state}
            onRetry={upcoming.retry}
            value={(data) => data.total}
          />
          <KpiCard
            label={TEXT.statCompleted}
            state={completed.state}
            onRetry={completed.retry}
            value={(count) => count}
          />
          <KpiCard
            label={TEXT.statUnread}
            state={unread.state}
            onRetry={unread.retry}
            value={(count) => count}
          />
        </ul>
      </section>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,320px)]">
        <div className="flex min-w-0 flex-col gap-5">
          <RemoteBlock
            id="doctor-overview-today"
            title="Lịch hẹn hôm nay"
            variant="card"
            action={<SeeAll />}
            state={appointments.state}
            onRetry={appointments.retry}
          >
            {(data) => <TodayList data={data} />}
          </RemoteBlock>
          <RemoteBlock
            id="doctor-overview-upcoming"
            title="Lịch sắp tới"
            variant="card"
            action={<SeeAll />}
            state={upcoming.state}
            onRetry={upcoming.retry}
          >
            {(data) => <UpcomingList data={data} />}
          </RemoteBlock>
        </div>
        <div className="flex min-w-0 flex-col gap-5">
          <RemoteBlock
            id="doctor-overview-shifts"
            title="Ca làm việc hôm nay"
            variant="card"
            action={
              <Link to={DOCTOR_SCHEDULE_PATH} className={CARD_ACTION_CLASS}>
                Xem lịch
              </Link>
            }
            state={shifts.state}
            onRetry={shifts.retry}
          >
            {(data) => <ShiftsBlock shifts={data} />}
          </RemoteBlock>
          <AttentionBlock
            appointments={appointments.state}
            pendingLeaves={pendingLeaves.state}
            unread={unread.state}
            onRetry={() => {
              appointments.retry();
              pendingLeaves.retry();
              unread.retry();
            }}
          />
          <RemoteBlock
            id="doctor-overview-leave"
            title="Yêu cầu nghỉ gần nhất"
            variant="card"
            action={
              <Link to={DOCTOR_LEAVE_PATH} className={CARD_ACTION_CLASS}>
                Xem nghỉ phép
              </Link>
            }
            state={latestLeave.state}
            onRetry={latestLeave.retry}
          >
            {(data) => <LeaveBlock leave={data} />}
          </RemoteBlock>
        </div>
      </div>
    </div>
  );
}

function SeeAll() {
  return (
    <Link to={DOCTOR_APPOINTMENTS_PATH} className={CARD_ACTION_CLASS}>
      Xem tất cả
    </Link>
  );
}

/** Thẻ số (Figma 454:2): số to, nhãn nhỏ dưới; thứ tự đọc "nhãn: số". */
function KpiCard<T>({
  label,
  state,
  onRetry,
  value,
}: {
  label: string;
  state: RemoteState<T>;
  onRetry: () => void;
  value: (data: T) => number;
}) {
  return (
    <li className="flex flex-col rounded-[15px] border border-gray-200 bg-white px-5 py-4">
      <h3 className="order-2 mt-2 text-xs font-normal text-gray-500">
        {label}
      </h3>
      {state.status === 'error' ? (
        <div className="order-1">
          <ErrorState error={state.error} onRetry={onRetry} />
        </div>
      ) : (
        <p className="order-1 text-3xl leading-none font-bold text-text-primary tabular-nums">
          {state.status === 'ready' ? formatCount(value(state.data)) : '…'}
        </p>
      )}
    </li>
  );
}

/** Một dòng lịch: giờ (hay ngày và giờ) | người khám, chuyên khoa | trạng thái | "Xem chi tiết" (Figma 454:2). */
function AppointmentRow({
  item,
  withDate = false,
}: {
  item: TodayAppointment;
  withDate?: boolean;
}) {
  return (
    <li className="flex items-center gap-4 px-[15px] py-2">
      <span className="flex w-14 shrink-0 flex-col text-sm text-gray-700 tabular-nums">
        {withDate && (
          <span className="text-xs text-gray-500">
            {formatVnDate(item.thoiGian).slice(0, 5)}
          </span>
        )}
        {formatVnTime(item.thoiGian)}
      </span>
      <span className="flex min-w-0 flex-1 flex-col border-l border-gray-200 pl-4">
        <span className="truncate text-sm font-medium text-text-primary">
          {item.hoTen}
        </span>
        <span className="truncate text-xs text-gray-500">
          {item.chuyenKhoa}
        </span>
      </span>
      {!withDate && <StatusBadge state={item.trangThai} />}
      <Link
        to={doctorAppointmentDetailPath(item.maLichHen)}
        className={CARD_ACTION_CLASS}
        aria-label={`${TEXT.viewDetail} lịch ${formatVnTime(item.thoiGian)} của ${item.hoTen}`}
      >
        {TEXT.viewDetail}
      </Link>
    </li>
  );
}

function TodayList({ data }: { data: DoctorToday }) {
  if (data.items.length === 0)
    return (
      <p role="status" className="py-4 text-center text-sm text-gray-500">
        {TEXT.todayEmpty}
      </p>
    );
  return (
    <ul className="-m-[15px] flex flex-col divide-y divide-gray-100">
      {data.items.map((item) => (
        <AppointmentRow key={item.maLichHen} item={item} />
      ))}
    </ul>
  );
}

function UpcomingList({ data }: { data: DoctorUpcoming }) {
  if (data.items.length === 0)
    return (
      <p role="status" className="py-4 text-center text-sm text-gray-500">
        {TEXT.upcomingEmpty}
      </p>
    );
  return (
    <ul className="-m-[15px] flex flex-col divide-y divide-gray-100">
      {data.items.map((item) => (
        <AppointmentRow key={item.maLichHen} item={item} withDate />
      ))}
    </ul>
  );
}

function ShiftsBlock({ shifts }: { shifts: readonly TodayShift[] }) {
  if (shifts.length === 0)
    return (
      <p role="status" className="py-2 text-center text-sm text-gray-500">
        {TEXT.shiftsEmpty}
      </p>
    );
  return (
    <ul className="flex flex-col gap-2">
      {shifts.map((shift) => (
        <li
          key={shift.lichLamViecId}
          className="flex flex-col gap-0.5 rounded-xl bg-gray-50 px-3 py-2 text-sm"
        >
          <span className="font-medium text-text-primary">
            {`${SHIFT_LABELS[shift.ca]} · ${shift.chiNhanh}`}
          </span>
          <span className="text-gray-600">
            {formatShiftHours(shift.batDau, shift.ketThuc) ?? TEXT.unknownHours}
            {shift.soLichHen !== null &&
              ` · ${formatCount(shift.soLichHen)} lịch hẹn`}
          </span>
          {shift.nghiPhep !== null && (
            <span className="font-medium text-warning">
              {SHIFT_STATUS_LABELS[shift.nghiPhep]}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

/**
 * "Việc cần chú ý" (Figma 454:2): ca chưa hoàn tất hồ sơ (hôm nay), yêu cầu nghỉ chờ duyệt, hội thoại có tin chưa đọc. Mỗi mục là liên kết tới màn xử lý;
 * mục bằng 0 không hiện. Gộp ba nguồn: nguồn nào lỗi thì cả khối báo lỗi, "Thử lại" gọi lại cả ba.
 */
function AttentionBlock({
  appointments,
  pendingLeaves,
  unread,
  onRetry,
}: {
  appointments: RemoteState<DoctorToday>;
  pendingLeaves: RemoteState<number>;
  unread: RemoteState<number>;
  onRetry: () => void;
}) {
  const parts = [appointments, pendingLeaves, unread];
  const failed = parts.find((part) => part.status === 'error');
  const state: RemoteState<{ records: number; leaves: number; chats: number }> =
    failed?.status === 'error'
      ? { status: 'error', error: failed.error }
      : appointments.status === 'ready' &&
          pendingLeaves.status === 'ready' &&
          unread.status === 'ready'
        ? {
            status: 'ready',
            data: {
              records: appointments.data.items.filter(needsRecord).length,
              leaves: pendingLeaves.data,
              chats: unread.data,
            },
          }
        : { status: 'loading' };
  return (
    <RemoteBlock
      id="doctor-overview-attention"
      title="Việc cần chú ý"
      variant="card"
      state={state}
      onRetry={onRetry}
    >
      {({ records, leaves, chats }) => {
        const items = [
          {
            count: records,
            text: `${formatCount(records)} ca khám chưa hoàn tất hồ sơ`,
            to: DOCTOR_APPOINTMENTS_PATH,
          },
          {
            count: leaves,
            text: `${formatCount(leaves)} yêu cầu nghỉ đang chờ duyệt`,
            to: DOCTOR_LEAVE_PATH,
          },
          {
            count: chats,
            text: `${formatCount(chats)} hội thoại có tin nhắn chưa đọc`,
            to: DOCTOR_CHAT_PATH,
          },
        ].filter((item) => item.count > 0);
        if (items.length === 0)
          return (
            <p role="status" className="py-2 text-center text-sm text-gray-500">
              {TEXT.attentionEmpty}
            </p>
          );
        return (
          <ul className="-m-[15px] flex flex-col divide-y divide-gray-100">
            {items.map((item) => (
              <li key={item.to}>
                <Link
                  to={item.to}
                  className="flex min-h-11 items-center justify-between gap-2 px-[15px] py-2 text-sm text-brand-strong hover:bg-gray-50"
                >
                  {item.text}
                  <ChevronRight
                    aria-hidden="true"
                    className="size-4 text-gray-400"
                  />
                </Link>
              </li>
            ))}
          </ul>
        );
      }}
    </RemoteBlock>
  );
}

function LeaveBlock({ leave }: { leave: LatestLeave | null }) {
  if (leave === null)
    return (
      <p role="status" className="py-2 text-center text-sm text-gray-500">
        {TEXT.leaveEmpty}
      </p>
    );
  const range =
    leave.tuNgay === leave.denNgay
      ? formatDate(leave.tuNgay)
      : `${formatDate(leave.tuNgay)} – ${formatDate(leave.denNgay)}`;
  const kind =
    leave.hinhThuc === 'TheoCa' && leave.ca !== null
      ? SHIFT_LABELS[leave.ca]
      : 'Cả ngày';
  return (
    <div className="flex flex-col gap-1.5 text-sm">
      <div className="flex items-start justify-between gap-2">
        <span className="font-medium text-text-primary">{range}</span>
        <span className="shrink-0 rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-700">
          {leaveStateLabel(leave.trangThai)}
        </span>
      </div>
      <span className="text-gray-600">{kind}</span>
      <span className="line-clamp-2 break-words text-gray-600">
        {leave.lyDo}
      </span>
    </div>
  );
}

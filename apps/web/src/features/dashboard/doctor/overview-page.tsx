import { ChevronRight, RefreshCw } from 'lucide-react';
import type { ReactNode } from 'react';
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
import { formatWeekdayDate, todayVn } from '../../../shared/schedule/week';
import { pageFailureOf } from '../../../shared/ui/error-variant';
import { OfflineBanner } from '../../../shared/ui/offline-banner';
import { PageLoadError } from '../../../shared/ui/page-load-error';
import {
  countPendingLeaves,
  countUnreadConversations,
  type DoctorToday,
  type DoctorUpcoming,
  getDoctorToday,
  getDoctorTodayShifts,
  getDoctorUpcoming,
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
import { useOverviewBackState } from '../common/use-appointment-back-state';
import { formatCount, formatVnTime, formatVnTimeDayMonth } from '../format';
import { TEXT } from './overview-text';

// Trang Tổng quan của BÁC SĨ tại `/bac-si-portal`, trang mở đầu của khung Bác sĩ (dashboard F4; PLAN 5.17, 5.20; Q16, Q18, MH11, MH13; T15 đến T20).
// Làm lại theo việc cần làm (chốt 16/12/2026): bốn thẻ số của HÔM NAY, khối "Đã tiếp đón" (ca đang chờ bác sĩ), danh sách còn lại chưa đến tiếp đón, khối
// "Lịch 7 ngày tới" (18/12/2026: từ một dòng chữ có số thành khối cùng kiểu hai khối trên, 5 lịch sớm nhất kèm "Xem tất cả (N)"; góp ý của Trung);
// cột phải "Ca làm việc hôm nay" và "Việc cần chú ý". Bốn thẻ, hai danh sách và mục "chưa ghi hồ sơ" chung MỘT nguồn. Mỗi nguồn một
// `useRemote`: một nguồn lỗi chỉ làm phần của nó hiện lỗi và "Thử lại"; MỌI nguồn lỗi hệ thống hay mất mạng thì một màn lỗi lớn. "Hôm nay" là
// `todayVn()` (giờ Việt Nam; T16). Không tự làm mới, không `setInterval`.

/** Ca ĐÃ KHÁM XONG mà chưa có hồ sơ (ca đã tiếp đón chưa khám xong thì không tính) */
const needsRecord = (item: TodayAppointment) =>
  item.trangThai === 'HoanThanh' && !item.coHoSoKham;

// Ba số đầu lấy `demTheoTrangThai` của máy chủ (không đếm độ dài mảng, vì trang có trần 100 dòng); số thứ tư phải xem từng dòng.
const STATS = [
  {
    label: TEXT.statToday,
    tone: 'text-text-primary',
    // Tổng của BỐN trạng thái (MH11): `ChoThanhToan`, `DaHuy` không cộng vào
    value: (data: DoctorToday) =>
      TODAY_STATES.reduce((sum, state) => sum + data.counts[state], 0),
  },
  {
    label: TEXT.statReceived,
    tone: 'text-indigo-700',
    value: (data: DoctorToday) => data.counts.DaTiepDon,
  },
  {
    label: TEXT.statCompleted,
    tone: 'text-emerald-700',
    value: (data: DoctorToday) => data.counts.HoanThanh,
  },
  {
    label: TEXT.statNoRecord,
    tone: 'text-orange-700',
    value: (data: DoctorToday) => data.items.filter(needsRecord).length,
  },
];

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
  const sources = [appointments, upcoming, unread, shifts, pendingLeaves];
  const reloadAll = () => {
    for (const source of sources) source.retry();
  };
  const failure = pageFailureOf(sources.map((source) => source.state));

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

      {failure ? (
        <PageLoadError error={failure.error} onRetry={reloadAll} />
      ) : (
        <>
          <section aria-labelledby="doctor-overview-stats">
            <h2 id="doctor-overview-stats" className="sr-only">
              Số liệu
            </h2>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {STATS.map(({ label, tone, value }) => (
                <KpiCard
                  key={label}
                  label={label}
                  tone={tone}
                  state={appointments.state}
                  value={value}
                />
              ))}
            </ul>
          </section>

          <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,320px)]">
            <div className="flex min-w-0 flex-col gap-5">
              <RemoteBlock
                id="doctor-overview-received"
                title={TEXT.received}
                variant="card"
                highlight
                state={appointments.state}
                onRetry={appointments.retry}
              >
                {(data) => <ReceivedList data={data} />}
              </RemoteBlock>
              <RemoteBlock
                id="doctor-overview-later"
                title={TEXT.later}
                variant="card"
                action={
                  <Link
                    to={DOCTOR_APPOINTMENTS_PATH}
                    className={CARD_ACTION_CLASS}
                  >
                    Xem tất cả
                  </Link>
                }
                state={appointments.state}
                onRetry={appointments.retry}
              >
                {(data) => <LaterList data={data} />}
              </RemoteBlock>
              <RemoteBlock
                id="doctor-overview-upcoming"
                title={TEXT.upcoming}
                variant="card"
                action={
                  upcoming.state.status === 'ready' &&
                  upcoming.state.data.total > 0 ? (
                    <Link
                      to={DOCTOR_APPOINTMENTS_PATH}
                      className={CARD_ACTION_CLASS}
                    >
                      {`Xem tất cả (${formatCount(upcoming.state.data.total)})`}
                    </Link>
                  ) : undefined
                }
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
            </div>
          </div>
        </>
      )}
    </div>
  );
}

/** Thẻ số (Figma 454:2): số to, nhãn nhỏ dưới; thứ tự đọc "nhãn: số". Bốn thẻ chung một nguồn nên lỗi và "Thử lại" nằm ở hai khối danh sách. */
function KpiCard({
  label,
  tone,
  state,
  value,
}: {
  label: string;
  tone: string;
  state: RemoteState<DoctorToday>;
  value: (data: DoctorToday) => number;
}) {
  return (
    <li className="flex min-w-0 flex-col rounded-[15px] border border-gray-200 bg-white px-5 py-4">
      <h3 className="order-2 mt-2 text-xs font-normal text-gray-500">
        {label}
      </h3>
      <p
        className={`order-1 text-3xl leading-none font-bold tabular-nums ${tone}`}
      >
        {state.status === 'ready' && formatCount(value(state.data))}
        {state.status === 'loading' && '…'}
        {state.status === 'error' && (
          <>
            <span aria-hidden="true">—</span>
            <span className="sr-only">{TEXT.statUnavailable}</span>
          </>
        )}
      </p>
    </li>
  );
}

/**
 * Một dòng lịch: giờ | người khám, chuyên khoa; phần phải (`children`: chip, nút). Đủ chỗ thì một hàng, hẹp (điện thoại, hai cột) thì phần phải
 * xuống dòng riêng nên không tràn ngang và tên không bị ép còn vài chữ. `withDate`: cột đầu là "giờ ngày/tháng" (khối "Lịch 7 ngày tới", nhiều ngày) thay vì chỉ giờ.
 */
function AppointmentRow({
  item,
  withDate = false,
  children,
}: {
  item: TodayAppointment;
  withDate?: boolean;
  children: ReactNode;
}) {
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 px-[15px] py-3">
      <div className="flex min-w-[200px] flex-1 items-center gap-4">
        <span
          className={`${withDate ? 'w-28' : 'w-14'} shrink-0 text-sm font-semibold text-gray-700 tabular-nums`}
        >
          {withDate
            ? formatVnTimeDayMonth(item.thoiGian)
            : formatVnTime(item.thoiGian)}
        </span>
        <span className="flex min-w-0 flex-1 flex-col border-l border-gray-200 pl-4">
          <span className="text-sm font-medium break-words text-text-primary">
            {item.hoTen}
          </span>
          <span className="text-xs break-words text-gray-500">
            {item.chuyenKhoa}
          </span>
        </span>
      </div>
      <div className="ml-auto flex items-center gap-3">{children}</div>
    </li>
  );
}

function EmptyLine({ text }: { text: string }) {
  return (
    <p role="status" className="py-4 text-center text-sm text-gray-500">
      {text}
    </p>
  );
}

/** Ca đang chờ bác sĩ: bệnh nhân đã tiếp đón. */
function ReceivedList({ data }: { data: DoctorToday }) {
  // Ba danh sách ca dưới đây gắn `state` để trang chi tiết có nút "Quay lại" về Tổng quan (góp ý khảo sát 18/12/2026)
  const backState = useOverviewBackState();
  const items = data.items.filter((item) => item.trangThai === 'DaTiepDon');
  if (items.length === 0) return <EmptyLine text={TEXT.receivedEmpty} />;
  return (
    <ul className="-m-[15px] flex flex-col divide-y divide-gray-100">
      {items.map((item) => (
        <AppointmentRow key={item.maLichHen} item={item}>
          <span
            className={`rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap ${
              item.coHoSoKham
                ? 'bg-emerald-50 text-emerald-700'
                : 'bg-gray-100 text-gray-700'
            }`}
          >
            {item.coHoSoKham ? TEXT.recorded : TEXT.notRecorded}
          </span>
          {/* Nút dẫn tới trang chi tiết; không ghi "Ghi hồ sơ khám" vì nghe như ca đã khám xong */}
          <Link
            to={doctorAppointmentDetailPath(item.maLichHen)}
            state={backState}
            className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1 rounded-xl border border-cyan-200 bg-cyan-50 px-4 text-[13px] font-semibold whitespace-nowrap text-brand-strong transition-colors hover:border-brand-strong hover:bg-brand-strong hover:text-white"
            aria-label={`${TEXT.openCase} lịch ${formatVnTime(item.thoiGian)} của ${item.hoTen}`}
          >
            {TEXT.openCase}
            <ChevronRight aria-hidden="true" className="size-4" />
          </Link>
        </AppointmentRow>
      ))}
    </ul>
  );
}

/** Lịch đã xác nhận, bệnh nhân chưa đến tiếp đón. Cả ngày không có lịch thì nói thẳng là chưa có lịch nào. */
function LaterList({ data }: { data: DoctorToday }) {
  const backState = useOverviewBackState();
  const items = data.items.filter((item) => item.trangThai === 'DaXacNhan');
  if (items.length === 0) {
    const total = TODAY_STATES.reduce(
      (sum, state) => sum + data.counts[state],
      0,
    );
    return <EmptyLine text={total === 0 ? TEXT.todayEmpty : TEXT.laterEmpty} />;
  }
  return (
    <ul className="-m-[15px] flex flex-col divide-y divide-gray-100">
      {items.map((item) => (
        <AppointmentRow key={item.maLichHen} item={item}>
          <StatusBadge state={item.trangThai} />
          <Link
            to={doctorAppointmentDetailPath(item.maLichHen)}
            state={backState}
            className={CARD_ACTION_CLASS}
            aria-label={`${TEXT.viewDetail} lịch ${formatVnTime(item.thoiGian)} của ${item.hoTen}`}
          >
            {TEXT.viewDetail}
          </Link>
        </AppointmentRow>
      ))}
    </ul>
  );
}

/** Lịch đã xác nhận của 7 ngày tới (từ ngày mai), tối đa vài dòng đầu; còn lại xem ở "Xem tất cả (N)". Nguồn lỗi do `RemoteBlock` báo kèm "Thử lại". */
function UpcomingList({ data }: { data: DoctorUpcoming }) {
  const backState = useOverviewBackState();
  if (data.items.length === 0) return <EmptyLine text={TEXT.upcomingEmpty} />;
  return (
    <ul className="-m-[15px] flex flex-col divide-y divide-gray-100">
      {data.items.map((item) => (
        <AppointmentRow key={item.maLichHen} item={item} withDate>
          <Link
            to={doctorAppointmentDetailPath(item.maLichHen)}
            state={backState}
            className={CARD_ACTION_CLASS}
            aria-label={`${TEXT.viewDetail} lịch ${formatVnTimeDayMonth(item.thoiGian)} của ${item.hoTen}`}
          >
            {TEXT.viewDetail}
          </Link>
        </AppointmentRow>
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
 * "Việc cần chú ý" (Figma 454:2): ca đã khám chưa ghi hồ sơ (hôm nay, khớp thẻ số), yêu cầu nghỉ chờ duyệt, hội thoại có tin chưa đọc. Mỗi mục là liên
 * kết tới màn xử lý; mục bằng 0 không hiện. Gộp ba nguồn: nguồn nào lỗi thì cả khối báo lỗi, "Thử lại" gọi lại cả ba.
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
            text: `${formatCount(records)} ca đã khám chưa ghi hồ sơ`,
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

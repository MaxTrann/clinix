import {
  CalendarCheck,
  CircleCheck,
  RefreshCw,
  UserCheck,
  UserX,
} from 'lucide-react';
import { Link } from 'react-router';
import { useRemote } from '../../../shared/hooks/use-remote';
import { DOCTOR_APPOINTMENTS_PATH } from '../../../shared/routes/booking-paths';
import {
  formatShiftHours,
  SHIFT_LABELS,
  SHIFT_STATUS_LABELS,
} from '../../../shared/schedule/shift-labels';
import { formatWeekdayDate, todayVn } from '../../../shared/schedule/week';
import { OfflineBanner } from '../../../shared/ui/offline-banner';
import {
  countPendingLeaves,
  getDoctorToday,
  getDoctorTodayShifts,
  TODAY_STATES,
  type DoctorToday,
  type TodayShift,
} from '../api/doctor-overview-api';
import { appointmentStateLabel, relationshipLabel } from '../common/labels';
import { MetricCard } from '../common/metric-card';
import {
  DOCTOR_LEAVE_PATH,
  DOCTOR_SCHEDULE_PATH,
} from '../common/overview-paths';
import { RemoteBlock } from '../common/remote-block';
import { formatCount, formatVnTime } from '../format';
import { pickNextAppointment } from './next-appointment';
import { TEXT } from './overview-text';

// Trang Tổng quan của BÁC SĨ tại `/bac-si-portal`, trang mở đầu của khung Bác sĩ (dashboard F4; PLAN 5.17, 5.20; Q16, Q18, MH10, MH11, MH13; T15 đến T20).
// BA nguồn độc lập, mỗi nguồn một `useRemote` và một khối: một nguồn lỗi chỉ làm khối của nó hiện lỗi và "Thử lại" (chỉ gọi lại nguồn đó); "Tải lại"
// gọi lại cả ba. "Hôm nay" là `todayVn()` (giờ Việt Nam, không theo múi giờ máy; T16), tính lại ở mỗi lần vẽ nên "Tải lại" sau nửa đêm dùng ngày mới.
// Không tự làm mới, không `setInterval`.

const LINK_CLASS =
  'inline-flex min-h-11 items-center text-sm font-medium text-brand-strong hover:underline';
const CARD_CLASS = 'rounded-2xl border border-gray-100 bg-white p-4';

const TODAY_CARDS = [
  { state: 'DaXacNhan', icon: CalendarCheck, tone: 'blue' },
  { state: 'DaTiepDon', icon: UserCheck, tone: 'cyan' },
  { state: 'HoanThanh', icon: CircleCheck, tone: 'emerald' },
  { state: 'VangMat', icon: UserX, tone: 'red' },
] as const;

export function DoctorOverviewPage() {
  const today = todayVn();
  const appointments = useRemote(
    (signal) => getDoctorToday(today, signal),
    [today],
  );
  const shifts = useRemote(
    (signal) => getDoctorTodayShifts(today, signal),
    [today],
  );
  const leaves = useRemote((signal) => countPendingLeaves(signal), [today]);
  const reloadAll = () => {
    appointments.retry();
    shifts.retry();
    leaves.retry();
  };

  return (
    <div className="flex flex-col gap-4">
      <OfflineBanner />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-text-primary">Tổng quan</h1>
          <p className="text-sm text-gray-500">{`Hôm nay, ${formatWeekdayDate(today)}`}</p>
        </div>
        <button
          type="button"
          onClick={reloadAll}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-text-primary hover:bg-gray-50"
        >
          <RefreshCw aria-hidden="true" className="size-4" />
          Tải lại
        </button>
      </div>

      <RemoteBlock
        id="doctor-overview-today"
        title="Lịch hôm nay"
        state={appointments.state}
        onRetry={appointments.retry}
      >
        {(data) => <TodayBlock data={data} />}
      </RemoteBlock>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Cùng nguồn với "Lịch hôm nay": nguồn lỗi thì khối này cũng báo lỗi (PLAN 5.17 mục 2) */}
        <RemoteBlock
          id="doctor-overview-next"
          title="Ca kế tiếp"
          state={appointments.state}
          onRetry={appointments.retry}
        >
          {(data) => <NextBlock data={data} />}
        </RemoteBlock>
        <RemoteBlock
          id="doctor-overview-shifts"
          title="Ca làm việc hôm nay"
          state={shifts.state}
          onRetry={shifts.retry}
        >
          {(data) => <ShiftsBlock shifts={data} />}
        </RemoteBlock>
        <RemoteBlock
          id="doctor-overview-leaves"
          title="Yêu cầu nghỉ phép"
          state={leaves.state}
          onRetry={leaves.retry}
        >
          {(total) => <LeavesBlock total={total} />}
        </RemoteBlock>
      </div>
    </div>
  );
}

function TodayBlock({ data }: { data: DoctorToday }) {
  // Tổng của BỐN trạng thái (MH11): `ChoThanhToan`, `DaHuy` trong `demTheoTrangThai` không cộng vào
  const total = TODAY_STATES.reduce(
    (sum, state) => sum + data.counts[state],
    0,
  );
  return (
    <div className={`${CARD_CLASS} flex flex-col gap-3`}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-3xl font-bold text-text-primary">
            {formatCount(total)}
          </p>
          <p className="text-xs text-text-muted">{TEXT.todayNote}</p>
        </div>
        <Link to={DOCTOR_APPOINTMENTS_PATH} className={LINK_CLASS}>
          Mở Lịch hẹn
        </Link>
      </div>
      {total === 0 && (
        <p role="status" className="text-sm text-gray-600">
          {TEXT.todayEmpty}
        </p>
      )}
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {TODAY_CARDS.map(({ state, icon, tone }) => (
          <MetricCard
            key={state}
            label={appointmentStateLabel(state)}
            value={formatCount(data.counts[state])}
            icon={icon}
            tone={tone}
          />
        ))}
      </ul>
    </div>
  );
}

function NextBlock({ data }: { data: DoctorToday }) {
  const next = pickNextAppointment(data.items, new Date());
  if (next === null)
    return (
      <div className={CARD_CLASS}>
        <p role="status" className="text-sm text-gray-600">
          {TEXT.nextEmpty}
        </p>
      </div>
    );
  const relation = relationshipLabel(next.quanHe);
  return (
    <div className={`${CARD_CLASS} flex flex-col gap-2`}>
      <p className="text-2xl font-bold text-text-primary">
        {formatVnTime(next.thoiGian)}
      </p>
      <p className="text-sm font-medium text-brand-strong">
        {appointmentStateLabel(next.trangThai)}
      </p>
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-sm">
        <dt className="text-gray-500">Người khám</dt>
        <dd className="break-words text-text-primary">
          {relation === null ? next.hoTen : `${next.hoTen} (${relation})`}
        </dd>
        <dt className="text-gray-500">Dịch vụ</dt>
        <dd className="break-words text-text-primary">{next.dichVu}</dd>
      </dl>
      <Link to={DOCTOR_APPOINTMENTS_PATH} className={LINK_CLASS}>
        Mở Lịch hẹn
      </Link>
    </div>
  );
}

function ShiftsBlock({ shifts }: { shifts: readonly TodayShift[] }) {
  return (
    <div className={`${CARD_CLASS} flex flex-col gap-2`}>
      {shifts.length === 0 ? (
        <p role="status" className="text-sm text-gray-600">
          {TEXT.shiftsEmpty}
        </p>
      ) : (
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
                {formatShiftHours(shift.batDau, shift.ketThuc) ??
                  TEXT.unknownHours}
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
      )}
      <Link to={DOCTOR_SCHEDULE_PATH} className={LINK_CLASS}>
        Mở Lịch làm việc
      </Link>
    </div>
  );
}

function LeavesBlock({ total }: { total: number }) {
  return (
    <div className={`${CARD_CLASS} flex flex-col gap-2`}>
      <p className="text-sm text-text-primary">
        {total === 0
          ? TEXT.leaveNone
          : `${formatCount(total)} yêu cầu đang chờ duyệt`}
      </p>
      <Link to={DOCTOR_LEAVE_PATH} className={LINK_CLASS}>
        Xem nghỉ phép
      </Link>
    </div>
  );
}

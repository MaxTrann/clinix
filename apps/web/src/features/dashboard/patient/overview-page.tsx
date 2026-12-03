import {
  CalendarCheck,
  CalendarDays,
  ChevronRight,
  CircleCheck,
  Clock,
  Plus,
  RefreshCw,
  Stethoscope,
  User,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { Link } from 'react-router';
import { doctorNameWithTitle } from '../../../shared/format/doctor-title';
import { useMediaQuery } from '../../../shared/hooks/use-media-query';
import { type RemoteState, useRemote } from '../../../shared/hooks/use-remote';
import { formatVnd } from '../../../shared/money/format-vnd';
import {
  BOOKING_PATH,
  bookingPaymentPath,
  PATIENT_APPOINTMENTS_PATH,
  PATIENT_PROFILE_PATH,
  patientAppointmentDetailPath,
} from '../../../shared/routes/booking-paths';
import { PATIENT_WALLET_PATH } from '../../../shared/routes/wallet-paths';
import { formatWeekdayDate, todayVn } from '../../../shared/schedule/week';
import { ErrorState } from '../../../shared/ui/error-state';
import { OfflineBanner } from '../../../shared/ui/offline-banner';
import {
  getCompletedCount,
  getRelativeCount,
  getUpcomingAppointments,
  getWalletBalance,
  type UpcomingAppointment,
  type UpcomingPage,
} from '../api/patient-overview-api';
import { appointmentStateLabel } from '../common/labels';
import { LOADING_TEXT } from '../common/loading-text';
import { LoadingState } from '../../../shared/ui/loading-state';
import { OverviewHeading } from '../common/overview-heading';
import {
  formatCount,
  formatVnDate,
  formatVnTime,
  formatVnTimeDayMonth,
  formatVnWeekdayDate,
} from '../format';
import { heldNote, PATIENT_TEXT as TEXT } from './overview-text';

// Trang Tổng quan của BỆNH NHÂN tại `/benh-nhan`, trang mở đầu của khung Bệnh nhân (dashboard F5; PLAN 5.18, 5.20; Q17, Q18, MH12, MH13; T15 đến T20).
// Bố cục theo Figma 408:2 và mã Make `pages/patient/PatientOverview.tsx`, `AppointmentParts.tsx` (chỉnh 01/12/2026 theo yêu cầu của Trung): lời chào,
// khung vàng nhắc lịch chờ cọc, dãy bốn thẻ số, lưới thẻ lịch sắp tới. LỆCH CỐ Ý so với Make (ghi ở TRACKING): không khối "Lịch sử khám" (cần API tổng hợp
// mới, L14); hiện tối đa 3 lịch (Q17; Make 4); không đếm ngược hạn cọc (DBN-02); không nút "Hủy lịch" trên thẻ (luồng hủy ở trang chi tiết, module booking);
// không dòng "x/y lịch đang hoạt động" (web không có cấu hình giới hạn); giữ nút "Tải lại" (R12); không dòng chú thích dữ liệu demo.
// BỐN nguồn độc lập, mỗi nguồn một `useRemote`: lỗi một nguồn chỉ làm hỏng phần của nó; "Thử lại" từng phần; "Tải lại" gọi lại tất cả.
// Hạn thanh toán chỉ hiện mốc giờ, KHÔNG đếm ngược (không `setInterval`); không tự làm mới. Nút "Đặt lịch khám" dẫn vào luồng đặt lịch, nơi quy tắc khoá có sẵn chặn (5.20).

const PRIMARY_BASE =
  'inline-flex items-center justify-center gap-2 rounded-[13px] bg-brand px-5 py-2 text-[15px] font-semibold text-white hover:bg-brand-hover';
const PRIMARY_CLASS = `${PRIMARY_BASE} min-h-11`;
// Điện thoại: nút chính ở đầu trang rộng hết hàng, cao 45 px (Make `w-full sm:w-auto`; TQ-06). Mốc 640 px là `sm` của Tailwind.
const PRIMARY_FULL_ROW_CLASS = `${PRIMARY_BASE} min-h-12 w-full`;
const HEADER_ROW_QUERY = '(min-width: 640px)';
const OUTLINE_CLASS =
  'inline-flex min-h-11 flex-1 items-center justify-center rounded-[9px] border border-gray-300 bg-white px-3 text-[13px] font-semibold text-gray-700 hover:bg-gray-50';
const FILLED_CLASS =
  'inline-flex min-h-11 flex-1 items-center justify-center rounded-[9px] bg-brand px-3 text-[13px] font-semibold text-white hover:bg-brand-hover';

export function PatientOverviewPage() {
  const today = todayVn();
  const upcoming = useRemote((signal) => getUpcomingAppointments(signal), []);
  const wallet = useRemote((signal) => getWalletBalance(signal), []);
  const completed = useRemote((signal) => getCompletedCount(signal), []);
  const relatives = useRemote((signal) => getRelativeCount(signal), []);
  const reloadAll = () => {
    upcoming.retry();
    wallet.retry();
    completed.retry();
    relatives.retry();
  };
  const pending =
    upcoming.state.status === 'ready'
      ? upcoming.state.data.items.find(
          (item) =>
            item.trangThai === 'ChoThanhToan' && item.hanThanhToan !== null,
        )
      : undefined;
  // Khung nút của `OverviewHeading` chỉ rộng theo nội dung, nên ở màn hẹp hai nút đứng ngoài nó, ngay dưới lời chào
  const inOneRow = useMediaQuery(HEADER_ROW_QUERY);
  const reloadButton = (
    <button
      type="button"
      onClick={reloadAll}
      className={`inline-flex min-h-11 items-center gap-2 rounded-[13px] px-3 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100${inOneRow ? '' : ' self-start'}`}
    >
      <RefreshCw aria-hidden="true" className="size-4" />
      Tải lại
    </button>
  );
  const bookingLink = (
    <Link
      to={BOOKING_PATH}
      className={inOneRow ? PRIMARY_CLASS : PRIMARY_FULL_ROW_CLASS}
    >
      <Plus aria-hidden="true" className="size-4" />
      Đặt lịch khám
    </Link>
  );

  return (
    // Khung giữa rộng tối đa 960 px như Figma 408:2
    <div className="mx-auto flex w-full max-w-[960px] flex-col gap-[18px]">
      <OfflineBanner />
      <div className="flex flex-col gap-3">
        <OverviewHeading
          subtitle={`Hôm nay là ${formatWeekdayDate(today)}`}
          actions={
            inOneRow ? (
              <>
                {reloadButton}
                {bookingLink}
              </>
            ) : undefined
          }
        />
        {!inOneRow && (
          <>
            {bookingLink}
            {reloadButton}
          </>
        )}
      </div>

      {pending && <PendingNotice item={pending} />}

      <section aria-labelledby="patient-overview-stats">
        <h2 id="patient-overview-stats" className="sr-only">
          Số liệu
        </h2>
        <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard
            label={TEXT.statUpcoming}
            icon={CalendarDays}
            tone="cyan"
            to={PATIENT_APPOINTMENTS_PATH}
            state={upcoming.state}
            onRetry={upcoming.retry}
            value={(data) => formatCount(data.total)}
          />
          <StatCard
            label={TEXT.statCompleted}
            icon={CircleCheck}
            tone="green"
            to={PATIENT_APPOINTMENTS_PATH}
            state={completed.state}
            onRetry={completed.retry}
            value={formatCount}
          />
          <StatCard
            label={TEXT.statRelatives}
            icon={Users}
            tone="violet"
            to={PATIENT_PROFILE_PATH}
            state={relatives.state}
            onRetry={relatives.retry}
            value={formatCount}
          />
          <StatCard
            label={TEXT.statWallet}
            icon={Wallet}
            tone="amber"
            to={PATIENT_WALLET_PATH}
            state={wallet.state}
            onRetry={wallet.retry}
            value={(data) => formatVnd(data.soDuKhaDung)}
            note={(data) =>
              /^0+(\.0+)?$/.test(data.soTienDangGiu)
                ? undefined
                : heldNote(formatVnd(data.soTienDangGiu))
            }
          />
        </ul>
      </section>

      <section
        aria-labelledby="patient-overview-upcoming"
        className="flex flex-col gap-3"
      >
        <div className="flex items-center justify-between gap-3">
          <h2
            id="patient-overview-upcoming"
            className="text-[16.875px] leading-[26px] font-semibold text-text-primary"
          >
            Lịch hẹn sắp tới
          </h2>
          {/* "Xem tất cả" khi có ít nhất một lịch (mã Make `PatientOverview.tsx`) */}
          {upcoming.state.status === 'ready' &&
            upcoming.state.data.total > 0 && (
              <Link
                to={PATIENT_APPOINTMENTS_PATH}
                className="inline-flex min-h-11 items-center gap-1 text-[13px] font-medium text-brand-strong hover:underline"
              >
                Xem tất cả
                <ChevronRight aria-hidden="true" className="size-4" />
              </Link>
            )}
        </div>
        {upcoming.state.status === 'loading' && (
          <LoadingState message={LOADING_TEXT} />
        )}
        {upcoming.state.status === 'error' && (
          <ErrorState error={upcoming.state.error} onRetry={upcoming.retry} />
        )}
        {upcoming.state.status === 'ready' && (
          <UpcomingList data={upcoming.state.data} />
        )}
      </section>
    </div>
  );
}

/** Khung vàng nhắc lịch chờ thanh toán cọc gần nhất (Figma 408:169). */
function PendingNotice({ item }: { item: UpcomingAppointment }) {
  const deadline = item.hanThanhToan ?? item.thoiGian;
  return (
    <div
      role="status"
      className="flex items-start gap-4 rounded-[15px] border border-amber-200 bg-amber-50 p-4"
    >
      <span
        aria-hidden="true"
        className="flex size-9 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-600"
      >
        <Clock className="size-5" />
      </span>
      <div className="flex min-w-0 flex-col items-start gap-1.5">
        <p className="text-[15px] font-semibold text-text-primary">
          {TEXT.pendingTitle}
        </p>
        <p className="text-[15px] leading-6 break-words text-gray-700">
          {`Lịch ${doctorNameWithTitle(item.chucDanhBacSi, item.bacSi)} lúc ${formatVnTime(item.thoiGian)} ngày ${formatVnDate(item.thoiGian)} sẽ tự hủy nếu chưa thanh toán trước ${formatVnTimeDayMonth(deadline)}.`}
        </p>
        <Link
          to={bookingPaymentPath(item.maLichHen)}
          className={`${PRIMARY_CLASS} mt-3`}
        >
          {TEXT.payNow}
        </Link>
      </div>
    </div>
  );
}

type StatTone = 'cyan' | 'green' | 'violet' | 'amber';
// Lớp HẰNG (Tailwind chỉ sinh lớp viết nguyên văn trong mã)
const STAT_TONE: Record<StatTone, string> = {
  cyan: 'bg-cyan-50 text-cyan-600',
  green: 'bg-green-50 text-green-600',
  violet: 'bg-violet-50 text-violet-600',
  amber: 'bg-amber-50 text-amber-600',
};

/** Thẻ số là liên kết (Figma 408:188): biểu tượng màu, mũi tên, số đậm, nhãn. Mỗi thẻ tự hiện "đang tải" hay lỗi kèm "Thử lại" của nguồn mình. */
function StatCard<T>({
  label,
  icon: Icon,
  tone,
  to,
  state,
  onRetry,
  value,
  note,
}: {
  label: string;
  icon: LucideIcon;
  tone: StatTone;
  to: string;
  state: RemoteState<T>;
  onRetry: () => void;
  value: (data: T) => string;
  note?: (data: T) => string | undefined;
}) {
  const card =
    'flex h-full flex-col rounded-[15px] border border-gray-200 bg-white p-4';
  if (state.status === 'error')
    return (
      <li className={card} aria-label={label}>
        <p className="mb-2 text-[13px] text-gray-700">{label}</p>
        <ErrorState error={state.error} onRetry={onRetry} />
      </li>
    );
  const noteText = state.status === 'ready' ? note?.(state.data) : undefined;
  return (
    <li>
      <Link
        to={to}
        className={`${card} min-h-11 hover:border-cyan-300 hover:shadow-sm`}
      >
        <span className="flex items-center justify-between">
          <span
            aria-hidden="true"
            className={`flex size-[34px] items-center justify-center rounded-[13px] ${STAT_TONE[tone]}`}
          >
            <Icon className="size-[19px]" />
          </span>
          <ChevronRight aria-hidden="true" className="size-4 text-gray-400" />
        </span>
        {/* Thứ tự đọc "nhãn: số" (đổi chỗ hiển thị bằng `order`) */}
        <span className="mt-3 flex flex-col">
          <span className="order-2 text-[13px] text-gray-700">{label}</span>
          <span className="order-1 text-[22.5px] leading-[30px] font-bold break-all text-text-primary">
            {state.status === 'ready' ? value(state.data) : '…'}
          </span>
          {noteText && (
            <span className="order-3 mt-0.5 text-[11px] text-gray-600">
              {noteText}
            </span>
          )}
        </span>
      </Link>
    </li>
  );
}

function UpcomingList({ data }: { data: UpcomingPage }) {
  if (data.total === 0)
    return (
      <div
        role="status"
        className="flex flex-col items-start gap-1.5 rounded-[15px] border border-gray-200 bg-white p-4"
      >
        <p className="text-[15px] font-semibold text-text-primary">
          {TEXT.upcomingEmpty}
        </p>
        <p className="text-sm text-gray-600">{TEXT.upcomingEmptyHint}</p>
        <Link to={BOOKING_PATH} className={`${PRIMARY_CLASS} mt-3`}>
          Đặt lịch khám
        </Link>
      </div>
    );
  const more = data.total - data.items.length;
  return (
    <>
      <ul className="grid gap-3 lg:grid-cols-2">
        {data.items.map((item) => (
          <AppointmentCard key={item.maLichHen} item={item} />
        ))}
      </ul>
      {more > 0 && (
        <p className="text-sm text-gray-600">
          {`Còn ${formatCount(more)} lịch khác trong `}
          <Link
            to={PATIENT_APPOINTMENTS_PATH}
            className="inline-flex min-h-11 items-center font-medium text-brand-strong underline"
          >
            Lịch hẹn của tôi
          </Link>
          .
        </p>
      )}
    </>
  );
}

// Màu nhãn trạng thái (Figma StatusBadge): xanh dương "Đã xác nhận", cam "Chờ thanh toán", tím "Đã tiếp đón"
const BADGE_CLASS = new Map<string, [string, string]>([
  ['DaXacNhan', ['bg-blue-100 text-blue-700', 'bg-blue-500']],
  ['ChoThanhToan', ['bg-orange-100 text-orange-700', 'bg-orange-500']],
  ['DaTiepDon', ['bg-violet-100 text-violet-700', 'bg-violet-500']],
]);
const BADGE_FALLBACK: [string, string] = [
  'bg-gray-100 text-gray-700',
  'bg-gray-400',
];

/** Thẻ một lịch sắp tới (Figma 408:257 AppointmentCard). */
function AppointmentCard({ item }: { item: UpcomingAppointment }) {
  const [badge, dot] = BADGE_CLASS.get(item.trangThai) ?? BADGE_FALLBACK;
  const waiting = item.trangThai === 'ChoThanhToan';
  return (
    <li className="flex flex-col rounded-[15px] border border-gray-200 bg-white p-[18px]">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="flex items-center gap-2 text-[15px] font-semibold text-text-primary">
            <CalendarCheck
              aria-hidden="true"
              className="size-4 text-gray-500"
            />
            {formatVnWeekdayDate(item.thoiGian)}
          </p>
          <p className="flex items-center gap-2 text-[15px] text-gray-800">
            <Clock aria-hidden="true" className="size-4 text-gray-500" />
            {formatVnTime(item.thoiGian)}
          </p>
        </div>
        <span
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.25px] font-medium ${badge}`}
        >
          <span aria-hidden="true" className={`size-1.5 rounded-full ${dot}`} />
          {appointmentStateLabel(item.trangThai)}
        </span>
      </div>
      <div className="mt-3 flex flex-col gap-1.5 text-[13px]">
        <p className="flex items-start gap-2 break-words">
          <Stethoscope
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0 text-gray-500"
          />
          <span>
            <span className="font-medium text-text-primary">
              {doctorNameWithTitle(item.chucDanhBacSi, item.bacSi)}
            </span>
            <span className="text-gray-600">{` · ${item.chuyenKhoa}`}</span>
          </span>
        </p>
        <p className="flex items-start gap-2 break-words">
          <User
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0 text-gray-500"
          />
          <span>
            <span className="font-medium text-text-primary">
              {item.nguoiKham.hoTen}
            </span>
            <span className="text-gray-600">{` · ${item.nguoiKham.laBanThan ? TEXT.self : TEXT.relative}`}</span>
          </span>
        </p>
        <p className="flex items-start gap-2">
          <Wallet
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0 text-gray-500"
          />
          <span>
            <span className="text-gray-700">{`Giá khám ${formatVnd(item.giaSnapshot)}`}</span>
            <span className="text-gray-600">{` · Cọc yêu cầu ${formatVnd(item.tienCoc)}`}</span>
          </span>
        </p>
        {waiting && item.hanThanhToan !== null && (
          <p className="font-medium text-amber-800">
            {`Chờ thanh toán trước ${formatVnTimeDayMonth(item.hanThanhToan)}`}
          </p>
        )}
      </div>
      <p className="mt-4 border-t border-gray-100 pt-3 font-mono text-[11.25px] text-gray-600">
        {item.maLichHen}
      </p>
      <div className="mt-3 flex gap-2">
        {waiting && (
          <Link
            to={bookingPaymentPath(item.maLichHen)}
            className={FILLED_CLASS}
          >
            {TEXT.payNow}
          </Link>
        )}
        <Link
          to={patientAppointmentDetailPath(item.maLichHen)}
          className={OUTLINE_CLASS}
          aria-label={`${TEXT.detail} lịch ${item.maLichHen}`}
        >
          {TEXT.detail}
        </Link>
      </div>
    </li>
  );
}

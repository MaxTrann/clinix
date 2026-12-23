import {
  ChevronRight,
  CircleCheck,
  Clock,
  Plus,
  RefreshCw,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { useState } from 'react';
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
} from '../../../shared/routes/booking-paths';
import { PATIENT_WALLET_PATH } from '../../../shared/routes/wallet-paths';
import { formatWeekdayDate, todayVn } from '../../../shared/schedule/week';
import { pageFailureOf } from '../../../shared/ui/error-variant';
import { ErrorState } from '../../../shared/ui/error-state';
import { OfflineBanner } from '../../../shared/ui/offline-banner';
import { PageLoadError } from '../../../shared/ui/page-load-error';
import {
  getCompletedCount,
  getRelativeCount,
  getUpcomingAppointments,
  getUrgentPayment,
  getWalletBalance,
  type UpcomingAppointment,
  type UpcomingPage,
} from '../api/patient-overview-api';
import { LOADING_TEXT } from '../common/loading-text';
import { LoadingState } from '../../../shared/ui/loading-state';
import { OverviewHeading } from '../common/overview-heading';
import {
  formatCount,
  formatVnDate,
  formatVnTime,
  formatVnTimeDayMonth,
} from '../format';
import { AppointmentBody } from './appointment-body';
import { CollapsibleAppointment } from './collapsible-appointment';
import {
  heldNote,
  PATIENT_TEXT as TEXT,
  relativeCountText,
  visitCountText,
} from './overview-text';

// Trang Tổng quan của BỆNH NHÂN tại `/benh-nhan`, trang mở đầu của khung Bệnh nhân (dashboard F5; PLAN 5.18, 5.20; Q17, Q18, MH12, MH13; T15 đến T20).
// Làm lại theo việc cần làm (chốt 16/12/2026): lời chào, khung vàng nhắc lịch chờ cọc, "Lịch khám gần nhất" (thẻ lớn, luôn mở), "Lịch khác" và
// "Lối tắt" (ví, hồ sơ người khám, lịch sử khám); bỏ dãy bốn thẻ số. "Lịch khác" 18/12/2026 (góp ý của Trung, Đại đồng ý, đảo "dạng dòng" của 16/12): mỗi lịch là
// một dòng thu gọn có chip trạng thái, bấm mở ra thân giống thẻ gần nhất (`collapsible-appointment.tsx`, `appointment-body.tsx`), mở được nhiều dòng cùng lúc,
// trạng thái mở ở state của trang. Không đếm ngược hạn cọc (DBN-02); không nút "Hủy lịch" trên thẻ (luồng hủy ở
// trang chi tiết, module booking). Khung nhắc cọc lấy từ nguồn lọc RIÊNG nên thấy cả lịch giữ chỗ đứng sau ba lịch đầu.
// NĂM nguồn độc lập, mỗi nguồn một `useRemote`: lỗi một nguồn chỉ làm hỏng phần của nó; "Thử lại" từng phần; "Tải lại" gọi lại tất cả; MỌI nguồn
// lỗi hệ thống hay mất mạng thì một màn lỗi lớn. Hạn thanh toán chỉ hiện mốc giờ (không `setInterval`); không tự làm mới. Nút "Đặt lịch khám" dẫn vào
// luồng đặt lịch, nơi quy tắc khoá có sẵn chặn (5.20).

const PRIMARY_BASE =
  'inline-flex items-center justify-center gap-2 rounded-[13px] bg-brand px-5 py-2 text-[15px] font-semibold text-white hover:bg-brand-hover';
const PRIMARY_CLASS = `${PRIMARY_BASE} min-h-11`;
// Điện thoại: nút chính ở đầu trang rộng hết hàng, cao 45 px (Make `w-full sm:w-auto`; TQ-06). Mốc 640 px là `sm` của Tailwind.
const PRIMARY_FULL_ROW_CLASS = `${PRIMARY_BASE} min-h-12 w-full`;
const HEADER_ROW_QUERY = '(min-width: 640px)';

export function PatientOverviewPage() {
  const today = todayVn();
  const upcoming = useRemote(
    (signal) => getUpcomingAppointments(today, signal),
    [today],
  );
  const pending = useRemote((signal) => getUrgentPayment(signal), []);
  const wallet = useRemote((signal) => getWalletBalance(signal), []);
  const completed = useRemote((signal) => getCompletedCount(signal), []);
  const relatives = useRemote((signal) => getRelativeCount(signal), []);
  const sources = [upcoming, pending, wallet, completed, relatives];
  const reloadAll = () => {
    for (const source of sources) source.retry();
  };
  const failure = pageFailureOf(sources.map((source) => source.state));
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

      {failure ? (
        <PageLoadError error={failure.error} onRetry={reloadAll} />
      ) : (
        <>
          <PendingSection state={pending.state} onRetry={pending.retry} />
          <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,300px)]">
            <Appointments state={upcoming.state} onRetry={upcoming.retry} />
            <section
              aria-labelledby="patient-overview-shortcuts"
              className="flex min-w-0 flex-col gap-3"
            >
              <h2
                id="patient-overview-shortcuts"
                className={SECTION_TITLE_CLASS}
              >
                {TEXT.shortcutsTitle}
              </h2>
              <ul className="divide-y divide-gray-100 overflow-hidden rounded-[15px] border border-gray-200 bg-white">
                <Shortcut
                  label={TEXT.shortcutWallet}
                  icon={Wallet}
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
                <Shortcut
                  label={TEXT.shortcutProfiles}
                  icon={Users}
                  to={PATIENT_PROFILE_PATH}
                  state={relatives.state}
                  onRetry={relatives.retry}
                  value={(count) => relativeCountText(formatCount(count))}
                />
                <Shortcut
                  label={TEXT.shortcutHistory}
                  icon={CircleCheck}
                  to={PATIENT_APPOINTMENTS_PATH}
                  state={completed.state}
                  onRetry={completed.retry}
                  value={(count) => visitCountText(formatCount(count))}
                />
              </ul>
            </section>
          </div>
        </>
      )}
    </div>
  );
}

/** Khung nhắc cọc. Nguồn lỗi thì nói rõ là chưa kiểm tra được (im lặng thì người dùng tưởng không có lịch nào chờ cọc). */
function PendingSection({
  state,
  onRetry,
}: {
  state: RemoteState<UpcomingAppointment | null>;
  onRetry: () => void;
}) {
  if (state.status === 'error')
    return (
      <div>
        <p className="text-sm text-gray-700">{TEXT.pendingUnknown}</p>
        <ErrorState error={state.error} onRetry={onRetry} />
      </div>
    );
  if (state.status !== 'ready' || state.data === null) return null;
  return <PendingNotice item={state.data} />;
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

const SECTION_TITLE_CLASS =
  'text-[16.875px] leading-[26px] font-semibold text-text-primary';

/**
 * Lịch khám gần nhất (thẻ lớn, luôn mở) và các lịch còn lại (dòng thu gọn bấm mở). "Xem tất cả (N)" đứng ở khối "Lịch khác", không có khối đó thì ở khối
 * trên. Dòng nào đang mở là state của trang (mã lịch hẹn), mặc định đều thu gọn, mở được nhiều dòng cùng lúc; không lên URL.
 */
function Appointments({
  state,
  onRetry,
}: {
  state: RemoteState<UpcomingPage>;
  onRetry: () => void;
}) {
  const [openCodes, setOpenCodes] = useState<ReadonlySet<string>>(new Set());
  const toggle = (maLichHen: string) =>
    setOpenCodes((current) => {
      const updated = new Set(current);
      if (!updated.delete(maLichHen)) updated.add(maLichHen);
      return updated;
    });
  const data = state.status === 'ready' ? state.data : undefined;
  const [next, ...others] = data?.items ?? [];
  const seeAll =
    data && data.total > 0 ? (
      <Link
        to={PATIENT_APPOINTMENTS_PATH}
        className="inline-flex min-h-11 shrink-0 items-center text-[13px] font-medium text-brand-strong hover:underline"
      >
        {`Xem tất cả (${formatCount(data.total)})`}
      </Link>
    ) : null;
  return (
    <div className="flex min-w-0 flex-col gap-[18px]">
      <section
        aria-labelledby="patient-overview-next"
        className="flex flex-col gap-3"
      >
        <div className="flex items-center justify-between gap-3">
          <h2 id="patient-overview-next" className={SECTION_TITLE_CLASS}>
            {TEXT.nextTitle}
          </h2>
          {others.length === 0 && seeAll}
        </div>
        {state.status === 'loading' && <LoadingState message={LOADING_TEXT} />}
        {state.status === 'error' && (
          <ErrorState error={state.error} onRetry={onRetry} />
        )}
        {data &&
          (next ? (
            <ul>
              <AppointmentCard item={next} />
            </ul>
          ) : (
            <UpcomingEmpty />
          ))}
      </section>
      {others.length > 0 && (
        <section
          aria-labelledby="patient-overview-others"
          className="flex flex-col gap-2"
        >
          <div className="flex items-center justify-between gap-3">
            <h2
              id="patient-overview-others"
              className="text-[15px] font-semibold text-text-primary"
            >
              {TEXT.othersTitle}
            </h2>
            {seeAll}
          </div>
          <ul className="divide-y divide-gray-100 rounded-[15px] border border-gray-200 bg-white">
            {others.map((item) => (
              <CollapsibleAppointment
                key={item.maLichHen}
                item={item}
                open={openCodes.has(item.maLichHen)}
                onToggle={() => toggle(item.maLichHen)}
              />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function UpcomingEmpty() {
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
}

/** Một lối tắt: biểu tượng, tên, con số (và dòng phụ), mũi tên. Nguồn của nó lỗi thì dòng này báo lỗi, các dòng khác vẫn dùng được. */
function Shortcut<T>({
  to,
  icon: Icon,
  label,
  state,
  onRetry,
  value,
  note,
}: {
  to: string;
  icon: LucideIcon;
  label: string;
  state: RemoteState<T>;
  onRetry: () => void;
  value: (data: T) => string;
  note?: (data: T) => string | undefined;
}) {
  if (state.status === 'error')
    return (
      <li className="px-4 py-3">
        <p className="text-[13px] text-gray-700">{label}</p>
        <ErrorState error={state.error} onRetry={onRetry} />
      </li>
    );
  const noteText = state.status === 'ready' ? note?.(state.data) : undefined;
  return (
    <li>
      <Link
        to={to}
        className="flex min-h-14 items-center gap-3 px-4 py-3 hover:bg-gray-50"
      >
        <Icon
          aria-hidden="true"
          className="size-4 shrink-0 text-brand-strong"
        />
        <span className="shrink-0 text-[13px] text-gray-700">{label}</span>
        <span className="flex min-w-0 flex-1 flex-col items-end text-right">
          <span className="text-[13px] font-semibold break-words text-text-primary">
            {state.status === 'ready' ? value(state.data) : '…'}
          </span>
          {noteText && (
            <span className="text-[11px] break-words text-gray-600">
              {noteText}
            </span>
          )}
        </span>
        <ChevronRight
          aria-hidden="true"
          className="size-4 shrink-0 text-gray-400"
        />
      </Link>
    </li>
  );
}

/** Thẻ một lịch sắp tới (Figma 408:257 AppointmentCard): luôn mở, thân dùng chung với phần mở của dòng "Lịch khác". */
function AppointmentCard({ item }: { item: UpcomingAppointment }) {
  return (
    <li className="rounded-[15px] border border-gray-200 bg-white p-[18px]">
      <AppointmentBody item={item} withStatus />
    </li>
  );
}

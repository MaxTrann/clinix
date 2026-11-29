import { CalendarPlus, RefreshCw } from 'lucide-react';
import { Link } from 'react-router';
import { useRemote } from '../../../shared/hooks/use-remote';
import { formatVnd } from '../../../shared/money/format-vnd';
import {
  BOOKING_PATH,
  PATIENT_APPOINTMENTS_PATH,
  patientAppointmentDetailPath,
} from '../../../shared/routes/booking-paths';
import { PATIENT_WALLET_PATH } from '../../../shared/routes/wallet-paths';
import { formatWeekdayDate, todayVn } from '../../../shared/schedule/week';
import { OfflineBanner } from '../../../shared/ui/offline-banner';
import {
  getUpcomingAppointments,
  getWalletBalance,
  UPCOMING_LIMIT,
  type UpcomingPage,
  type WalletBalance,
} from '../api/patient-overview-api';
import { appointmentStateLabel } from '../common/labels';
import { RemoteBlock } from '../common/remote-block';
import { formatCount, formatVnDateTime, formatVnTimeDayMonth } from '../format';
import { PATIENT_TEXT as TEXT } from './overview-text';

// Trang Tổng quan của BỆNH NHÂN tại `/benh-nhan`, trang mở đầu của khung Bệnh nhân (dashboard F5; PLAN 5.18, 5.20; Q17, Q18, MH12, MH13; T15 đến T20).
// HAI nguồn độc lập, mỗi nguồn một `useRemote` và một khối: lỗi ví không làm mất danh sách lịch và ngược lại; "Thử lại" từng khối; "Tải lại" gọi lại cả hai.
// Hạn thanh toán chỉ hiện mốc giờ, KHÔNG đếm ngược (không `setInterval`); không tự làm mới. Khoá quyền tự đặt lịch (vắng mặt vượt ngưỡng) không kiểm ở đây:
// nút "Đặt lịch khám" dẫn vào luồng đặt lịch, nơi quy tắc khoá có sẵn chặn (5.20).

const LINK_CLASS =
  'inline-flex min-h-11 items-center text-sm font-medium text-brand-strong hover:underline';
const PRIMARY_CLASS =
  'inline-flex min-h-11 items-center gap-2 rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover';
const CARD_CLASS = 'rounded-2xl border border-gray-100 bg-white p-4';

export function PatientOverviewPage() {
  const today = todayVn();
  const upcoming = useRemote((signal) => getUpcomingAppointments(signal), []);
  const wallet = useRemote((signal) => getWalletBalance(signal), []);
  const reloadAll = () => {
    upcoming.retry();
    wallet.retry();
  };

  return (
    <div className="flex flex-col gap-4">
      <OfflineBanner />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-text-primary">Tổng quan</h1>
          <p className="text-sm text-gray-500">{`Hôm nay, ${formatWeekdayDate(today)}`}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={reloadAll}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-text-primary hover:bg-gray-50"
          >
            <RefreshCw aria-hidden="true" className="size-4" />
            Tải lại
          </button>
          <Link to={BOOKING_PATH} className={PRIMARY_CLASS}>
            <CalendarPlus aria-hidden="true" className="size-4" />
            Đặt lịch khám
          </Link>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <RemoteBlock
          id="patient-overview-upcoming"
          title="Lịch hẹn sắp tới"
          state={upcoming.state}
          onRetry={upcoming.retry}
        >
          {(data) => <UpcomingBlock data={data} />}
        </RemoteBlock>
        <RemoteBlock
          id="patient-overview-wallet"
          title="Ví của tôi"
          state={wallet.state}
          onRetry={wallet.retry}
        >
          {(data) => <WalletBlock wallet={data} />}
        </RemoteBlock>
      </div>
    </div>
  );
}

function UpcomingBlock({ data }: { data: UpcomingPage }) {
  if (data.total === 0)
    return (
      <div className={`${CARD_CLASS} flex flex-col items-start gap-3`}>
        <p role="status" className="text-sm text-gray-600">
          {TEXT.upcomingEmpty}
        </p>
        <Link to={BOOKING_PATH} className={PRIMARY_CLASS}>
          Đặt lịch khám
        </Link>
      </div>
    );
  return (
    <div className={`${CARD_CLASS} flex flex-col gap-3`}>
      <p className="text-sm text-text-primary">
        <span className="font-bold">{formatCount(data.total)}</span> lịch sắp
        tới
      </p>
      <ul className="flex flex-col gap-2">
        {data.items.map((item) => (
          <li key={item.maLichHen}>
            <Link
              to={patientAppointmentDetailPath(item.maLichHen)}
              className="flex min-h-11 flex-col gap-0.5 rounded-xl bg-gray-50 px-3 py-2 text-sm hover:bg-gray-100"
            >
              <span className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-text-primary">
                  {formatVnDateTime(item.thoiGian)}
                </span>
                <span className="font-medium text-brand-strong">
                  {appointmentStateLabel(item.trangThai)}
                </span>
              </span>
              <span className="break-words text-gray-600">
                {`Bác sĩ ${item.bacSi} · ${item.chuyenKhoa}`}
              </span>
              <span className="break-words text-gray-600">
                {`Người khám: ${item.nguoiKham.laBanThan ? TEXT.self : item.nguoiKham.hoTen}`}
              </span>
              {item.trangThai === 'ChoThanhToan' &&
                item.hanThanhToan !== null && (
                  <span className="font-medium text-warning">
                    {`Chờ thanh toán trước ${formatVnTimeDayMonth(item.hanThanhToan)}`}
                  </span>
                )}
            </Link>
          </li>
        ))}
      </ul>
      {data.total > UPCOMING_LIMIT && (
        <Link to={PATIENT_APPOINTMENTS_PATH} className={LINK_CLASS}>
          Xem tất cả
        </Link>
      )}
    </div>
  );
}

function WalletBlock({ wallet }: { wallet: WalletBalance }) {
  return (
    <div className={`${CARD_CLASS} flex flex-col gap-3`}>
      <dl className="flex flex-col gap-2 text-sm">
        <div>
          <dt className="text-gray-500">{TEXT.available}</dt>
          <dd className="text-xl font-bold text-text-primary">
            {formatVnd(wallet.soDuKhaDung)}
          </dd>
        </div>
        <div>
          <dt className="text-gray-500">{TEXT.held}</dt>
          <dd className="font-semibold text-text-primary">
            {formatVnd(wallet.soTienDangGiu)}
          </dd>
        </div>
      </dl>
      <Link to={PATIENT_WALLET_PATH} className={LINK_CLASS}>
        Mở ví
      </Link>
    </div>
  );
}

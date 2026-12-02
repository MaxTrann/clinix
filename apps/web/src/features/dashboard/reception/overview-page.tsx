import {
  CalendarCheck,
  ChevronRight,
  CircleAlert,
  CircleCheck,
  ClipboardList,
  Clock,
  RefreshCw,
  Repeat,
  Search,
  Stethoscope,
  UserCheck,
} from 'lucide-react';
import { Link } from 'react-router';
import { type RemoteState, useRemote } from '../../../shared/hooks/use-remote';
import {
  RECEPTION_APPOINTMENTS_PATH,
  RECEPTION_RESCHEDULE_REQUESTS_PATH,
  receptionAppointmentDetailPath,
} from '../../../shared/routes/booking-paths';
import { formatWeekdayDate } from '../../../shared/schedule/week';
import { ErrorState } from '../../../shared/ui/error-state';
import { LoadingState } from '../../../shared/ui/loading-state';
import { OfflineBanner } from '../../../shared/ui/offline-banner';
import {
  getReceptionDashboard,
  getReceptionToday,
  type ReceptionDashboard,
  type ReceptionToday,
} from '../api/reception-overview-api';
import { CARD_ACTION_CLASS } from '../common/card-action';
import { LOADING_TEXT } from '../common/loading-text';
import { MetricCard } from '../common/metric-card';
import { OverviewHeading } from '../common/overview-heading';
import { RECEPTION_SCHEDULE_PATH } from '../common/overview-paths';
import { RemoteBlock } from '../common/remote-block';
import { StatusBadge } from '../common/status-badge';
import { formatCount, formatVnTime } from '../format';

// Trang Tổng quan của LỄ TÂN tại `/le-tan`, trang mở đầu của khung Lễ tân (dashboard F3; PLAN 5.16, 5.20; Q12, Q13, Q15, Q18; T20).
// Bố cục theo Figma 477:2 và mã Make `ReceptionistDashboard` (chỉnh 01/12/2026, Trung chọn "bố cục + dữ liệu API sẵn"): bốn thẻ số, bảng "Lịch hẹn hôm nay",
// cột phải "Việc cần xử lý" và "Thao tác nhanh". HAI nguồn: số từ `GET /reception/dashboard` (ngày, chi nhánh, mọi số là của MÁY CHỦ, W1) và bảng từ
// `GET /reception/appointments` theo đúng `ngay` máy chủ trả (gọi sau khi có ngày). Không tự làm mới, không `setInterval`: người dùng bấm "Tải lại".
// LỆCH CỐ Ý so với Make: thêm mục "yêu cầu đổi lịch đang chờ" ở "Việc cần xử lý" (PLAN 5.16); số "Vắng mặt" chỉ hiện ở mục "Việc cần xử lý" khi khác 0.

export const RECEPTION_EMPTY_TEXT = 'Hôm nay chưa có lịch hẹn.';
export const RECEPTION_NOTE_TEXT =
  'Chưa gồm lịch chờ thanh toán và lịch đã hủy';

export function ReceptionOverviewPage() {
  // `useRemote` huỷ yêu cầu cũ khi bấm "Tải lại" liên tiếp: phản hồi cũ về muộn không đè số mới (W6)
  const dashboard = useRemote((signal) => getReceptionDashboard(signal), []);
  const state = dashboard.state;
  const ngay = state.status === 'ready' ? state.data.ngay : null;
  const today = useRemote(
    (signal) =>
      ngay === null
        ? new Promise<ReceptionToday>(() => {})
        : getReceptionToday(ngay, signal),
    [ngay],
  );
  const reloadAll = () => {
    dashboard.retry();
    today.retry();
  };

  return (
    <div className="flex flex-col gap-5">
      <OfflineBanner />
      <OverviewHeading
        subtitle={
          state.status === 'ready'
            ? `${formatWeekdayDate(state.data.ngay)} — ${state.data.chiNhanh.ten}`
            : null
        }
        actions={
          <button
            type="button"
            onClick={reloadAll}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100"
          >
            <RefreshCw aria-hidden="true" className="size-4" />
            Tải lại
          </button>
        }
      />

      <RemoteBlock
        id="reception-overview-stats"
        title="Số liệu hôm nay"
        hideTitle
        state={state}
        onRetry={dashboard.retry}
      >
        {(data) => <Stats data={data} />}
      </RemoteBlock>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,300px)]">
        <TodayTable
          // Chưa có ngày của máy chủ: bảng theo trạng thái của nguồn số (đang tải hay lỗi, "Thử lại" gọi lại nguồn số)
          state={
            ngay !== null
              ? today.state
              : state.status === 'error'
                ? state
                : { status: 'loading' }
          }
          onRetry={ngay === null ? dashboard.retry : today.retry}
        />
        <div className="flex min-w-0 flex-col gap-5">
          <RemoteBlock
            id="reception-overview-tasks"
            title="Việc cần xử lý"
            variant="card"
            state={state}
            onRetry={dashboard.retry}
          >
            {(data) => <Tasks data={data} />}
          </RemoteBlock>
          <section
            aria-labelledby="reception-overview-quick"
            className="flex flex-col gap-2 rounded-[15px] border border-gray-100 bg-white p-[15px] shadow-sm"
          >
            <h2
              id="reception-overview-quick"
              className="mb-1 text-[13.125px] font-semibold text-text-primary"
            >
              Thao tác nhanh
            </h2>
            <Link
              to={RECEPTION_APPOINTMENTS_PATH}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-hover"
            >
              <Search aria-hidden="true" className="size-4" />
              Quản lý lịch hẹn
            </Link>
            <Link
              to={RECEPTION_SCHEDULE_PATH}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              <Stethoscope aria-hidden="true" className="size-4" />
              Lịch làm việc bác sĩ
            </Link>
          </section>
        </div>
      </div>
    </div>
  );
}

function Stats({ data }: { data: ReceptionDashboard }) {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <MetricCard
        label="Lịch khám hôm nay"
        value={formatCount(data.lichKham)}
        icon={CalendarCheck}
        tone="cyan"
        note={RECEPTION_NOTE_TEXT}
        emphasis
      />
      <MetricCard
        label="Chờ tiếp đón"
        value={formatCount(data.choTiepDon)}
        icon={UserCheck}
        tone="orange"
        emphasis
      />
      <MetricCard
        label="Chờ khám"
        value={formatCount(data.daTiepDon)}
        icon={Clock}
        tone="indigo"
        emphasis
      />
      <MetricCard
        label="Đã hoàn thành"
        value={formatCount(data.hoanThanh)}
        icon={CircleCheck}
        tone="emerald"
        emphasis
      />
    </ul>
  );
}

/** Bảng "Lịch hẹn hôm nay" (Figma 477:2): Giờ, Bệnh nhân (kèm SĐT người đặt), Bác sĩ / Chuyên khoa, Trạng thái, "Chi tiết". */
function TodayTable({
  state,
  onRetry,
}: {
  state: RemoteState<ReceptionToday>;
  onRetry: () => void;
}) {
  const data = state.status === 'ready' ? state.data : null;
  return (
    <section
      aria-labelledby="reception-overview-today"
      className="flex min-w-0 flex-col overflow-hidden rounded-[15px] border border-gray-100 bg-white shadow-sm"
    >
      <div className="flex min-h-[48px] items-center justify-between gap-3 border-b border-gray-100 px-[15px]">
        <h2
          id="reception-overview-today"
          className="flex items-center gap-2 text-[13.125px] font-semibold text-text-primary"
        >
          <ClipboardList aria-hidden="true" className="size-4 text-brand" />
          Lịch hẹn hôm nay
        </h2>
        <Link
          to={RECEPTION_APPOINTMENTS_PATH}
          className={`${CARD_ACTION_CLASS} gap-1`}
        >
          Xem tất cả
          <ChevronRight aria-hidden="true" className="size-3.5" />
        </Link>
      </div>
      {state.status === 'error' && (
        <div className="p-[15px]">
          <ErrorState error={state.error} onRetry={onRetry} />
        </div>
      )}
      {state.status === 'loading' && (
        <div className="p-[15px]">
          <LoadingState message={LOADING_TEXT} />
        </div>
      )}
      {data !== null && data.items.length === 0 && (
        <div className="flex flex-col items-center gap-3 py-12">
          <CalendarCheck aria-hidden="true" className="size-10 text-gray-300" />
          <p role="status" className="text-sm text-gray-500">
            {RECEPTION_EMPTY_TEXT}
          </p>
        </div>
      )}
      {data !== null && data.items.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 text-left text-xs font-semibold text-gray-500">
                <th scope="col" className="py-2.5 pr-4 pl-[15px]">
                  Giờ
                </th>
                <th scope="col" className="px-4 py-2.5">
                  Bệnh nhân
                </th>
                <th scope="col" className="px-4 py-2.5">
                  Bác sĩ / Chuyên khoa
                </th>
                <th scope="col" className="px-4 py-2.5">
                  Trạng thái
                </th>
                <th scope="col" className="py-2.5 pr-[15px] pl-4">
                  <span className="sr-only">Thao tác</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {data.items.map((item) => (
                <tr key={item.maLichHen}>
                  <td className="py-3 pr-4 pl-[15px] font-semibold text-text-primary tabular-nums">
                    {formatVnTime(item.thoiGian)}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-text-primary">
                      {item.nguoiKham}
                    </p>
                    <p className="text-xs text-gray-500">{item.soDienThoai}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="text-gray-800">{item.bacSi}</p>
                    <p className="text-xs text-gray-500">{item.chuyenKhoa}</p>
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge state={item.trangThai} />
                  </td>
                  <td className="py-3 pr-[15px] pl-4 text-right">
                    <Link
                      to={receptionAppointmentDetailPath(item.maLichHen)}
                      className={CARD_ACTION_CLASS}
                      aria-label={`Chi tiết lịch ${formatVnTime(item.thoiGian)} của ${item.nguoiKham}`}
                    >
                      Chi tiết
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {data.total > data.items.length && (
            <p className="border-t border-gray-100 px-[15px] py-2 text-xs text-gray-500">
              {`Đang hiện ${formatCount(data.items.length)} trên ${formatCount(data.total)} lịch; xem đủ ở Quản lý lịch hẹn.`}
            </p>
          )}
        </div>
      )}
    </section>
  );
}

/** "Việc cần xử lý" (Figma 477:2): mỗi mục là liên kết; mục bằng 0 không hiện. Số yêu cầu đổi lịch là của PLAN 5.16. */
function Tasks({ data }: { data: ReceptionDashboard }) {
  const items = [
    {
      key: 'checkin',
      count: data.choTiepDon,
      title: `${formatCount(data.choTiepDon)} lịch chờ tiếp đón`,
      hint: 'Bấm để xử lý check-in',
      to: RECEPTION_APPOINTMENTS_PATH,
      icon: UserCheck,
      tone: 'bg-amber-50 text-amber-800',
    },
    {
      key: 'waiting',
      count: data.daTiepDon,
      title: `${formatCount(data.daTiepDon)} lịch đang chờ khám`,
      hint: 'Bệnh nhân đã check-in',
      to: RECEPTION_APPOINTMENTS_PATH,
      icon: Clock,
      tone: 'bg-violet-50 text-violet-800',
    },
    {
      key: 'reschedule',
      count: data.yeuCauDoiLichChoDuyet,
      title: `${formatCount(data.yeuCauDoiLichChoDuyet)} yêu cầu đổi lịch đang chờ`,
      hint: 'Xem và duyệt yêu cầu',
      to: RECEPTION_RESCHEDULE_REQUESTS_PATH,
      icon: Repeat,
      tone: 'bg-cyan-50 text-cyan-800',
    },
    {
      key: 'noshow',
      count: data.vangMat,
      title: `${formatCount(data.vangMat)} lịch vắng mặt hôm nay`,
      hint: 'Đã ghi nhận vắng mặt',
      to: RECEPTION_APPOINTMENTS_PATH,
      icon: CircleAlert,
      tone: 'bg-red-50 text-red-800',
    },
  ].filter((item) => item.count > 0);
  if (items.length === 0)
    return (
      <p role="status" className="py-2 text-center text-sm text-gray-500">
        Không có việc cần xử lý.
      </p>
    );
  return (
    <ul className="flex flex-col gap-2">
      {items.map(({ key, title, hint, to, icon: Icon, tone }) => (
        <li key={key}>
          <Link
            to={to}
            className={`flex min-h-11 items-center gap-3 rounded-xl px-3 py-2 hover:opacity-90 ${tone}`}
          >
            <Icon aria-hidden="true" className="size-4 shrink-0" />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-xs font-semibold">{title}</span>
              <span className="text-xs opacity-80">{hint}</span>
            </span>
            <ChevronRight aria-hidden="true" className="size-4 opacity-60" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

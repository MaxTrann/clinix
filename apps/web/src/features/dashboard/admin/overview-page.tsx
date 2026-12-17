import {
  Banknote,
  CalendarCheck,
  CircleArrowUp,
  CircleCheck,
  CircleX,
  UserX,
  Wallet,
} from 'lucide-react';
import { useSearchParams } from 'react-router';
import { ApiError } from '../../../shared/api/errors';
import { useRemote } from '../../../shared/hooks/use-remote';
import { formatVnd } from '../../../shared/money/format-vnd';
import { formatDate, todayVn } from '../../../shared/schedule/week';
import { retryFailed } from '../../../shared/ui/error-variant';
import { MainLoadError } from '../../../shared/ui/page-load-error';
import { LoadingState } from '../../../shared/ui/loading-state';
import { OfflineBanner } from '../../../shared/ui/offline-banner';
import { AdminForbiddenPage, useAdminScope } from '../../admin';
import { SlotUsageChart } from '../chart/slot-usage-chart';
import { TrendChart } from '../chart/trend-chart';
import {
  appointmentTotal,
  getAdminDashboard,
  listBranchOptions,
  type AdminDashboard,
  type Ratio,
} from '../api/dashboard-api';
import { formatCount, formatLongDate, formatPercent } from '../format';
import {
  CHART_WINDOW_DAYS,
  dayCount,
  defaultRange,
  filterFromSearch,
  filterToSearch,
  lastDays,
  SHORT_RANGE_DAYS,
  type DashboardFilter,
} from './filter';
import { FilterBar } from './filter-bar';
import { MetricCard } from '../common/metric-card';
import { LOADING_TEXT } from '../common/loading-text';
import { PendingList } from './pending-list';
import { TopServicesCard } from './top-services-card';
import { VisitResultCard } from './visit-result-card';

// Trang Tổng quan của Quản trị viên tại `/admin` (dashboard F1; Figma `507:2` Toàn hệ thống, `587:2` Chi nhánh; PLAN dashboard 5.11).
// Khung trang bám Figma và mã Make `AdminDashboard` (rà lại 02/12/2026); NỘI DUNG theo PLAN: không so sánh kỳ trước, không danh sách chờ, không ô lọc dịch vụ.
// Đại chốt 16/12/2026 (Trung đồng ý theo lời Đại), khác Figma: mở trang là "Hôm nay"; bảy thẻ số (bốn thẻ lịch theo ngày khám, ba thẻ tiền); biểu đồ tròn là
// "Tình trạng lịch hẹn"; khoảng chọn dưới 7 ngày thì hai biểu đồ theo ngày vẽ 30 ngày gần nhất.
// Số là của máy chủ (T5), trang chỉ định dạng; riêng "Lịch hẹn" là tổng hai số đếm (`appointmentTotal`).
// URL là nguồn duy nhất của bộ lọc (T11); `useRemote` huỷ yêu cầu cũ khi bộ lọc đổi nên phản hồi cũ về sau không đè kết quả mới (DWB-08).

export const BRANCH_NOT_FOUND_TEXT = 'Không tìm thấy chi nhánh.';
export const CHART_WINDOW_FAILED_TEXT =
  'Chưa tải được biểu đồ 30 ngày gần nhất; biểu đồ đang vẽ theo khoảng đã chọn.';

/** Dòng phụ của thẻ vắng mặt: tỷ lệ kèm tử, mẫu; mẫu số 0 thì "Chưa đủ dữ liệu" (PLAN 5.8). */
function noShowNote(ratio: Ratio): string {
  return ratio.mauSo === 0
    ? 'Chưa đủ dữ liệu'
    : `Tỷ lệ ${formatPercent(ratio.phanTram)} (${formatCount(ratio.tuSo)}/${formatCount(ratio.mauSo)} lịch đã có kết quả)`;
}

/** Hai biểu đồ theo ngày lấy số ở đâu khi khoảng chọn ngắn. `none`: khoảng đủ dài, dùng số của trang. */
type ChartWindow =
  | { status: 'none' }
  | { status: 'loading' }
  | { status: 'error'; retry: () => void }
  | { status: 'ready'; data: AdminDashboard; label: string };

export function AdminOverviewPage() {
  const scope = useAdminScope();
  const isSystemAdmin = scope.phamVi === 'ToanHeThong';
  const [searchParams, setSearchParams] = useSearchParams();
  const filter = filterFromSearch(searchParams, isSystemAdmin);
  const today = todayVn();
  const range =
    filter.tuNgay !== null && filter.denNgay !== null
      ? { tuNgay: filter.tuNgay, denNgay: filter.denNgay }
      : defaultRange(today);

  // Trang luôn gửi đủ hai ngày: mặc định của trang là hôm nay, còn API không nhận ngày nào thì trả 30 ngày
  const dashboard = useRemote(
    (signal) => getAdminDashboard({ ...filter, ...range }, signal),
    [range.tuNgay, range.denNgay, filter.chiNhanhId],
  );
  // Khoảng dưới 7 ngày thì đường và cột theo ngày quá ít điểm: gọi thêm CÙNG endpoint cho 30 ngày kết thúc ở `denNgay`, chỉ để vẽ hai biểu đồ đó.
  // Thẻ số, biểu đồ tròn và dịch vụ vẫn theo khoảng đã chọn. Lần gọi này tách riêng nên lỗi của nó không làm hỏng phần còn lại
  const shortRange = dayCount(range.tuNgay, range.denNgay) < SHORT_RANGE_DAYS;
  const windowRange = lastDays(range.denNgay, CHART_WINDOW_DAYS);
  const chartData = useRemote(
    (signal) =>
      shortRange
        ? getAdminDashboard({ ...filter, ...windowRange }, signal)
        : Promise.resolve(null),
    [shortRange ? 1 : 0, windowRange.denNgay, filter.chiNhanhId],
  );
  // Quản trị viên Chi nhánh không chọn chi nhánh nên không gọi danh sách; lỗi danh sách chỉ làm ô lọc còn "Tất cả chi nhánh"
  const branches = useRemote(
    (signal) =>
      isSystemAdmin ? listBranchOptions(signal) : Promise.resolve([]),
    [isSystemAdmin ? 'ToanHeThong' : 'ChiNhanh'],
  );

  const update = (next: DashboardFilter) =>
    setSearchParams(filterToSearch(next));
  const reload = () => {
    dashboard.retry();
    chartData.retry();
    // Danh sách chi nhánh của ô lọc đã lỗi thì tải lại cùng
    retryFailed(branches);
  };

  const windowLabel = `${CHART_WINDOW_DAYS} ngày gần nhất${
    range.denNgay === today ? '' : ` tính đến ${formatDate(range.denNgay)}`
  }`;
  const chartWindow: ChartWindow = !shortRange
    ? { status: 'none' }
    : chartData.state.status === 'error'
      ? { status: 'error', retry: chartData.retry }
      : chartData.state.status === 'ready' && chartData.state.data !== null
        ? { status: 'ready', data: chartData.state.data, label: windowLabel }
        : { status: 'loading' };

  const state = dashboard.state;
  // 403 (phạm vi hỏng hay bị gỡ quyền giữa chừng): trang "không đủ quyền" có sẵn của khu Admin (DWB-09)
  if (
    state.status === 'error' &&
    state.error instanceof ApiError &&
    state.error.status === 403
  )
    return <AdminForbiddenPage />;

  return (
    <div className="flex flex-col gap-5">
      <OfflineBanner />
      {/* Như Make: tiêu đề bên trái, bộ lọc một hàng bên phải (xuống dòng khi hẹp); hàng ô ngày của bộ lọc chiếm trọn bề ngang ở dưới */}
      <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-start">
        <div className="lg:mr-auto">
          <h1 className="text-xl font-bold text-text-primary">Tổng quan</h1>
          <p className="text-sm text-gray-500">{formatLongDate(today)}</p>
        </div>
        <FilterBar
          key={`${range.tuNgay}|${range.denNgay}`}
          range={range}
          today={today}
          // Toàn hệ thống không có nhãn: nhãn "Toàn hệ thống" vẫn đứng đó khi đang lọc một chi nhánh nên gây hiểu nhầm (Đại chốt 17/12/2026)
          scopeLabel={
            scope.phamVi === 'ToanHeThong'
              ? null
              : `Chi nhánh: ${scope.chiNhanh.ten}`
          }
          branches={
            isSystemAdmin
              ? branches.state.status === 'ready'
                ? branches.state.data
                : []
              : null
          }
          chiNhanhId={filter.chiNhanhId}
          onApplyRange={(next) => update({ ...filter, ...next })}
          onChangeBranch={(chiNhanhId) => update({ ...filter, chiNhanhId })}
          onReload={reload}
        />
      </div>

      {state.status === 'loading' && <LoadingState message={LOADING_TEXT} />}
      {state.status === 'error' &&
        (state.error instanceof ApiError && state.error.status === 404 ? (
          <div
            role="alert"
            className="flex flex-col items-start gap-2 rounded-xl border border-warning-line bg-warning-soft px-3 py-2 text-sm text-warning"
          >
            <p>{BRANCH_NOT_FOUND_TEXT}</p>
            <button
              type="button"
              className="font-medium underline"
              onClick={() => update({ ...filter, chiNhanhId: null })}
            >
              Xem phạm vi của tôi
            </button>
          </div>
        ) : (
          <MainLoadError error={state.error} onRetry={reload} />
        ))}
      {state.status === 'ready' && (
        <OverviewContent
          data={state.data}
          today={today}
          chartWindow={chartWindow}
          isSystemAdmin={isSystemAdmin}
          filteredByBranch={filter.chiNhanhId !== null}
        />
      )}
    </div>
  );
}

function OverviewContent({
  data,
  today,
  chartWindow,
  isSystemAdmin,
  filteredByBranch,
}: {
  data: AdminDashboard;
  today: string;
  chartWindow: ChartWindow;
  isSystemAdmin: boolean;
  filteredByBranch: boolean;
}) {
  const counts = data.trongKhoang;
  const total = appointmentTotal(counts);
  const when =
    data.boLoc.tuNgay === today && data.boLoc.denNgay === today
      ? 'hôm nay'
      : 'trong kỳ';
  const cash = data.tienKham.tienMat;
  const failing = data.hoanTien.soKhoanDangLoi;
  const charts = chartWindow.status === 'ready' ? chartWindow.data : data;
  const badge = chartWindow.status === 'ready' ? chartWindow.label : undefined;
  return (
    <>
      {/* Khoảng không có dữ liệu: KHÔNG có dải thông báo ở đầu trang (Đại chốt 17/12/2026, khoá `coDuLieu` của API không dùng ở đây); thẻ số hiện 0, từng biểu đồ có câu rỗng riêng */}
      {/* Hàng 1: bốn thẻ lịch theo NGÀY KHÁM. Hàng 2: ba thẻ tiền; "cọc qua ví" và "thu tại quầy" NẰM TRONG tổng nên ghi rõ để không ai cộng dồn.
          Một khối có tiêu đề cho trình đọc màn hình (PLAN 5.11) */}
      <section
        aria-labelledby="dashboard-period"
        className="flex flex-col gap-4"
      >
        <h2 id="dashboard-period" className="sr-only">
          Trong khoảng đã chọn
        </h2>
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard
            label={`Lịch hẹn ${when}`}
            value={formatCount(total)}
            icon={CalendarCheck}
            tone="cyan"
            note={`Chờ tiếp đón ${formatCount(counts.choTiepDon)} · Đã tiếp đón ${formatCount(counts.daTiepDon)}`}
            emphasis
          />
          <MetricCard
            label="Đã hoàn thành"
            value={formatCount(counts.hoanThanh)}
            icon={CircleCheck}
            tone="emerald"
            note={`trên ${formatCount(total)} lịch`}
            emphasis
          />
          <MetricCard
            label="Đã hủy"
            value={formatCount(counts.daHuy)}
            icon={CircleX}
            tone="orange"
            note="lịch có ngày khám trong khoảng chọn"
            emphasis
          />
          <MetricCard
            label="Vắng mặt"
            value={formatCount(data.vangMat.tuSo)}
            icon={UserX}
            tone="red"
            note={noShowNote(data.vangMat)}
            emphasis
          />
        </ul>
        {/* Số tiền dài: một cột dưới 1024 px, hai cột đến 1279 px, ba cột từ 1280 px để số không tràn khỏi thẻ */}
        <ul className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">
          <MetricCard
            label={`Tổng tiền đã thu ${when}`}
            value={formatVnd(data.tienKham.tongTien)}
            icon={Wallet}
            tone="blue"
            note={`Trong đó cọc qua ví ${formatVnd(data.tienCoc.tongTien)} · chưa trừ hoàn`}
            emphasis
          />
          <MetricCard
            label="Thu tại quầy"
            value={formatVnd(cash.tongTien)}
            icon={Banknote}
            tone="emerald"
            note={`${formatCount(cash.soKhoan)} lượt lễ tân thu (đã nằm trong tổng)`}
            emphasis
          />
          <MetricCard
            label="Đã hoàn vào ví"
            value={formatVnd(data.hoanTien.tongTien)}
            icon={CircleArrowUp}
            tone="orange"
            note={`${formatCount(data.hoanTien.soKhoan)} khoản hoàn`}
            warning={
              failing > 0
                ? `${formatCount(failing)} khoản hoàn đang lỗi, chưa vào ví`
                : undefined
            }
            emphasis
          />
        </ul>
      </section>
      {chartWindow.status === 'error' && (
        <div
          role="alert"
          className="flex flex-wrap items-center gap-x-3 rounded-xl border border-warning-line bg-warning-soft px-3 py-1 text-sm text-warning"
        >
          <p>{CHART_WINDOW_FAILED_TEXT}</p>
          <button
            type="button"
            className="min-h-11 font-medium underline"
            onClick={chartWindow.retry}
          >
            Thử lại
          </button>
        </div>
      )}
      {/* Như Figma `507:460` và Make: hàng 1 biểu đồ cạnh "Việc cần xử lý" (`lg:grid-cols-10`, 7/3); hàng 2 "Tình trạng lịch hẹn" cạnh "Dịch vụ được sử dụng
          nhiều" (nửa mỗi bên); hàng 3 "Tỷ lệ sử dụng khung giờ" cả bề ngang (F6). Đang tải 30 ngày thì hai biểu đồ theo ngày chờ, không vẽ tạm một điểm */}
      <div className="grid gap-5 lg:grid-cols-10">
        {chartWindow.status === 'loading' ? (
          <div className="rounded-2xl border border-gray-100 bg-white p-5 lg:col-span-7">
            <LoadingState message={LOADING_TEXT} />
          </div>
        ) : (
          <TrendChart
            trend={charts.xuHuong}
            badge={badge}
            className="lg:col-span-7"
          />
        )}
        <PendingList
          pending={data.choDuyet}
          isSystemAdmin={isSystemAdmin}
          filteredByBranch={filteredByBranch}
          className="lg:col-span-3"
        />
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <VisitResultCard data={data} />
        <TopServicesCard services={data.dichVuNhieu} />
      </div>
      {chartWindow.status !== 'loading' && (
        <SlotUsageChart usage={charts.khungGioTheoNgay} badge={badge} />
      )}
    </>
  );
}

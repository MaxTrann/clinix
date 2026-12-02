import {
  CalendarCheck,
  CalendarDays,
  ChartColumn,
  CircleArrowDown,
  CircleArrowUp,
  Stethoscope,
  TrendingDown,
  Users,
  Wallet,
} from 'lucide-react';
import { useSearchParams } from 'react-router';
import { ApiError } from '../../../shared/api/errors';
import { useRemote } from '../../../shared/hooks/use-remote';
import { formatVnd } from '../../../shared/money/format-vnd';
import { formatDate, todayVn } from '../../../shared/schedule/week';
import { ErrorState } from '../../../shared/ui/error-state';
import { LoadingState } from '../../../shared/ui/loading-state';
import { OfflineBanner } from '../../../shared/ui/offline-banner';
import { AdminForbiddenPage, useAdminScope } from '../../admin';
import { SlotUsageChart } from '../chart/slot-usage-chart';
import { TrendChart } from '../chart/trend-chart';
import {
  getAdminDashboard,
  listBranchOptions,
  type AdminDashboard,
  type Ratio,
} from '../api/dashboard-api';
import {
  formatCount,
  formatLongDate,
  formatPercent,
  formatRange,
} from '../format';
import {
  defaultRange,
  filterFromSearch,
  filterToSearch,
  type DashboardFilter,
} from './filter';
import { FilterBar } from './filter-bar';
import { MetricCard } from '../common/metric-card';
import { LOADING_TEXT } from '../common/loading-text';
import { PendingList } from './pending-list';
import { TopServicesCard } from './top-services-card';
import { VisitResultCard } from './visit-result-card';

// Trang Tổng quan của Quản trị viên tại `/admin` (dashboard F1; Figma `507:2` Toàn hệ thống, `587:2` Chi nhánh; PLAN dashboard 5.11).
// Bố cục bám Figma và mã Make `AdminDashboard` (rà lại 02/12/2026). NỘI DUNG theo PLAN: không so sánh kỳ trước, không danh sách chờ, không ô lọc dịch vụ (L10);
// F6 (đề xuất mở L10, quyết định của Trung 02/12/2026, Đại duyệt khi review) thêm thẻ "Tiền khám đã thu", biểu đồ ba nút, "Dịch vụ được sử dụng nhiều" và
// "Tỷ lệ sử dụng khung giờ" theo ngày. Biểu đồ ở `chart/`. Mọi số là của máy chủ (T5): trang chỉ định dạng.
// URL là nguồn duy nhất của bộ lọc (T11); `useRemote` huỷ yêu cầu cũ khi bộ lọc đổi nên phản hồi cũ về sau không đè kết quả mới (DWB-08).

export const EMPTY_TEXT = 'Không có dữ liệu trong khoảng thời gian đã chọn.';
export const BRANCH_NOT_FOUND_TEXT = 'Không tìm thấy chi nhánh.';

/** "x trên y …" hoặc "Chưa đủ dữ liệu" khi mẫu số 0 (PLAN 5.8). */
function ratioNote(ratio: Ratio, what: string): string {
  return ratio.mauSo === 0
    ? 'Chưa đủ dữ liệu'
    : `${formatCount(ratio.tuSo)} trên ${formatCount(ratio.mauSo)} ${what}`;
}

/** Bốn thẻ hàng 1 (5/20 cột) và năm thẻ hàng 2 (4/20 cột) ở màn rộng. */
const WIDE = 'lg:col-span-5';
const NARROW = 'lg:col-span-4';

/** "n khoản; tiền mặt tại quầy …" (phần còn lại là cọc qua ví). */
function feeNote(fees: AdminDashboard['tienKham']): string {
  return fees.soKhoan === 0
    ? 'Chưa có thanh toán trong kỳ'
    : `${formatCount(fees.soKhoan)} khoản; tiền mặt tại quầy ${formatVnd(fees.tienMat.tongTien)}`;
}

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

  const dashboard = useRemote(
    (signal) => getAdminDashboard(filter, signal),
    [filter.tuNgay, filter.denNgay, filter.chiNhanhId],
  );
  // Quản trị viên Chi nhánh không chọn chi nhánh nên không gọi danh sách; lỗi danh sách chỉ làm ô lọc còn "Tất cả chi nhánh"
  const branches = useRemote(
    (signal) =>
      isSystemAdmin ? listBranchOptions(signal) : Promise.resolve([]),
    [isSystemAdmin ? 'ToanHeThong' : 'ChiNhanh'],
  );

  const update = (next: DashboardFilter) =>
    setSearchParams(filterToSearch(next));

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
          scopeLabel={
            scope.phamVi === 'ToanHeThong'
              ? 'Toàn hệ thống'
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
          onReload={dashboard.retry}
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
          <ErrorState error={state.error} onRetry={dashboard.retry} />
        ))}
      {state.status === 'ready' && (
        <OverviewContent
          data={state.data}
          isSystemAdmin={isSystemAdmin}
          filteredByBranch={filter.chiNhanhId !== null}
        />
      )}
    </div>
  );
}

function OverviewContent({
  data,
  isSystemAdmin,
  filteredByBranch,
}: {
  data: AdminDashboard;
  isSystemAdmin: boolean;
  filteredByBranch: boolean;
}) {
  const period = formatRange(data.boLoc.tuNgay, data.boLoc.denNgay);
  const failing = data.hoanTien.soKhoanDangLoi;
  return (
    <>
      {!data.coDuLieu && (
        <p
          role="status"
          className="rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-600"
        >
          {EMPTY_TEXT}
        </p>
      )}
      {/* Hai khối có tiêu đề cho trình đọc màn hình; `contents` để chín thẻ chảy chung một lưới. Hàng 1 là bốn thẻ của Make đúng chỗ (Tiền khám đã thu, Lượt
          khám hoàn thành, Vắng mặt, Khung giờ), mỗi thẻ 5/20 cột; hàng 2 là năm thẻ còn lại của PLAN 5.11, mỗi thẻ 4/20 cột (F6, 02/12/2026) */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-20">
        <section aria-labelledby="dashboard-period" className="contents">
          <h2 id="dashboard-period" className="sr-only">
            Trong khoảng đã chọn
          </h2>
          <ul className="contents">
            <MetricCard
              label="Tiền khám đã thu trong kỳ"
              value={formatVnd(data.tienKham.tongTien)}
              icon={Wallet}
              tone="blue"
              note={feeNote(data.tienKham)}
              className={WIDE}
            />
            <MetricCard
              label="Lượt khám hoàn thành"
              value={formatCount(data.trongKhoang.hoanThanh)}
              icon={Users}
              tone="cyan"
              note={period}
              className={WIDE}
            />
            <MetricCard
              label="Tỷ lệ vắng mặt (no-show)"
              value={formatPercent(data.vangMat.phanTram)}
              icon={TrendingDown}
              tone="red"
              note={ratioNote(data.vangMat, 'lịch đã có kết quả')}
              className={WIDE}
            />
            <MetricCard
              label="Tỷ lệ sử dụng khung giờ"
              value={formatPercent(data.khungGio.phanTram)}
              icon={ChartColumn}
              tone="indigo"
              note={ratioNote(
                data.khungGio,
                'khung giờ đã phát ra (trừ nghỉ phép đã duyệt)',
              )}
              className={WIDE}
            />
            <MetricCard
              label="Lịch khám trong kỳ"
              value={formatCount(data.trongKhoang.lichKham)}
              icon={CalendarDays}
              tone="blue"
              note={period}
              className={NARROW}
            />
            <MetricCard
              label="Tiền cọc thu trong kỳ"
              value={formatVnd(data.tienCoc.tongTien)}
              icon={CircleArrowDown}
              tone="emerald"
              note={`${formatCount(data.tienCoc.soKhoan)} khoản cọc qua ví`}
              className={NARROW}
            />
            <MetricCard
              label="Đã hoàn vào ví trong kỳ"
              value={formatVnd(data.hoanTien.tongTien)}
              icon={CircleArrowUp}
              tone="orange"
              note={`${formatCount(data.hoanTien.soKhoan)} khoản hoàn`}
              className={NARROW}
              warning={
                failing > 0
                  ? `${formatCount(failing)} khoản hoàn đang lỗi, chưa vào ví`
                  : undefined
              }
            />
          </ul>
        </section>
        <section aria-labelledby="dashboard-today" className="contents">
          <h2 id="dashboard-today" className="sr-only">
            Hôm nay
          </h2>
          <ul className="contents">
            <MetricCard
              label="Lịch khám hôm nay"
              value={formatCount(data.homNay.lichKham)}
              icon={CalendarCheck}
              tone="cyan"
              note="Chưa gồm lịch chờ thanh toán"
              className={NARROW}
            />
            <MetricCard
              label="Ca hoàn thành hôm nay"
              value={formatCount(data.homNay.hoanThanh)}
              icon={Stethoscope}
              tone="blue"
              note={`Hôm nay, ${formatDate(data.homNay.ngay)}`}
              className={NARROW}
            />
          </ul>
        </section>
      </div>
      {/* Như Figma `507:460` và Make: hàng 1 biểu đồ cạnh "Việc cần xử lý" (`lg:grid-cols-10`, 7/3); hàng 2 "Kết quả lịch khám" cạnh "Dịch vụ được sử dụng
          nhiều" (nửa mỗi bên); hàng 3 "Tỷ lệ sử dụng khung giờ" cả bề ngang (F6) */}
      <div className="grid gap-5 lg:grid-cols-10">
        <TrendChart trend={data.xuHuong} className="lg:col-span-7" />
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
      <SlotUsageChart usage={data.khungGioTheoNgay} />
    </>
  );
}

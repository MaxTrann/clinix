import { useId, useState } from 'react';
import { formatVnd } from '../../../shared/money/format-vnd';
import type { AdminDashboard, TrendPoint } from '../api/dashboard-api';
import { ToggleGroup } from '../common/toggle-group';
import { formatCount } from '../format';
import { BarPlot } from './bar-plot';
import {
  axisScale,
  feesSummary,
  formatShortVnd,
  pointLabel,
  trendSummary,
  visitsSummary,
  type TrendUnit,
} from './trend-scale';
import { TrendTable } from './trend-table';

// Khối biểu đồ theo thời gian cạnh "Việc cần xử lý" (dashboard F2 dựng với một chuỗi "Lịch đặt mới"; F6 thêm hai chuỗi, đề xuất mở L10 ngày 02/12/2026).
// Như Figma `507:460` và Make: ba nút "Tiền khám đã thu" (mặc định), "Số lượt khám", và "Lịch đặt mới" (chuỗi Q5 có từ F2, giữ lại). Tiêu đề khối đổi theo nút.
// Cả ba chuỗi do máy chủ trả trên CÙNG một trục (ngày hay tuần, đủ điểm kể cả 0); web chỉ vẽ. Vẫn là CỘT SVG tự viết (Q8), không vẽ vùng cong như Make.
// Tiền là chuỗi: hiện bằng `formatVnd`; chỉ chiều cao cột đổi qua `Number` (hình vẽ, không phải số hiển thị).

export type TrendMetric = 'tienKham' | 'hoanThanh' | 'datMoi';

export const TREND_EMPTY_TEXT = 'Chưa có lịch đặt mới trong khoảng đã chọn.';
export const FEES_EMPTY_TEXT =
  'Chưa có khoản thu tiền khám trong khoảng đã chọn.';
export const VISITS_EMPTY_TEXT =
  'Chưa có lượt khám hoàn thành trong khoảng đã chọn.';

interface MetricView {
  title: string;
  note: (per: string) => string;
  /** Tên cột ở bảng số, cũng là đầu câu chú thích của bảng */
  column: string;
  value: (point: TrendPoint) => number;
  display: (point: TrendPoint) => string;
  barText: (point: TrendPoint) => string;
  formatTick: (tick: number) => string;
  summary: (points: TrendPoint[], unit: TrendUnit) => string;
  emptyText: string;
}

const METRICS: Record<TrendMetric, MetricView> = {
  tienKham: {
    title: 'Tiền khám đã thu',
    note: (per) =>
      `Tiền khám đã thu ${per}, tính theo ngày giao dịch: cọc qua ví và tiền mặt tại quầy; chưa trừ khoản hoàn.`,
    column: 'Tiền khám đã thu',
    value: (point) => Number(point.tienKham),
    display: (point) => formatVnd(point.tienKham),
    barText: (point) => formatVnd(point.tienKham),
    formatTick: formatShortVnd,
    summary: (points, unit) => feesSummary(points, unit, formatVnd),
    emptyText: FEES_EMPTY_TEXT,
  },
  hoanThanh: {
    title: 'Số lượt khám',
    note: (per) => `Lượt khám hoàn thành ${per}, tính theo ngày khám.`,
    column: 'Số lượt khám hoàn thành',
    value: (point) => point.hoanThanh,
    display: (point) => formatCount(point.hoanThanh),
    barText: (point) => `${formatCount(point.hoanThanh)} lượt`,
    formatTick: formatCount,
    summary: visitsSummary,
    emptyText: VISITS_EMPTY_TEXT,
  },
  datMoi: {
    title: 'Lịch đặt mới',
    note: (per) =>
      `Lịch đặt mới ${per}, tính theo ngày đặt; gồm lịch đã huỷ hay hết hạn, không tính lịch sinh ra khi đổi lịch.`,
    column: 'Số lịch đặt mới',
    value: (point) => point.soLuong,
    display: (point) => formatCount(point.soLuong),
    barText: (point) => `${formatCount(point.soLuong)} lịch`,
    formatTick: formatCount,
    summary: trendSummary,
    emptyText: TREND_EMPTY_TEXT,
  },
};

const METRIC_OPTIONS = [
  ['tienKham', 'Tiền khám đã thu'],
  ['hoanThanh', 'Số lượt khám'],
  ['datMoi', 'Lịch đặt mới'],
] as const;

export function TrendChart({
  trend,
  initialMetric = 'tienKham',
  className = '',
}: {
  trend: AdminDashboard['xuHuong'];
  /** Nút được chọn lúc đầu; mặc định "Tiền khám đã thu" như Figma */
  initialMetric?: TrendMetric;
  /** Lớp đặt chỗ trong lưới của trang (ví dụ `lg:col-span-7`) */
  className?: string;
}) {
  const [metric, setMetric] = useState<TrendMetric>(initialMetric);
  const [showTable, setShowTable] = useState(false);
  const tableId = useId();
  const titleId = useId();
  const view = METRICS[metric];
  const points = trend.diem;
  const unit = trend.donVi;
  const per =
    unit === 'Ngay' ? 'theo ngày' : 'theo tuần (thứ Hai đến Chủ nhật)';
  const values = points.map(view.value);
  const { top, ticks } = axisScale(Math.max(0, ...values));

  return (
    <section
      aria-labelledby={titleId}
      className={`min-w-0 rounded-2xl border border-gray-100 bg-white p-5 ${className}`}
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between">
        <div className="min-w-0 sm:flex-1">
          <h2 id={titleId} className="text-sm font-semibold text-text-primary">
            {view.title}
          </h2>
          <p className="mt-0.5 text-xs text-text-muted">{view.note(per)}</p>
        </div>
        <div className="flex flex-wrap items-start gap-2">
          <ToggleGroup
            label="Số liệu của biểu đồ"
            options={METRIC_OPTIONS}
            value={metric}
            onChange={setMetric}
          />
          <button
            type="button"
            aria-expanded={showTable}
            aria-controls={tableId}
            onClick={() => setShowTable((shown) => !shown)}
            className="min-h-11 shrink-0 self-start rounded-xl border border-gray-200 bg-white px-3 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            {showTable ? 'Ẩn bảng số' : 'Xem bảng số'}
          </button>
        </div>
      </div>

      <BarPlot
        points={points}
        values={values}
        top={top}
        ticks={ticks}
        formatTick={view.formatTick}
        barTitles={points.map(
          (point) => `${pointLabel(point, unit)}: ${view.barText(point)}`,
        )}
        ariaLabel={view.summary(points, unit)}
        emptyText={top === 0 ? view.emptyText : null}
        testIdPrefix="trend"
        wideAxis={metric === 'tienKham'}
      />

      {/* Luôn có trong DOM để `aria-controls` trỏ tới phần tử có thật; ẩn bằng `hidden` */}
      <TrendTable
        id={tableId}
        caption={`${view.column} ${unit === 'Ngay' ? 'theo ngày' : 'theo tuần'}`}
        points={points}
        unit={unit}
        columns={[
          {
            header: view.column,
            cell: (index) => {
              const point = points[index];
              return point === undefined ? '' : view.display(point);
            },
          },
        ]}
        hidden={!showTable}
      />
    </section>
  );
}

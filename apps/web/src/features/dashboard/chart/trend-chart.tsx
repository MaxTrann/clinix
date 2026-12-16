import { useId, useState } from 'react';
import { formatVnd } from '../../../shared/money/format-vnd';
import type { AdminDashboard, TrendPoint } from '../api/dashboard-api';
import { ToggleGroup } from '../common/toggle-group';
import { formatCount } from '../format';
import { LinePlot } from './line-plot';
import {
  axisScale,
  feesSummary,
  formatShortVnd,
  pointLabel,
  visitsSummary,
  type TrendUnit,
} from './trend-scale';
import { TrendTable } from './trend-table';

// Khối biểu đồ theo thời gian cạnh "Việc cần xử lý" (dashboard F2 dựng; F6 làm lại theo Figma `507:460` và Make, quyết định của Trung 02/12/2026):
// hai nút "Tiền khám đã thu" (mặc định) và "Số lượt khám", biểu đồ ĐƯỜNG SVG tự vẽ (Q8, không Recharts), tiêu đề khối đổi theo nút. Bỏ nút "Lịch đặt
// mới" và nút "Xem bảng số" như Figma; bảng số vẫn có cho trình đọc màn hình (DBD-02). Cả hai chuỗi do máy chủ trả trên CÙNG một trục (ngày hay tuần,
// đủ điểm kể cả 0); web chỉ vẽ. Tiền là chuỗi: hiện bằng `formatVnd`; chỉ VỊ TRÍ điểm đổi qua `Number` (hình vẽ, không phải số hiển thị).

export type TrendMetric = 'tienKham' | 'hoanThanh';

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
    formatTick: formatShortVnd,
    summary: (points, unit) => feesSummary(points, unit, formatVnd),
    emptyText: FEES_EMPTY_TEXT,
  },
  hoanThanh: {
    title: 'Số lượt khám',
    note: (per) => `Lượt khám hoàn thành ${per}, tính theo ngày khám.`,
    column: 'Số lượt khám hoàn thành',
    value: (point) => point.hoanThanh,
    display: (point) => `${formatCount(point.hoanThanh)} lượt`,
    formatTick: formatCount,
    summary: visitsSummary,
    emptyText: VISITS_EMPTY_TEXT,
  },
};

const METRIC_OPTIONS = [
  ['tienKham', 'Tiền khám đã thu'],
  ['hoanThanh', 'Số lượt khám'],
] as const;

export function TrendChart({
  trend,
  initialMetric = 'tienKham',
  badge,
  className = '',
}: {
  trend: AdminDashboard['xuHuong'];
  /** Nút được chọn lúc đầu; mặc định "Tiền khám đã thu" như Figma */
  initialMetric?: TrendMetric;
  /** Nhãn đứng đầu dòng chú thích khi biểu đồ vẽ khoảng KHÁC khoảng đã chọn (ví dụ "30 ngày gần nhất") */
  badge?: string;
  /** Lớp đặt chỗ trong lưới của trang (ví dụ `lg:col-span-7`) */
  className?: string;
}) {
  const [metric, setMetric] = useState<TrendMetric>(initialMetric);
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
          <p className="mt-0.5 text-xs text-text-muted">
            {badge && (
              <span className="font-semibold text-brand-strong">
                {badge} ·{' '}
              </span>
            )}
            {view.note(per)}
          </p>
        </div>
        <ToggleGroup
          label="Số liệu của biểu đồ"
          options={METRIC_OPTIONS}
          value={metric}
          onChange={setMetric}
        />
      </div>

      <LinePlot
        points={points}
        values={values}
        top={top}
        ticks={ticks}
        formatTick={view.formatTick}
        pointTitles={points.map(
          (point) => `${pointLabel(point, unit)}: ${view.display(point)}`,
        )}
        ariaLabel={view.summary(points, unit)}
        emptyText={top === 0 ? view.emptyText : null}
        wideAxis={metric === 'tienKham'}
      />

      <TrendTable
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
      />
    </section>
  );
}

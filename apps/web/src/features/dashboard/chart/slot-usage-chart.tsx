import { useId, useState } from 'react';
import type { AdminDashboard } from '../api/dashboard-api';
import { formatCount, formatPercent } from '../format';
import { BarPlot } from './bar-plot';
import { pointLabel } from './trend-scale';
import { TrendTable } from './trend-table';

// Khối "Tỷ lệ sử dụng khung giờ" theo ngày, cả bề ngang cuối trang (dashboard F6, đề xuất mở L10 ngày 02/12/2026; Make `AdminDashboard`, Q25).
// Cùng định nghĩa Q2 với thẻ tổng: khung đã đặt trên khung đã phát ra của ca trong ngày, trừ ca bị nghỉ phép đã duyệt. Phần trăm do MÁY CHỦ tính (T5);
// điểm không có ca (mẫu 0) không có cột và ghi "Chưa có ca". Trục dọc cố định 0 đến 100 %. Có bảng số như biểu đồ F2.

export const SLOT_USAGE_EMPTY_TEXT =
  'Chưa có ca làm việc trong khoảng đã chọn.';

const TICKS = [0, 25, 50, 75, 100];

export function SlotUsageChart({
  usage,
  className = '',
}: {
  usage: AdminDashboard['khungGioTheoNgay'];
  className?: string;
}) {
  const [showTable, setShowTable] = useState(false);
  const tableId = useId();
  const titleId = useId();
  const points = usage.diem;
  const unit = usage.donVi;
  const per = unit === 'Ngay' ? 'theo ngày' : 'theo tuần';
  const withShifts = points.filter((point) => point.mauSo > 0);
  const percentText = (index: number) => {
    const point = points[index];
    if (point === undefined) return '';
    return point.mauSo === 0 ? 'Chưa có ca' : formatPercent(point.phanTram);
  };
  // Tóm tắt cho trình đọc màn hình: số điểm có ca và điểm cao nhất (điểm đầu tiên nếu bằng nhau)
  const peak = withShifts.reduce<(typeof points)[number] | null>(
    (best, point) =>
      best === null || (point.phanTram ?? 0) > (best.phanTram ?? 0)
        ? point
        : best,
    null,
  );
  const summary =
    peak === null
      ? `Tỷ lệ sử dụng khung giờ ${per}: chưa có ca làm việc.`
      : `Tỷ lệ sử dụng khung giờ ${per}: ${formatCount(withShifts.length)} ${unit === 'Ngay' ? 'ngày' : 'tuần'} có ca; cao nhất ${formatPercent(peak.phanTram)}, ${pointLabel(peak, unit)}.`;

  return (
    <section
      aria-labelledby={titleId}
      className={`min-w-0 rounded-2xl border border-gray-100 bg-white p-5 ${className}`}
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h2 id={titleId} className="text-sm font-semibold text-text-primary">
            Tỷ lệ sử dụng khung giờ
          </h2>
          <p className="mt-0.5 text-xs text-text-muted">
            Khung giờ đã đặt trên khung giờ đã phát ra theo lịch làm việc {per},
            trừ ca nghỉ phép đã duyệt.
          </p>
        </div>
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

      <BarPlot
        points={points}
        values={points.map((point) =>
          point.mauSo === 0 ? null : (point.phanTram ?? 0),
        )}
        top={100}
        ticks={TICKS}
        formatTick={(tick) => `${tick}%`}
        barTitles={points.map(
          (point, index) =>
            `${pointLabel(point, unit)}: ${percentText(index)} (${formatCount(point.tuSo)}/${formatCount(point.mauSo)} khung giờ)`,
        )}
        ariaLabel={summary}
        emptyText={withShifts.length === 0 ? SLOT_USAGE_EMPTY_TEXT : null}
        testIdPrefix="slot"
      />

      <TrendTable
        id={tableId}
        caption={`Tỷ lệ sử dụng khung giờ ${per}`}
        points={points}
        unit={unit}
        columns={[
          {
            header: 'Đã đặt / đã phát ra',
            cell: (index) => {
              const point = points[index];
              return point === undefined
                ? ''
                : `${formatCount(point.tuSo)}/${formatCount(point.mauSo)}`;
            },
          },
          { header: 'Tỷ lệ', cell: percentText },
        ]}
        hidden={!showTable}
      />
    </section>
  );
}

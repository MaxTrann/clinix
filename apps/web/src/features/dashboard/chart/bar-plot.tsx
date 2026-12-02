import type { TrendSpan } from '../api/dashboard-api';
import { axisLabel, barPercent, labelledIndexes } from './trend-scale';

// Vùng vẽ cột dùng chung của các biểu đồ theo thời gian ở trang Tổng quan Quản trị viên (F2 dựng; F6 tách ra để biểu đồ ba nút và biểu đồ khung giờ dùng
// chung, 02/12/2026). SVG tự viết (Q8). Cột vẽ trong SVG `preserveAspectRatio="none"` để co theo chiều rộng khung; chữ trục là HTML đặt theo phần trăm
// nên không bị kéo méo. SVG là `role="img"` có tên tóm tắt; số chi tiết ở bảng số của khối gọi.

/** Bề rộng một ô cột trong hệ toạ độ SVG; cột chiếm 70% ô, chừa khe giữa các cột. */
const SLOT = 10;
const BAR = 7;

export function BarPlot({
  points,
  values,
  top,
  ticks,
  formatTick,
  barTitles,
  ariaLabel,
  emptyText,
  testIdPrefix,
  wideAxis = false,
}: {
  points: readonly TrendSpan[];
  /** Giá trị vẽ của từng điểm (chỉ để tính chiều cao); `null` là điểm không có dữ liệu, không vẽ cột */
  values: readonly (number | null)[];
  /** Đỉnh trục; 0 là toàn 0 (không chia cho 0) */
  top: number;
  ticks: readonly number[];
  formatTick: (tick: number) => string;
  /** Chú thích hiện khi rê chuột lên từng cột */
  barTitles: readonly string[];
  ariaLabel: string;
  /** Câu hiện giữa vùng vẽ khi không có gì để vẽ; `null` là có dữ liệu */
  emptyText: string | null;
  /** Tiền tố `data-testid` của cột và nhãn trục (`trend` ⇒ `trend-bar`, `trend-axis-label`) */
  testIdPrefix: string;
  /** Trục dọc rộng hơn cho nhãn tiền ("600K") */
  wideAxis?: boolean;
}) {
  const width = Math.max(points.length, 1) * SLOT;
  const labelled = labelledIndexes(points.length);
  return (
    <div className="mt-4 flex gap-2">
      {/* Trục dọc: vạch từ trên xuống; vạch cao nhất là đỉnh trục ("số lớn nhất ở trục", PLAN 5.11) */}
      <div
        aria-hidden="true"
        className={`relative h-48 shrink-0 text-right text-[11px] text-gray-400 ${wideAxis ? 'w-10' : 'w-8'}`}
      >
        {ticks.map((tick) => (
          <span
            key={tick}
            className="absolute right-0 -translate-y-1/2 whitespace-nowrap"
            style={{ top: `${100 - barPercent(tick, top || 1)}%` }}
          >
            {formatTick(tick)}
          </span>
        ))}
      </div>
      <div className="relative min-w-0 flex-1">
        <svg
          role="img"
          aria-label={ariaLabel}
          viewBox={`0 0 ${width} 100`}
          preserveAspectRatio="none"
          className="block h-48 w-full overflow-visible"
        >
          {ticks.map((tick) => {
            const y = 100 - barPercent(tick, top || 1);
            return (
              <line
                key={tick}
                x1="0"
                x2={width}
                y1={y}
                y2={y}
                vectorEffect="non-scaling-stroke"
                strokeDasharray={tick === 0 ? undefined : '3 3'}
                className={tick === 0 ? 'stroke-gray-300' : 'stroke-gray-100'}
              />
            );
          })}
          {points.map((point, index) => {
            const value = values[index];
            if (value === null || value === undefined) return null;
            const height = barPercent(value, top);
            return (
              <rect
                key={point.tuNgay}
                data-testid={`${testIdPrefix}-bar`}
                x={index * SLOT + (SLOT - BAR) / 2}
                y={100 - height}
                width={BAR}
                height={height}
                rx="1"
                className="fill-blue-500"
              >
                <title>{barTitles[index]}</title>
              </rect>
            );
          })}
        </svg>
        {emptyText !== null && (
          <p className="absolute inset-x-0 top-1/3 px-2 text-center text-sm text-gray-500">
            {emptyText}
          </p>
        )}
        {/* Trục ngang: chỉ một số điểm có nhãn để không chồng chữ; nhãn đặt giữa cột của nó */}
        <div
          aria-hidden="true"
          className="relative mt-1 h-4 text-[11px] text-gray-400"
        >
          {labelled.map((index) => {
            const point = points[index];
            if (point === undefined) return null;
            return (
              <span
                key={point.tuNgay}
                data-testid={`${testIdPrefix}-axis-label`}
                className="absolute -translate-x-1/2 whitespace-nowrap"
                style={{ left: `${((index + 0.5) / points.length) * 100}%` }}
              >
                {axisLabel(point)}
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}

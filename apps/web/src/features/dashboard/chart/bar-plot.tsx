import type { ReactNode } from 'react';
import type { TrendSpan } from '../api/dashboard-api';
import { axisLabel, barPercent, labelledIndexes } from './trend-scale';

// Khung vẽ dùng chung của các biểu đồ theo thời gian ở trang Tổng quan Quản trị viên (F2 dựng; F6 tách, 02/12/2026): trục dọc, lưới ngang đứt mảnh, nhãn
// trục ngang, câu rỗng. Phần "dấu" (cột hay đường) do khối gọi vẽ trong vùng `h-48`. SVG tự viết (Q8). Lưới và dấu vẽ trong SVG
// `preserveAspectRatio="none"` để co theo khung; chữ trục là HTML đặt theo phần trăm nên không bị kéo méo.
// Điểm thứ i nằm giữa ô thứ i: x = (i + 0,5) / n (cột và đường dùng chung để nhãn trục ngang luôn thẳng điểm).

export function ChartFrame({
  points,
  top,
  ticks,
  formatTick,
  emptyText,
  testIdPrefix,
  wideAxis = false,
  children,
}: {
  points: readonly TrendSpan[];
  /** Đỉnh trục; 0 là toàn 0 (không chia cho 0) */
  top: number;
  ticks: readonly number[];
  formatTick: (tick: number) => string;
  /** Câu hiện giữa vùng vẽ khi không có gì để vẽ; `null` là có dữ liệu */
  emptyText: string | null;
  /** Tiền tố `data-testid` của nhãn trục ngang (`trend` ⇒ `trend-axis-label`) */
  testIdPrefix: string;
  /** Trục dọc rộng hơn cho nhãn tiền ("600K") */
  wideAxis?: boolean;
  /** Dấu của biểu đồ, đặt chồng lên lưới trong vùng vẽ */
  children: ReactNode;
}) {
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
        <div className="relative h-48">
          <svg
            aria-hidden="true"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="absolute inset-0 h-full w-full overflow-visible"
          >
            {ticks.map((tick) => {
              const y = 100 - barPercent(tick, top || 1);
              return (
                <line
                  key={tick}
                  x1="0"
                  x2="100"
                  y1={y}
                  y2={y}
                  vectorEffect="non-scaling-stroke"
                  strokeDasharray={tick === 0 ? undefined : '3 3'}
                  className={tick === 0 ? 'stroke-gray-300' : 'stroke-gray-100'}
                />
              );
            })}
          </svg>
          {children}
          {emptyText !== null && (
            <p className="absolute inset-x-0 top-1/3 px-2 text-center text-sm text-gray-500">
              {emptyText}
            </p>
          )}
        </div>
        {/* Trục ngang: chỉ một số điểm có nhãn để không chồng chữ; nhãn đặt giữa ô của điểm */}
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

/** Biểu đồ cột (khung giờ theo ngày). Mỗi điểm một ô rộng 100/n đơn vị, cột chiếm 70% ô. */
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
}: {
  points: readonly TrendSpan[];
  /** Giá trị vẽ của từng điểm (chỉ để tính chiều cao); `null` là điểm không có dữ liệu, không vẽ cột */
  values: readonly (number | null)[];
  top: number;
  ticks: readonly number[];
  formatTick: (tick: number) => string;
  /** Chú thích hiện khi rê chuột lên từng cột */
  barTitles: readonly string[];
  ariaLabel: string;
  emptyText: string | null;
  testIdPrefix: string;
}) {
  const slot = 100 / Math.max(points.length, 1);
  return (
    <ChartFrame
      points={points}
      top={top}
      ticks={ticks}
      formatTick={formatTick}
      emptyText={emptyText}
      testIdPrefix={testIdPrefix}
    >
      <svg
        role="img"
        aria-label={ariaLabel}
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full overflow-visible"
      >
        {points.map((point, index) => {
          const value = values[index];
          if (value === null || value === undefined) return null;
          const height = barPercent(value, top);
          return (
            <rect
              key={point.tuNgay}
              data-testid={`${testIdPrefix}-bar`}
              x={index * slot + slot * 0.15}
              y={100 - height}
              width={slot * 0.7}
              height={height}
              className="fill-blue-500"
            >
              <title>{barTitles[index]}</title>
            </rect>
          );
        })}
      </svg>
    </ChartFrame>
  );
}

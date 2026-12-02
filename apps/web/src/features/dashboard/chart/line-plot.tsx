import { useId } from 'react';
import type { TrendSpan } from '../api/dashboard-api';
import { ChartFrame } from './bar-plot';
import { barPercent, monotonePath } from './trend-scale';

// Biểu đồ ĐƯỜNG của "Tiền khám đã thu" và "Số lượt khám" (F6, 02/12/2026; như Figma `507:460` và Make AreaChart: đường xanh mượt, vùng tô nhạt dần, chấm ở
// từng điểm). SVG tự vẽ, không thêm Recharts (Q8). Đường cong "đơn điệu" (`monotonePath`) nên không vọt quá điểm thật, không xuống dưới 0.
// Đường và vùng tô vẽ trong SVG kéo giãn theo khung (nét giữ dày 2 px nhờ `non-scaling-stroke`); chấm là HTML đặt theo phần trăm nên luôn tròn.

export function LinePlot({
  points,
  values,
  top,
  ticks,
  formatTick,
  pointTitles,
  ariaLabel,
  emptyText,
  wideAxis = false,
}: {
  points: readonly TrendSpan[];
  /** Giá trị vẽ của từng điểm (chỉ để tính vị trí; số hiển thị do khối gọi định dạng) */
  values: readonly number[];
  top: number;
  ticks: readonly number[];
  formatTick: (tick: number) => string;
  /** Chú thích hiện khi rê chuột lên từng chấm */
  pointTitles: readonly string[];
  ariaLabel: string;
  emptyText: string | null;
  wideAxis?: boolean;
}) {
  const gradientId = useId();
  const coords = values.map((value, index) => ({
    x: ((index + 0.5) / Math.max(values.length, 1)) * 100,
    y: 100 - barPercent(value, top),
  }));
  const line = monotonePath(coords);
  const first = coords[0];
  const last = coords.at(-1);
  // Vùng tô: theo đường rồi khép xuống đáy trục
  const area =
    first !== undefined && last !== undefined && coords.length > 1
      ? `${line} L${last.x},100 L${first.x},100 Z`
      : '';
  const hasData = top > 0;

  return (
    <ChartFrame
      points={points}
      top={top}
      ticks={ticks}
      formatTick={formatTick}
      emptyText={emptyText}
      testIdPrefix="trend"
      wideAxis={wideAxis}
    >
      <svg
        role="img"
        aria-label={ariaLabel}
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full overflow-visible"
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.15} />
            <stop offset="95%" stopColor="#3B82F6" stopOpacity={0} />
          </linearGradient>
        </defs>
        {hasData && area !== '' && (
          <path d={area} fill={`url(#${gradientId})`} stroke="none" />
        )}
        {hasData && (
          <path
            data-testid="trend-line"
            d={line}
            fill="none"
            strokeWidth={2}
            vectorEffect="non-scaling-stroke"
            className="stroke-blue-500"
          />
        )}
      </svg>
      {hasData &&
        coords.map((coord, index) => (
          <span
            key={points[index]?.tuNgay ?? index}
            aria-hidden="true"
            data-testid="trend-point"
            title={pointTitles[index]}
            className="absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-blue-500"
            style={{ left: `${coord.x}%`, top: `${coord.y}%` }}
          />
        ))}
    </ChartFrame>
  );
}

import { performance } from 'node:perf_hooks';

// Thống kê thời gian cho phép đo thật của article X1 (PLAN article 5.16): làm nóng 5 lần, đo 30 lần, lấy p95.
// SAO CHÉP có chủ ý từ `dashboard/testing/perf-stats.ts` (không import chéo module), thêm p99. Nợ lặp ghi ở TRACKING mục 3.12.
// Phân vị theo "hạng gần nhất": phần tử thứ ⌈q·n⌉ của dãy đã sắp tăng dần, không nội suy nên số báo ra luôn là một lần đo có thật.
// Với n = 30, ⌈0,99·30⌉ = 30 nên p99 BẰNG max: p99 chỉ có nghĩa riêng khi có từ khoảng 100 mẫu (M7 có 600 mẫu).

export const WARMUP_RUNS = 5;
export const MEASURED_RUNS = 30;

// Sai số của phép nhân số thực (0,95 × 600 có thể ra 570,0000000000001): trừ một lượng nhỏ trước khi làm tròn lên
const RANK_EPSILON = 1e-9;

export interface TimingSummary {
  /** Số mẫu đã đo (không kể lần làm nóng) */
  n: number;
  p50: number;
  p95: number;
  p99: number;
  max: number;
}

/** Phân vị `q` trong (0, 1] của dãy mẫu (không đổi dãy gốc). Dãy rỗng là lỗi của người gọi. */
export function percentile(samples: readonly number[], q: number): number {
  if (samples.length === 0) throw new Error('Không có mẫu nào để tính phân vị');
  const sorted = [...samples].sort((a, b) => a - b);
  const rank = Math.max(1, Math.ceil(q * sorted.length - RANK_EPSILON));
  return sorted[rank - 1] as number;
}

export function summarize(samples: readonly number[]): TimingSummary {
  return {
    n: samples.length,
    p50: percentile(samples, 0.5),
    p95: percentile(samples, 0.95),
    p99: percentile(samples, 0.99),
    max: percentile(samples, 1),
  };
}

/** Chạy `work` tuần tự: `warmup` lần bỏ đi, rồi `runs` lần đo (mili giây). Một lần ném lỗi thì cả phép đo ném lỗi. */
export async function measure(
  work: () => Promise<unknown>,
  options: { warmup?: number; runs?: number } = {},
): Promise<TimingSummary> {
  const warmup = options.warmup ?? WARMUP_RUNS;
  const runs = options.runs ?? MEASURED_RUNS;
  for (let i = 0; i < warmup; i += 1) await work();
  const samples: number[] = [];
  for (let i = 0; i < runs; i += 1) {
    const started = performance.now();
    await work();
    samples.push(performance.now() - started);
  }
  return summarize(samples);
}

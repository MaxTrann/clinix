import { measure, percentile, summarize } from './article-perf-stats.js';

// article X1 — hàm thống kê của phép đo thật (PLAN article 5.16: "làm nóng 5 lần, đo 30 lần, lấy p95"). Kiểm để số p50, p95, p99 ghi vào TRACKING tính đúng.

describe('article X1 — phân vị hạng gần nhất', () => {
  it('30 mẫu 1..30 ⇒ p50 là mẫu thứ 15, p95 là mẫu thứ 29; p99 BẰNG max vì ⌈0,99·30⌉ = 30; không phụ thuộc thứ tự đưa vào', () => {
    const samples = Array.from({ length: 30 }, (_, i) => 30 - i);
    expect(percentile(samples, 0.5)).toBe(15);
    expect(percentile(samples, 0.95)).toBe(29);
    expect(percentile(samples, 0.99)).toBe(30);
    expect(summarize(samples)).toEqual({
      n: 30,
      p50: 15,
      p95: 29,
      p99: 30,
      max: 30,
    });
  });

  it('600 mẫu (M7) ⇒ p95 là mẫu thứ 570, p99 là mẫu thứ 594 (nhỏ hơn max)', () => {
    const samples = Array.from({ length: 600 }, (_, i) => i + 1);
    const summary = summarize(samples);
    expect(summary.p95).toBe(570);
    expect(summary.p99).toBe(594);
    expect(summary.max).toBe(600);
  });

  it('biên: một mẫu ⇒ chính nó ở mọi phân vị; dãy rỗng ⇒ lỗi; không đổi thứ tự mảng đưa vào', () => {
    expect(summarize([7])).toEqual({ n: 1, p50: 7, p95: 7, p99: 7, max: 7 });
    expect(() => percentile([], 0.95)).toThrow();
    expect(() => summarize([])).toThrow();
    const input = [3, 1, 2];
    percentile(input, 0.5);
    expect(input).toEqual([3, 1, 2]);
  });

  it('measure: đúng 5 lần làm nóng và 30 lần đo, chỉ 30 lần được tính; đổi số lần được', async () => {
    let calls = 0;
    const summary = await measure(async () => {
      calls += 1;
    });
    expect(calls).toBe(35);
    expect(summary.n).toBe(30);
    expect(summary.p95).toBeGreaterThanOrEqual(0);

    calls = 0;
    const small = await measure(
      async () => {
        calls += 1;
      },
      { warmup: 2, runs: 4 },
    );
    expect(calls).toBe(6);
    expect(small.n).toBe(4);
  });

  it('measure: một lần chạy lỗi làm cả phép đo lỗi (không nuốt lỗi để số đo trông đẹp)', async () => {
    await expect(
      measure(async () => {
        throw new Error('lời gọi hỏng');
      }),
    ).rejects.toThrow('lời gọi hỏng');
  });
});

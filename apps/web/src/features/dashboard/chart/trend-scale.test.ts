import { describe, expect, it } from 'vitest';
import type { TrendPoint } from '../api/dashboard-api';
import {
  axisLabel,
  axisScale,
  barPercent,
  feesSummary,
  formatShortVnd,
  labelledIndexes,
  pointLabel,
  sumMoney,
  monotonePath,
  visitsSummary,
} from './trend-scale';

// dashboard F2 — hàm thuần của biểu đồ xu hướng (PLAN dashboard 7.7: DBD-01, DBD-02, DBD-03). Dữ liệu giả.

const day = (
  tuNgay: string,
  soLuong: number,
  hoanThanh = 0,
  tienKham = '0.00',
): TrendPoint => ({
  tuNgay,
  denNgay: tuNgay,
  soLuong,
  hoanThanh,
  tienKham,
});

describe('dashboard F2 — thang trục (DBD-01)', () => {
  it('DBD-01: bước "đẹp", đỉnh trục ≥ số lớn nhất, vạch bắt đầu ở 0', () => {
    expect(axisScale(3)).toEqual({ top: 3, ticks: [0, 1, 2, 3] });
    expect(axisScale(7)).toEqual({ top: 8, ticks: [0, 2, 4, 6, 8] });
    expect(axisScale(120)).toEqual({ top: 150, ticks: [0, 50, 100, 150] });
    expect(axisScale(1)).toEqual({ top: 1, ticks: [0, 1] });
  });

  it('DBD-01 (biên): toàn 0 ⇒ đỉnh 0, chỉ vạch 0; chiều cao cột 0, không NaN hay Infinity', () => {
    expect(axisScale(0)).toEqual({ top: 0, ticks: [0] });
    expect(barPercent(0, 0)).toBe(0);
    expect(barPercent(5, 0)).toBe(0);
    expect(barPercent(3, 4)).toBe(75);
  });
});

describe('dashboard F2 — nhãn (DBD-03)', () => {
  it('DBD-03: đơn vị ngày ⇒ "dd/mm" và ngày đầy đủ; tuần ⇒ ngày đầu tuần và "Tuần … – …"', () => {
    const week: TrendPoint = {
      tuNgay: '2026-11-30',
      denNgay: '2026-12-06',
      soLuong: 4,
      hoanThanh: 0,
      tienKham: '0.00',
    };
    expect(axisLabel(day('2026-12-03', 1))).toBe('03/12');
    expect(pointLabel(day('2026-12-03', 1), 'Ngay')).toBe('03/12/2026');
    expect(axisLabel(week)).toBe('30/11');
    expect(pointLabel(week, 'Tuan')).toBe('Tuần 30/11/2026 – 06/12/2026');
  });

  it('DBD-03: tuần bị cắt ở đầu khoảng (bắt đầu giữa tuần) vẫn ghi đúng hai đầu máy chủ trả', () => {
    expect(
      pointLabel({ tuNgay: '2026-12-03', denNgay: '2026-12-06' }, 'Tuan'),
    ).toBe('Tuần 03/12/2026 – 06/12/2026');
  });

  it('DBD-01: nhãn trục ngang tối đa khoảng 7 nhãn: 7 điểm ⇒ đủ 7; 62 ⇒ cách 9; 53 ⇒ cách 8; 1 ⇒ [0]; 0 ⇒ []', () => {
    expect(labelledIndexes(7)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(labelledIndexes(62)).toEqual([0, 9, 18, 27, 36, 45, 54]);
    expect(labelledIndexes(53)).toEqual([0, 8, 16, 24, 32, 40, 48]);
    expect(labelledIndexes(1)).toEqual([0]);
    expect(labelledIndexes(0)).toEqual([]);
  });
});

describe('dashboard F2 — tên truy cập (DBD-02)', () => {
  // F6 (02/12/2026): biểu đồ bỏ chuỗi "Lịch đặt mới"; tên truy cập của chuỗi "Số lượt khám" giữ đúng các ý của DBD-02
  const visits = (tuNgay: string, n: number) => day(tuNgay, 0, n);

  it('DBD-02: chuỗi (3, 2, 1, 2, 0, 0, 1) ⇒ tổng 9 và ngày cao nhất 01/12 (điểm đầu khi bằng nhau)', () => {
    const d0 = [3, 2, 1, 2, 0, 0, 1].map((n, i) =>
      visits(`2026-12-0${i + 1}`, n),
    );
    expect(visitsSummary(d0, 'Ngay')).toBe(
      'Số lượt khám theo ngày: tổng 9 lượt khám hoàn thành; cao nhất 3 lượt, ngày 01/12/2026.',
    );
    expect(
      visitsSummary([visits('2026-12-01', 2), visits('2026-12-02', 2)], 'Ngay'),
    ).toContain('ngày 01/12/2026');
  });

  it('DBD-02: theo tuần ⇒ nêu tuần cao nhất; toàn 0 hay không điểm ⇒ câu "chưa có"', () => {
    expect(
      visitsSummary(
        [
          { ...visits('2026-11-30', 1200), denNgay: '2026-12-06' },
          { ...visits('2026-12-07', 5), denNgay: '2026-12-13' },
        ],
        'Tuan',
      ),
    ).toBe(
      'Số lượt khám theo tuần: tổng 1.205 lượt khám hoàn thành; cao nhất 1.200 lượt, tuần 30/11/2026 – 06/12/2026.',
    );
    expect(visitsSummary([visits('2026-12-01', 0)], 'Ngay')).toBe(
      'Số lượt khám theo ngày: chưa có lượt khám hoàn thành nào.',
    );
    expect(visitsSummary([], 'Tuan')).toBe(
      'Số lượt khám theo tuần: chưa có lượt khám hoàn thành nào.',
    );
  });
});

describe('dashboard F6 — đường cong của biểu đồ đường `[đề xuất]`', () => {
  /** Mọi số trong lệnh `d` (toạ độ điểm và điểm điều khiển) */
  const numbers = (d: string) =>
    (d.match(/-?\d+(\.\d+)?(e-?\d+)?/g) ?? []).map(Number);

  it('DWB-20 `[đề xuất]`: không điểm ⇒ rỗng; một điểm ⇒ chỉ `M`; nhiều điểm ⇒ `M` rồi một đoạn `C` cho mỗi khoảng, đi qua đúng các điểm', () => {
    expect(monotonePath([])).toBe('');
    expect(monotonePath([{ x: 50, y: 20 }])).toBe('M50,20');
    const d = monotonePath([
      { x: 10, y: 100 },
      { x: 30, y: 40 },
      { x: 50, y: 70 },
    ]);
    expect(d.startsWith('M10,100')).toBe(true);
    expect(d.match(/C/g)).toHaveLength(2);
    expect(d.endsWith('30,40') || d.includes(' 30,40 C')).toBe(true);
    expect(d.endsWith('50,70')).toBe(true);
  });

  it('DWB-20 `[đề xuất]`: đường đơn điệu: điểm điều khiển không vượt khỏi khoảng y của các điểm (không vẽ xuống dưới 0, không có đỉnh giả); đoạn phẳng giữ phẳng', () => {
    const points = [
      { x: 5, y: 100 },
      { x: 15, y: 0 },
      { x: 25, y: 100 },
      { x: 35, y: 100 },
      { x: 45, y: 30 },
    ];
    const values = numbers(monotonePath(points));
    // Cặp (x, y) xen kẽ: lấy các y
    const ys = values.filter((_, i) => i % 2 === 1);
    for (const y of ys) {
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(100);
    }
    // Đoạn từ 25 tới 35 (cùng y 100) không võng
    expect(monotonePath(points)).toContain(
      'C28.333333333333332,100 31.666666666666668,100 35,100',
    );
  });
});

describe('dashboard F6 — trục tiền và tóm tắt hai chuỗi mới `[đề xuất]`', () => {
  it('DWB-15 `[đề xuất]`: nhãn trục tiền gọn như Make, dấu phẩy thập phân', () => {
    expect(formatShortVnd(0)).toBe('0');
    expect(formatShortVnd(600)).toBe('600');
    expect(formatShortVnd(440000)).toBe('440K');
    expect(formatShortVnd(1200000)).toBe('1,2M');
    expect(formatShortVnd(2000000)).toBe('2M');
    expect(formatShortVnd(3500000000)).toBe('3,5 tỷ');
  });

  it('DWB-15 `[đề xuất]`: cộng chuỗi tiền chính xác tới xu, kể cả tổng vượt 2^53 xu', () => {
    expect(sumMoney([])).toBe('0.00');
    expect(sumMoney(['0.10', '0.20'])).toBe('0.30');
    expect(sumMoney(['9999999999.99', '9999999999.99', '9999999999.99'])).toBe(
      '29999999999.97',
    );
    expect(sumMoney(['99999999999999.99', '0.01'])).toBe('100000000000000.00');
    expect(sumMoney(['5'])).toBe('5.00');
  });

  it('DWB-15 `[đề xuất]`: tóm tắt "Số lượt khám" và "Tiền khám đã thu" nêu tổng và điểm cao nhất; toàn 0 ⇒ câu "chưa có"', () => {
    const points = [
      day('2026-12-01', 3, 0, '440000.00'),
      day('2026-12-02', 2, 2, '220000.00'),
    ];
    expect(visitsSummary(points, 'Ngay')).toBe(
      'Số lượt khám theo ngày: tổng 2 lượt khám hoàn thành; cao nhất 2 lượt, ngày 02/12/2026.',
    );
    expect(feesSummary(points, 'Ngay', (amount) => `[${amount}]`)).toBe(
      'Tiền khám đã thu theo ngày: tổng [660000.00]; cao nhất [440000.00], ngày 01/12/2026.',
    );
    expect(visitsSummary([day('2026-12-01', 3)], 'Tuan')).toBe(
      'Số lượt khám theo tuần: chưa có lượt khám hoàn thành nào.',
    );
    expect(feesSummary([], 'Ngay', String)).toBe(
      'Tiền khám đã thu theo ngày: chưa có khoản thu nào.',
    );
  });
});

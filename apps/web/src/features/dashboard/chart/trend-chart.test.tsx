import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { AdminDashboard, TrendPoint } from '../api/dashboard-api';
import { FEES_EMPTY_TEXT, TrendChart, VISITS_EMPTY_TEXT } from './trend-chart';

// dashboard F2, F6 — khối biểu đồ theo thời gian (PLAN dashboard 7.7: DBD-01…DBD-04, mức GỌN; F6 02/12/2026: DWB-16, DWB-17 `[đề xuất]`). Từ F6 là biểu
// đồ ĐƯỜNG hai nút như Figma ("Tiền khám đã thu", "Số lượt khám"), không nút "Xem bảng số": bảng số chỉ cho trình đọc màn hình. Các ca DBD dùng chuỗi
// "Số lượt khám" (`hoanThanh`). DBD-04 chỉ khoá CẤU TRÚC chống tràn (happy-dom không đo bố cục).

afterEach(cleanup);

type Trend = AdminDashboard['xuHuong'];

/** `count` ngày liên tiếp từ 01/12/2026 với số lượt khám cho trước (lặp lại nếu thiếu). */
function days(count: number, values: number[]): Trend {
  const diem: TrendPoint[] = Array.from({ length: count }, (_, i) => {
    const date = new Date(Date.UTC(2026, 11, 1 + i)).toISOString().slice(0, 10);
    return {
      tuNgay: date,
      denNgay: date,
      soLuong: 0,
      hoanThanh: values[i % values.length] ?? 0,
      tienKham: '0.00',
    };
  });
  return { donVi: 'Ngay', diem };
}

/** `count` tuần thứ Hai đến Chủ nhật từ 30/11/2026, lượt khám tuần i là i. */
function weeks(count: number): Trend {
  const diem: TrendPoint[] = Array.from({ length: count }, (_, i) => ({
    tuNgay: new Date(Date.UTC(2026, 10, 30 + 7 * i)).toISOString().slice(0, 10),
    denNgay: new Date(Date.UTC(2026, 10, 36 + 7 * i))
      .toISOString()
      .slice(0, 10),
    soLuong: 0,
    hoanThanh: i,
    tienKham: '0.00',
  }));
  return { donVi: 'Tuan', diem };
}

const visits = (trend: Trend) =>
  render(<TrendChart initialMetric="hoanThanh" trend={trend} />);
const dots = () => screen.queryAllByTestId('trend-point');
/** Độ cao của từng chấm theo phần trăm vùng vẽ (0 là đáy) */
const heights = () =>
  dots().map((dot) => 100 - Number.parseFloat(dot.style.top));

describe('dashboard F2 — điểm và độ cao (DBD-01)', () => {
  it('DBD-01: chuỗi (3, 2, 1, 2, 0, 0, 1) ⇒ 7 chấm, cao tỉ lệ theo đỉnh trục 3, chấm giữa ô của nó; có đường và vùng tô', () => {
    visits(days(7, [3, 2, 1, 2, 0, 0, 1]));
    expect(dots()).toHaveLength(7);
    const h = heights();
    expect(h[0]).toBeCloseTo(100, 6);
    expect(h[1]).toBeCloseTo(66.667, 2);
    expect(h[2]).toBeCloseTo(33.333, 2);
    expect(h[4]).toBeCloseTo(0, 6);
    expect(Number.parseFloat(dots()[0]?.style.left ?? '')).toBeCloseTo(
      (0.5 / 7) * 100,
      6,
    );
    expect(screen.getByTestId('trend-line')).toHaveAttribute(
      'd',
      expect.stringMatching(/^M/),
    );
    expect(screen.queryByText(VISITS_EMPTY_TEXT)).not.toBeInTheDocument();
  });

  it('DBD-01 (biên): toàn 0 ⇒ không vẽ đường hay chấm, vẫn có trục, nhãn và câu rỗng', () => {
    visits(days(7, [0]));
    expect(dots()).toHaveLength(0);
    expect(screen.queryByTestId('trend-line')).toBeNull();
    expect(screen.getByText(VISITS_EMPTY_TEXT)).toBeInTheDocument();
    expect(screen.getAllByTestId('trend-axis-label')).toHaveLength(7);
  });

  it('DBD-01 (biên): một điểm ⇒ một chấm ở đỉnh, đường chỉ có điểm đầu; không điểm nào ⇒ không chấm, có câu rỗng', () => {
    visits(days(1, [4]));
    expect(heights()).toEqual([100]);
    expect(screen.getByTestId('trend-line').getAttribute('d')).not.toContain(
      'C',
    );
    cleanup();
    visits({ donVi: 'Ngay', diem: [] });
    expect(dots()).toHaveLength(0);
    expect(screen.getByText(VISITS_EMPTY_TEXT)).toBeInTheDocument();
  });

  it('DBD-01: 62 điểm ngày ⇒ 62 chấm, 7 nhãn trục; 53 điểm tuần ⇒ 53 chấm, mọi vị trí hữu hạn', () => {
    visits(days(62, [4, 0, 7, 1]));
    expect(dots()).toHaveLength(62);
    expect(screen.getAllByTestId('trend-axis-label')).toHaveLength(7);
    expect(Math.max(...heights())).toBeCloseTo(87.5, 6); // 7 trên đỉnh trục 8
    cleanup();
    visits(weeks(53));
    expect(dots()).toHaveLength(53);
    expect(heights().every(Number.isFinite)).toBe(true);
    expect(heights()[0]).toBeCloseTo(0, 6);
    expect(heights()[52]).toBeCloseTo((52 / 60) * 100, 6); // đỉnh trục 60 (bước 20)
  });
});

describe('dashboard F2 — truy cập (DBD-02)', () => {
  it('DBD-02: biểu đồ là `img` có tên tóm tắt; chữ trục và chấm ẩn khỏi trình đọc màn hình; KHÔNG có nút "Xem bảng số"', () => {
    visits(days(7, [3, 2, 1, 2, 0, 0, 1]));
    expect(
      screen.getByRole('img', {
        name: 'Số lượt khám theo ngày: tổng 9 lượt khám hoàn thành; cao nhất 3 lượt, ngày 01/12/2026.',
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('region', { name: 'Số lượt khám' }),
    ).toBeInTheDocument();
    for (const dot of dots())
      expect(dot).toHaveAttribute('aria-hidden', 'true');
    expect(
      screen.getAllByTestId('trend-axis-label')[0]?.parentElement,
    ).toHaveAttribute('aria-hidden', 'true');
    expect(screen.queryByRole('button', { name: 'Xem bảng số' })).toBeNull();
  });

  it('DBD-02: bảng số cho trình đọc màn hình (`sr-only`), đủ mọi điểm dù trục chỉ ghi 7 nhãn', () => {
    visits(days(7, [3, 2, 1, 2, 0, 0, 1]));
    const table = screen.getByRole('table', {
      name: 'Số lượt khám hoàn thành theo ngày',
    });
    expect(table.parentElement).toHaveClass('sr-only');
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((th) => th.textContent),
    ).toEqual(['Ngày', 'Số lượt khám hoàn thành']);
    expect(
      within(table)
        .getAllByRole('row')
        .slice(1)
        .map((row) => row.textContent),
    ).toEqual([
      '01/12/20263 lượt',
      '02/12/20262 lượt',
      '03/12/20261 lượt',
      '04/12/20262 lượt',
      '05/12/20260 lượt',
      '06/12/20260 lượt',
      '07/12/20261 lượt',
    ]);
    cleanup();
    visits(days(62, [1]));
    expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(
      63,
    );
  });
});

describe('dashboard F2 — đơn vị (DBD-03)', () => {
  it('DBD-03: đơn vị tuần ⇒ chú thích "theo tuần", nhãn trục ngày đầu tuần, bảng cột "Tuần"', () => {
    visits(weeks(3));
    expect(
      screen.getByText(/theo tuần \(thứ Hai đến Chủ nhật\)/),
    ).toBeInTheDocument();
    expect(
      screen.getAllByTestId('trend-axis-label').map((el) => el.textContent),
    ).toEqual(['30/11', '07/12', '14/12']);
    const table = screen.getByRole('table', {
      name: 'Số lượt khám hoàn thành theo tuần',
    });
    expect(within(table).getAllByRole('columnheader')[0]).toHaveTextContent(
      'Tuần',
    );
    expect(
      within(table).getByRole('rowheader', {
        name: 'Tuần 07/12/2026 – 13/12/2026',
      }),
    ).toBeInTheDocument();
  });

  it('DBD-03: đơn vị ngày ⇒ nhãn "dd/mm" của từng ngày', () => {
    visits(days(3, [1]));
    expect(
      screen.getAllByTestId('trend-axis-label').map((el) => el.textContent),
    ).toEqual(['01/12', '02/12', '03/12']);
  });
});

describe('dashboard F2 — chống tràn ngang (DBD-04, cấu trúc)', () => {
  it('DBD-04: SVG co theo khung (`w-full`, viewBox, không chiều rộng cố định); khối `min-w-0`', () => {
    visits(days(62, [2]));
    const svg = screen.getByRole('img');
    expect(svg).toHaveClass('w-full');
    expect(svg).not.toHaveAttribute('width');
    expect(svg).toHaveAttribute('preserveAspectRatio', 'none');
    expect(screen.getByRole('region')).toHaveClass('min-w-0');
    expect(svg.parentElement?.parentElement).toHaveClass('min-w-0');
  });
});

describe('dashboard F6 — hai nút của biểu đồ `[đề xuất]`', () => {
  const sample: Trend = {
    donVi: 'Ngay',
    diem: [
      {
        tuNgay: '2026-12-01',
        denNgay: '2026-12-01',
        soLuong: 3,
        hoanThanh: 0,
        tienKham: '440000.00',
      },
      {
        tuNgay: '2026-12-02',
        denNgay: '2026-12-02',
        soLuong: 2,
        hoanThanh: 2,
        tienKham: '220000.00',
      },
      {
        tuNgay: '2026-12-03',
        denNgay: '2026-12-03',
        soLuong: 1,
        hoanThanh: 1,
        tienKham: '0.00',
      },
    ],
  };

  it('DWB-16 `[đề xuất]`: mặc định "Tiền khám đã thu" (tiêu đề, `aria-pressed`, đường theo tiền, trục gọn, bảng tiền); đổi nút thì đổi tiêu đề, đường và bảng', () => {
    render(<TrendChart trend={sample} />);
    expect(
      screen.getByRole('region', { name: 'Tiền khám đã thu' }),
    ).toBeInTheDocument();
    const group = screen.getByRole('group', { name: 'Số liệu của biểu đồ' });
    const buttons = within(group).getAllByRole('button');
    // Như Figma: đúng hai nút, không còn "Lịch đặt mới"
    expect(buttons.map((b) => b.textContent)).toEqual([
      'Tiền khám đã thu',
      'Số lượt khám',
    ]);
    expect(buttons.map((b) => b.getAttribute('aria-pressed'))).toEqual([
      'true',
      'false',
    ]);
    for (const button of buttons) expect(button).toHaveClass('min-h-11');
    // Đỉnh trục tiền: 440.000 ⇒ bước 200.000, đỉnh 600.000; chấm 01/12 cao 440/600
    expect(heights()[0]).toBeCloseTo((440000 / 600000) * 100);
    expect(screen.getByText('600K')).toBeInTheDocument();
    expect(screen.getByRole('img')).toHaveAccessibleName(
      'Tiền khám đã thu theo ngày: tổng 660.000đ; cao nhất 440.000đ, ngày 01/12/2026.',
    );
    expect(dots()[0]).toHaveAttribute('title', '01/12/2026: 440.000đ');
    const table = screen.getByRole('table', {
      name: 'Tiền khám đã thu theo ngày',
    });
    expect(
      within(table)
        .getAllByRole('row')
        .slice(1)
        .map((row) => row.textContent),
    ).toEqual(['01/12/2026440.000đ', '02/12/2026220.000đ', '03/12/20260đ']);

    fireEvent.click(
      within(group).getByRole('button', { name: 'Số lượt khám' }),
    );
    expect(
      screen.getByRole('region', { name: 'Số lượt khám' }),
    ).toBeInTheDocument();
    expect(
      within(group).getByRole('button', { name: 'Số lượt khám' }),
    ).toHaveAttribute('aria-pressed', 'true');
    // Đỉnh 2: chấm 0, 2, 1
    expect(heights().map((h) => Math.round(h))).toEqual([0, 100, 50]);
    expect(
      screen.getByRole('table', { name: 'Số lượt khám hoàn thành theo ngày' }),
    ).toBeInTheDocument();
  });

  it('DWB-17 `[đề xuất]`: mỗi chuỗi toàn 0 thì có câu rỗng riêng; chuỗi khác vẫn vẽ', () => {
    const noMoney: Trend = {
      donVi: 'Ngay',
      diem: sample.diem.map((point) => ({ ...point, tienKham: '0.00' })),
    };
    render(<TrendChart trend={noMoney} />);
    expect(screen.getByText(FEES_EMPTY_TEXT)).toBeInTheDocument();
    expect(dots()).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: 'Số lượt khám' }));
    expect(screen.queryByText(VISITS_EMPTY_TEXT)).not.toBeInTheDocument();
    expect(dots()).toHaveLength(3);
  });
});

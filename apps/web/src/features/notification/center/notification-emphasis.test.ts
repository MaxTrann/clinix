import { describe, expect, it } from 'vitest';
import { splitEmphasis } from './notification-emphasis';

// Sửa UI trước demo, mục 3 (WTB-08 [đề xuất] NCE-nn): mã lịch hẹn, giờ, ngày, số tiền trong nội dung chi tiết được tách riêng để in đậm.
// Câu mẫu theo đúng dạng chữ API đang gửi (`appointments/notifications`, `wallet/*`, `admin/branch-change-requests`).

const strongOf = (text: string) =>
  splitEmphasis(text)
    .filter((part) => part.strong)
    .map((part) => part.text);

describe('splitEmphasis', () => {
  it('WTB-08 NCE-01 mã lịch hẹn và cặp "giờ ngày"', () => {
    expect(
      strongOf(
        'Lịch hẹn CLX-20261217-PCVKR đã được xác nhận: Khám với bác sĩ Mẫu lúc 11:00 ngày 18/12/2026 tại CLINIX Mẫu 1.',
      ),
    ).toEqual(['CLX-20261217-PCVKR', '11:00 ngày 18/12/2026']);
  });

  it('WTB-08 NCE-02 "giờ ngày" liền nhau hai bên mũi tên đổi lịch', () => {
    expect(
      strongOf(
        'Lịch hẹn CLX-20261217-PCVKR đã đổi sang CLX-20261217-H7VJR: 14:00 18/12/2026 → 15:00 18/12/2026, bác sĩ Mẫu.',
      ),
    ).toEqual([
      'CLX-20261217-PCVKR',
      'CLX-20261217-H7VJR',
      '14:00 18/12/2026',
      '15:00 18/12/2026',
    ]);
  });

  it('WTB-08 NCE-03 số tiền có dấu chấm ngăn nghìn, có phần lẻ; phần trăm không in đậm', () => {
    expect(strongOf('Hoàn dự kiến 50.000đ (50% tiền cọc).')).toEqual([
      '50.000đ',
    ]);
    expect(strongOf('Đã hoàn 1.350.000,50đ vào ví, còn 0đ.')).toEqual([
      '1.350.000,50đ',
      '0đ',
    ]);
  });

  it('WTB-08 NCE-04 ngày đứng riêng, giờ đứng riêng', () => {
    expect(
      strongOf('Ca 07:30 - 11:30 bị hủy. Ngày áp dụng: 10/11/2026.'),
    ).toEqual(['07:30', '11:30', '10/11/2026']);
  });

  it.each([
    // Không đúng bảng chữ của mã (có I, L, O, U) hay sai độ dài
    'Mã CLX-20261217-PIVKR và CLX-20261217-PCVK.',
    'Mã CLX-20261217-PCVKRA, XCLX-20261217-PCVKR.',
    // Dính vào chữ hay số khác
    'Phiên bản 1.2.3, 5đồng, 100.000đồng, 12:345, 1/12/2026, 10/11/20261.',
    'Không có gì đặc biệt.',
  ])('WTB-08 NCE-05 không nhận nhầm: %s', (text) => {
    expect(strongOf(text)).toEqual([]);
  });

  it('WTB-08 NCE-06 ghép các mảnh lại đúng nguyên văn, kể cả xuống dòng và thẻ HTML', () => {
    const text =
      '<b>CLX-20261217-PCVKR</b>\nlúc 09:00 ngày 10/11/2026: 200.000đ';
    expect(
      splitEmphasis(text)
        .map((part) => part.text)
        .join(''),
    ).toBe(text);
    expect(splitEmphasis('')).toEqual([]);
  });

  it('WTB-08 NCE-07 gọi hai lần cho cùng kết quả (biểu thức cờ `g` không giữ trạng thái giữa hai lần)', () => {
    const text = 'Lúc 09:00 ngày 10/11/2026.';
    expect(splitEmphasis(text)).toEqual(splitEmphasis(text));
  });
});

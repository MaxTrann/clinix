import { readTopupPrefill, topupPrefillState } from './topup-prefill';

// Góp ý khảo sát 18/12/2026 (G2 nhẹ): số tiền còn thiếu đi từ Bước 5 hay trang thanh toán cọc sang trang ví qua `location.state` của liên kết. Mã ca TPF-nn là [đề xuất].
describe('TPF-01 dựng state', () => {
  it('TPF-01 chuỗi decimal của máy chủ ⇒ đúng một khoá `soTienThieu` giữ NGUYÊN chuỗi', () => {
    expect(topupPrefillState('70000.00')).toStrictEqual({
      soTienThieu: '70000.00',
    });
    expect(topupPrefillState('50000')).toStrictEqual({ soTienThieu: '50000' });
  });

  it.each([
    ['null', null],
    ['undefined', undefined],
    ['rỗng', ''],
    ['chữ', 'abc'],
    ['âm', '-5000.00'],
    ['có khoảng trắng', ' 5000 '],
    ['dấu phẩy nghìn', '5,000'],
    ['dấu chấm nghìn', '5.000.000'],
    ['khoa học', '1e5'],
    ['chấm cuối', '5000.'],
  ])('TPF-01 %s ⇒ không đính state nào (liên kết như cũ)', (_name, value) => {
    expect(topupPrefillState(value)).toBeUndefined();
  });
});

describe('TPF-02 đọc state: nghiêm', () => {
  it('TPF-02 state do chính trình dựng sinh ra ⇒ phần nguyên đồng', () => {
    expect(readTopupPrefill(topupPrefillState('70000.00'))).toBe('70000');
    expect(readTopupPrefill(topupPrefillState('70000'))).toBe('70000');
    // phần lẻ bị cắt, không làm tròn (dữ liệu thật là đồng nguyên)
    expect(readTopupPrefill({ soTienThieu: '12345.99' })).toBe('12345');
    expect(readTopupPrefill({ soTienThieu: '0.50' })).toBe('0');
  });

  it.each([
    ['null', null],
    ['undefined', undefined],
    ['chuỗi', '70000'],
    ['số', 70000],
    ['mảng', [{ soTienThieu: '70000' }]],
    ['đối tượng rỗng', {}],
    ['khoá khác', { amount: '70000' }],
    ['giá trị không phải chuỗi', { soTienThieu: 70000 }],
    ['giá trị null', { soTienThieu: null }],
    ['chuỗi hỏng', { soTienThieu: '70.000đ' }],
    ['chuỗi âm', { soTienThieu: '-1' }],
    ['chuỗi rỗng', { soTienThieu: '' }],
    ['thừa một khoá', { soTienThieu: '70000.00', thua: 1 }],
    [
      'thừa khoá của luồng khác',
      { soTienThieu: '70000', backFrom: 'TongQuan' },
    ],
    ['khoá của luồng khác thay thế', { rescheduleNotice: 'x' }],
  ])('TPF-02 %s ⇒ null', (_name, state) => {
    expect(readTopupPrefill(state)).toBeNull();
  });

  it('TPF-02 khoá nằm ở nguyên mẫu (không phải của chính đối tượng) không được tin', () => {
    const inherited = Object.create({ soTienThieu: '70000' }) as unknown;
    expect(readTopupPrefill(inherited)).toBeNull();
  });
});

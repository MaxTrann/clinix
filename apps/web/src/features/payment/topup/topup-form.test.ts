import { describe, expect, it } from 'vitest';
import {
  amountProblem,
  digitsOf,
  isAllowedRedirect,
  knownGateways,
  prefillAmount,
  quickAmountsWithin,
} from './topup-form';

// payment F2: luật thuần của tab Nạp tiền. Mã test case theo PLAN payment 7 (WNT).
const LIMITS = { toiThieu: '50000.00', toiDa: '2000000.00' };

describe('topup-form (payment F2)', () => {
  it('WNT-01 chỉ giữ cổng web biết, đúng thứ tự Figma (VNPAY trước MoMo), bỏ tên lạ và trùng', () => {
    expect(knownGateways(['MoMo', 'VNPay'])).toEqual(['VNPay', 'MoMo']);
    expect(knownGateways(['VNPay', 'VNPay', 'Vi', 'vnpay'])).toEqual(['VNPay']);
    expect(knownGateways([])).toEqual([]);
  });

  it('WNT-02 hạn mức: đúng bằng tối thiểu và tối đa được nhận (biên); dưới, trên, rỗng, toàn số 0 bị chặn', () => {
    expect(amountProblem('50000', LIMITS)).toBeNull();
    expect(amountProblem('2000000', LIMITS)).toBeNull();
    expect(amountProblem('49999', LIMITS)).toBe('outOfRange');
    expect(amountProblem('2000001', LIMITS)).toBe('outOfRange');
    expect(amountProblem('9999999999', LIMITS)).toBe('outOfRange');
    expect(amountProblem('', LIMITS)).toBe('required');
    expect(amountProblem('0', LIMITS)).toBe('required');
  });

  it('WNT-02 ô nhập chỉ giữ chữ số, bỏ số 0 đầu, tối đa 10 chữ số; mức nhanh ngoài hạn mức bị ẩn', () => {
    expect(digitsOf('200.000')).toBe('200000');
    expect(digitsOf(' 1 000 000đ ')).toBe('1000000');
    expect(digitsOf('00050000')).toBe('50000');
    expect(digitsOf('-5e3')).toBe('53');
    expect(digitsOf('123456789012')).toBe('1234567890');
    expect(quickAmountsWithin(LIMITS)).toHaveLength(6);
    expect(
      quickAmountsWithin({ toiThieu: '100000.00', toiDa: '500000.00' }),
    ).toEqual(['100000', '200000', '500000']);
  });

  it('WNT-03 ★ chỉ chuyển tới URL https của host cho phép; http, host lạ, host giả mạo đuôi, URL hỏng bị từ chối', () => {
    expect(
      isAllowedRedirect(
        'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html?a=1',
      ),
    ).toBe(true);
    expect(
      isAllowedRedirect(
        'https://sandbox.vnpaytest.vn/paymentv2/vpcpay.html?a=1',
      ),
    ).toBe(true);
    for (const bad of [
      'http://sandbox.vnpayment.vn/paymentv2/vpcpay.html',
      'https://evil.example/vpcpay.html',
      'https://sandbox.vnpayment.vn.evil.example/x',
      'https://evilsandbox.vnpayment.vn/x',
      'http://sandbox.vnpaytest.vn/paymentv2/vpcpay.html',
      'https://sandbox.vnpaytest.vn.evil.example/x',
      'https://evilsandbox.vnpaytest.vn/x',
      'https://vnpaytest.vn/x',
      'javascript:alert(1)',
      '/benh-nhan/vi-cua-toi',
      'không phải url',
    ])
      expect(isAllowedRedirect(bad)).toBe(false);
  });
});

// Góp ý khảo sát 18/12/2026 (G2 nhẹ): ô "Số tiền nạp" điền sẵn số còn thiếu, nhưng không bao giờ điền số mà máy chủ sẽ từ chối. Mã ca TPF-nn là [đề xuất].
describe('TPF-10 prefillAmount: số điền sẵn theo hạn mức', () => {
  it.each([
    ['70000', '70000', 'trong hạn mức ⇒ giữ nguyên'],
    ['50000', '50000', 'đúng bằng tối thiểu (biên) ⇒ giữ nguyên'],
    ['2000000', '2000000', 'đúng bằng tối đa (biên) ⇒ giữ nguyên'],
    ['49999', '50000', 'dưới tối thiểu 1 đồng ⇒ nâng lên tối thiểu'],
    ['1', '50000', 'một đồng ⇒ nâng lên tối thiểu'],
    ['2000001', '', 'trên tối đa 1 đồng ⇒ không điền'],
    [
      '99999999999999',
      '',
      'số rất lớn (hơn 10 chữ số) ⇒ không điền, không bị cắt cụt thành số khác',
    ],
    ['0', '', 'bằng 0 ⇒ không điền'],
    ['000', '', 'toàn số 0 ⇒ không điền'],
    ['', '', 'rỗng ⇒ không điền'],
    ['0070000', '70000', 'số 0 đầu bị bỏ'],
  ])('TPF-10 %s ⇒ "%s" (%s)', (shortfall, expected) => {
    expect(prefillAmount(shortfall, LIMITS)).toBe(expected);
  });

  it('TPF-10 vắng số còn thiếu (null, undefined) ⇒ không điền', () => {
    expect(prefillAmount(null, LIMITS)).toBe('');
    expect(prefillAmount(undefined, LIMITS)).toBe('');
  });

  it('TPF-10 chuỗi không phải chữ số ⇒ không điền (phòng thủ: đầu vào đã qua `readTopupPrefill` nhưng hàm không tin)', () => {
    for (const bad of ['abc', '-5000', '70.5', '7e4', ' 70000'])
      expect(prefillAmount(bad, LIMITS)).toBe('');
  });

  it('TPF-10 theo HẠN MỨC MÁY CHỦ TRẢ, không theo số cứng: hạn mức khác ⇒ kết quả khác', () => {
    const narrow = { toiThieu: '100000.00', toiDa: '500000.00' };
    expect(prefillAmount('70000', narrow)).toBe('100000');
    expect(prefillAmount('300000', narrow)).toBe('300000');
    expect(prefillAmount('600000', narrow)).toBe('');
  });

  it('TPF-10 kết quả điền được luôn qua `amountProblem` (không bao giờ điền số bị từ chối)', () => {
    for (const shortfall of ['1', '49999', '50000', '123456', '2000000'])
      expect(
        amountProblem(prefillAmount(shortfall, LIMITS), LIMITS),
      ).toBeNull();
  });
});

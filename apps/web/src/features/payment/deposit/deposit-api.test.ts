import { describe, expect, it } from 'vitest';
import { UnexpectedResponseError } from '../../../shared/api/errors';
import { previewBody } from '../testing/fake-deposit-api';
import { parseDepositPreview } from './deposit-api';

// TT-06 (Đại chốt 02/12/2026): bộ đọc `payment-preview` đủ 7 khoá, `soTienThieu` do máy chủ tính. UITT-10 là [đề xuất]. Dữ liệu mâu thuẫn là phản hồi hỏng (đóng khi lỗi).
const SHORT = {
  duSoDu: false,
  soDuKhaDung: '40000.00',
  soDuSauThanhToan: null,
  soTienThieu: '60000.00',
};

describe('parseDepositPreview — số còn thiếu (UITT-10)', () => {
  it('UITT-10 đủ 7 khoá; đủ tiền ⇒ `soTienThieu` null, số giữ NGUYÊN CHUỖI', () => {
    const result = parseDepositPreview(previewBody());
    expect(Object.keys(result).sort()).toEqual([
      'duSoDu',
      'hanThanhToan',
      'soDuKhaDung',
      'soDuSauThanhToan',
      'soTienCan',
      'soTienThieu',
      'thoiGianMayChu',
    ]);
    expect(result.duSoDu).toBe(true);
    expect(result.soTienThieu).toBeNull();
  });

  it('UITT-10 thiếu tiền ⇒ giữ nguyên chuỗi số thiếu của máy chủ, kể cả số lớn hơn 2^53 và "0.10" (không qua Number)', () => {
    for (const soTienThieu of ['60000.00', '9007199254740993.10', '0.10']) {
      const result = parseDepositPreview(
        previewBody({ ...SHORT, soTienThieu }),
      );
      expect(result.duSoDu).toBe(false);
      expect(result.soTienThieu).toBe(soTienThieu);
    }
  });

  it.each<[string, Record<string, unknown>]>([
    ['thiếu khoá `soTienThieu`', { soTienThieu: undefined }],
    ['`soTienThieu` là số', { ...SHORT, soTienThieu: 60000 }],
    ['`soTienThieu` sai dạng', { ...SHORT, soTienThieu: '60.000đ' }],
    ['`soTienThieu` âm', { ...SHORT, soTienThieu: '-1.00' }],
    ['thiếu tiền mà `soTienThieu` null', { ...SHORT, soTienThieu: null }],
    ['thiếu tiền mà `soTienThieu` "0.00"', { ...SHORT, soTienThieu: '0.00' }],
    ['đủ tiền mà vẫn có `soTienThieu`', { soTienThieu: '1.00' }],
  ])(
    'UITT-10 phản hồi mâu thuẫn hay sai hình ⇒ UnexpectedResponseError: %s',
    (_name, patch) => {
      expect(() => parseDepositPreview(previewBody(patch))).toThrow(
        UnexpectedResponseError,
      );
    },
  );
});

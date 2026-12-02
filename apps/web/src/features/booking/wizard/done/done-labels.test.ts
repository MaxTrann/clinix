import { describe, expect, it } from 'vitest';
import { doctorFullName, examineeLine } from './done-labels';

// booking UI6 (B6-02, B6-03): chữ ghép của phiếu hẹn Bước 6. Mã UI6-09 là [đề xuất]. Hàm thuần, không DOM.
describe('UI6-09 doctorFullName', () => {
  it.each([
    ['BS', 'BS. Lê Thảo Vy'],
    ['ThS_BS', 'ThS.BS. Lê Thảo Vy'],
    ['TS_BS', 'TS.BS. Lê Thảo Vy'],
    ['PGS_TS_BS', 'PGS.TS.BS. Lê Thảo Vy'],
    ['GS_TS_BS', 'GS.TS.BS. Lê Thảo Vy'],
    // Số La Mã CKI, CKII: KHÔNG chấm (Make `title name`: "BS.CKII Trần Quốc Huy")
    ['BS_CKI', 'BS.CKI Lê Thảo Vy'],
    ['BS_CKII', 'BS.CKII Lê Thảo Vy'],
  ])('mã %s ⇒ "%s"', (code, expected) => {
    expect(doctorFullName(code, 'Lê Thảo Vy')).toBe(expected);
  });

  it('ca âm: mã lạ hiện nguyên mã rồi chấm; mã trùng khoá của nguyên mẫu ("constructor") không trúng; mã rỗng chỉ còn họ tên', () => {
    expect(doctorFullName('ChucDanhLa', 'Lê Thảo Vy')).toBe(
      'ChucDanhLa. Lê Thảo Vy',
    );
    expect(doctorFullName('constructor', 'Lê Thảo Vy')).toBe(
      'constructor. Lê Thảo Vy',
    );
    expect(doctorFullName('', 'Lê Thảo Vy')).toBe('Lê Thảo Vy');
  });
});

describe('UI6-09 examineeLine', () => {
  it.each([
    ['Cha', 'Cha'],
    ['Me', 'Mẹ'],
    ['Vo', 'Vợ'],
    ['Chong', 'Chồng'],
    ['Con', 'Con'],
    ['AnhChiEm', 'Anh/Chị/Em'],
    ['OngBa', 'Ông/Bà'],
    ['Khac', 'Khác'],
  ])('người thân quan hệ %s ⇒ "<tên> · %s"', (moiQuanHe, label) => {
    expect(
      examineeLine({ hoTen: 'Bùi Minh Khoa', laBanThan: false, moiQuanHe }),
    ).toBe(`Bùi Minh Khoa · ${label}`);
  });

  it('bản thân ⇒ "<tên> · Bản thân", bỏ qua trường quan hệ', () => {
    expect(
      examineeLine({ hoTen: 'Nguyễn Văn A', laBanThan: true, moiQuanHe: null }),
    ).toBe('Nguyễn Văn A · Bản thân');
    expect(
      examineeLine({
        hoTen: 'Nguyễn Văn A',
        laBanThan: true,
        moiQuanHe: 'Con',
      }),
    ).toBe('Nguyễn Văn A · Bản thân');
  });

  it('ca âm: người thân mà mã lạ, thiếu mã hay trùng khoá nguyên mẫu ⇒ "Người thân", không lộ mã thô', () => {
    for (const moiQuanHe of ['HangXom', 'constructor', '', null]) {
      expect(
        examineeLine({ hoTen: 'Bùi Minh Khoa', laBanThan: false, moiQuanHe }),
      ).toBe('Bùi Minh Khoa · Người thân');
    }
  });
});

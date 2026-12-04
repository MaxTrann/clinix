import { describe, expect, it } from 'vitest';
import {
  doctorNameWithDottedTitle,
  doctorNameWithTitle,
  doctorTitleLabel,
} from './doctor-title';

// TQ-03 (Đại chốt 02/12/2026): thẻ, bảng lịch hẹn và Tổng quan Bệnh nhân ghi chức danh KHÔNG chấm trước họ tên. Mã UICD là [đề xuất]. Hàm thuần, không DOM.
describe('UICD-04 doctorNameWithTitle: không chấm sau chức danh', () => {
  it.each([
    ['BS', 'BS Nguyễn Minh Anh'],
    ['BS_CKI', 'BS.CKI Nguyễn Minh Anh'],
    ['BS_CKII', 'BS.CKII Nguyễn Minh Anh'],
    ['ThS_BS', 'ThS.BS Nguyễn Minh Anh'],
    ['TS_BS', 'TS.BS Nguyễn Minh Anh'],
    ['PGS_TS_BS', 'PGS.TS.BS Nguyễn Minh Anh'],
    ['GS_TS_BS', 'GS.TS.BS Nguyễn Minh Anh'],
  ])('mã %s ⇒ "%s"', (code, expected) => {
    expect(doctorNameWithTitle(code, 'Nguyễn Minh Anh')).toBe(expected);
  });

  it('ca âm: mã lạ hiện nguyên mã; "constructor" không trúng khoá nguyên mẫu; mã rỗng chỉ còn họ tên', () => {
    expect(doctorNameWithTitle('ChucDanhLa', 'Lê Thảo Vy')).toBe(
      'ChucDanhLa Lê Thảo Vy',
    );
    expect(doctorNameWithTitle('constructor', 'Lê Thảo Vy')).toBe(
      'constructor Lê Thảo Vy',
    );
    expect(doctorNameWithTitle('', 'Lê Thảo Vy')).toBe('Lê Thảo Vy');
  });
});

describe('UICD-05 doctorNameWithDottedTitle: kiểu phiếu hẹn Bước 6 giữ nguyên', () => {
  it.each([
    ['BS', 'BS. Lê Thảo Vy'],
    ['ThS_BS', 'ThS.BS. Lê Thảo Vy'],
    ['BS_CKI', 'BS.CKI Lê Thảo Vy'],
    ['BS_CKII', 'BS.CKII Lê Thảo Vy'],
    ['ChucDanhLa', 'ChucDanhLa. Lê Thảo Vy'],
    ['', 'Lê Thảo Vy'],
  ])('mã "%s" ⇒ "%s"', (code, expected) => {
    expect(doctorNameWithDottedTitle(code, 'Lê Thảo Vy')).toBe(expected);
  });

  it('bảng nhãn gốc: mã ENUM sang nhãn có dấu chấm giữa các phần', () => {
    expect(doctorTitleLabel('PGS_TS_BS')).toBe('PGS.TS.BS');
    expect(doctorTitleLabel('constructor')).toBe('constructor');
  });
});

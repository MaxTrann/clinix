import { receptionRowState } from './reception-row-action.js';

// Việc làm được trên một dòng lịch `DaXacNhan` của Tổng quan Lễ tân. Mã TQLT-nn là [đề xuất] (PLAN dashboard 7.8).
// Cửa sổ minh hoạ: hẹn 10:00, trước 30 phút, sau 15 phút ⇒ [09:30:00, 10:15:00] ĐÓNG hai đầu.
const at = (time: string) => new Date(`2026-12-04T${time}+07:00`);
const stateAt = (now: string, conPhaiThu: string) =>
  receptionRowState(
    { now: at(now), thoiGian: at('10:00:00'), truocPhut: 30, sauPhut: 15 },
    conPhaiThu,
  );

describe('TQLT-01 cửa sổ tiếp đón: đúng mốc đầu, mốc cuối và lệch 1 giây', () => {
  it.each([
    ['09:29:59', 'ChuaDenGio'],
    ['09:30:00', 'ThuTienTiepDon'],
    ['10:00:00', 'ThuTienTiepDon'],
    ['10:15:00', 'ThuTienTiepDon'],
    ['10:15:01', 'QuaGio'],
  ] as const)('còn phải thu, lúc %s ⇒ %s', (now, thaoTac) => {
    expect(stateAt(now, '200000.00').thaoTac).toBe(thaoTac);
  });

  it.each([
    ['09:29:59', 'ChuaDenGio'],
    ['09:30:00', 'TiepDon'],
    ['10:15:00', 'TiepDon'],
    ['10:15:01', 'QuaGio'],
  ] as const)('đã đủ tiền, lúc %s ⇒ %s', (now, thaoTac) => {
    expect(stateAt(now, '0.00').thaoTac).toBe(thaoTac);
  });
});

describe('TQLT-02 mốc bắt đầu tiếp đón và số tiền nhỏ nhất', () => {
  it('chỉ `ChuaDenGio` có `tiepDonTu`, đúng bằng giờ hẹn trừ 30 phút', () => {
    expect(stateAt('08:00:00', '0.00').tiepDonTu).toStrictEqual(at('09:30:00'));
    for (const now of ['09:30:00', '10:15:01'])
      expect(stateAt(now, '0.00').tiepDonTu).toBeNull();
  });

  it('"0", "0.0" là đã đủ; còn 0,01 vẫn phải thu', () => {
    for (const owed of ['0', '0.0', '0.00'])
      expect(stateAt('10:00:00', owed).thaoTac).toBe('TiepDon');
    expect(stateAt('10:00:00', '0.01').thaoTac).toBe('ThuTienTiepDon');
  });
});

import { describe, expect, it } from 'vitest';
import {
  APPOINTMENT_BACK_SOURCES,
  appointmentBackState,
  readAppointmentBack,
} from './appointment-back';

// "Quay lại đúng nơi" của chi tiết lịch hẹn Bệnh nhân (góp ý của Trung, 18/12/2026). Mã QL-nn là [đề xuất] (chưa có trong PLAN booking).
// Hàm đọc chạy trên giá trị của lịch sử trình duyệt nên phải nghiêm: khoá lạ, kiểu lạ, `backSearch` lạ ⇒ `null`.

describe('appointment-back (QL)', () => {
  it('QL-01 ba khoá của danh sách trắng đúng thứ tự', () => {
    expect([...APPOINTMENT_BACK_SOURCES]).toEqual([
      'TongQuan',
      'HoSoKham',
      'ThongBao',
    ]);
  });

  it.each(APPOINTMENT_BACK_SOURCES)(
    'QL-02 dựng rồi đọc lại (%s): khoá và search nguyên vẹn',
    (from) => {
      expect(readAppointmentBack(appointmentBackState(from))).toEqual({
        from,
        search: '',
      });
      expect(
        readAppointmentBack(appointmentBackState(from, '?ca=CP1&x=%C3%A1')),
      ).toEqual({ from, search: '?ca=CP1&x=%C3%A1' });
    },
  );

  it('QL-02 hình dạng state đúng hai khoá `backFrom`, `backSearch` (không có khoá nào khác, không có đường dẫn)', () => {
    expect(appointmentBackState('ThongBao', '?loc=chua-doc&trang=2')).toEqual({
      backFrom: 'ThongBao',
      backSearch: '?loc=chua-doc&trang=2',
    });
  });

  it('QL-03 `backSearch` vắng ⇒ search rỗng (nơi nguồn không có query)', () => {
    expect(readAppointmentBack({ backFrom: 'TongQuan' })).toEqual({
      from: 'TongQuan',
      search: '',
    });
  });

  it.each([
    ['không có state', undefined],
    ['null', null],
    ['chuỗi', 'TongQuan'],
    ['số', 1],
    ['mảng', [{ backFrom: 'TongQuan' }]],
    ['đối tượng rỗng', {}],
    ['listSearch của danh sách (không phải khoá mới)', { listSearch: '?a=1' }],
    ['khoá lạ', { backFrom: 'LeTan' }],
    ['khoá sai hoa thường', { backFrom: 'tongquan' }],
    ['khoá có khoảng trắng', { backFrom: 'TongQuan ' }],
    ['khoá không phải chuỗi', { backFrom: 1 }],
    ['khoá là đối tượng', { backFrom: { toString: () => 'TongQuan' } }],
    ['đường dẫn thay cho khoá', { backFrom: '/admin' }],
  ])('QL-04 state không hợp lệ (%s) ⇒ null', (_label, state) => {
    expect(readAppointmentBack(state)).toBeNull();
  });

  it.each([
    ['không bắt đầu bằng ?', 'ca=CP1'],
    ['đường dẫn', '/admin?x=1'],
    ['địa chỉ ngoài', 'https://evil.example/?x=1'],
    ['javascript', 'javascript:alert(1)'],
    ['khoảng trắng đầu', ' ?ca=1'],
    ['số', 1],
    ['null', null],
    ['đối tượng', { search: '?a=1' }],
  ])(
    'QL-05 `backSearch` không hợp lệ (%s) ⇒ null, không chỉ nhận một nửa',
    (_label, backSearch) => {
      expect(
        readAppointmentBack({ backFrom: 'HoSoKham', backSearch }),
      ).toBeNull();
    },
  );

  it('QL-07 khoá thừa như `pathname`, `to` trong state bị bỏ: kết quả chỉ có khoá và search, không bao giờ mang đường dẫn', () => {
    const read = readAppointmentBack({
      backFrom: 'TongQuan',
      pathname: '/admin',
      to: 'https://evil.example',
    });
    expect(read).toEqual({ from: 'TongQuan', search: '' });
    expect(Object.keys(read ?? {}).sort()).toEqual(['from', 'search']);
  });

  it('QL-06 `listSearch` đi cùng không làm hỏng việc đọc (hai khoá độc lập)', () => {
    expect(
      readAppointmentBack({
        listSearch: '?trang=2',
        backFrom: 'HoSoKham',
        backSearch: '?ca=CP9',
      }),
    ).toEqual({ from: 'HoSoKham', search: '?ca=CP9' });
  });
});

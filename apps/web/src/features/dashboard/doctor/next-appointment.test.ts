import { describe, expect, it } from 'vitest';
import type { TodayAppointment } from '../api/doctor-overview-api';
import { pickNextAppointment } from './next-appointment';

// dashboard F4 — DBS-02 phần hàm thuần (PLAN 7.11; MH10). Giờ viết kèm `+07:00` (giờ Việt Nam) nên kết quả không đổi theo múi giờ máy. Dữ liệu giả.

const at = (time: string) => new Date(`2026-12-04T${time}:00+07:00`);
const item = (
  time: string,
  trangThai: string,
  hoTen = `Người khám ${time}`,
): TodayAppointment => ({
  thoiGian: at(time).toISOString(),
  trangThai,
  dichVu: 'Khám tổng quát',
  hoTen,
  quanHe: 'BanThan',
});

describe('dashboard F4 — ca kế tiếp (DBS-02, MH10)', () => {
  it('(a) `DaTiepDon` 08:30 đã quá giờ và `DaXacNhan` 09:00 chưa tới (bây giờ 08:45) ⇒ chọn `DaTiepDon` (sớm hơn)', () => {
    const waiting = item('08:30', 'DaTiepDon');
    expect(
      pickNextAppointment([waiting, item('09:00', 'DaXacNhan')], at('08:45')),
    ).toBe(waiting);
  });

  it('(b) chỉ có `DaXacNhan` 08:00 đã qua ⇒ không còn ca nào', () => {
    expect(
      pickNextAppointment([item('08:00', 'DaXacNhan')], at('08:45')),
    ).toBeNull();
  });

  it('(c) `DaXacNhan` đúng bằng giờ hiện tại ⇒ vẫn chọn (không trước bây giờ)', () => {
    const now = item('09:00', 'DaXacNhan');
    expect(pickNextAppointment([now], at('09:00'))).toBe(now);
    // Biên: trễ một mili giây là đã qua
    expect(
      pickNextAppointment([now], new Date(at('09:00').getTime() + 1)),
    ).toBeNull();
  });

  it('(d) hai lịch cùng giờ ⇒ giữ thứ tự máy chủ trả (lịch đứng trước)', () => {
    const first = item('10:30', 'DaXacNhan', 'Người A');
    const second = item('10:30', 'DaXacNhan', 'Người B');
    expect(pickNextAppointment([first, second], at('10:00'))).toBe(first);
    expect(pickNextAppointment([second, first], at('10:00'))).toBe(second);
  });

  it('(e) không lịch ⇒ không còn ca nào; trạng thái khác (`HoanThanh`, mã lạ) không bao giờ là ứng viên', () => {
    expect(pickNextAppointment([], at('08:00'))).toBeNull();
    expect(
      pickNextAppointment(
        [item('11:00', 'HoanThanh'), item('11:30', 'DaDoiLich')],
        at('08:00'),
      ),
    ).toBeNull();
  });

  it('chọn lịch SỚM NHẤT dù máy chủ trả không theo thứ tự', () => {
    const early = item('09:30', 'DaXacNhan');
    expect(
      pickNextAppointment(
        [item('11:00', 'DaXacNhan'), early, item('10:00', 'DaTiepDon')],
        at('09:00'),
      ),
    ).toBe(early);
  });
});

import type { TodayAppointment } from '../api/doctor-overview-api';

/**
 * "Ca kế tiếp" của Bác sĩ (dashboard F4; PLAN MH10). Ứng viên là lịch hôm nay:
 *  - `DaTiepDon`: luôn đủ điều kiện (bệnh nhân đã đến quầy, đang chờ khám), kể cả khi giờ hẹn đã qua;
 *  - `DaXacNhan`: chỉ khi giờ hẹn KHÔNG TRƯỚC bây giờ (bằng giờ hiện tại vẫn tính).
 * Chọn lịch sớm nhất theo `thoiGian`; hai lịch cùng giờ thì giữ thứ tự máy chủ trả (so `<` chặt nên lịch đứng trước thắng). Không có ⇒ `null`.
 */
export function pickNextAppointment(
  items: readonly TodayAppointment[],
  now: Date,
): TodayAppointment | null {
  const nowMs = now.getTime();
  let best: TodayAppointment | null = null;
  let bestMs = Number.POSITIVE_INFINITY;
  for (const item of items) {
    const at = Date.parse(item.thoiGian);
    const eligible =
      item.trangThai === 'DaTiepDon' ||
      (item.trangThai === 'DaXacNhan' && at >= nowMs);
    if (eligible && at < bestMs) {
      best = item;
      bestMs = at;
    }
  }
  return best;
}

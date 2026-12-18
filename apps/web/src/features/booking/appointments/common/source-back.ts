import type { To } from 'react-router';
import {
  readAppointmentBack,
  type AppointmentBackSource,
} from '../../../../shared/routes/appointment-back';
import { readListSearch } from './list-search';

// "Quay lại" của trang chi tiết lịch hẹn của Bác sĩ, Lễ tân, Quản trị viên về đúng NƠI ĐÃ BẤM VÀO (góp ý khảo sát 18/12/2026, mở rộng góp ý của Trung 18/12/2026 vốn chỉ làm cho Bệnh nhân).
// Mỗi vai trò có BẢNG TRẮNG riêng (khoá nơi nguồn ⇒ đường dẫn, nhãn) ở `detail-messages.ts` của vai trò đó: khoá không có trong bảng của vai trò (ví dụ `HoSoKham` của Bệnh nhân) bị bỏ qua, nên một
// `state` giả, cũ hay của vai trò khác không bao giờ dẫn tới nơi lạ. Đường dẫn LUÔN lấy từ bảng, không từ state; state chỉ góp khoá và `search` (đã kiểm ở `readAppointmentBack`).
// Không hợp lệ ⇒ về danh sách của vai trò, kèm `listSearch` như cũ (Đại chốt 14/12/2026).
// Trang chi tiết của Bệnh nhân giữ cơ chế riêng (`patient/detail/detail-back.ts`, bảng đủ mọi khoá), không đi qua đây.

export interface BackTarget {
  pathname: string;
  label: string;
}
/** Bảng trắng của MỘT vai trò: chỉ các nơi nguồn có liên kết tới chi tiết lịch hẹn của vai trò đó */
export type BackTargets = Partial<Record<AppointmentBackSource, BackTarget>>;

export interface SourceBack {
  to: To;
  label: string;
}

export function sourceBackOf(
  state: unknown,
  targets: BackTargets,
  list: BackTarget,
): SourceBack {
  const back = readAppointmentBack(state);
  const target = back === null ? undefined : targets[back.from];
  if (back !== null && target !== undefined) {
    return {
      to: { pathname: target.pathname, search: back.search },
      label: target.label,
    };
  }
  return {
    to: { pathname: list.pathname, search: readListSearch(state) },
    label: list.label,
  };
}

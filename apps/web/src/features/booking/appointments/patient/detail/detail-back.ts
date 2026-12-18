import type { To } from 'react-router';
import { readAppointmentBack } from '../../../../../shared/routes/appointment-back';
import { PATIENT_APPOINTMENTS_PATH } from '../../../../../shared/routes/booking-paths';
import { readListSearch } from '../../common/list-search';
import { DETAIL_BACK_TARGETS, DETAIL_TEXT } from './detail-messages';

// Đích và nhãn của "Quay lại" ở trang chi tiết lịch hẹn của Bệnh nhân, chọn theo `location.state` (góp ý của Trung, 18/12/2026):
//   `backFrom` hợp lệ (Tổng quan, Hồ sơ khám bệnh, Thông báo) ⇒ về đúng nơi đó, kèm `backSearch` (giữ ca đang chọn, bộ lọc và trang của Thông báo);
//   đi từ danh sách (`listSearch`), mở thẳng, state lạ hay giả ⇒ về danh sách "Lịch hẹn của tôi" như cũ (Đại chốt 14/12/2026 cho phần `listSearch`).
// Đường dẫn LUÔN lấy từ bảng trắng `DETAIL_BACK_TARGETS`, không bao giờ từ state.
export interface DetailBack {
  to: To;
  label: string;
}

export function detailBackOf(state: unknown): DetailBack {
  const back = readAppointmentBack(state);
  if (back !== null) {
    const target = DETAIL_BACK_TARGETS[back.from];
    return {
      to: { pathname: target.pathname, search: back.search },
      label: target.label,
    };
  }
  return {
    to: { pathname: PATIENT_APPOINTMENTS_PATH, search: readListSearch(state) },
    label: DETAIL_TEXT.backToList,
  };
}

// "Quay lại" của trang chi tiết lịch hẹn của Bệnh nhân về đúng NƠI ĐÃ BẤM VÀO (góp ý của Trung, 18/12/2026): trước đó mọi lối vào (Tổng quan, Hồ sơ khám
// bệnh, Thông báo) đều quay về danh sách "Lịch hẹn của tôi". Nơi nguồn gắn `state` vào liên kết tới chi tiết; trang chi tiết đọc lại bằng `readAppointmentBack`.
// Đặt ở `shared/` vì ba nơi nguồn nằm ở ba module khác nhau (dashboard, doctor, notification) và module doctor KHÔNG được import booking (Q20, WHT-10).
// File này chỉ có KHOÁ và cách dựng, đọc state, KHÔNG có đường dẫn: đường dẫn và nhãn của từng khoá là bảng trắng ở trang chi tiết
// (`booking/appointments/patient/detail/detail-messages.ts`), nên một `state` giả hay cũ trong lịch sử trình duyệt không bao giờ chỉ được tới nơi lạ.
// Đi từ danh sách thì vẫn dùng `state.listSearch` (`booking/appointments/common/list-search.ts`); mở thẳng (email, gõ địa chỉ) thì không có state.

/** Ba nơi dẫn tới chi tiết lịch hẹn của Bệnh nhân (ngoài danh sách "Lịch hẹn của tôi") */
export const APPOINTMENT_BACK_SOURCES = [
  'TongQuan',
  'HoSoKham',
  'ThongBao',
] as const;
export type AppointmentBackSource = (typeof APPOINTMENT_BACK_SOURCES)[number];

export interface AppointmentBack {
  from: AppointmentBackSource;
  /** `location.search` của nơi nguồn lúc bấm ('' hoặc bắt đầu bằng `?`): Hồ sơ khám bệnh giữ ca đang chọn (`?ca=`), Thông báo giữ `?loc=&trang=` */
  search: string;
}

const FROM_KEY = 'backFrom';
const SEARCH_KEY = 'backSearch';

/** `state` cho `<Link state={...}>` tới chi tiết lịch hẹn; `search` là `location.search` của nơi nguồn (bỏ trống nếu nơi đó không có query) */
export function appointmentBackState(
  from: AppointmentBackSource,
  search = '',
): { backFrom: AppointmentBackSource; backSearch: string } {
  return { [FROM_KEY]: from, [SEARCH_KEY]: search } as {
    backFrom: AppointmentBackSource;
    backSearch: string;
  };
}

/**
 * Đọc NGHIÊM một `location.state` bất kỳ (giá trị đi qua lịch sử trình duyệt nên không tin): chỉ nhận đối tượng có `backFrom` là một khoá trong danh sách
 * trắng; `backSearch` vắng thì là '', có thì phải là chuỗi rỗng hay bắt đầu bằng `?`. Sai bất cứ điều gì ⇒ `null` (trang chi tiết về danh sách như cũ).
 */
export function readAppointmentBack(state: unknown): AppointmentBack | null {
  if (typeof state !== 'object' || state === null || Array.isArray(state))
    return null;
  const record = state as Record<string, unknown>;
  const from = APPOINTMENT_BACK_SOURCES.find(
    (source) => source === record[FROM_KEY],
  );
  if (from === undefined) return null;
  const search = record[SEARCH_KEY];
  if (search === undefined) return { from, search: '' };
  if (typeof search !== 'string') return null;
  return search === '' || search.startsWith('?') ? { from, search } : null;
}

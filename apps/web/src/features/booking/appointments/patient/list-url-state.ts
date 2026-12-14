import { isAppointmentState } from '../common/appointment-status';
import { isCalendarDate, isDateRangeValid } from '../common/date-range';
import { OWN_PROFILE } from './api/patient-appointment-types';
import type { ListFilters } from './list-query-state';

// Bộ lọc và trang của "Lịch hẹn của tôi" nằm trên URL (Đại chốt 14/12/2026, góp ý của người dùng thử: bấm Back từ trang chi tiết phải về đúng danh sách đã lọc). Hàm thuần: đọc từ và ghi vào
// `URLSearchParams`, theo tiền lệ `admin/admin-query-state.ts`. CHỈ thẻ trạng thái, hồ sơ, bác sĩ, chuyên khoa, khoảng ngày và trang (mã trạng thái, `BanThan`, id số, ngày: URL không lộ tên ai);
// từ khoá `q` KHÔNG BAO GIỜ lên URL (có thể là mã lịch hay tên người thân) nên ở bộ nhớ của trang và trống sau khi quay lại từ chi tiết.
// URL là dữ liệu NGƯỜI DÙNG SỬA ĐƯỢC: mọi giá trị đọc ra đều được kiểm lại, sai dạng thì bỏ như không có (không gọi API với giá trị lạ). Giá trị đúng dạng nhưng không còn trong danh sách
// ô chọn (bác sĩ đã nghỉ, id lạ) vẫn được giữ và gửi đi như Admin: danh sách ô chọn có thể lỗi hay bị rút gọn nên không đủ căn cứ để bỏ, máy chủ mới là nơi quyết định.

export const LIST_QUERY_KEYS = {
  status: 'trangThai',
  profile: 'hoSoNguoiThanId',
  doctor: 'bacSiId',
  specialty: 'chuyenKhoaId',
  from: 'tuNgay',
  to: 'denNgay',
  page: 'trang',
} as const;

// Id BIGINT dạng chuỗi số dương không có số 0 đứng đầu, tối đa 19 chữ số như API (`ID_PATTERN` của `list-query.rules.ts`): giữ chuỗi, KHÔNG bao giờ `Number`
const ID = /^[1-9][0-9]{0,18}$/;
// Trang: số nguyên dương nhiều nhất 5 chữ số (như Admin; `trang=99999999999` không được đẩy lên API)
const PAGE = /^[1-9][0-9]{0,4}$/;

const isProfile = (value: string) => value === OWN_PROFILE || ID.test(value);

export function readListFilters(params: URLSearchParams): ListFilters {
  const text = (key: string) => params.get(key) ?? '';
  const id = (key: string) => (ID.test(text(key)) ? text(key) : '');
  const date = (key: string) => (isCalendarDate(text(key)) ? text(key) : '');
  const status = text(LIST_QUERY_KEYS.status);
  const profile = text(LIST_QUERY_KEYS.profile);
  const page = text(LIST_QUERY_KEYS.page);
  let from = date(LIST_QUERY_KEYS.from);
  let to = date(LIST_QUERY_KEYS.to);
  // Đến ngày trước Từ ngày trên URL: bỏ cả hai (không có khoảng nào hợp lệ để áp dụng)
  if (!isDateRangeValid({ from, to })) {
    from = '';
    to = '';
  }
  return {
    status: isAppointmentState(status) ? status : null,
    profile: isProfile(profile) ? profile : '',
    doctor: id(LIST_QUERY_KEYS.doctor),
    specialty: id(LIST_QUERY_KEYS.specialty),
    from,
    to,
    page: PAGE.test(page) ? Number(page) : 1,
  };
}

// Chỉ ghi khoá KHÁC mặc định (URL sạch khi chưa lọc), thứ tự cố định: hai bộ lọc bằng nhau cho đúng cùng một chuỗi (so sánh để biết có đổi không). Trang 1 không ghi
export function writeListFilters(filters: ListFilters): URLSearchParams {
  const params = new URLSearchParams();
  const entries: [string, string][] = [
    [LIST_QUERY_KEYS.status, filters.status ?? ''],
    [LIST_QUERY_KEYS.profile, filters.profile],
    [LIST_QUERY_KEYS.doctor, filters.doctor],
    [LIST_QUERY_KEYS.specialty, filters.specialty],
    [LIST_QUERY_KEYS.from, filters.from],
    [LIST_QUERY_KEYS.to, filters.to],
    [LIST_QUERY_KEYS.page, filters.page > 1 ? String(filters.page) : ''],
  ];
  for (const [key, value] of entries) {
    if (value !== '') params.set(key, value);
  }
  return params;
}

import type { AppointmentState } from '../common/appointment-status';

// Bộ lọc và trang của "Lịch hẹn của tôi" (booking F1), gom MỘT chỗ để quy tắc "đổi bộ lọc thì về trang 1" không thể bị bỏ sót ở một ô nào.
// Đại chốt 14/12/2026 (góp ý của người dùng thử: bấm Back từ trang chi tiết thì mất bộ lọc): bộ lọc lên URL (`list-url-state.ts`), RIÊNG `q` ở lại bộ nhớ của trang
// vì có thể là mã lịch hay tên người thân. Đảo MỘT PHẦN quyết định 12/11/2026 ("không đưa vào URL", Đại duyệt); phần `q` không lên URL, không `localStorage`, `sessionStorage`
// hay cookie của quyết định đó vẫn giữ nguyên.

export interface ListFilters {
  // Thẻ lọc đang chọn; null = `Tất cả`
  status: AppointmentState | null;
  // '' = `Tất cả`; ngoài ra là `BanThan` hoặc id hồ sơ người thân
  profile: string;
  doctor: string;
  specialty: string;
  // Khoảng ngày ĐÃ ÁP DỤNG lên truy vấn (luôn hợp lệ: đầu trống thì không ràng buộc đầu đó). Chữ đang gõ sai thứ tự chưa áp dụng nên ở state của hook, không ở đây và không lên URL
  from: string;
  to: string;
  page: number;
}

export const EMPTY_FILTERS: ListFilters = {
  status: null,
  profile: '',
  doctor: '',
  specialty: '',
  from: '',
  to: '',
  page: 1,
};

// Đổi bộ lọc: `patch.page` vắng thì về trang 1; chỉ chuyển trang (có `page`) thì giữ nguyên các bộ lọc
export function applyFilterChange(
  current: ListFilters,
  patch: Partial<ListFilters>,
): ListFilters {
  return { ...current, ...patch, page: patch.page ?? 1 };
}

// Có bộ lọc hay từ khoá nào ĐANG ÁP DỤNG không: phân biệt "chưa có lịch nào" với "không có lịch khớp bộ lọc". Trang không tính
export function hasActiveFilters(filters: ListFilters, q: string): boolean {
  return (
    filters.status !== null ||
    filters.profile !== '' ||
    filters.doctor !== '' ||
    filters.specialty !== '' ||
    filters.from !== '' ||
    filters.to !== '' ||
    q !== ''
  );
}

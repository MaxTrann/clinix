/**
 * MỘT chỗ định nghĩa "dịch vụ khám đang cung cấp" (PLAN search 5.3, Q10): dịch vụ có trong `chi_nhanh_dich_vu_kham` —
 * của chi nhánh đang lọc, hoặc của ít nhất một chi nhánh khi không lọc. Dịch vụ gắn một chuyên khoa thì chuyên khoa đó còn phải
 * đang hoạt động (quy tắc 49(g), 73). Danh sách nhóm, danh sách dịch vụ, gợi ý, chi tiết chi nhánh, con số trang chủ và ngữ cảnh
 * chatbot đều nhúng đúng hàm này để không lệch nhau (H5).
 *
 * Quy ước alias: `d` = dich_vu_kham. Khi `branchFilter = true` câu SQL có đúng MỘT dấu `?` cho `chi_nhanh_id`.
 */
export function publicServiceCondition(branchFilter: boolean): string {
  return `EXISTS (
    SELECT 1 FROM chi_nhanh_dich_vu_kham cndv_pub
    WHERE cndv_pub.dich_vu_kham_id = d.dich_vu_kham_id
      ${branchFilter ? 'AND cndv_pub.chi_nhanh_id = ?' : ''}
  ) AND (d.chuyen_khoa_id IS NULL OR EXISTS (
    SELECT 1 FROM chuyen_khoa ck_pub
    WHERE ck_pub.chuyen_khoa_id = d.chuyen_khoa_id
      AND ck_pub.trang_thai_hoat_dong = 'DangHoatDong'
  ))`;
}

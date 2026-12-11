// Chiều cao và kiểu ô nhập, ô chọn của các trang danh sách lịch hẹn (booking F12b, UI-10). Tách khỏi `filter-controls.tsx` vì quy tắc `react-refresh/only-export-components`: file component chỉ xuất component.
//
// `html` đặt gốc 15 px nên `h-11` = 41,25 px, `h-10` = 37,5 px (số `rem` tuỳ ý chia 16 là lỗi cũ của F8 đến F11). Mặc định `standard` khớp Bệnh nhân (Figma `411:175`).
export const FIELD_HEIGHT = {
  // Bệnh nhân `411:175`, `411:183`: 41,2 px
  standard: 'h-11',
  // Thẻ lọc của Quản trị viên, Lễ tân, Bác sĩ: MỘT chiều cao cho mọi ô để cả hàng thẳng (Đại duyệt hình 11/12/2026; thay số theo từng frame Figma của F12b, TRACKING booking)
  filter: 'h-10',
} as const;

const FIELD_BASE =
  'block w-full rounded-xl border border-gray-500 bg-white px-3 text-sm text-gray-900';

// Kiểu ô nhập, ô chọn với chiều cao cho trước (mặc định: chiều cao của Bệnh nhân, Bác sĩ)
export const fieldControl = (height: string = FIELD_HEIGHT.standard) =>
  `${height} ${FIELD_BASE}`;

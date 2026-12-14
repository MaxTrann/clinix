// Hai kiểu nút lớn của khối nút cuối trang kết quả nạp (Đại chọn 13/12/2026; đổi sang hai nút NGANG 14/12/2026): rộng bằng khung chứa (khung chứa chia đều bề rộng, xem `topup-result-actions.tsx`),
// cao tối thiểu 48 px (`min-h-[48px]`; chữ gốc của web là 15 px nên `min-h-12` chỉ ra 45 px), chữ giữa. Nút chính nền đậm chữ trắng; nút phụ nền trắng viền xám chữ xám đậm. Không đặt viền focus ở đây: kiểu focus chung do `styles/index.css` lo.
// Đệm ngang 12 px, đệm dọc 10 px: ở điện thoại mỗi nút chỉ ~149 px nên chữ dài được XUỐNG DÒNG (không tràn, không cắt); `py` giữ chữ không dính mép khi xuống 2-3 dòng, còn một dòng thì `min-h` quyết định chiều cao.
// Cả hai nút đều có viền 1 px (nút chính viền cùng màu nền): hộp `flex-1` chia đều phần CÒN LẠI sau khi trừ đệm và viền, nên nếu chỉ nút phụ có viền thì nút phụ rộng hơn nút chính 2 px (đo ở app thật).
const BASE =
  'inline-flex min-h-[48px] w-full items-center justify-center rounded-[10px] border px-[12px] py-[10px] text-center text-[14px] leading-[21px] font-bold';

export const PRIMARY_ACTION_CLASS = `${BASE} border-brand-strong bg-brand-strong text-white`;
export const SECONDARY_ACTION_CLASS = `${BASE} border-gray-500 bg-white text-gray-800`;

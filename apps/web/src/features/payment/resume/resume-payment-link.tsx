import { Link } from 'react-router';
import { bookingPaymentPath } from '../../../shared/routes/booking-paths';
import { PRIMARY_ACTION_CLASS } from '../ui/action-buttons';
import type { HeldAppointment } from './held-appointment-api';
import { RESUME_TEXT } from './resume-text';

// Liên kết "Tiếp tục thanh toán lịch đang giữ chỗ" (TT-07; Đại chốt 02/12/2026) đặt ở trang ví và trang kết quả nạp, để Bệnh nhân vừa nạp tiền quay lại đúng trang thanh toán (đồng hồ giữ chỗ vẫn chạy,
// lịch chưa hết hạn). Nơi gọi hỏi máy chủ bằng `useHeldAppointment()` rồi chỉ vẽ liên kết khi CÓ lịch đang giữ chỗ còn hạn; đang tải, lỗi hay không có lịch ⇒ nơi gọi không vẽ gì
// (không báo lỗi: đây là lối đi phụ, trang chính đã có phần báo lỗi riêng). Từ 13/12/2026 thành phần này không tự hỏi nữa vì nơi gọi còn phải chọn giữa nó và đường quay lại đặt lịch.
// Mở cùng tab: trang thanh toán chỉ cần mã lịch trên đường dẫn, không có gì đang nhập dở để mất.
//  - `inline`: dòng liên kết nhỏ đứng dưới tiêu đề trang ví;
//  - `button`: nút chính lớn của khối nút cuối trang kết quả nạp (cùng kiểu với nút "Quay lại đặt lịch"; khung chứa quyết định bề rộng).
export function ResumePaymentLink({
  held,
  variant = 'inline',
}: {
  held: HeldAppointment;
  variant?: 'inline' | 'button';
}) {
  const to = bookingPaymentPath(held.maLichHen);
  if (variant === 'button')
    return (
      <Link to={to} className={PRIMARY_ACTION_CLASS}>
        {RESUME_TEXT.link}
      </Link>
    );
  return (
    <p className="pt-[16px]">
      <Link
        to={to}
        className="inline-flex min-h-11 items-center rounded-[10px] border border-brand bg-brand-soft px-[16px] text-[14px] leading-[21px] font-bold text-brand-strong"
      >
        {RESUME_TEXT.link}
      </Link>
    </p>
  );
}

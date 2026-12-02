import { Link } from 'react-router';
import { useRemote } from '../../../shared/hooks/use-remote';
import { bookingPaymentPath } from '../../../shared/routes/booking-paths';
import { getHeldAppointment } from './held-appointment-api';
import { RESUME_TEXT } from './resume-text';

// Liên kết "Tiếp tục thanh toán lịch đang giữ chỗ" (TT-07; Đại chốt 02/12/2026) đặt ở trang ví và trang kết quả nạp, để Bệnh nhân vừa nạp tiền quay lại đúng trang thanh toán (đồng hồ giữ chỗ vẫn chạy,
// lịch chưa hết hạn). Chỉ hiện khi máy chủ báo CÓ lịch đang giữ chỗ còn hạn; đang tải, lỗi hay không có lịch ⇒ KHÔNG hiện gì (không báo lỗi: đây là lối đi phụ, trang chính đã có phần báo lỗi riêng).
// Mở cùng tab: trang thanh toán chỉ cần mã lịch trên đường dẫn, không có gì đang nhập dở để mất.
export function ResumePaymentLink() {
  const { state } = useRemote((signal) => getHeldAppointment(signal), []);
  if (state.status !== 'ready' || state.data === null) return null;
  return (
    <p className="pt-[16px]">
      <Link
        to={bookingPaymentPath(state.data.maLichHen)}
        className="inline-flex min-h-11 items-center rounded-[10px] border border-brand bg-brand-soft px-[16px] text-[14px] leading-[21px] font-bold text-brand-strong"
      >
        {RESUME_TEXT.link}
      </Link>
    </p>
  );
}

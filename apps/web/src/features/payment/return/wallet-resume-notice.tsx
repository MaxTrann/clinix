import { ChevronLeft } from 'lucide-react';
import { Link } from 'react-router';
import { ResumePaymentLink } from '../resume/resume-payment-link';
import { RETURN_TEXT } from './return-text';
import type { WalletResume } from './use-wallet-resume';

// Hai khối ở trang Ví, cùng đọc kết quả của `useWalletResume()` (xem file đó: loại trừ nhau, lịch giữ chỗ đi trước).

// Dải "Nạp tiền vào ví, sau đó quay lại đặt lịch →": một dòng, nền nhạt. Đứng TRÊN tiêu đề của trang (đúng hình đích hàng xanh Đại đã duyệt 13/12/2026, như Figma: người vừa bấm "Nạp tiền vào ví"
// ở Bước 5 thấy ngay đường về trước khi đọc gì khác). Chữ liên kết có vùng bấm cao tối thiểu 44 px. Bấm dải KHÔNG xoá nơi nhớ: người dùng có thể quay lại trang Ví để nạp tiếp. Dải trỏ THẲNG Bước 5 (Đại duyệt 14/12/2026); chính Bước 5 khôi phục bản nháp rồi xoá kho, và việc tạo lịch thành công cũng xoá.
export function WalletReturnBanner({ resume }: { resume: WalletResume }) {
  if (resume.kind !== 'return') return null;
  return (
    <p className="mb-[16px] flex flex-wrap items-center gap-x-[6px] rounded-[8px] border border-brand bg-brand-soft px-[12px] text-[13px] leading-[19.5px] text-gray-800">
      <ChevronLeft
        aria-hidden="true"
        className="size-4 shrink-0 text-brand-strong"
      />
      <span>{RETURN_TEXT.bannerLead}</span>
      <Link
        to={resume.path}
        className="inline-flex min-h-[44px] items-center font-bold text-brand-strong underline"
      >
        {RETURN_TEXT.bannerLink}
      </Link>
    </p>
  );
}

// Liên kết "Tiếp tục thanh toán lịch đang giữ chỗ" (TT-07): vẫn đứng dưới tiêu đề, trên các thẻ số dư như trước đây (Đại chốt 02/12/2026), không đổi chỗ
export function WalletHeldLink({ resume }: { resume: WalletResume }) {
  if (resume.kind !== 'held') return null;
  return <ResumePaymentLink held={resume.held} />;
}

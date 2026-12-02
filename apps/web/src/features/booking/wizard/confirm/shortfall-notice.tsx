import { Link } from 'react-router';
import { PATIENT_WALLET_PATH } from '../../../../shared/routes/wallet-paths';
import { formatVnd } from '../../appointments/common/appointment-format';

// Hộp "Ví còn thiếu" của Bước 5 (B5-02; Đại chốt 01/12/2026; Figma `451:2`, mã thiết kế dòng 1998–2004). CHỈ CẢNH BÁO, không chặn: nút xác nhận vẫn bấm được và lịch vẫn được tạo, khung giờ giữ chỗ
// (khác Figma có chủ ý: Figma không tạo lịch khi thiếu tiền). `shortfall` là số MÁY CHỦ tính (`tomTat.soTienThieu`), đi nguyên chuỗi qua `formatVnd`: web không cộng trừ tiền.
// Chữ (Đại chốt 02/12/2026): tiêu đề và câu đầu của Figma; câu sau của Figma ("Khung giờ chưa được giữ cho đến khi…") bỏ vì sai với ứng dụng (xem câu giữ chỗ ở `cost-card.tsx`).
// Liên kết nạp tiền mở TAB MỚI (Đại chọn 02/12/2026): hồ sơ đi khám và lý do khám đang nhập chỉ nằm trong bộ nhớ của trang này, rời `/dat-lich` là mất (nếp Đ4 của PR #827).
// `role="status"` (như Figma): thông tin, không phải lỗi chặn.
const ACTION_CLASS =
  'mt-3 inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-brand-strong px-5 font-semibold text-white sm:w-auto';

const SHORTFALL_TEXT = {
  title: (shortfall: string) => `Ví còn thiếu ${shortfall}`,
  message: 'Nạp thêm tiền vào ví để thanh toán cọc.',
  topup: 'Nạp tiền vào ví',
} as const;

export function ShortfallNotice({ shortfall }: { shortfall: string }) {
  return (
    <div
      role="status"
      className="mt-4 rounded-xl border border-danger-line bg-danger-soft p-3 text-sm text-danger-strong"
    >
      <p className="text-base font-semibold break-words text-gray-900">
        {SHORTFALL_TEXT.title(formatVnd(shortfall))}
      </p>
      <p className="mt-1">{SHORTFALL_TEXT.message}</p>
      <Link
        to={PATIENT_WALLET_PATH}
        target="_blank"
        rel="noopener noreferrer"
        className={ACTION_CLASS}
      >
        {SHORTFALL_TEXT.topup}
        <span className="sr-only"> (mở trong tab mới)</span>
      </Link>
    </div>
  );
}

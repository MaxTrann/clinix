import { Link } from 'react-router';
import type { BookingChoice } from '../../../../shared/routes/booking-paths';
import { topupPrefillState } from '../../../../shared/routes/topup-prefill';
import { PATIENT_WALLET_PATH } from '../../../../shared/routes/wallet-paths';
import { WarningCallout } from '../../../../shared/ui/warning-callout';
import { useAuth } from '../../../auth';
import { WALLET_REASON_TEXT, rememberBookingReturn } from '../../../payment';
import { formatVnd } from '../../appointments/common/appointment-format';
import type { BookingDraft } from '../booking-draft-context';

// Hộp "Ví còn thiếu" của Bước 5 (B5-02; Đại chốt 01/12/2026; Figma `451:2`, mã thiết kế dòng 1998–2004). CHỈ CẢNH BÁO, không chặn: nút xác nhận vẫn bấm được và lịch vẫn được tạo, khung giờ giữ chỗ
// (khác Figma có chủ ý: Figma không tạo lịch khi thiếu tiền). `shortfall` là số MÁY CHỦ tính (`tomTat.soTienThieu`), đi nguyên chuỗi qua `formatVnd`: web không cộng trừ tiền.
// Chữ (Đại chốt 02/12/2026): tiêu đề và câu đầu của Figma; câu sau của Figma ("Khung giờ chưa được giữ cho đến khi…") bỏ vì sai với ứng dụng (xem câu giữ chỗ ở `cost-card.tsx`).
// ĐẢO quyết định 02/12/2026 (Đại chọn "cách Figma, chỉnh cho app thật" 13/12/2026): liên kết nạp tiền mở CÙNG TAB, không còn tab mới (người lớn tuổi dùng điện thoại khó tự quay lại tab cũ).
// Bản nháp ở bộ nhớ MẤT khi rời `/dat-lich` (VNPay chuyển nguyên trang), nên bấm liên kết thì GHI NHỚ nơi quay lại rồi mới đi sang trang ví (`rememberBookingReturn`, Đại duyệt 14/12/2026): khung giờ, nhóm, dịch vụ,
// hồ sơ người khám, LÝ DO KHÁM và nhãn tài khoản (`taiKhoanId` của `/auth/me`). Trang ví và trang kết quả nạp đưa người dùng về THẲNG Bước 5; Bước 5 khôi phục bản nháp từ kho rồi xoá kho ngay (`wizard/use-restored-draft.ts`).
// Đây là chỗ DUY NHẤT của Bước 5 chạm kho trình duyệt để GHI (ca XNS-08 vẫn đạt: chỉ bấm nút này mới ghi). Chi tiết giới hạn và cách giảm thiểu ở `payment/return/booking-return.ts`.
// Chữ [đề xuất] (Đại chọn 13/12/2026): phải đúng sự thật (nút xác nhận vẫn tạo lịch và giữ chỗ khi thiếu tiền, B5-02), không ghi cứng số phút giữ chỗ.
// Hộp KHÔNG có câu giữ chỗ riêng (Đại bỏ 14/12/2026): câu "Khi bấm xác nhận, khung giờ được giữ chỗ…" ngay dưới hộp (`cost-card.tsx`) đã nói đủ, thêm một câu nữa là trùng ý.
// `role="status"` (như Figma): thông tin, không phải lỗi chặn. Kiểu (mẫu Đại duyệt 17/12/2026): nền trắng viền xám, biểu tượng "!", nút nạp ví kiểu VIỀN vì nút chính của trang là nút xác nhận.
// Góp ý khảo sát 18/12/2026 (G2 nhẹ): câu đầu của hộp nói VÌ SAO phải có ví (cọc trừ từ ví, hoàn cọc cộng vào ví; câu dùng chung với trang thanh toán cọc, `WALLET_REASON_TEXT`), thay câu "Nạp thêm tiền vào ví để thanh toán cọc."
// Liên kết gửi kèm số còn thiếu của máy chủ trong `state` để trang ví điền sẵn ô "Số tiền nạp" (`shared/routes/topup-prefill.ts`); không đổi gì ở việc ghi nhớ nơi quay lại.
const SHORTFALL_TEXT = {
  title: (shortfall: string) => `Ví còn thiếu ${shortfall}`,
  message: `${WALLET_REASON_TEXT} Nạp thêm tiền rồi quay lại đúng khung giờ này để tiếp tục.`,
  topup: 'Nạp tiền vào ví',
} as const;

interface ShortfallNoticeProps {
  shortfall: string;
  // Khung giờ và lựa chọn (nhóm, dịch vụ) của Bước 5, cùng hồ sơ người khám và lý do khám của bản nháp: nhớ để quay lại đúng Bước 5 sau khi nạp
  khungGioId: string;
  choice: BookingChoice | null;
  draft: BookingDraft;
}

export function ShortfallNotice({
  shortfall,
  khungGioId,
  choice,
  draft,
}: ShortfallNoticeProps) {
  const taiKhoanId = useAuth().user?.taiKhoanId;
  return (
    <div
      role="status"
      className="mt-4 rounded-[14px] border border-gray-200 bg-white p-3.5"
    >
      <WarningCallout title={SHORTFALL_TEXT.title(formatVnd(shortfall))}>
        <p>{SHORTFALL_TEXT.message}</p>
      </WarningCallout>
      <Link
        to={PATIENT_WALLET_PATH}
        state={topupPrefillState(shortfall)}
        onClick={() =>
          rememberBookingReturn({
            khungGioId,
            choice,
            hoSoNguoiThanId: draft.hoSoNguoiThanId,
            lyDoKham: draft.lyDoKham,
            taiKhoanId,
          })
        }
        className="mt-3 flex min-h-[48px] w-full items-center justify-center rounded-xl border border-brand-strong bg-white px-4 text-sm font-semibold text-brand-strong"
      >
        {SHORTFALL_TEXT.topup}
      </Link>
    </div>
  );
}

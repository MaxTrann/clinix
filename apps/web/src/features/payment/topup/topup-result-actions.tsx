import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { PATIENT_WALLET_PATH } from '../../../shared/routes/wallet-paths';
import { ResumePaymentLink } from '../resume/resume-payment-link';
import type { HeldLookup } from '../resume/use-held-appointment';
import { RETURN_TEXT } from '../return/return-text';
import {
  PRIMARY_ACTION_CLASS,
  SECONDARY_ACTION_CLASS,
} from '../ui/action-buttons';
import { TOPUP_TEXT } from './topup-text';

// Khối nút cuối trang kết quả nạp (Đại chọn "cách Figma, chỉnh cho app thật" 13/12/2026; Đại đổi bố cục 14/12/2026 sau khi thử tay): tối đa HAI nút trên MỘT hàng ngang, CÙNG chiều rộng (`flex-1`) và CÙNG chiều cao
// (`items-stretch`), cách nhau 12 px: "Về Ví của tôi" bên TRÁI, nút chính bên PHẢI. Chỉ có MỘT nút thì nút đó đứng giữa thẻ, rộng tối đa 280 px. Nút chính là MỘT trong ba, theo thứ tự ưu tiên:
//  1. có lịch đang giữ chỗ còn hạn ⇒ "Tiếp tục thanh toán lịch đang giữ chỗ" (TT-07; ở MỌI trạng thái kết quả, như trước đây);
//  2. không có lịch giữ chỗ, nạp `ThanhCong` và có nơi quay lại đang nhớ ⇒ "Quay lại đặt lịch" (tới BƯỚC 5 của đúng khung giờ; bấm KHÔNG xoá nơi nhớ: chính Bước 5 đọc nó để khôi phục hồ sơ người khám và lý do khám rồi xoá ngay);
//  3. còn lại ⇒ "Về Ví của tôi" làm nút chính (nạp thất bại hay đang xử lý thì người dùng thường muốn nạp lại, và trang Ví có dải quay lại).
// "Về Ví của tôi" luôn có (nút phụ khi đã có nút chính khác). Lịch giữ chỗ KHÔNG hiện cùng "Quay lại đặt lịch": lịch giữ chỗ đi trước.
// Đang hỏi máy chủ về lịch giữ chỗ thì chưa chọn nút chính, chỉ có "Về Ví của tôi" như trước đây: không để "Quay lại đặt lịch" hiện rồi bị thay.

// Hai nút: `*:flex-1 *:min-w-0` chia đều bề rộng cho các nút con (`min-w-0` để chữ dài xuống dòng thay vì đẩy tràn); `items-stretch` kéo hai nút cao bằng nhau khi một nút xuống 2-3 dòng.
// Điện thoại 390 px: thẻ 360 px, mỗi nút ~149 px. Một nút: `max-w-[280px]` ở MỌI cỡ màn hình, giữ nút không kéo dãn hết thẻ.
const ROW_CLASS =
  'mt-[20px] flex w-full items-stretch gap-[12px] *:min-w-0 *:flex-1';
const ALONE_CLASS = 'mx-auto mt-[20px] flex w-full max-w-[280px]';

// Hai thứ cần cho việc chọn nút, do trang kết quả lấy MỘT lần: lịch giữ chỗ (hỏi máy chủ) và nơi quay lại đã đọc từ kho (`return/booking-return.ts`)
export interface BackTo {
  held: HeldLookup;
  // Đường dẫn Bước 5 (dựng từ id đã kiểm, của chính tài khoản này), hoặc null
  returnPath: string | null;
}

interface ResultActionsProps {
  back: BackTo;
  // Có nút "Về Ví của tôi" không: thẻ kết quả có, còn lúc đang tải hay lỗi (không có thẻ) thì chỉ cần liên kết giữ chỗ của TT-07
  withWallet: boolean;
  // Cho phép nút "Quay lại đặt lịch": chỉ khi nạp `ThanhCong`
  canReturn: boolean;
}

export function ResultActions({
  back,
  withWallet,
  canReturn,
}: ResultActionsProps) {
  const { loading, held } = back.held;
  let primary: ReactNode = null;
  if (held !== null) {
    primary = <ResumePaymentLink held={held} variant="button" />;
  } else if (canReturn && !loading && back.returnPath !== null) {
    primary = (
      <Link to={back.returnPath} className={PRIMARY_ACTION_CLASS}>
        {RETURN_TEXT.resultButton}
      </Link>
    );
  }
  if (primary === null && !withWallet) return null;
  const both = primary !== null && withWallet;
  return (
    <div className={both ? ROW_CLASS : ALONE_CLASS}>
      {/* Thứ tự DOM = thứ tự hiển thị: "Về Ví của tôi" bên TRÁI, nút chính bên PHẢI (không dùng `flex-row-reverse`, để Tab đi từ trái sang phải đúng như mắt thấy) */}
      {withWallet && (
        <Link
          to={PATIENT_WALLET_PATH}
          className={
            primary === null ? PRIMARY_ACTION_CLASS : SECONDARY_ACTION_CLASS
          }
        >
          {TOPUP_TEXT.backToWallet}
        </Link>
      )}
      {primary}
    </div>
  );
}

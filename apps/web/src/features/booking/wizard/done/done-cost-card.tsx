import { CircleSlash, Wallet } from 'lucide-react';
import type { ReactNode } from 'react';
import {
  formatVnd,
  isPositiveAmount,
} from '../../appointments/common/appointment-format';
import { DetailRow } from '../../appointments/common/detail-card';
import type { PatientAppointmentDetail } from '../../appointments/patient/api/patient-appointment-types';
import { DONE_TEXT } from './done-messages';

// Dấu trừ thật (U+2212), không phải gạch nối: trình đọc màn hình đọc là "trừ" (Figma ghi "-100.000đ", Đại duyệt 02/12/2026 có dấu)
const MINUS_SIGN = '−';

// Hàng của thẻ có biểu tượng nhỏ trước nhãn (Figma `453:2`); cùng khung với `DetailRow`. Biểu tượng chỉ trang trí.
function IconRow({
  icon,
  label,
  children,
}: {
  icon: ReactNode;
  label: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-5 border-b border-gray-100 py-2.5 last:border-b-0">
      <dt className="flex shrink-0 items-center gap-1.5 text-sm text-gray-600">
        {icon}
        {label}
      </dt>
      <dd className="min-w-0 text-right text-sm font-semibold break-words text-success">
        {children}
      </dd>
    </div>
  );
}

// Dịch vụ không cọc (Figma: biểu tượng gạch chéo và chữ nghiêng, không số). Nhãn `dt` chỉ cho trình đọc màn hình ("Cọc: Không cần cọc") để danh sách định nghĩa vẫn đúng cấu trúc.
function NoDepositRow() {
  return (
    <div className="flex items-center gap-2 border-b border-gray-100 py-2.5 last:border-b-0">
      <dt className="sr-only">{DONE_TEXT.depositTerm}</dt>
      <CircleSlash
        aria-hidden="true"
        className="size-3.5 shrink-0 text-gray-500"
      />
      <dd className="text-sm text-gray-600 italic">{DONE_TEXT.noDeposit}</dd>
    </div>
  );
}

// Thẻ "Chi phí" của phiếu (booking F7, sửa ở UI6 B6-05; Figma `453:2`). QUY TẮC (H4, Q20): mọi số tiền là CHUỖI decimal của API qua `formatVnd` NGUYÊN VĂN: không `Number`, không cộng, không trừ ở client.
// Chỉ có MỘT hàng cọc (bỏ cặp "Cọc yêu cầu" và "Đã thu" cùng số), đúng một trong ba:
//  - `tienCoc` không dương (dịch vụ không cọc) ⇒ "Không cần cọc", không số;
//  - `tienCoc` dương và cổng `payment` báo đã thu (`daThu` dương) ⇒ "Cọc đã thanh toán −<daThu>" màu xanh. Dấu trừ chỉ là chữ trình bày trước CHUỖI của API; "Thu tại quầy" cũng là chuỗi `conPhaiThu` của API, client không trừ;
//  - `tienCoc` dương nhưng chưa biết đã thu (`thanhToan = null` hay `daThu` bằng 0) ⇒ giữ "Cọc yêu cầu" (nhãn của F2): không khẳng định điều chưa biết (Q20).
// "Thu tại quầy" = `conPhaiThu`, CHỈ khi `thanhToan` khác `null`. Chú thích "Phần còn lại thu tại quầy trước khi tiếp đón" là chữ của Figma, không có số. Không có "Đã thanh toán toàn bộ" của Make (cần so sánh số tiền, ngoài quyết định B6-05).
export function DoneCostCard({ detail }: { detail: PatientAppointmentDetail }) {
  const { thanhToan } = detail;
  const needsDeposit = isPositiveAmount(detail.tienCoc);
  const paidAmount =
    thanhToan !== null && isPositiveAmount(thanhToan.daThu)
      ? thanhToan.daThu
      : null;
  return (
    <section
      aria-labelledby="done-cost-title"
      className="self-start rounded-2xl border border-gray-200 bg-white p-5"
    >
      <h2
        id="done-cost-title"
        className="text-sm font-semibold tracking-wide text-gray-600 uppercase"
      >
        {DONE_TEXT.costTitle}
      </h2>
      <dl className="mt-1">
        <DetailRow label={DONE_TEXT.price}>
          {formatVnd(detail.giaSnapshot)}
        </DetailRow>
        {!needsDeposit && <NoDepositRow />}
        {needsDeposit && paidAmount !== null && (
          <IconRow
            icon={
              <Wallet
                aria-hidden="true"
                className="size-3.5 shrink-0 text-success"
              />
            }
            label={DONE_TEXT.depositPaid}
          >
            {`${MINUS_SIGN}${formatVnd(paidAmount)}`}
          </IconRow>
        )}
        {needsDeposit && paidAmount === null && (
          <DetailRow label={DONE_TEXT.deposit}>
            {formatVnd(detail.tienCoc)}
          </DetailRow>
        )}
        {thanhToan !== null && (
          <DetailRow label={DONE_TEXT.counter}>
            <strong className="font-bold">
              {formatVnd(thanhToan.conPhaiThu)}
            </strong>
          </DetailRow>
        )}
      </dl>
      <p className="mt-3 text-sm text-gray-600">{DONE_TEXT.counterNote}</p>
    </section>
  );
}

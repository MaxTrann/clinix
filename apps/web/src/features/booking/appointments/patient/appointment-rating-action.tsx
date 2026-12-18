import { Star } from 'lucide-react';
import { Link } from 'react-router';
import { patientAppointmentDetailPath } from '../../../../shared/routes/booking-paths';
import { detailLinkSuffix, LIST_TEXT } from './list-messages';

// Nút "Đánh giá bác sĩ" và chữ "Đã đánh giá" của danh sách "Lịch hẹn của tôi" (góp ý khảo sát 18/12/2026, G5 mục 3c). Bảng và thẻ dùng chung để hai bố cục không lệch nhau; luật chọn nút hay chữ ở
// `appointment-rating-rule.ts`. Nút là liên kết tới trang chi tiết như "Chi tiết" (cùng `state.listSearch` để Quay lại giữ bộ lọc); chữ ẩn sau nút thêm mã lịch để trình đọc màn hình phân biệt các nút cùng tên.

const RATE_CLASS =
  'items-center justify-center gap-1.5 rounded-lg border border-brand-strong font-medium text-brand-strong hover:bg-gray-50';

export function RateDoctorLink({
  maLichHen,
  listSearch,
  block = false,
}: {
  maLichHen: string;
  listSearch: string;
  // Thẻ ở màn hẹp: nút rộng hết thẻ, cao `min-h-11` (cùng cỡ nút "Chi tiết" của thẻ: 41 px ở chữ gốc 15 px); bảng: nút nhỏ cùng cỡ "Chi tiết"
  block?: boolean;
}) {
  return (
    <Link
      to={patientAppointmentDetailPath(maLichHen)}
      state={{ listSearch }}
      className={
        block
          ? `flex min-h-11 w-full px-4 ${RATE_CLASS}`
          : `inline-flex px-3 py-1.5 text-sm ${RATE_CLASS}`
      }
    >
      <Star aria-hidden="true" className="size-4 shrink-0" />
      {LIST_TEXT.rateDoctor}
      <span className="sr-only">{detailLinkSuffix(maLichHen)}</span>
    </Link>
  );
}

// Sao đặc `fill-current text-amber-600`: cùng sao đặc của phần đánh giá ở trang chi tiết (ký hiệu đạt 3:1); chữ `text-gray-700` mang nghĩa nên không chỉ dựa vào màu
export function RatedMark() {
  return (
    <span className="inline-flex items-center gap-1.5 text-[13px] text-gray-700">
      <Star
        aria-hidden="true"
        className="size-3.5 shrink-0 fill-current text-amber-600"
      />
      {LIST_TEXT.rated}
    </span>
  );
}

import { ChevronLeft } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router';

export const BACK_LABEL = 'Quay lại';

// Nút quay lại ở trang chi tiết bác sĩ, chuyên khoa và chi nhánh (Đại chốt 14/12/2026, góp ý của người dùng thử: trang bác sĩ không có đường quay lại).
// Có lịch sử trong ứng dụng thì lùi một bước (`navigate(-1)`): về đúng nơi người dùng vừa ở, với danh sách thì kèm bộ lọc, ngày và trang trên URL; chữ là "Quay lại"
// (phiên kiểm 14/12/2026: chữ "Quay lại danh sách" mà về Trang chủ là nói sai, vì trang trước chưa chắc là danh sách). Mục đầu của lịch sử (mở thẳng từ Messenger, Zalo,
// thanh địa chỉ) có `location.key === 'default'`, không có gì để lùi (lùi sẽ ra khỏi ứng dụng) nên đi tới danh sách `fallbackTo`, chữ là `fallbackLabel` ("Xem danh sách bác sĩ"…).
// `fallbackTo` cũng là `href` của liên kết, nên Ctrl/Cmd + bấm, bấm giữa, mở tab mới vẫn chạy như liên kết thường. Mục "Bác sĩ" của đường dẫn không đổi: vẫn đi tới danh sách trần.
export function BackToListLink({
  fallbackTo,
  fallbackLabel,
}: {
  fallbackTo: string;
  fallbackLabel: string;
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const hasHistory = location.key !== 'default';
  return (
    <Link
      to={fallbackTo}
      onClick={(event) => {
        const plain =
          event.button === 0 &&
          !event.metaKey &&
          !event.ctrlKey &&
          !event.shiftKey &&
          !event.altKey;
        if (!hasHistory || event.defaultPrevented || !plain) return;
        event.preventDefault();
        navigate(-1);
      }}
      // Vùng bấm cao 41 px (gốc `html` 15 px, `min-h-11` = 2,75 rem) để bấm được ở 390 px; `-ml-2` + `px-2` giữ chữ thẳng hàng với đường dẫn
      className="-ml-2 mt-1 inline-flex min-h-11 items-center gap-1.5 px-2 text-sm font-medium text-gray-700 hover:underline"
    >
      <ChevronLeft className="size-4" aria-hidden="true" />
      {hasHistory ? BACK_LABEL : fallbackLabel}
    </Link>
  );
}

import { BRAND_ICON_SRC } from './brand-icon';

// Logo CLINIX dùng chung: icon `BRAND_ICON_SRC` (`brand-icon.ts`) đã có nền xanh và bo góc sẵn nên không cần ô nền bọc ngoài.
// Chỉ là hình trang trí (alt rỗng): chữ "CLINIX" đứng cạnh, hay `aria-label` của liên kết, mới là tên đọc cho trình đọc màn hình.
export function BrandMark({ className }: { className: string }) {
  return (
    <img
      src={BRAND_ICON_SRC}
      alt=""
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    />
  );
}

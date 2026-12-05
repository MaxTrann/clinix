// Logo CLINIX dùng chung: icon `public/assets/icons/clinix-icon.svg` đã có nền xanh và bo góc sẵn nên không cần ô nền bọc ngoài.
// Chỉ là hình trang trí (alt rỗng): chữ "CLINIX" đứng cạnh, hay `aria-label` của liên kết, mới là tên đọc cho trình đọc màn hình.
export function BrandMark({ className }: { className: string }) {
  return (
    <img
      src="/assets/icons/clinix-icon.svg"
      alt=""
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    />
  );
}

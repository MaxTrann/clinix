import type { ReactNode } from 'react';

// Phần nội dung dùng chung của hộp cảnh báo (mẫu Đại duyệt 17/12/2026): biểu tượng "!" tròn màu cảnh báo, tiêu đề xám đậm, chữ xám, không tô nền cả hộp.
// Dùng cho hộp chặn khung giờ, hộp "Ví còn thiếu" của Bước 5 và trang Thanh toán cọc. Vai trò ARIA, khung ngoài và hành động do nơi gọi quyết định.
export function WarningCallout({
  title,
  children,
}: {
  title?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex items-start gap-2.5">
      <span
        aria-hidden="true"
        className="flex size-[34px] shrink-0 items-center justify-center rounded-full bg-warning-soft text-[17px] font-extrabold text-warning"
      >
        !
      </span>
      <div className="min-w-0 flex-1 text-sm break-words text-gray-600">
        {title !== undefined && (
          <p className="text-[15px] font-semibold text-gray-900">{title}</p>
        )}
        {children}
      </div>
    </div>
  );
}

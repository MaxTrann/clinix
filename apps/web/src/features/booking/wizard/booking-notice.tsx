import type { ReactNode } from 'react';

// Thông báo chặn của luồng đặt lịch (A4, liên kết sai, lỗi theo `maLoi`). Dùng thay `ErrorState` khi cần câu riêng theo mã:
// `ErrorState` chỉ có ba câu chung (mạng, quá giờ, lỗi chung). `children` là hành động (liên kết hoặc nút "Thử lại").
// `title` chỉ có ở bốn nhóm lỗi chặn của Bước 4, 5 (`BookingBlockerNotice`); trang đổi lịch không truyền.
export function BookingNotice({
  title,
  message,
  children,
}: {
  title?: string;
  message: string;
  children?: ReactNode;
}) {
  return (
    <div
      role="alert"
      className="my-2 rounded-xl border border-warning-line bg-warning-soft p-3 text-sm text-warning"
    >
      {title !== undefined && (
        <p className="mb-1 text-base font-semibold text-gray-900">{title}</p>
      )}
      <p>{message}</p>
      {children}
    </div>
  );
}

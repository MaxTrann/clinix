import { AvatarPanel, AvatarPicker, AvatarRemoveLink } from './avatar-editor';
import { initialsOf } from './profile-format';
import type { AvatarEditor } from './use-avatar-editor';

export interface ProfileSummaryCardProps {
  name: string;
  // Tên để lấy chữ viết tắt khi `name` có thêm chức danh (trang Bác sĩ); không truyền thì lấy từ `name`
  initialsName?: string;
  // Dòng dưới tên, ví dụ "Lễ tân · CLINIX Chi nhánh Quận 3"
  subtitle: string;
  // Nhãn trạng thái dưới dòng phụ (ví dụ "Đang hoạt động"); không truyền thì không có nhãn
  statusLabel?: string;
  // Khối đổi ảnh đại diện; không truyền thì avatar chỉ là chữ viết tắt
  avatar?: AvatarEditor;
}

// Thẻ đầu của trang "Thông tin cá nhân" (patient F4; frame `503:2`, `504:2`): avatar, tên, dòng phụ, nhãn trạng thái.
// Tên trung tính để trang Quản trị viên (F5) dùng lại. Có `avatar` thì avatar là nút đổi ảnh (Make Lễ tân: biểu tượng máy ảnh,
// thanh xem trước dưới thẻ; Quản trị viên có thêm nút này là lệch Make đã được duyệt).
// Màu: avatar chữ brand-strong trên cyan-100 đạt 4,71:1; dòng phụ brand-strong (Figma #0092b8 chỉ 3,62:1 trên trắng); nhãn theo
// ba token success (chữ trên nền nhạt 4,72:1), đúng màu Figma (ADR 0004).
export function ProfileSummaryCard({
  name,
  initialsName = name,
  subtitle,
  statusLabel,
  avatar,
}: ProfileSummaryCardProps) {
  const initials = (
    <span
      aria-hidden="true"
      className="flex size-16 shrink-0 items-center justify-center rounded-full bg-cyan-100 text-xl font-bold text-brand-strong"
    >
      {initialsOf(initialsName)}
    </span>
  );
  return (
    <div className="rounded-2xl border border-gray-200 bg-white px-6 py-5">
      <div className="flex items-center gap-5">
        {avatar ? (
          <AvatarPicker editor={avatar} sizeClass="size-16">
            {initials}
          </AvatarPicker>
        ) : (
          initials
        )}
        <div className="min-w-0 flex-1">
          <p className="text-base font-bold break-words text-gray-900">
            {name}
          </p>
          <p className="pt-[0.125rem] text-sm break-words text-brand-strong">
            {subtitle}
          </p>
          {(statusLabel || avatar?.canRemove) && (
            // flex: nhãn là phần tử flex nên không có khoảng trống của dòng chữ, thẻ cao 108,2 px (Figma 108,98), không phải 110,4
            <p className="mt-[0.375rem] flex flex-wrap items-center gap-2">
              {statusLabel && (
                <span className="inline-block rounded-full border border-success-line bg-success-soft px-2 py-0.5 text-xs font-medium text-success">
                  {statusLabel}
                </span>
              )}
              {avatar && <AvatarRemoveLink editor={avatar} />}
            </p>
          )}
        </div>
      </div>
      {avatar && <AvatarPanel editor={avatar} className="mt-4" />}
    </div>
  );
}

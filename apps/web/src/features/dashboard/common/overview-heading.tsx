import type { ReactNode } from 'react';
import { useAuth } from '../../auth';

// Đầu trang Tổng quan của Bệnh nhân, Bác sĩ, Lễ tân (Figma 408:2, 454:2, 477:2; chỉnh 01/12/2026): lời chào "Xin chào, {họ tên}" là tiêu đề trang, dòng ngày
// (và chi nhánh) bên dưới, nút bên phải. Chưa có họ tên (hiếm, hồ sơ đang tải) thì tiêu đề là "Tổng quan". Họ tên là chữ thường (React tự thoát ký tự).

export function OverviewHeading({
  subtitle,
  actions,
}: {
  subtitle: ReactNode;
  actions?: ReactNode;
}) {
  const { user } = useAuth();
  const name = user?.hoTen?.trim();
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-[22.5px] leading-[30px] font-bold break-words text-text-primary">
          {name ? `Xin chào, ${name}` : 'Tổng quan'}
        </h1>
        {subtitle && <p className="text-sm text-gray-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

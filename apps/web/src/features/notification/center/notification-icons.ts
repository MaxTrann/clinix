import {
  Bell,
  Building2,
  Calendar,
  CalendarClock,
  CalendarOff,
  MessageCircle,
  RefreshCw,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import type { NotificationGroup } from '../api/notification-types';

// Biểu tượng theo nhóm sự kiện (notification F2, PLAN 5.10); mã lạ (`nhom: null`) dùng chuông.
export const GROUP_ICONS: Record<NotificationGroup | 'Khac', LucideIcon> = {
  LichHen: Calendar,
  DoiLich: RefreshCw,
  NghiPhep: CalendarOff,
  LichLamViec: CalendarClock,
  Vi: Wallet,
  ChiNhanh: Building2,
  // chat F1: cùng biểu tượng với mục "Tin nhắn" ở menu
  TinNhan: MessageCircle,
  Khac: Bell,
};

// Màu biểu tượng theo nhóm (Figma 412:2, 413:2: lịch hẹn xanh lá, đổi lịch cam, thông báo chung xám). Nhóm Figma không vẽ (nghỉ phép, lịch làm việc,
// ví, chi nhánh, tin nhắn) là màu `[đề xuất]`, chọn khác nhau để nhìn là phân biệt được.
export const GROUP_ICON_COLORS: Record<NotificationGroup | 'Khac', string> = {
  LichHen: 'text-emerald-500',
  DoiLich: 'text-amber-500',
  NghiPhep: 'text-red-500',
  LichLamViec: 'text-teal-600',
  Vi: 'text-brand',
  ChiNhanh: 'text-violet-600',
  TinNhan: 'text-brand',
  Khac: 'text-gray-400',
};

// Nền ô biểu tượng ở đầu panel chi tiết (cách A, 17/12/2026): đúng màu biểu tượng pha 12% như ảnh mẫu (bậc -50 của Tailwind nhạt hơn mẫu)
export const GROUP_ICON_BACKGROUNDS: Record<
  NotificationGroup | 'Khac',
  string
> = {
  LichHen: 'bg-emerald-500/12',
  DoiLich: 'bg-amber-500/12',
  NghiPhep: 'bg-red-500/12',
  LichLamViec: 'bg-teal-600/12',
  Vi: 'bg-brand/12',
  ChiNhanh: 'bg-violet-600/12',
  TinNhan: 'bg-brand/12',
  Khac: 'bg-gray-400/12',
};

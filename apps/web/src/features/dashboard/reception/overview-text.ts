import { formatCount } from '../format';

// Chữ của trang Tổng quan Lễ tân (làm lại 16/12/2026). Câu lỗi tiếp đón lấy của trang chi tiết (booking), câu của hộp thu tiền là của payment.
export const RECEPTION_TEXT = {
  heading: 'Lịch hẹn hôm nay',
  search: 'Tìm mã lịch, tên, số điện thoại',
  collect: 'Thu tiền & tiếp đón',
  checkIn: 'Tiếp đón',
  checkingIn: 'Đang tiếp đón…',
  overdue: 'Quá giờ tiếp đón',
  paid: 'Đã đủ',
  none: '—',
  emptyWaiting: 'Không còn lịch chờ tiếp đón hôm nay.',
  emptyArrived: 'Chưa có lịch nào đã tiếp đón.',
  emptyDay: 'Hôm nay chưa có lịch hẹn.',
  emptySearch: 'Không có lịch nào khớp từ khoá.',
} as const;

export const receptionNoteText = (vangMat: number) =>
  `Gồm ${formatCount(vangMat)} vắng mặt · không gồm lịch chờ thanh toán, đã hủy`;

export const arriveFromText = (time: string) => `Tiếp đón từ ${time}`;
export const checkedInText = (name: string) => `Đã tiếp đón ${name}.`;
export const overLimitText = (shown: number, total: number) =>
  `Đang hiện ${formatCount(shown)} trên ${formatCount(total)} lịch; xem đủ ở Quản lý lịch hẹn.`;

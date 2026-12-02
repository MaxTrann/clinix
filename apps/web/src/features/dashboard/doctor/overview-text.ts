// Câu chữ của trang Tổng quan Bác sĩ (dashboard F4; PLAN 5.17, 5.20; chỉnh theo Figma 454:2 ngày 01/12/2026). Tách khỏi file component để test dùng lại mà không phá fast refresh.
export const TEXT = {
  todayEmpty: 'Hôm nay bạn chưa có lịch hẹn nào.',
  upcomingEmpty: 'Chưa có lịch hẹn sắp tới.',
  shiftsEmpty: 'Hôm nay không có ca làm việc.',
  attentionEmpty: 'Không có việc cần chú ý.',
  leaveEmpty: 'Chưa có yêu cầu nghỉ nào.',
  unknownHours: 'Chưa xác định giờ',
  statToday: 'Lịch hôm nay',
  statUpcoming: 'Lịch sắp tới 7 ngày',
  statCompleted: 'Hoàn thành tuần này',
  statUnread: 'Tin nhắn chưa đọc',
  viewDetail: 'Xem chi tiết',
} as const;

/** Nhãn trạng thái yêu cầu nghỉ (mã của `GET /doctor/leave-requests`); mã lạ ⇒ chính chữ "Không rõ". */
const LEAVE_STATE = new Map<string, string>([
  ['ChoDuyet', 'Chờ duyệt'],
  ['DaDuyet', 'Đã duyệt'],
  ['TuChoi', 'Từ chối'],
  ['DaHuy', 'Đã hủy'],
]);
export const leaveStateLabel = (code: string): string =>
  LEAVE_STATE.get(code) ?? 'Không rõ';

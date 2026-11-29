// Câu chữ của trang Tổng quan Bác sĩ (dashboard F4; PLAN 5.17, 5.20). Tách khỏi file component để test dùng lại mà không phá fast refresh.
export const TEXT = {
  todayEmpty: 'Hôm nay bạn chưa có lịch hẹn nào.',
  todayNote: 'Chưa gồm lịch chờ thanh toán và lịch đã hủy',
  nextEmpty: 'Hôm nay không còn ca nào.',
  shiftsEmpty: 'Hôm nay bạn không có ca làm việc.',
  leaveNone: 'Không có yêu cầu nào đang chờ',
  unknownHours: 'Chưa xác định giờ',
} as const;

// Câu chữ của trang Tổng quan Bác sĩ (dashboard F4; PLAN 5.17, 5.20; làm lại theo việc cần làm, chốt 16/12/2026). Tách khỏi file component để test
// dùng lại mà không phá fast refresh. "Đã tiếp đón" (không phải "Chờ khám": bệnh nhân có thể đang được khám).
export const TEXT = {
  todayEmpty: 'Hôm nay bạn chưa có lịch hẹn nào.',
  receivedEmpty: 'Chưa có bệnh nhân đã tiếp đón.',
  laterEmpty: 'Không còn lịch nào chờ tiếp đón.',
  shiftsEmpty: 'Hôm nay không có ca làm việc.',
  attentionEmpty: 'Không có việc cần chú ý.',
  unknownHours: 'Chưa xác định giờ',
  statToday: 'Lịch hôm nay',
  statReceived: 'Đã tiếp đón',
  statCompleted: 'Đã hoàn thành hôm nay',
  statNoRecord: 'Đã khám, chưa ghi hồ sơ',
  statUnavailable: 'Không tải được số liệu',
  received: 'Đã tiếp đón',
  later: 'Còn lại trong ngày (chưa đến tiếp đón)',
  // Khối thay dòng "N lịch trong 7 ngày tới" (góp ý của Trung, 18/12/2026); tên khối là [đề xuất]
  upcoming: 'Lịch 7 ngày tới',
  upcomingEmpty: 'Bạn chưa có lịch hẹn nào trong 7 ngày tới.',
  viewDetail: 'Xem chi tiết',
  openCase: 'Mở ca khám',
  recorded: 'Đã ghi hồ sơ',
  notRecorded: 'Chưa có hồ sơ',
} as const;

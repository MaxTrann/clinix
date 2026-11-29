// Câu chữ của trang Tổng quan Bệnh nhân (dashboard F5; PLAN 5.18, 5.20). Tách khỏi file component để test dùng lại mà không phá fast refresh.
export const PATIENT_TEXT = {
  upcomingEmpty: 'Bạn chưa có lịch hẹn sắp tới.',
  self: 'Bản thân',
  available: 'Số dư khả dụng',
  held: 'Đang giữ cho lịch chờ thanh toán',
} as const;

// Câu chữ của trang Tổng quan Bệnh nhân (dashboard F5; PLAN 5.18, 5.20; chỉnh theo Figma 408:2 ngày 01/12/2026). Tách khỏi file component để test dùng lại mà không phá fast refresh.
export const PATIENT_TEXT = {
  upcomingEmpty: 'Bạn chưa có lịch hẹn sắp tới',
  upcomingEmptyHint: 'Đặt lịch với bác sĩ để lịch khám xuất hiện tại đây.',
  self: 'Bản thân',
  relative: 'Người thân',
  statUpcoming: 'Lịch sắp tới',
  statCompleted: 'Lượt khám hoàn thành',
  statRelatives: 'Hồ sơ người thân',
  statWallet: 'Số dư ví CLINIX',
  pendingTitle: 'Có lịch đang chờ thanh toán cọc',
  payNow: 'Thanh toán ngay',
  detail: 'Chi tiết',
} as const;

/** Dòng phụ của thẻ "Số dư ví": tiền đang giữ cho lịch chờ thanh toán (chỉ hiện khi khác 0). */
export const heldNote = (amount: string) => `Đang giữ ${amount}`;

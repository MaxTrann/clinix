// Câu chữ của trang Tổng quan Bệnh nhân (dashboard F5; PLAN 5.18, 5.20; làm lại theo việc cần làm, chốt 16/12/2026). Tách khỏi file component để test dùng lại mà không phá fast refresh.
export const PATIENT_TEXT = {
  nextTitle: 'Lịch khám gần nhất',
  othersTitle: 'Lịch khác',
  shortcutsTitle: 'Lối tắt',
  upcomingEmpty: 'Bạn chưa có lịch hẹn sắp tới',
  upcomingEmptyHint: 'Đặt lịch với bác sĩ để lịch khám xuất hiện tại đây.',
  self: 'Bản thân',
  relative: 'Người thân',
  shortcutWallet: 'Ví CLINIX',
  shortcutProfiles: 'Hồ sơ người khám',
  shortcutHistory: 'Lịch sử khám',
  pendingTitle: 'Có lịch đang chờ thanh toán cọc',
  pendingUnknown: 'Chưa kiểm tra được lịch đang chờ thanh toán.',
  payNow: 'Thanh toán ngay',
  detail: 'Chi tiết',
} as const;

/** Dòng phụ của lối tắt "Ví CLINIX": tiền đang giữ cho lịch chờ thanh toán (chỉ hiện khi khác 0). */
export const heldNote = (amount: string) => `Đang giữ ${amount}`;
export const relativeCountText = (count: string) => `${count} người thân`;
export const visitCountText = (count: string) => `${count} lượt`;

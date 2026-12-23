// Sáu trạng thái lịch hẹn mà Bệnh nhân thấy và nhãn Việt hoá, MỘT chỗ cho mọi trang lịch hẹn của booking (F1; F2, F8, F10, F11 dùng lại).
// `DaDoiLich` không có ở đây: backend ẩn khỏi danh sách và số đếm của Bệnh nhân (PLAN Q31, LSH-06). Thứ tự là thứ tự thẻ lọc của Figma `411:2`.
export const APPOINTMENT_STATES = [
  'ChoThanhToan',
  'DaXacNhan',
  'DaTiepDon',
  'HoanThanh',
  'DaHuy',
  'VangMat',
] as const;

export type AppointmentState = (typeof APPOINTMENT_STATES)[number];

// Chữ đúng 2.4 và Figma `411:2` (các nhãn `Đã check-in`, `Đã hoàn thành` chỉ có ở Figma Bác sĩ `457:2` và đã được đổi về hai nhãn dưới, PLAN Q33)
export const APPOINTMENT_STATE_LABELS: Readonly<
  Record<AppointmentState, string>
> = {
  ChoThanhToan: 'Chờ thanh toán',
  DaXacNhan: 'Đã xác nhận',
  DaTiepDon: 'Đã tiếp đón',
  HoanThanh: 'Hoàn thành',
  DaHuy: 'Đã hủy',
  VangMat: 'Vắng mặt',
};

// Mã lạ (kể cả `DaDoiLich`, nếu backend lỡ trả): hiện nhãn trung tính, không bao giờ để lộ mã thô ra màn hình và không làm vỡ trang
export const UNKNOWN_STATE_LABEL = 'Chưa xác định';

export function isAppointmentState(code: string): code is AppointmentState {
  return (APPOINTMENT_STATES as readonly string[]).includes(code);
}

export function appointmentStateLabel(code: string): string {
  return isAppointmentState(code)
    ? APPOINTMENT_STATE_LABELS[code]
    : UNKNOWN_STATE_LABEL;
}

// `DaDoiLich`: lịch CŨ đã được đổi sang lịch khác. Chỉ Lễ tân và Quản trị viên được xem, và chỉ khi lọc đúng trạng thái này (PLAN booking Q31; API mặc định vẫn ẩn). KHÔNG thêm vào
// `APPOINTMENT_STATES`: Bệnh nhân, Bác sĩ và thẻ đếm dùng hằng đó. Giao diện Lễ tân, Quản trị viên dùng các tên `OPERATIONS_…` bên dưới.
export const RESCHEDULED_STATE = 'DaDoiLich';
export const RESCHEDULED_STATE_LABEL = 'Đã đổi lịch';

// Sáu trạng thái chung rồi `Đã đổi lịch` ở CUỐI (thứ tự của ô lọc)
export const OPERATIONS_APPOINTMENT_STATES = [
  ...APPOINTMENT_STATES,
  RESCHEDULED_STATE,
] as const;

export type OperationsAppointmentState =
  (typeof OPERATIONS_APPOINTMENT_STATES)[number];

export const OPERATIONS_STATE_LABELS: Readonly<
  Record<OperationsAppointmentState, string>
> = {
  ...APPOINTMENT_STATE_LABELS,
  [RESCHEDULED_STATE]: RESCHEDULED_STATE_LABEL,
};

export function isOperationsAppointmentState(
  code: string,
): code is OperationsAppointmentState {
  return (OPERATIONS_APPOINTMENT_STATES as readonly string[]).includes(code);
}

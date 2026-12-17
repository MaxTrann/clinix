// Đường dẫn trang của module khác mà các trang Tổng quan liên kết tới nhưng KHÔNG có hằng ở `shared/routes/` (PLAN dashboard T17).
// Viết bằng chữ vì `features/dashboard` không import `features/doctor`; ca DNV-08 ở `router/doctor-overview-paths.test.ts` khoá chúng bằng `DOCTOR_PATHS`.

/** Lịch làm việc của Bác sĩ (doctor F2). */
export const DOCTOR_SCHEDULE_PATH = '/bac-si-portal/lich-lam-viec';
/** Nghỉ phép của Bác sĩ (doctor F4): không có trang riêng, yêu cầu nghỉ nằm ở Lịch làm việc. */
export const DOCTOR_LEAVE_PATH = DOCTOR_SCHEDULE_PATH;

/** Lịch làm việc bác sĩ của Lễ tân (route của `features/doctor`; dashboard không import chéo nên ghi lại chữ, test so với hằng gốc). */
export const RECEPTION_SCHEDULE_PATH = '/le-tan/lich-lam-viec-bac-si';

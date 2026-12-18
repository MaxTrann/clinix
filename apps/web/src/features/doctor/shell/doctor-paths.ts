import { ROLE_HOME_PATHS } from '../../auth';

// Đường dẫn của khu Bác sĩ (doctor F1). Route con khai bằng phần tương đối (`*_SEGMENT`), liên kết dùng đường dẫn đầy đủ.
export const DOCTOR_SCHEDULE_SEGMENT = 'lich-lam-viec';
// Thông tin cá nhân (ảnh đại diện PR2b), cùng đoạn với Lễ tân và Quản trị viên
export const DOCTOR_PROFILE_SEGMENT = 'thong-tin-ca-nhan';

export const DOCTOR_PATHS = {
  root: ROLE_HOME_PATHS.BacSi,
  schedule: `${ROLE_HOME_PATHS.BacSi}/${DOCTOR_SCHEDULE_SEGMENT}`,
  // Nghỉ phép không có trang riêng: yêu cầu nghỉ gửi và xem ngay ở Lịch làm việc (sửa UI trước demo, 17/12/2026; trước đó trỏ vào route không tồn tại)
  leave: `${ROLE_HOME_PATHS.BacSi}/${DOCTOR_SCHEDULE_SEGMENT}`,
  profile: `${ROLE_HOME_PATHS.BacSi}/${DOCTOR_PROFILE_SEGMENT}`,
} as const;

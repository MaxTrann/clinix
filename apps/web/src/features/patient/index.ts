// Bề mặt công khai của module patient: router/ chỉ import từ đây. Riêng `features/doctor` lấy thêm trang và thẻ hồ sơ dùng chung (cuối file).
export { PatientLayout } from './shell/patient-layout';
export type { PatientLayoutProps } from './shell/patient-layout';
export { ReceptionLayout } from './shell/reception-layout';
export type { ReceptionLayoutProps } from './shell/reception-layout';
export {
  ADMIN_PROFILE_ROUTES,
  PATIENT_ROUTES,
  RECEPTION_ROUTES,
} from './patient-routes';
export { ADMIN_PATHS, PATIENT_PATHS, RECEPTION_PATHS } from './patient-paths';
// Trang "Thông tin cá nhân" của Bác sĩ (module doctor) dựng trên cùng trang và thẻ của patient (ảnh đại diện PR2b)
export { StackedProfilePage } from './profile/stacked-profile-page';
export { InfoRows, ProfileRowsCard } from './profile/profile-rows-card';
export { isSessionEnded } from './profile/profile-errors';

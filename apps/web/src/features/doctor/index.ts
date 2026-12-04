// Bề mặt công khai của module doctor (phần web): router/ chỉ import từ đây.
export { DoctorLayout } from './shell/doctor-layout';
export type { DoctorLayoutProps } from './shell/doctor-layout';
export { DOCTOR_ROUTES } from './doctor-routes';
export { DOCTOR_PROFILE_ROUTES } from './profile/doctor-profile-routes';
export { DOCTOR_PATHS } from './shell/doctor-paths';
export { ADMIN_APPROVALS_PATH } from './admin/approvals/approvals-paths';
export { createAdminApprovalsRoutes } from './admin/approvals/approvals-routes';
export { ADMIN_SCHEDULE_PATH } from './admin/schedule/admin-schedule-paths';
export { ADMIN_SCHEDULE_ROUTES } from './admin/schedule/admin-schedule-routes';
export { RECEPTION_SCHEDULE_PATH } from './reception/reception-paths';
export { RECEPTION_SCHEDULE_ROUTES } from './reception/reception-routes';
export * from './examination';

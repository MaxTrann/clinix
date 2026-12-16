// Bề mặt công khai DUY NHẤT của module booking (phần web): `router/` và module khác chỉ import từ đây; `features/` không import chéo nhau (BWZ-08).
// F3 xuất đúng một tên. Task web sau (F1, F2, F8 đến F11) thêm tên của mình vào CHÍNH file này, mỗi task một dòng.
// Đường dẫn của luồng đặt lịch KHÔNG xuất ở đây: nằm ở `shared/routes/booking-paths.ts` để `search` và `router/` dùng được.
export { BOOKING_WIZARD_ROUTES } from './wizard/wizard-routes';
// F1: route "Lịch hẹn của tôi" của Bệnh nhân, ghép vào khối `BenhNhan` ở `router/role-routes.tsx` cạnh `PATIENT_ROUTES`.
export { PATIENT_APPOINTMENT_ROUTES } from './appointments/patient/patient-appointment-routes';
// F8: route "Quản lý lịch hẹn" của Lễ tân, ghép vào khối `LeTan` ở `router/role-routes.tsx` cạnh `RECEPTION_ROUTES`.
export { RECEPTION_APPOINTMENT_ROUTES } from './appointments/reception/reception-appointment-routes';
// F10: route "Lịch hẹn" của Quản trị viên (danh sách và trang chi tiết, đã bọc `AdminScopeGuard`), ghép vào khối `QuanTriVien` ở `router/role-routes.tsx` cạnh route "Duyệt yêu cầu" của doctor (`createAdminApprovalsRoutes`).
export { ADMIN_APPOINTMENT_ROUTES } from './appointments/admin/admin-appointment-routes';
// F11: route "Lịch hẹn" của Bác sĩ (danh sách và trang chi tiết), ghép vào khối `BacSi` ở `router/role-routes.tsx` cạnh `DOCTOR_ROUTES`. Chỉ xuất mảng route, không xuất trang (route đã `lazy`; Đại duyệt 14/11/2026).
export { DOCTOR_APPOINTMENT_ROUTES } from './appointments/doctor/doctor-appointment-routes';
// reschedule F5: route con "Yêu cầu đổi lịch" của trang "Duyệt yêu cầu"; `router/role-routes.tsx` truyền vào `createAdminApprovalsRoutes` của doctor (doctor không được import booking, WHT-10).
export { ADMIN_RESCHEDULE_REQUEST_ROUTES } from './appointments/admin/reschedule-requests/admin-request-routes';
// Tổng quan Lễ tân (dashboard, làm lại 16/12/2026): tiếp đón ngay trên dòng dùng LẠI lời gọi và câu lỗi của trang chi tiết; ô tìm dùng lại nhịp gõ của trang danh sách.
export { changeReceptionStatus } from './appointments/reception/api/reception-status-api';
export { describeStatusFailure } from './appointments/reception/detail/status-failure';
export { useKeywordBox } from './appointments/common/use-keyword-box';

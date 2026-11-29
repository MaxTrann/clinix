import type { RouteObject } from 'react-router';
import { LoadingState } from '../../shared/ui/loading-state';
import { AdminScopeGuard } from '../admin';
import { LOADING_TEXT } from './common/loading-text';

// Route `index` của khung Admin (`/admin`, dashboard F1; ADR 0002: `lazy`). Bọc `AdminScopeGuard policy="Any"`: cả hai phạm vi vào được; phạm vi do API
// cưỡng bức. Cổng vai trò do `RequireAuth roles={['QuanTriVien']}` của `createRoleRoutes` bọc cả khối.
export const ADMIN_OVERVIEW_ROUTES: RouteObject[] = [
  {
    element: <AdminScopeGuard policy="Any" />,
    children: [
      {
        index: true,
        hydrateFallbackElement: <LoadingState message={LOADING_TEXT} />,
        lazy: () =>
          import('./admin/overview-page').then((module) => ({
            Component: module.AdminOverviewPage,
          })),
      },
    ],
  },
];

// Route `index` của khung Lễ tân (`/le-tan`, dashboard F3; T19): thay chuyển hướng tạm tới Tra cứu bệnh nhân. Cổng vai trò do `RequireAuth roles={['LeTan']}`
// của `createRoleRoutes` bọc cả khối; chi nhánh do API cưỡng bức (B3), web không gửi gì.
export const RECEPTION_OVERVIEW_ROUTES: RouteObject[] = [
  {
    index: true,
    hydrateFallbackElement: <LoadingState message={LOADING_TEXT} />,
    lazy: () =>
      import('./reception/overview-page').then((module) => ({
        Component: module.ReceptionOverviewPage,
      })),
  },
];

// Route `index` của khung Bác sĩ (`/bac-si-portal`, dashboard F4; T19): thay chuyển hướng tạm tới Lịch làm việc. Cổng vai trò do `RequireAuth roles={['BacSi']}`
// của `createRoleRoutes` bọc cả khối; mọi số là của chính bác sĩ do API cưỡng bức theo token, web không gửi gì về chủ sở hữu.
export const DOCTOR_OVERVIEW_ROUTES: RouteObject[] = [
  {
    index: true,
    hydrateFallbackElement: <LoadingState message={LOADING_TEXT} />,
    lazy: () =>
      import('./doctor/overview-page').then((module) => ({
        Component: module.DoctorOverviewPage,
      })),
  },
];

// Route `index` của khung Bệnh nhân (`/benh-nhan`, dashboard F5; T19): thay chuyển hướng tạm tới Hồ sơ người khám (Q21e của patient). Cổng vai trò do
// `RequireAuth roles={['BenhNhan']}` của `createRoleRoutes` bọc cả khối; lịch và ví là của chính bệnh nhân do API cưỡng bức theo token.
export const PATIENT_OVERVIEW_ROUTES: RouteObject[] = [
  {
    index: true,
    hydrateFallbackElement: <LoadingState message={LOADING_TEXT} />,
    lazy: () =>
      import('./patient/overview-page').then((module) => ({
        Component: module.PatientOverviewPage,
      })),
  },
];

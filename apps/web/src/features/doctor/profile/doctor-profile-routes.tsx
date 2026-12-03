import type { RouteObject } from 'react-router';
import { DOCTOR_PROFILE_SEGMENT } from '../shell/doctor-paths';

// Route "Thông tin cá nhân" của khung Bác sĩ (đường dẫn tương đối với `/bac-si-portal`); router/role-routes.tsx ghép cạnh DOCTOR_ROUTES.
export const DOCTOR_PROFILE_ROUTES: RouteObject[] = [
  {
    path: DOCTOR_PROFILE_SEGMENT,
    lazy: () =>
      import('./doctor-profile-page').then((module) => ({
        Component: module.DoctorProfilePage,
      })),
  },
];

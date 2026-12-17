import { matchRoutes } from 'react-router';
import { describe, expect, it } from 'vitest';
import {
  DOCTOR_LEAVE_PATH,
  DOCTOR_SCHEDULE_PATH,
} from '../features/dashboard/common/overview-paths';
import { DOCTOR_PATHS } from '../features/doctor';
import { createAppRoutes } from './routes';

// dashboard F4 — DNV-08 (PLAN 7.10; T17, nếp T10): hai đường dẫn của Bác sĩ viết bằng chữ trong `features/dashboard` (không được import `features/doctor`)
// phải trùng từng chữ với `DOCTOR_PATHS`. Ca đặt ở `router/` vì chỉ router được nhìn thấy cả hai module.
describe('dashboard F4 — khoá đường dẫn của Bác sĩ (DNV-08)', () => {
  it('Lịch làm việc và Nghỉ phép trùng `DOCTOR_PATHS`', () => {
    expect(DOCTOR_SCHEDULE_PATH).toBe(DOCTOR_PATHS.schedule);
    expect(DOCTOR_LEAVE_PATH).toBe(DOCTOR_PATHS.leave);
  });
});

// Sửa UI trước demo, mục 5: hai đường dẫn trùng nhau chưa đủ, đích phải là route ĐÃ ĐĂNG KÝ trong bảng route thật. Bảng có route `*` (trang 404) nên
// đường dẫn sai vẫn "khớp": phải khẳng định lá khớp không phải `*`.
describe('DNV-08 đích của khu Bác sĩ mở được bằng bảng route thật', () => {
  const routes = createAppRoutes();
  const leafOf = (path: string) =>
    matchRoutes(routes, path)?.at(-1)?.route.path;

  it('đối chứng: đường dẫn không đăng ký rơi vào `*`', () => {
    expect(leafOf('/bac-si-portal/khong-co-trang-nay')).toBe('*');
  });

  it.each([
    ['nghỉ phép (thông báo)', DOCTOR_PATHS.leave],
    ['nghỉ phép (Tổng quan)', DOCTOR_LEAVE_PATH],
    ['lịch làm việc', DOCTOR_PATHS.schedule],
    ['lịch làm việc (Tổng quan)', DOCTOR_SCHEDULE_PATH],
    ['thông tin cá nhân', DOCTOR_PATHS.profile],
  ])('%s: có route thật', (_name, path) => {
    const matches = matchRoutes(routes, path) ?? [];
    expect(matches.map((match) => match.route.path)).toContain(
      '/bac-si-portal',
    );
    expect(leafOf(path)).not.toBe('*');
  });
});

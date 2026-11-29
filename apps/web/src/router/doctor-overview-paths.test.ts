import { describe, expect, it } from 'vitest';
import {
  DOCTOR_LEAVE_PATH,
  DOCTOR_SCHEDULE_PATH,
} from '../features/dashboard/common/overview-paths';
import { DOCTOR_PATHS } from '../features/doctor';

// dashboard F4 — DNV-08 (PLAN 7.10; T17, nếp T10): hai đường dẫn của Bác sĩ viết bằng chữ trong `features/dashboard` (không được import `features/doctor`)
// phải trùng từng chữ với `DOCTOR_PATHS`. Ca đặt ở `router/` vì chỉ router được nhìn thấy cả hai module.
describe('dashboard F4 — khoá đường dẫn của Bác sĩ (DNV-08)', () => {
  it('Lịch làm việc và Nghỉ phép trùng `DOCTOR_PATHS`', () => {
    expect(DOCTOR_SCHEDULE_PATH).toBe(DOCTOR_PATHS.schedule);
    expect(DOCTOR_LEAVE_PATH).toBe(DOCTOR_PATHS.leave);
  });
});

import { describe, expect, it } from 'vitest';
import { DEGREE_LABELS } from '../../admin/doctor-profiles/doctor-profile-format';
import { DOCTOR_DEGREES, degreeLabel } from './doctor-degree-labels';

// Bảng nhãn học vị của trang Bác sĩ là BẢN CHÉP của màn hồ sơ bác sĩ bên Quản trị viên (features không import chéo trong mã chạy);
// ca này khoá hai bảng bằng nhau.
describe('nhãn học vị của trang Bác sĩ', () => {
  it('PW-102 trùng từng mã, từng chữ với bảng của Quản trị viên', () => {
    expect(Object.fromEntries(DOCTOR_DEGREES)).toEqual(DEGREE_LABELS);
  });

  it('PW-101 mã lạ hiện nguyên mã, kể cả tên trùng khoá của nguyên mẫu', () => {
    expect(degreeLabel('ThS')).toBe('Thạc sĩ');
    expect(degreeLabel('ABC')).toBe('ABC');
    expect(degreeLabel('constructor')).toBe('constructor');
  });
});

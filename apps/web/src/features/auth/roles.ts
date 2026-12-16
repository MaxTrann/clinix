// Vai trò và đường dẫn (theo routes.tsx của mã Figma Make của nhóm). `/bac-si` là danh sách bác sĩ công khai, nên khu Bác sĩ là `/bac-si-portal`.
export type VaiTro = 'BenhNhan' | 'BacSi' | 'LeTan' | 'QuanTriVien';

export const LOGIN_PATH = '/dang-nhap';
// VERIFY_EMAIL_PATH là [đề xuất], Make không có route riêng.
export const REGISTER_PATH = '/dang-ky';
export const FORGOT_PASSWORD_PATH = '/quen-mat-khau';
export const VERIFY_EMAIL_PATH = '/dang-ky/xac-minh';

export const ROLE_HOME_PATHS: Record<VaiTro, string> = {
  BenhNhan: '/benh-nhan',
  BacSi: '/bac-si-portal',
  LeTan: '/le-tan',
  QuanTriVien: '/admin',
};

export const ROLE_LABELS: Record<VaiTro, string> = {
  BenhNhan: 'Bệnh nhân',
  BacSi: 'Bác sĩ',
  LeTan: 'Lễ tân',
  QuanTriVien: 'Quản trị viên',
};

// 16/12/2026: logo và nút thoát màn lỗi của nhân sự về Tổng quan; Bệnh nhân/khách về Trang chủ công khai.
export function homeDestinationFor(vaiTro?: VaiTro) {
  const staff = vaiTro !== undefined && vaiTro !== 'BenhNhan';
  return {
    to: staff ? ROLE_HOME_PATHS[vaiTro] : '/',
    label: staff ? 'Về Tổng quan' : 'Về trang chủ',
  };
}

export function homePathFor(vaiTro: VaiTro): string {
  return ROLE_HOME_PATHS[vaiTro];
}

import { AppException } from '../../common/errors/app.exception.js';
import {
  COMMON_ERROR_CODES,
  INVALID_DATA_MESSAGE,
} from '../../common/errors/error-codes.js';

// Mã lỗi của "Đổi chi nhánh" (Lễ tân, Quản trị viên Chi nhánh). Giá trị `CHI_NHANH_KHONG_HOP_LE` trùng mã của tạo tài khoản
// nhân sự (B15) để web dùng chung một câu.
export const ACCOUNT_BRANCH_ERROR_CODES = {
  TYPE_NOT_ALLOWED: 'LOAI_TAI_KHOAN_KHONG_DOI_CHI_NHANH',
  SAME_BRANCH: 'CHI_NHANH_KHONG_DOI',
} as const;

export const ACCOUNT_BRANCH_FIELD_CODE = 'CHI_NHANH_KHONG_HOP_LE';

export const typeNotAllowedError = (): AppException =>
  new AppException(409, ACCOUNT_BRANCH_ERROR_CODES.TYPE_NOT_ALLOWED, {
    thongBao:
      'Chỉ đổi được chi nhánh của Lễ tân và Quản trị viên chi nhánh. Chi nhánh của Bác sĩ đổi ở hồ sơ bác sĩ.',
  });

export const sameBranchError = (): AppException =>
  new AppException(409, ACCOUNT_BRANCH_ERROR_CODES.SAME_BRANCH, {
    thongBao: 'Tài khoản đang thuộc chi nhánh này.',
  });

export const invalidBranchError = (): AppException =>
  new AppException(400, COMMON_ERROR_CODES.INVALID_DATA, {
    thongBao: INVALID_DATA_MESSAGE,
    loi: [{ truong: 'chiNhanhId', ma: ACCOUNT_BRANCH_FIELD_CODE }],
  });

export const notFoundError = (): AppException =>
  new AppException(404, 'KHONG_TIM_THAY');

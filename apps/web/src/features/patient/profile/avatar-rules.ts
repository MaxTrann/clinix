import {
  GENERIC_ERROR_MESSAGE,
  errorMessageFor,
} from '../../../shared/api/error-message';
import {
  ApiError,
  RequestAbortedError,
  UnexpectedResponseError,
} from '../../../shared/api/errors';
import { SYSTEM_MESSAGE, isSessionEnded } from './profile-errors';

// Luật tệp, câu chữ và phân loại lỗi của khối đổi ảnh đại diện. Hàm thuần.
// Web chỉ kiểm loại và dung lượng để báo ngay; nội dung thật (định dạng, số điểm ảnh, tối ưu) do máy chủ kiểm.
export const AVATAR_ACCEPT = 'image/jpeg,image/png,image/webp';
const AVATAR_MAX_BYTES = 5 * 1024 * 1024;

export const AVATAR_TYPE_MESSAGE = 'Chỉ chấp nhận ảnh JPG, PNG hoặc WebP.';
export const AVATAR_SIZE_MESSAGE = 'Ảnh không được vượt quá 5 MB.';
export const AVATAR_TOO_MANY_MESSAGE =
  'Bạn đã đổi ảnh quá nhiều lần. Vui lòng thử lại sau ít phút.';
export const AVATAR_SAVED_MESSAGE = 'Đã cập nhật ảnh đại diện.';
export const AVATAR_PREVIEW_NOTE = 'Ảnh xem trước — chưa lưu';

// Câu báo tại chỗ, hay null nếu tệp qua. Sai loại báo trước (tệp sai loại thì dung lượng không còn ý nghĩa).
export function checkAvatarFile(file: {
  type: string;
  size: number;
}): string | null {
  if (!AVATAR_ACCEPT.split(',').includes(file.type)) return AVATAR_TYPE_MESSAGE;
  if (file.size > AVATAR_MAX_BYTES) return AVATAR_SIZE_MESSAGE;
  return null;
}

const MESSAGE_BY_CODE: Record<string, string> = {
  ANH_KHONG_HOP_LE: AVATAR_TYPE_MESSAGE,
  ANH_KHONG_THE_TOI_UU: AVATAR_TYPE_MESSAGE,
  DU_LIEU_QUA_LON: AVATAR_SIZE_MESSAGE,
  TAI_ANH_QUA_NHIEU: AVATAR_TOO_MANY_MESSAGE,
};

// null = không báo gì: bị huỷ lúc đăng xuất, hoặc 401 đã được lớp xác thực xử lý
export function describeAvatarError(error: unknown): string | null {
  if (error instanceof RequestAbortedError || isSessionEnded(error)) {
    return null;
  }
  if (error instanceof ApiError) {
    // `Object.hasOwn`: `maLoi` là chuỗi từ ngoài vào, không để `constructor` lọt vào bảng câu
    if (Object.hasOwn(MESSAGE_BY_CODE, error.maLoi)) {
      return MESSAGE_BY_CODE[error.maLoi];
    }
    return error.status >= 500 ? SYSTEM_MESSAGE : GENERIC_ERROR_MESSAGE;
  }
  if (error instanceof UnexpectedResponseError) {
    // Proxy chặn trước khi tới API thì trả trang HTML, nên phải nhìn mã HTTP
    if (error.status === 413) return AVATAR_SIZE_MESSAGE;
    return error.status >= 500 ? SYSTEM_MESSAGE : GENERIC_ERROR_MESSAGE;
  }
  return errorMessageFor(error);
}

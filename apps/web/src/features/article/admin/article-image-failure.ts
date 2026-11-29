import { errorMessageFor } from '../../../shared/api/error-message';
import {
  ApiError,
  NetworkError,
  TimeoutError,
} from '../../../shared/api/errors';
import { IMAGE_TEXT } from './article-text';

// Chữ cho lỗi TẢI ảnh lên (PLAN article 5.8, 5.14; ABI-08), chọn theo `maLoi` (không theo `thongBao` hay mã HTTP). 503 và 504 cùng `LOI_HE_THONG` nên cùng một câu.
// 413 mang mã `DU_LIEU_QUA_LON` (multer chặn trước bộ xử lý ảnh; B4 đã đo); `ANH_QUA_DUNG_LUONG` không phát qua HTTP nhưng PLAN 5.8 có liệt kê nên cùng câu "quá 10 MB".
const TEXT_BY_CODE: ReadonlyMap<string, string> = new Map([
  ['ANH_KHONG_HOP_LE', IMAGE_TEXT.invalid],
  ['DU_LIEU_QUA_LON', IMAGE_TEXT.tooBig],
  ['ANH_QUA_DUNG_LUONG', IMAGE_TEXT.tooBig],
  ['ANH_KHONG_THE_TOI_UU', IMAGE_TEXT.cannotOptimize],
  ['XU_LY_ANH_HET_THOI_GIAN', IMAGE_TEXT.processingTimeout],
  ['LOI_HE_THONG', IMAGE_TEXT.unavailable],
  ['KHONG_DU_QUYEN', IMAGE_TEXT.forbidden],
]);

export function describeImageFailure(error: unknown): string {
  if (error instanceof ApiError) {
    return TEXT_BY_CODE.get(error.maLoi) ?? IMAGE_TEXT.failed;
  }
  // Mạng và hết giờ: câu chung của `shared/` (đã dùng cho mọi form)
  if (error instanceof NetworkError || error instanceof TimeoutError) {
    return errorMessageFor(error);
  }
  return IMAGE_TEXT.failed;
}

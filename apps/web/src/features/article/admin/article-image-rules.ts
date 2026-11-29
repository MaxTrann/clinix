import { IMAGE_TEXT } from './article-text';

// Luật tệp ảnh đại diện kiểm NGAY Ở MÁY trước khi gửi (PLAN article 5.14, T17). Sao chép có chủ đích từ ảnh chuyên khoa, không import `features/admin/specialties`.
// Chỉ kiểm LOẠI và DUNG LƯỢNG (rẻ, báo ngay); nội dung thật (định dạng, 25 megapixel, tối ưu) do máy chủ kiểm và báo bằng mã lỗi.
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const IMAGE_MAX_BYTES = 10 * 1024 * 1024;
// Giá trị cho thuộc tính `accept` của ô chọn tệp
export const IMAGE_ACCEPT = IMAGE_TYPES.join(',');

// Trả câu báo lỗi tại chỗ, hay `null` nếu tệp qua. Sai loại báo trước (tệp sai loại thì dung lượng không còn ý nghĩa).
export function checkImageFile(file: {
  type: string;
  size: number;
}): string | null {
  if (!IMAGE_TYPES.some((type) => type === file.type)) {
    return IMAGE_TEXT.wrongType;
  }
  if (file.size > IMAGE_MAX_BYTES) return IMAGE_TEXT.tooBig;
  return null;
}

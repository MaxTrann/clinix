import { applyDecorators } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { IsOptional, IsString, ValidateBy } from 'class-validator';

/** Đúng độ rộng cột `mo_ta varchar(255)` của `nhom_dich_vu` và `dich_vu_kham`. */
export const MAX_CATALOG_DESCRIPTION_LENGTH = 255;

// Cắt khoảng trắng hai đầu (giữ nguyên khoảng trắng và xuống dòng ở giữa); rỗng thành `null` để lưu NULL. Giá trị không phải chuỗi để nguyên cho `IsString` từ chối.
const toDescription = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() || null : value;

// Đếm theo ĐIỂM MÃ, đúng cách MySQL đếm `varchar`. KHÔNG dùng `MaxLength`: `validator.isLength` bên dưới bỏ qua ký tự chọn biến thể U+FE0E, U+FE0F nên chuỗi dài hơn cột vẫn lọt.
// Giá trị không phải chuỗi trả `true` để chỉ báo MỘT lỗi sai kiểu.
const fitsColumn = (value: unknown): boolean =>
  typeof value !== 'string' ||
  Array.from(value).length <= MAX_CATALOG_DESCRIPTION_LENGTH;

/**
 * Trường `moTa` tuỳ chọn ở thân tạo và sửa của nhóm dịch vụ và dịch vụ khám: không gửi khoá thì là `undefined` (sửa: giữ nguyên), `null` hay chuỗi rỗng là không có mô tả.
 */
export const CatalogDescription = (): PropertyDecorator =>
  applyDecorators(
    Transform(toDescription),
    IsOptional(),
    IsString({ message: 'MO_TA_KHONG_HOP_LE' }),
    ValidateBy({
      name: 'isCatalogDescriptionLength',
      validator: {
        validate: fitsColumn,
        defaultMessage: () => 'MO_TA_QUA_DAI',
      },
    }),
  );

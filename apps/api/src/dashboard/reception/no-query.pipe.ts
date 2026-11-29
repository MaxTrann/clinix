import { Injectable, type PipeTransform } from '@nestjs/common';
import { AppException } from '../../common/errors/app.exception.js';
import {
  COMMON_ERROR_CODES,
  FIELD_ERROR_CODES,
  INVALID_DATA_MESSAGE,
} from '../../common/errors/error-codes.js';

/**
 * Route KHÔNG nhận tham số nào (dashboard B3; PLAN 5.3, DLT-03): mọi khoá query, kể cả `chiNhanhId`, là 400 `TRUONG_KHONG_DUOC_PHEP`.
 * Không dùng DTO rỗng: class-validator (`forbidUnknownValues` mặc định bật) từ chối MỌI lớp không có ràng buộc nào, kể cả query rỗng.
 * Thân lỗi giống hệt lỗi `forbidNonWhitelisted` của ValidationPipe toàn cục: 400 `DU_LIEU_KHONG_HOP_LE` kèm `loi[{ truong, ma }]`, không chép giá trị.
 */
@Injectable()
export class NoQueryPipe implements PipeTransform<unknown, undefined> {
  transform(value: unknown): undefined {
    const keys =
      typeof value === 'object' && value !== null ? Object.keys(value) : [];
    if (keys.length === 0) return undefined;
    throw new AppException(400, COMMON_ERROR_CODES.INVALID_DATA, {
      thongBao: INVALID_DATA_MESSAGE,
      loi: keys.map((truong) => ({
        truong: truong.slice(0, 100),
        ma: FIELD_ERROR_CODES.NOT_ALLOWED,
      })),
    });
  }
}

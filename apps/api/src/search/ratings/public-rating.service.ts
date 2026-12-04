import { Injectable } from '@nestjs/common';
import { AppException } from '../../common/errors/app.exception.js';
import { COMMON_ERROR_CODES } from '../../common/errors/error-codes.js';
import { parsePublicId } from '../common/id-param.js';
import type {
  PublicDoctorRatings,
  PublicRatingQueryDto,
} from './public-rating.dto.js';
import { PublicRatingRepository } from './public-rating.repository.js';
import { shortReviewerName } from './reviewer-name.js';

const STARS = [5, 4, 3, 2, 1] as const;

@Injectable()
export class PublicRatingService {
  constructor(private readonly repository: PublicRatingRepository) {}

  /** Id sai dạng, không có hoặc bác sĩ không công khai ⇒ cùng một 404 như chi tiết bác sĩ (H8). */
  async list(
    rawId: string,
    query: PublicRatingQueryDto,
  ): Promise<PublicDoctorRatings> {
    const found = await this.repository.read(
      parsePublicId(rawId),
      query.pageSize,
      query.offset,
    );
    if (!found) throw new AppException(404, COMMON_ERROR_CODES.NOT_FOUND);
    const { summary, rows } = found;
    return {
      diemTrungBinh: summary.diem === null ? null : String(summary.diem),
      soDanhGia: Number(summary.soDanhGia),
      phanBo: STARS.map((soSao) => ({
        soSao,
        soLuot: Number(summary[`sao${soSao}`] ?? 0),
      })),
      // Chọn lại từng trường (không `...row`): họ tên đầy đủ không bao giờ rời service
      items: rows.map((row) => ({
        tenRutGon: shortReviewerName(row.hoTen),
        soSao: Number(row.soSao),
        ngay: row.ngay,
        nhanXet: row.nhanXet,
      })),
      total: Number(summary.soNhanXet ?? 0),
      page: query.page,
      pageSize: query.pageSize,
    };
  }
}

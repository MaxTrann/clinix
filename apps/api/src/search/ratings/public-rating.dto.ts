import { PageQueryDto } from '../../common/paging/page-query.dto.js';
import type { Paged } from '../../common/paging/paged.js';

/** Số nhận xét mỗi trang mặc định (Figma Make: hiện 5 rồi "Xem thêm đánh giá"). */
export const PUBLIC_RATING_PAGE_SIZE = 5;

/** Query của `GET /public/doctors/:id/ratings`: `page`, `pageSize` (trần 100 như mọi danh sách); tham số lạ bị ValidationPipe từ chối. */
export class PublicRatingQueryDto extends PageQueryDto {
  override pageSize: number = PUBLIC_RATING_PAGE_SIZE;
}

/** Số lượt của MỘT mức sao. */
export interface PublicRatingStar {
  soSao: number;
  soLuot: number;
}

/**
 * Một nhận xét công khai — DANH SÁCH TRẮNG (search BS-02): không id đánh giá, lịch hẹn, tài khoản hay hồ sơ người thân, không họ tên đầy đủ.
 * `ngay` là ngày gửi theo giờ Việt Nam (`YYYY-MM-DD`).
 */
export interface PublicRatingItem {
  tenRutGon: string;
  soSao: number;
  ngay: string;
  nhanXet: string;
}

/**
 * Thân 200. `soDanhGia`, `diemTrungBinh`, `phanBo` tính trên MỌI đánh giá đang hiển thị; `items` và `total` chỉ gồm đánh giá CÓ nhận xét.
 * `diemTrungBinh` là `null` khi chưa có đánh giá; `phanBo` luôn đủ năm mức, từ 5 sao xuống 1 sao.
 */
export interface PublicDoctorRatings extends Paged<PublicRatingItem> {
  diemTrungBinh: string | null;
  soDanhGia: number;
  phanBo: PublicRatingStar[];
}

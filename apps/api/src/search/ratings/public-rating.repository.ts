import { Inject, Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { runReadOnly } from '../../common/transaction/read-only-tx.js';
import {
  PUBLIC_DOCTOR_CONDITION,
  PUBLIC_DOCTOR_FROM,
} from '../common/public-doctor.sql.js';

// Đọc đánh giá cho trang công khai của một bác sĩ (search BS-02). Chỉ ĐỌC. Đánh giá đã ẩn (`bi_an = 1`) không vào điểm, phân bố hay danh sách.
// Hai câu dữ liệu chỉ đọc đúng cột cần: KHÔNG đọc lý do ẩn, mã lịch, liên hệ hay hồ sơ người thân (DGC-02 khoá danh sách cột).
// Không ghi log: họ tên và nhận xét là dữ liệu cá nhân.

/** Bác sĩ có công khai không: đúng điều kiện chung của danh sách và chi tiết (H5). */
export const PUBLIC_RATING_DOCTOR_SQL = `SELECT 1 AS co FROM ${PUBLIC_DOCTOR_FROM}
WHERE ${PUBLIC_DOCTOR_CONDITION} AND b.tai_khoan_id = ?`;

/** Luôn đúng MỘT hàng (không GROUP BY): chưa có đánh giá thì điểm và các `SUM` là NULL, `COUNT` là 0. `ROUND` giống hệt `AVERAGE_RATING_SQL`. */
export const PUBLIC_RATING_SUMMARY_SQL = `SELECT ROUND(AVG(dg.so_sao), 1) AS diem, COUNT(*) AS soDanhGia,
  SUM(dg.so_sao = 5) AS sao5, SUM(dg.so_sao = 4) AS sao4, SUM(dg.so_sao = 3) AS sao3, SUM(dg.so_sao = 2) AS sao2, SUM(dg.so_sao = 1) AS sao1,
  SUM(dg.nhan_xet IS NOT NULL AND dg.nhan_xet <> '') AS soNhanXet
FROM danh_gia_bac_si dg JOIN lich_hen lh ON lh.lich_hen_id = dg.lich_hen_id
WHERE dg.bi_an = 0 AND lh.bac_si_id = ?`;

/**
 * Một trang nhận xét, mới nhất trước. Người đánh giá là CHỦ TÀI KHOẢN đặt lịch (`lich_hen.benh_nhan_id`), kể cả lịch đặt cho người thân.
 * `DATE_FORMAT` trả đúng ngày đã ghi (DATETIME giờ Việt Nam), không qua `Date` của Node nên không phụ thuộc múi giờ máy chủ.
 */
export const PUBLIC_RATING_PAGE_SQL = `SELECT nd.ho_ten AS hoTen, dg.so_sao AS soSao, DATE_FORMAT(dg.thoi_diem_tao, '%Y-%m-%d') AS ngay, dg.nhan_xet AS nhanXet
FROM danh_gia_bac_si dg
JOIN lich_hen lh ON lh.lich_hen_id = dg.lich_hen_id
JOIN tai_khoan nd ON nd.tai_khoan_id = lh.benh_nhan_id
WHERE dg.bi_an = 0 AND lh.bac_si_id = ? AND dg.nhan_xet IS NOT NULL AND dg.nhan_xet <> ''
ORDER BY dg.thoi_diem_tao DESC, dg.danh_gia_bac_si_id DESC LIMIT ? OFFSET ?`;

/** Hàng tổng hợp như driver trả: `COUNT` và `SUM` ra chuỗi (hoặc `null`), điểm là chuỗi một chữ số thập phân. */
export interface RatingSummaryRow {
  diem: string | null;
  soDanhGia: string;
  sao5: string | null;
  sao4: string | null;
  sao3: string | null;
  sao2: string | null;
  sao1: string | null;
  soNhanXet: string | null;
}

export interface RatingCommentRow {
  hoTen: string;
  soSao: number;
  ngay: string;
  nhanXet: string;
}

@Injectable()
export class PublicRatingRepository {
  constructor(@Inject(DataSource) private readonly db: DataSource) {}

  /**
   * `null` khi bác sĩ không công khai. Ba câu chạy trong MỘT giao dịch chỉ đọc nên điểm, số đếm và trang cùng một ảnh chụp.
   * Chỉ chạy câu trang khi `offset` còn trong phạm vi: `OFFSET` khổng lồ làm MySQL báo lỗi cú pháp (500).
   */
  read(
    doctorId: string,
    limit: number,
    offset: number,
  ): Promise<{
    summary: RatingSummaryRow;
    rows: RatingCommentRow[];
  } | null> {
    return runReadOnly(this.db, async (manager) => {
      const visible = await manager.query<unknown[]>(PUBLIC_RATING_DOCTOR_SQL, [
        doctorId,
      ]);
      if (visible.length === 0) return null;
      const [summary] = await manager.query<[RatingSummaryRow]>(
        PUBLIC_RATING_SUMMARY_SQL,
        [doctorId],
      );
      const rows =
        offset < Number(summary.soNhanXet ?? 0)
          ? await manager.query<RatingCommentRow[]>(PUBLIC_RATING_PAGE_SQL, [
              doctorId,
              limit,
              offset,
            ])
          : [];
      return { summary, rows };
    });
  }
}

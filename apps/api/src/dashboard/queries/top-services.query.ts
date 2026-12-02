import type { EntityManager } from 'typeorm';
import type { DateTimeBounds } from '../filter/date-range.rules.js';

// "Dịch vụ được sử dụng nhiều" (đề xuất mở L10, Q24; quyết định của Trung 02/12/2026, Đại duyệt khi review). Chỉ đọc; chạy trong `runReadOnly` của service.
//  - Nhóm theo `lich_hen.dich_vu_kham_id`: dịch vụ ĐÃ LƯU lúc đặt (snapshot), nên không lệch khi bác sĩ đổi chuyên khoa hay dịch vụ đổi tên về sau
//    (tên hiện là tên hiện tại của dịch vụ). Make nhóm theo chuyên khoa của bác sĩ; ở đây chọn dịch vụ cho đúng tên khối.
//  - "Theo lượt khám": lịch `HoanThanh` có `thoi_gian` trong khoảng (cùng tập với thẻ "Lượt khám hoàn thành").
//  - "Theo tiền thu": cùng định nghĩa với "Tiền khám đã thu" (ngày giao dịch, lịch gốc), gom theo dịch vụ của lịch gốc (đổi lịch giữ dịch vụ).
//  - Lấy tối đa `TOP_SERVICES_LIMIT` dịch vụ; hoà thì theo tên rồi id để thứ tự ổn định giữa các lần gọi.

/** Số dịch vụ tối đa của mỗi danh sách (như Make: 6 thanh). */
export const TOP_SERVICES_LIMIT = 6;

const TOP_BY_VISITS_SQL = `
  SELECT lh.dich_vu_kham_id AS dichVuKhamId, dv.ten AS ten, COUNT(*) AS soLuong
  FROM lich_hen lh
  JOIN dich_vu_kham dv ON dv.dich_vu_kham_id = lh.dich_vu_kham_id
  WHERE lh.trang_thai = 'HoanThanh'
    AND lh.thoi_gian >= ? AND lh.thoi_gian < ?
    AND (? IS NULL OR lh.chi_nhanh_id = ?)
  GROUP BY lh.dich_vu_kham_id, dv.ten
  ORDER BY soLuong DESC, dv.ten ASC, lh.dich_vu_kham_id ASC
  LIMIT ${TOP_SERVICES_LIMIT}`;

const TOP_BY_FEES_SQL = `
  SELECT lh.dich_vu_kham_id AS dichVuKhamId, dv.ten AS ten, CAST(SUM(gd.so_tien) AS DECIMAL(20, 2)) AS tongTien
  FROM giao_dich_thanh_toan gd
  JOIN lich_hen lh ON lh.lich_hen_id = gd.lich_hen_id
  JOIN dich_vu_kham dv ON dv.dich_vu_kham_id = lh.dich_vu_kham_id
  WHERE gd.loai = 'ThanhToanLichHen' AND gd.trang_thai = 'ThanhCong' AND gd.so_tien > 0
    AND gd.thoi_diem_tao >= ? AND gd.thoi_diem_tao < ?
    AND (? IS NULL OR lh.chi_nhanh_id = ?)
  GROUP BY lh.dich_vu_kham_id, dv.ten
  ORDER BY SUM(gd.so_tien) DESC, dv.ten ASC, lh.dich_vu_kham_id ASC
  LIMIT ${TOP_SERVICES_LIMIT}`;

export interface ServiceVisits {
  /** Id BIGINT dạng chuỗi */
  dichVuKhamId: string;
  ten: string;
  soLuong: number;
}

export interface ServiceFees {
  dichVuKhamId: string;
  ten: string;
  /** Chuỗi decimal hai số lẻ */
  tongTien: string;
}

export async function topServicesByVisits(
  manager: EntityManager,
  bounds: DateTimeBounds,
  chiNhanhId: string | null,
): Promise<ServiceVisits[]> {
  const rows: {
    dichVuKhamId: string | number;
    ten: string;
    soLuong: number | string;
  }[] = await manager.query(TOP_BY_VISITS_SQL, [
    bounds.tu,
    bounds.denKe,
    chiNhanhId,
    chiNhanhId,
  ]);
  return rows.map((row) => ({
    dichVuKhamId: String(row.dichVuKhamId),
    ten: row.ten,
    soLuong: Number(row.soLuong),
  }));
}

export async function topServicesByFees(
  manager: EntityManager,
  bounds: DateTimeBounds,
  chiNhanhId: string | null,
): Promise<ServiceFees[]> {
  const rows: {
    dichVuKhamId: string | number;
    ten: string;
    tongTien: string;
  }[] = await manager.query(TOP_BY_FEES_SQL, [
    bounds.tu,
    bounds.denKe,
    chiNhanhId,
    chiNhanhId,
  ]);
  return rows.map((row) => ({
    dichVuKhamId: String(row.dichVuKhamId),
    ten: row.ten,
    tongTien: String(row.tongTien),
  }));
}

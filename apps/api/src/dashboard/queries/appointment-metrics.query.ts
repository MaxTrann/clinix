import type { EntityManager } from 'typeorm';
import type { DateTimeBounds } from '../filter/date-range.rules.js';

// Số lịch hẹn theo NGÀY KHÁM `lich_hen.thoi_gian` (PLAN dashboard 5.6 (1), (3); Q1, Q4). Chỉ đọc; chạy trong `runReadOnly` của service.
//  - "Lịch khám" = bốn trạng thái đã chốt lịch: `DaXacNhan`, `DaTiepDon`, `HoanThanh`, `VangMat` (không `ChoThanhToan`, `DaHuy`, `DaDoiLich`).
//  - Lịch `DaHuy` đếm RIÊNG (`daHuy`), cũng theo ngày khám (16/12/2026): thẻ "Lịch hẹn" của Quản trị viên là "lịch khám" cộng lịch đã huỷ.
//    `ChoThanhToan` (chưa chốt) và `DaDoiLich` (lịch cũ, lịch mới đã được đếm) không vào số nào. Lịch hết hạn giữ chỗ cũng là `DaHuy` nên có đếm.
//  - Mẫu số vắng mặt = lịch ĐÃ CÓ KẾT QUẢ: `VangMat`, `DaTiepDon`, `HoanThanh` (lịch `DaXacNhan` chưa tới giờ thì chưa biết có đến hay không).
//  - Lọc nửa mở `thoi_gian >= ? AND thoi_gian < ?` (không bọc cột bằng `DATE(...)`, luật AR-05 của booking), mốc là chuỗi giờ Việt Nam.
//  - Chi nhánh: `? IS NULL OR chi_nhanh_id = ?` (NULL = xem tất cả). Câu là HẰNG, giá trị luôn đi qua tham số. X1 được đổi hình dạng câu để dùng chỉ mục.
const APPOINTMENT_METRICS_SQL = `
  SELECT
    COALESCE(SUM(lh.trang_thai IN ('DaXacNhan', 'DaTiepDon', 'HoanThanh', 'VangMat')), 0) AS lichKham,
    COALESCE(SUM(lh.trang_thai = 'HoanThanh'), 0) AS hoanThanh,
    COALESCE(SUM(lh.trang_thai = 'VangMat'), 0) AS vangMat,
    COALESCE(SUM(lh.trang_thai IN ('VangMat', 'DaTiepDon', 'HoanThanh')), 0) AS coKetQua,
    COALESCE(SUM(lh.trang_thai = 'DaHuy'), 0) AS daHuy,
    COALESCE(SUM(lh.trang_thai = 'DaXacNhan'), 0) AS choTiepDon,
    COALESCE(SUM(lh.trang_thai = 'DaTiepDon'), 0) AS daTiepDon
  FROM lich_hen lh
  WHERE lh.thoi_gian >= ? AND lh.thoi_gian < ?
    AND lh.trang_thai IN ('DaXacNhan', 'DaTiepDon', 'HoanThanh', 'VangMat', 'DaHuy')
    AND (? IS NULL OR lh.chi_nhanh_id = ?)`;

export interface AppointmentMetrics {
  /** Lịch ở bốn trạng thái đã chốt */
  lichKham: number;
  hoanThanh: number;
  /** Tử số của tỉ lệ vắng mặt */
  vangMat: number;
  /** Mẫu số của tỉ lệ vắng mặt: vắng mặt + đã tiếp đón + hoàn thành */
  coKetQua: number;
  /** Lịch đã huỷ có ngày khám trong khoảng (không nằm trong `lichKham`) */
  daHuy: number;
  /** `DaXacNhan`: đã chốt lịch, chưa được tiếp đón */
  choTiepDon: number;
  /** `DaTiepDon`: đã tiếp đón, chưa hoàn thành */
  daTiepDon: number;
}

type MetricsRow = Record<keyof AppointmentMetrics, number | string>;

/** Đếm lịch có `thoi_gian` trong `[tu, denKe)`; `chiNhanhId` NULL là mọi chi nhánh. `SUM` của MySQL trả DECIMAL (chuỗi) nên đổi sang số. */
export async function countAppointments(
  manager: EntityManager,
  bounds: DateTimeBounds,
  chiNhanhId: string | null,
): Promise<AppointmentMetrics> {
  const rows: MetricsRow[] = await manager.query(APPOINTMENT_METRICS_SQL, [
    bounds.tu,
    bounds.denKe,
    chiNhanhId,
    chiNhanhId,
  ]);
  const row = rows[0];
  return {
    lichKham: Number(row?.lichKham ?? 0),
    hoanThanh: Number(row?.hoanThanh ?? 0),
    vangMat: Number(row?.vangMat ?? 0),
    coKetQua: Number(row?.coKetQua ?? 0),
    daHuy: Number(row?.daHuy ?? 0),
    choTiepDon: Number(row?.choTiepDon ?? 0),
    daTiepDon: Number(row?.daTiepDon ?? 0),
  };
}

// Lượt khám HOÀN THÀNH theo ngày khám, cho nút "Số lượt khám" của biểu đồ (đề xuất mở L10, khối A; 02/12/2026). Cùng tập với `hoanThanh` ở trên
// (`HoanThanh`, `thoi_gian` trong khoảng, nửa mở), nên cộng các ngày lại bằng thẻ "Lượt khám hoàn thành". `DATE_FORMAT` chỉ ở phần gom nhóm.
const COMPLETED_PER_DAY_SQL = `
  SELECT DATE_FORMAT(lh.thoi_gian, '%Y-%m-%d') AS ngay, COUNT(*) AS soLuong
  FROM lich_hen lh
  WHERE lh.trang_thai = 'HoanThanh'
    AND lh.thoi_gian >= ? AND lh.thoi_gian < ?
    AND (? IS NULL OR lh.chi_nhanh_id = ?)
  GROUP BY ngay`;

/** Số lượt khám hoàn thành của từng ngày có lượt (ngày không có thì không có khoá). */
export async function countCompletedPerDay(
  manager: EntityManager,
  bounds: DateTimeBounds,
  chiNhanhId: string | null,
): Promise<Map<string, number>> {
  const rows: { ngay: string; soLuong: number | string }[] =
    await manager.query(COMPLETED_PER_DAY_SQL, [
      bounds.tu,
      bounds.denKe,
      chiNhanhId,
      chiNhanhId,
    ]);
  return new Map(rows.map((row) => [row.ngay, Number(row.soLuong)]));
}

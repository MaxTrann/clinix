import type { EntityManager } from 'typeorm';
import type { DateTimeBounds } from '../filter/date-range.rules.js';

// "Tiền khám đã thu" theo NGÀY GIAO DỊCH (đề xuất mở L10, Q23 phương án (a); quyết định của Trung 02/12/2026, Đại duyệt khi review). Chỉ đọc; chạy trong
// `runReadOnly` của service.
//  - Mọi khoản THANH TOÁN LỊCH HẸN thành công, số tiền > 0, MỌI phương thức (cọc qua ví và tiền mặt Lễ tân thu tại quầy). Loại nạp ví (không phải tiền
//    khám), dòng 0đ, giao dịch chưa thành công. KHÔNG trừ hoàn (hoàn có thẻ riêng); lịch bị huỷ sau khi cọc vẫn tính tiền cọc vào ngày cọc.
//  - Cùng cách với thẻ cọc (Q3): chi nhánh của LỊCH GỐC (MH6), lọc nửa mở `[tu, denKe)` trên `thoi_diem_tao`; tiền cộng ở SQL, trả chuỗi decimal.
//  - Trả theo TỪNG NGÀY; tổng của khoảng do service cộng bằng `addMoney` (số nguyên xu, không mất chữ số). `DATE_FORMAT` chỉ ở phần gom nhóm.
const EXAM_FEE_PER_DAY_SQL = `
  SELECT DATE_FORMAT(gd.thoi_diem_tao, '%Y-%m-%d') AS ngay,
    COUNT(*) AS soKhoan,
    CAST(SUM(gd.so_tien) AS DECIMAL(20, 2)) AS tongTien,
    COALESCE(SUM(gd.phuong_thuc = 'TienMatTaiQuay'), 0) AS soKhoanTienMat,
    CAST(COALESCE(SUM(CASE WHEN gd.phuong_thuc = 'TienMatTaiQuay' THEN gd.so_tien ELSE 0 END), 0) AS DECIMAL(20, 2)) AS tongTienMat
  FROM giao_dich_thanh_toan gd
  JOIN lich_hen lh ON lh.lich_hen_id = gd.lich_hen_id
  WHERE gd.loai = 'ThanhToanLichHen' AND gd.trang_thai = 'ThanhCong' AND gd.so_tien > 0
    AND gd.thoi_diem_tao >= ? AND gd.thoi_diem_tao < ?
    AND (? IS NULL OR lh.chi_nhanh_id = ?)
  GROUP BY ngay`;

export interface ExamFeeDay {
  soKhoan: number;
  /** Chuỗi decimal hai số lẻ */
  tongTien: string;
  soKhoanTienMat: number;
  tongTienMat: string;
}

interface ExamFeeRow {
  ngay: string;
  soKhoan: number | string;
  tongTien: string;
  soKhoanTienMat: number | string;
  tongTienMat: string;
}

/** Tiền khám đã thu của từng ngày có giao dịch (ngày không có thì không có khoá). */
export async function sumExamFeesPerDay(
  manager: EntityManager,
  bounds: DateTimeBounds,
  chiNhanhId: string | null,
): Promise<Map<string, ExamFeeDay>> {
  const rows: ExamFeeRow[] = await manager.query(EXAM_FEE_PER_DAY_SQL, [
    bounds.tu,
    bounds.denKe,
    chiNhanhId,
    chiNhanhId,
  ]);
  return new Map(
    rows.map((row) => [
      row.ngay,
      {
        soKhoan: Number(row.soKhoan),
        tongTien: String(row.tongTien),
        soKhoanTienMat: Number(row.soKhoanTienMat),
        tongTienMat: String(row.tongTienMat),
      },
    ]),
  );
}

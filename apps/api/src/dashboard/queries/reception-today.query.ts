import type { EntityManager } from 'typeorm';
import type { DateTimeBounds } from '../filter/date-range.rules.js';

// Số của trang Tổng quan LỄ TÂN (dashboard B3; PLAN dashboard 5.15 dòng 1 đến 6, 5.16; Q12, Q15, MH8). Chỉ đọc; chạy trong `runReadOnly` của service.
//  - Chi nhánh LUÔN là chi nhánh của Lễ tân (`= ?`, không có nhánh "NULL = mọi chi nhánh" như câu của Quản trị viên): Lễ tân không bao giờ xem toàn hệ thống.
//  - Lịch hôm nay theo NGÀY KHÁM `thoi_gian`, nửa mở `>= 00:00 hôm nay AND < 00:00 ngày mai` (không bọc `DATE(...)`), chỉ bốn trạng thái đã chốt lịch
//    (không `ChoThanhToan`, `DaHuy`, `DaDoiLich`; MH8). Đếm theo từng trạng thái để ra bốn thẻ; tổng "Lịch khám" do service cộng.
//  - Yêu cầu đổi lịch chờ duyệt: MỌI thời điểm, chi nhánh theo `lich_hen.chi_nhanh_id` của lịch, cùng định nghĩa với danh sách của Lễ tân (DLT-04).
// Câu là HẰNG, giá trị luôn đi qua tham số.
const TODAY_BY_STATUS_SQL = `
  SELECT lh.trang_thai AS trangThai, COUNT(*) AS soLuong
  FROM lich_hen lh
  WHERE lh.chi_nhanh_id = ?
    AND lh.thoi_gian >= ? AND lh.thoi_gian < ?
    AND lh.trang_thai IN ('DaXacNhan', 'DaTiepDon', 'HoanThanh', 'VangMat')
  GROUP BY lh.trang_thai`;

const PENDING_RESCHEDULE_SQL = `
  SELECT COUNT(*) AS soLuong
  FROM yeu_cau_doi_lich_ngoai_chinh_sach y
  JOIN lich_hen lh ON lh.lich_hen_id = y.lich_hen_id
  WHERE y.trang_thai = 'ChoDuyet' AND lh.chi_nhanh_id = ?`;

const BRANCH_NAME_SQL =
  'SELECT ten FROM chi_nhanh WHERE chi_nhanh_id = ? LIMIT 1';

// Giờ hẹn của các lịch CÒN CHỜ tiếp đón hôm nay, kèm hai số phút của cửa sổ (`cau_hinh_he_thong` có đúng một dòng `id = 1`). Chưa có cấu hình ⇒ không dòng nào.
const WAITING_WINDOWS_SQL = `
  SELECT lh.thoi_gian AS thoiGian, c.check_in_truoc_phut AS truocPhut, c.check_in_sau_phut AS sauPhut
  FROM lich_hen lh
  JOIN cau_hinh_he_thong c ON c.id = 1
  WHERE lh.chi_nhanh_id = ?
    AND lh.thoi_gian >= ? AND lh.thoi_gian < ?
    AND lh.trang_thai = 'DaXacNhan'`;

export interface WaitingWindow {
  thoiGian: Date;
  truocPhut: number;
  sauPhut: number;
}

/** Dữ liệu cửa sổ tiếp đón của từng lịch `DaXacNhan` hôm nay; luật "quá giờ" nằm ở ma trận trạng thái, service hỏi ở đó (không viết luật giờ trong SQL). */
export async function findWaitingWindows(
  manager: EntityManager,
  bounds: DateTimeBounds,
  chiNhanhId: string,
): Promise<WaitingWindow[]> {
  return manager.query(WAITING_WINDOWS_SQL, [
    chiNhanhId,
    bounds.tu,
    bounds.denKe,
  ]);
}

export interface ReceptionTodayCounts {
  /** `DaXacNhan`: đã xác nhận, chưa tới quầy */
  choTiepDon: number;
  daTiepDon: number;
  hoanThanh: number;
  vangMat: number;
}

/** Đếm lịch hôm nay của MỘT chi nhánh theo trạng thái; trạng thái không có dòng nào thì là 0. `COUNT` có thể về dạng chuỗi nên đổi sang số. */
export async function countReceptionToday(
  manager: EntityManager,
  bounds: DateTimeBounds,
  chiNhanhId: string,
): Promise<ReceptionTodayCounts> {
  const rows: { trangThai: string; soLuong: number | string }[] =
    await manager.query(TODAY_BY_STATUS_SQL, [
      chiNhanhId,
      bounds.tu,
      bounds.denKe,
    ]);
  const countOf = (trangThai: string) =>
    Number(rows.find((row) => row.trangThai === trangThai)?.soLuong ?? 0);
  return {
    choTiepDon: countOf('DaXacNhan'),
    daTiepDon: countOf('DaTiepDon'),
    hoanThanh: countOf('HoanThanh'),
    vangMat: countOf('VangMat'),
  };
}

export async function countPendingReschedules(
  manager: EntityManager,
  chiNhanhId: string,
): Promise<number> {
  const rows: { soLuong: number | string }[] = await manager.query(
    PENDING_RESCHEDULE_SQL,
    [chiNhanhId],
  );
  return Number(rows[0]?.soLuong ?? 0);
}

/** Tên chi nhánh; `null` khi không có dòng (service coi là phạm vi hỏng). */
export async function findBranchName(
  manager: EntityManager,
  chiNhanhId: string,
): Promise<string | null> {
  const rows: { ten: string }[] = await manager.query(BRANCH_NAME_SQL, [
    chiNhanhId,
  ]);
  return rows[0]?.ten ?? null;
}

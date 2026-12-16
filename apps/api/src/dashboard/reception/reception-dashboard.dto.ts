// Phản hồi của `GET /reception/dashboard` (dashboard B3; PLAN dashboard 5.7, 5.16). Route KHÔNG nhận tham số nào.
// CHỈ số tổng hợp, ngày, id và tên chi nhánh: không họ tên, SĐT, mã lịch (5.9). Id BIGINT là chuỗi.

export interface ReceptionDashboard {
  /** Hôm nay theo giờ Việt Nam, `YYYY-MM-DD` */
  ngay: string;
  /** Chi nhánh của Lễ tân, đọc từ DB mỗi request */
  chiNhanh: { id: string; ten: string };
  /** `choTiepDon + daTiepDon + hoanThanh + vangMat` (MH8: không gồm chờ thanh toán, đã huỷ, đã đổi lịch) */
  lichKham: number;
  /** Lịch `DaXacNhan` hôm nay */
  choTiepDon: number;
  daTiepDon: number;
  hoanThanh: number;
  vangMat: number;
  /** Yêu cầu đổi lịch ngoài chính sách đang chờ duyệt của chi nhánh, mọi thời điểm */
  yeuCauDoiLichChoDuyet: number;
  /** Lịch `DaXacNhan` hôm nay đã hết cửa sổ tiếp đón (thuộc `choTiepDon`); chưa có cấu hình thì 0 */
  quaGioTiepDon: number;
}

/** Khoá của phản hồi (sắp theo bảng chữ cái), để test so danh sách trắng. */
export const RECEPTION_DASHBOARD_KEYS = [
  'chiNhanh',
  'choTiepDon',
  'daTiepDon',
  'hoanThanh',
  'lichKham',
  'ngay',
  'quaGioTiepDon',
  'vangMat',
  'yeuCauDoiLichChoDuyet',
] as const;

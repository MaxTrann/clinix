import type { TrendUnit } from '../filter/trend-buckets.rules.js';
import type { MoneyTotal } from '../queries/money.query.js';
import type {
  ServiceFees,
  ServiceVisits,
} from '../queries/top-services.query.js';
import type { Ratio } from './ratio.rules.js';

// Phản hồi của `GET /admin/dashboard` (PLAN dashboard 5.7). B1: `boLoc`, `capNhatLuc`, `homNay`, `trongKhoang`, `vangMat`, `khungGio`;
// B2: `tienCoc`, `hoanTien`, `xuHuong`, `choDuyet`, `coDuLieu`. Đề xuất mở L10 (02/12/2026, quyết định của Trung, Đại duyệt khi review; file
// `docs/features/dashboard/DE_XUAT_MO_L10.md`): THÊM `tienKham`, `dichVuNhieu`, `khungGioTheoNgay` và hai số `hoanThanh`, `tienKham` ở mỗi điểm của
// `xuHuong` (không đổi khoá cũ nên web cũ vẫn đọc được).
// CHỈ số tổng hợp, ngày, id chi nhánh và id, tên dịch vụ khám (dữ liệu danh mục công khai): không họ tên, SĐT, email, mã lịch, id tài khoản (5.9, DRG-04).
// Id BIGINT và tiền là chuỗi.

/** Một điểm của biểu đồ: lịch đặt mới theo ngày đặt (Q5), lượt khám hoàn thành theo ngày khám, tiền khám đã thu theo ngày giao dịch */
export interface AdminTrendPoint {
  tuNgay: string;
  denNgay: string;
  soLuong: number;
  hoanThanh: number;
  /** Chuỗi decimal hai số lẻ */
  tienKham: string;
}

/** Một điểm của biểu đồ khung giờ theo ngày: cùng định nghĩa Q2 với thẻ tổng */
export type SlotUsagePoint = Ratio & { tuNgay: string; denNgay: string };

export interface AdminDashboard {
  /** Bộ lọc ĐÃ ÁP DỤNG (sau mặc định và phạm vi): Quản trị viên Chi nhánh luôn thấy chi nhánh được gán; `null` = mọi chi nhánh */
  boLoc: { tuNgay: string; denNgay: string; chiNhanhId: string | null };
  /** Thời điểm tính số (ISO 8601 UTC), cũng là "bây giờ" dùng cho ngày hôm nay */
  capNhatLuc: string;
  /** Hôm nay theo giờ Việt Nam: KHÔNG theo bộ lọc ngày, CÓ theo chi nhánh (Q4) */
  homNay: { ngay: string; lichKham: number; hoanThanh: number };
  /**
   * Lịch theo NGÀY KHÁM trong khoảng. `lichKham` = đã xác nhận + đã tiếp đón + hoàn thành + vắng mặt; `daHuy` đếm riêng, không nằm trong `lichKham`;
   * `choTiepDon` là lịch đã xác nhận chưa tiếp đón; `daTiepDon` là lịch đã tiếp đón chưa hoàn thành (16/12/2026)
   */
  trongKhoang: {
    lichKham: number;
    hoanThanh: number;
    daHuy: number;
    choTiepDon: number;
    daTiepDon: number;
  };
  /** Vắng mặt trên lịch đã có kết quả (Q1) */
  vangMat: Ratio;
  /** Khung đã đặt trên khung đã phát ra, trừ nghỉ phép đã duyệt (Q2) */
  khungGio: Ratio;
  /** Cọc ví thành công theo ngày giao dịch (Q3) */
  tienCoc: MoneyTotal;
  /** Đã hoàn vào ví theo ngày hoàn; `soKhoanDangLoi` tại thời điểm xem, không theo bộ lọc ngày (Q3, T7) */
  hoanTien: MoneyTotal & { soKhoanDangLoi: number };
  /** Tiền khám đã thu theo ngày giao dịch: mọi phương thức, không trừ hoàn; `tienMat` là phần Lễ tân thu tại quầy (Q23 (a)) */
  tienKham: MoneyTotal & { tienMat: MoneyTotal };
  /** Ba chuỗi theo cùng một trục; đủ điểm kể cả 0 (Q5, T8) */
  xuHuong: { donVi: TrendUnit; diem: AdminTrendPoint[] };
  /** Tối đa 6 dịch vụ mỗi danh sách, nhóm theo dịch vụ đã lưu lúc đặt (Q24) */
  dichVuNhieu: { theoLuotKham: ServiceVisits[]; theoTienKham: ServiceFees[] };
  /** Tỉ lệ khung giờ theo ngày (hay tuần) của ca; cùng trục với `xuHuong` (Q25) */
  khungGioTheoNgay: { donVi: TrendUnit; diem: SlotUsagePoint[] };
  /** Yêu cầu đang chờ duyệt, mọi thời điểm; `rutTien` là `null` với Quản trị viên Chi nhánh (Q6) */
  choDuyet: {
    nghiPhep: number;
    doiLich: number;
    thayDoiChiNhanh: number;
    rutTien: number | null;
  };
  /** `false` khi trong khoảng không có lịch khám, lịch đã huỷ, lịch đặt mới, khoản tiền khám (gồm cọc) hay khoản hoàn nào (A1, MH2) */
  coDuLieu: boolean;
}

/** Khoá của phản hồi (sắp theo bảng chữ cái), để test so danh sách trắng (DRG-04). */
export const ADMIN_DASHBOARD_KEYS = [
  'boLoc',
  'capNhatLuc',
  'choDuyet',
  'coDuLieu',
  'dichVuNhieu',
  'hoanTien',
  'homNay',
  'khungGio',
  'khungGioTheoNgay',
  'tienCoc',
  'tienKham',
  'trongKhoang',
  'vangMat',
  'xuHuong',
] as const;

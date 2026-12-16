import { request } from '../../../shared/api/client';
import { UnexpectedResponseError } from '../../../shared/api/errors';
import type { DashboardFilter } from '../admin/filter';

// Lời gọi API của dashboard (dashboard F1; PLAN dashboard 5.7). Chỉ dùng client chung `request`, không tự gọi `fetch`.
// Tiền là CHUỖI decimal, phần trăm do MÁY CHỦ tính (T5): web chỉ định dạng, không tự tính lại.

export interface Ratio {
  tuSo: number;
  mauSo: number;
  /** Một chữ số thập phân; `null` khi mẫu số 0 ("Chưa đủ dữ liệu") */
  phanTram: number | null;
}

export interface MoneyTotal {
  soKhoan: number;
  tongTien: string;
}

/** Hai đầu một điểm của trục thời gian (ngày, hay tuần đã được máy chủ cắt theo khoảng) */
export interface TrendSpan {
  tuNgay: string;
  denNgay: string;
}

export interface TrendPoint extends TrendSpan {
  /** Lịch đặt mới theo ngày đặt (Q5) */
  soLuong: number;
  /** Lượt khám hoàn thành theo ngày khám (B4) */
  hoanThanh: number;
  /** Tiền khám đã thu theo ngày giao dịch, chuỗi decimal (B4, Q23) */
  tienKham: string;
}

export type SlotUsagePoint = TrendSpan & Ratio;

export interface ServiceVisits {
  dichVuKhamId: string;
  ten: string;
  soLuong: number;
}

export interface ServiceFees {
  dichVuKhamId: string;
  ten: string;
  tongTien: string;
}

/** Phản hồi của `GET /admin/dashboard`: đúng 14 khoá của hợp đồng 5.7 (11 khoá của B1, B2 và 3 khoá của B4, đề xuất mở L10 ngày 02/12/2026). */
export interface AdminDashboard {
  boLoc: { tuNgay: string; denNgay: string; chiNhanhId: string | null };
  capNhatLuc: string;
  homNay: { ngay: string; lichKham: number; hoanThanh: number };
  /**
   * Theo ngày khám. `lichKham` = đã xác nhận + đã tiếp đón + hoàn thành + vắng mặt; `daHuy` đếm riêng; `choTiepDon` là đã xác nhận chưa tiếp đón;
   * `daTiepDon` là đã tiếp đón chưa hoàn thành (16/12/2026)
   */
  trongKhoang: {
    lichKham: number;
    hoanThanh: number;
    daHuy: number;
    choTiepDon: number;
    daTiepDon: number;
  };
  vangMat: Ratio;
  khungGio: Ratio;
  tienCoc: MoneyTotal;
  hoanTien: MoneyTotal & { soKhoanDangLoi: number };
  /** Mọi khoản thanh toán lịch hẹn thành công (ví và tiền mặt), không trừ hoàn; `tienMat` là phần Lễ tân thu tại quầy */
  tienKham: MoneyTotal & { tienMat: MoneyTotal };
  xuHuong: { donVi: 'Ngay' | 'Tuan'; diem: TrendPoint[] };
  /** Tối đa 6 dịch vụ mỗi danh sách, đã xếp sẵn ở máy chủ */
  dichVuNhieu: { theoLuotKham: ServiceVisits[]; theoTienKham: ServiceFees[] };
  khungGioTheoNgay: { donVi: 'Ngay' | 'Tuan'; diem: SlotUsagePoint[] };
  choDuyet: {
    nghiPhep: number;
    doiLich: number;
    thayDoiChiNhanh: number;
    /** `null` với Quản trị viên Chi nhánh (rút tiền chỉ Toàn hệ thống duyệt) */
    rutTien: number | null;
  };
  coDuLieu: boolean;
}

/** Số "Lịch hẹn" của khoảng: lịch khám cộng lịch đã huỷ. Thẻ số và biểu đồ tròn cùng dùng hàm này nên không lệch nhau. */
export const appointmentTotal = (
  counts: AdminDashboard['trongKhoang'],
): number => counts.lichKham + counts.daHuy;

export interface BranchOption {
  chiNhanhId: string;
  ten: string;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

/** Kiểm phần trang này đọc: thân khác hình dạng (proxy trả trang lỗi, API cũ) thì báo lỗi thay vì làm vỡ trang. */
function isAdminDashboard(value: unknown): value is AdminDashboard {
  if (!isRecord(value)) return false;
  const keys = [
    'boLoc',
    'homNay',
    'trongKhoang',
    'vangMat',
    'khungGio',
    'tienCoc',
    'hoanTien',
    'tienKham',
    'choDuyet',
  ];
  return (
    keys.every((key) => isRecord(value[key])) &&
    // API cũ chưa có ba số này thì thẻ sẽ hiện "NaN": coi là khác hình dạng
    ['daHuy', 'choTiepDon', 'daTiepDon'].every(
      (key) =>
        typeof (value.trongKhoang as Record<string, unknown>)[key] === 'number',
    ) &&
    // Biểu đồ (F2, F6) và khối dịch vụ duyệt các mảng này: thiếu mảng thì báo lỗi thay vì làm vỡ trang
    isRecord(value.xuHuong) &&
    Array.isArray(value.xuHuong.diem) &&
    isRecord(value.khungGioTheoNgay) &&
    Array.isArray(value.khungGioTheoNgay.diem) &&
    isRecord(value.dichVuNhieu) &&
    Array.isArray(value.dichVuNhieu.theoLuotKham) &&
    Array.isArray(value.dichVuNhieu.theoTienKham) &&
    typeof value.coDuLieu === 'boolean'
  );
}

/** Tổng quan theo bộ lọc. Ngày `null` thì không gửi (API tự dùng 30 ngày); trang Tổng quan luôn truyền đủ hai ngày, mặc định là hôm nay. */
export async function getAdminDashboard(
  filter: DashboardFilter,
  signal: AbortSignal,
): Promise<AdminDashboard> {
  const body = await request<unknown>('/admin/dashboard', {
    query: {
      tuNgay: filter.tuNgay,
      denNgay: filter.denNgay,
      chiNhanhId: filter.chiNhanhId,
    },
    signal,
  });
  if (!isAdminDashboard(body)) throw new UnexpectedResponseError(200);
  return body;
}

/** Danh sách chi nhánh cho ô lọc của Quản trị viên Toàn hệ thống (trang đầu, tối đa 100: cỡ đồ án). */
export async function listBranchOptions(
  signal: AbortSignal,
): Promise<BranchOption[]> {
  const body = await request<{ items?: unknown }>('/admin/branches', {
    query: { page: 1, pageSize: 100 },
    signal,
  });
  if (!Array.isArray(body.items)) return [];
  return body.items
    .filter(isRecord)
    .filter(
      (item): item is Record<string, unknown> & BranchOption =>
        typeof item.chiNhanhId === 'string' && typeof item.ten === 'string',
    )
    .map((item) => ({ chiNhanhId: item.chiNhanhId, ten: item.ten }));
}

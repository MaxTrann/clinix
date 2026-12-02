import { request } from '../../../shared/api/client';
import { UnexpectedResponseError } from '../../../shared/api/errors';
import { isCount, isIsoDateTime, isRecord } from './read-helpers';

// Lời gọi `GET /reception/dashboard` (dashboard F3; hợp đồng PLAN 5.7, máy chủ là B3). Route KHÔNG nhận tham số: web không gửi chi nhánh hay ngày,
// máy chủ tự lấy chi nhánh của Lễ tân và "hôm nay" theo giờ Việt Nam. Mọi số là của máy chủ: web không tự cộng lại tổng (W1).

export interface ReceptionDashboard {
  /** Hôm nay theo giờ Việt Nam của máy chủ, `YYYY-MM-DD` */
  ngay: string;
  chiNhanh: { id: string; ten: string };
  /** Tổng bốn trạng thái do máy chủ cộng */
  lichKham: number;
  choTiepDon: number;
  daTiepDon: number;
  hoanThanh: number;
  vangMat: number;
  yeuCauDoiLichChoDuyet: number;
}

const COUNT_KEYS = [
  'lichKham',
  'choTiepDon',
  'daTiepDon',
  'hoanThanh',
  'vangMat',
  'yeuCauDoiLichChoDuyet',
] as const;

/**
 * Chỉ ĐỌC đúng các khoá trang cần (T15): thiếu hay sai kiểu một khoá cần ⇒ lỗi của khối (không vẽ số sai); khoá thừa bị bỏ qua (máy chủ thêm khoá
 * cũng không làm vỡ trang). Trả đối tượng MỚI chỉ gồm các khoá cần, nên khoá thừa không đi tiếp vào giao diện.
 */
function parseReceptionDashboard(value: unknown): ReceptionDashboard | null {
  if (!isRecord(value) || !isRecord(value.chiNhanh)) return null;
  const { ngay, chiNhanh } = value;
  if (typeof ngay !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(ngay))
    return null;
  if (typeof chiNhanh.id !== 'string' || typeof chiNhanh.ten !== 'string')
    return null;
  const counts: Partial<Record<(typeof COUNT_KEYS)[number], number>> = {};
  for (const key of COUNT_KEYS) {
    const count = value[key];
    if (!isCount(count)) return null;
    counts[key] = count;
  }
  return {
    ngay,
    chiNhanh: { id: chiNhanh.id, ten: chiNhanh.ten },
    lichKham: counts.lichKham ?? 0,
    choTiepDon: counts.choTiepDon ?? 0,
    daTiepDon: counts.daTiepDon ?? 0,
    hoanThanh: counts.hoanThanh ?? 0,
    vangMat: counts.vangMat ?? 0,
    yeuCauDoiLichChoDuyet: counts.yeuCauDoiLichChoDuyet ?? 0,
  };
}

export async function getReceptionDashboard(
  signal: AbortSignal,
): Promise<ReceptionDashboard> {
  const body = await request<unknown>('/reception/dashboard', { signal });
  const parsed = parseReceptionDashboard(body);
  if (parsed === null) throw new UnexpectedResponseError(200);
  return parsed;
}

// ── Lịch hẹn hôm nay của chi nhánh: `GET /reception/appointments` (dashboard, chỉnh theo Figma 477:2 ngày 01/12/2026) ──
// Ngày là `ngay` máy chủ trả ở `/reception/dashboard` (không tự tính ở trình duyệt); chi nhánh lấy từ token ở máy chủ. Bốn trạng thái như số "Lịch khám hôm nay"
// (không gồm chờ thanh toán, đã hủy). Máy chủ sắp giờ tăng dần. `pageSize=100` là trần của API: chi nhánh đông hơn thì "Xem tất cả".

export const TODAY_LIST_LIMIT = 100;

export interface ReceptionTodayItem {
  maLichHen: string;
  /** ISO 8601 UTC */
  thoiGian: string;
  trangThai: string;
  bacSi: string;
  chuyenKhoa: string;
  nguoiKham: string;
  /** SĐT của người đặt (hồ sơ người thân không trả SĐT, DSV-08) */
  soDienThoai: string;
}

export interface ReceptionToday {
  total: number;
  items: ReceptionTodayItem[];
}

function parseTodayItem(value: unknown): ReceptionTodayItem {
  if (
    !isRecord(value) ||
    !isRecord(value.nguoiKham) ||
    !isRecord(value.nguoiDat)
  )
    throw new UnexpectedResponseError(200);
  const {
    maLichHen,
    thoiGian,
    trangThai,
    bacSi,
    chuyenKhoa,
    nguoiKham,
    nguoiDat,
  } = value;
  if (
    typeof maLichHen !== 'string' ||
    !isIsoDateTime(thoiGian) ||
    typeof trangThai !== 'string' ||
    typeof bacSi !== 'string' ||
    typeof chuyenKhoa !== 'string' ||
    typeof nguoiKham.hoTen !== 'string' ||
    typeof nguoiDat.soDienThoai !== 'string'
  )
    throw new UnexpectedResponseError(200);
  return {
    maLichHen,
    thoiGian,
    trangThai,
    bacSi,
    chuyenKhoa,
    nguoiKham: nguoiKham.hoTen,
    soDienThoai: nguoiDat.soDienThoai,
  };
}

export async function getReceptionToday(
  ngay: string,
  signal: AbortSignal,
): Promise<ReceptionToday> {
  const body = await request<unknown>('/reception/appointments', {
    query: {
      tuNgay: ngay,
      denNgay: ngay,
      trangThai: 'DaXacNhan,DaTiepDon,HoanThanh,VangMat',
      pageSize: TODAY_LIST_LIMIT,
    },
    signal,
  });
  if (!isRecord(body) || !isCount(body.total) || !Array.isArray(body.items))
    throw new UnexpectedResponseError(200);
  return { total: body.total, items: body.items.map(parseTodayItem) };
}

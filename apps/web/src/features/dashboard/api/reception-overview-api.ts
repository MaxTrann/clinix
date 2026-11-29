import { request } from '../../../shared/api/client';
import { UnexpectedResponseError } from '../../../shared/api/errors';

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

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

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
    if (typeof count !== 'number' || !Number.isInteger(count) || count < 0)
      return null;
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

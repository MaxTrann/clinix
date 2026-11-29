import { request } from '../../../shared/api/client';
import { UnexpectedResponseError } from '../../../shared/api/errors';
import type {
  LeaveStateCode,
  ShiftCode,
} from '../../../shared/schedule/shift-labels';

// Ba nguồn của trang Tổng quan BÁC SĨ (dashboard F4; PLAN 5.15 dòng 7 đến 10, 5.17; T15, Q19): chỉ GHÉP API đã có, không route mới.
// Mỗi hàm gọi qua client chung `request`, chỉ gửi bộ lọc của chính trang (KHÔNG `bacSiId`, `chiNhanhId`: chủ sở hữu lấy từ token ở máy chủ, W5),
// chỉ đọc đúng các khoá cần (thiếu hay sai kiểu ⇒ lỗi của khối đó; khoá thừa bỏ qua) và chỉ GIỮ các trường trang hiện, nên SĐT, ngày sinh, lý do khám
// của người khám không đi vào giao diện (5.20).

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;
const isCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0;
const ISO_DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
const isIsoDateTime = (value: unknown): value is string =>
  typeof value === 'string' &&
  ISO_DATE_TIME.test(value) &&
  !Number.isNaN(Date.parse(value));

function fail(): never {
  throw new UnexpectedResponseError(200);
}

// ── Lịch hôm nay và ca kế tiếp: `GET /doctor/appointments` ──

/** Bốn trạng thái của "Lịch hôm nay" (MH11): không gồm `ChoThanhToan`, `DaHuy`. */
export const TODAY_STATES = [
  'DaXacNhan',
  'DaTiepDon',
  'HoanThanh',
  'VangMat',
] as const;
export type TodayState = (typeof TODAY_STATES)[number];

export interface TodayAppointment {
  /** ISO 8601 UTC */
  thoiGian: string;
  trangThai: string;
  dichVu: string;
  hoTen: string;
  /** `BanThan` hay mã quan hệ */
  quanHe: string;
}

export interface DoctorToday {
  /** Ngày đã gửi lên (hôm nay giờ Việt Nam lúc gọi) */
  ngay: string;
  counts: Record<TodayState, number>;
  /** Lịch `DaTiepDon`, `DaXacNhan` hôm nay, theo thứ tự máy chủ (sớm trước) */
  items: TodayAppointment[];
}

function parseItem(value: unknown): TodayAppointment {
  if (!isRecord(value) || !isRecord(value.nguoiKham)) fail();
  const { thoiGian, trangThai, dichVu, nguoiKham } = value;
  if (
    !isIsoDateTime(thoiGian) ||
    typeof trangThai !== 'string' ||
    typeof dichVu !== 'string' ||
    typeof nguoiKham.hoTen !== 'string' ||
    typeof nguoiKham.quanHe !== 'string'
  )
    fail();
  return {
    thoiGian,
    trangThai,
    dichVu,
    hoTen: nguoiKham.hoTen,
    quanHe: nguoiKham.quanHe,
  };
}

/**
 * MỘT lời gọi cho cả hai khối (5.15 dòng 7, 8): `demTheoTrangThai` tính trên mọi bộ lọc TRỪ `trangThai[]` nên cho đủ bốn số của hôm nay, còn
 * `items` chỉ gồm `DaTiepDon`, `DaXacNhan` (ứng viên của "Ca kế tiếp"). `pageSize=100` là trần: một bác sĩ có vài chục lịch mỗi ngày.
 */
export async function getDoctorToday(
  today: string,
  signal: AbortSignal,
): Promise<DoctorToday> {
  const body = await request<unknown>('/doctor/appointments', {
    query: {
      tuNgay: today,
      denNgay: today,
      trangThai: 'DaTiepDon,DaXacNhan',
      sapXep: 'CuNhat',
      pageSize: 100,
    },
    signal,
  });
  if (
    !isRecord(body) ||
    !isRecord(body.demTheoTrangThai) ||
    !Array.isArray(body.items)
  )
    fail();
  const counted = body.demTheoTrangThai;
  const counts = {} as Record<TodayState, number>;
  for (const state of TODAY_STATES) {
    const count = counted[state];
    if (!isCount(count)) fail();
    counts[state] = count;
  }
  return { ngay: today, counts, items: body.items.map(parseItem) };
}

// ── Ca làm việc hôm nay: `GET /doctor/schedule` ──

export interface TodayShift {
  lichLamViecId: string;
  ca: ShiftCode;
  chiNhanh: string;
  batDau: string | null;
  ketThuc: string | null;
  nghiPhep: LeaveStateCode | null;
  /** Không có ở bản API cũ: khi đó không hiện số (không hiện "0" giả) */
  soLichHen: number | null;
}

const SHIFT_CODES: readonly string[] = ['CaSang', 'CaChieu'];
const LEAVE_STATES: readonly string[] = ['DaDuyet', 'ChoDuyet', 'TuChoi'];
const isTimeOrNull = (value: unknown): value is string | null =>
  value === null || typeof value === 'string';

function parseShift(value: unknown): TodayShift {
  if (!isRecord(value) || !isRecord(value.chiNhanh)) fail();
  const { lichLamViecId, ca, chiNhanh, batDau, ketThuc, nghiPhep, soLichHen } =
    value;
  if (
    typeof lichLamViecId !== 'string' ||
    typeof ca !== 'string' ||
    !SHIFT_CODES.includes(ca) ||
    typeof chiNhanh.ten !== 'string' ||
    !isTimeOrNull(batDau) ||
    !isTimeOrNull(ketThuc) ||
    !(
      nghiPhep === null ||
      (typeof nghiPhep === 'string' && LEAVE_STATES.includes(nghiPhep))
    ) ||
    !(soLichHen === undefined || isCount(soLichHen))
  )
    fail();
  return {
    lichLamViecId,
    ca: ca as ShiftCode,
    chiNhanh: chiNhanh.ten,
    batDau,
    ketThuc,
    nghiPhep: nghiPhep as LeaveStateCode | null,
    soLichHen: soLichHen ?? null,
  };
}

export async function getDoctorTodayShifts(
  today: string,
  signal: AbortSignal,
): Promise<TodayShift[]> {
  const body = await request<unknown>('/doctor/schedule', {
    query: { tuNgay: today, denNgay: today },
    signal,
  });
  if (!isRecord(body) || !Array.isArray(body.ca)) fail();
  return body.ca.map(parseShift);
}

// ── Yêu cầu nghỉ phép đang chờ: `GET /doctor/leave-requests` ──

/** Chỉ cần `total`: `pageSize=1` để máy chủ trả ít dòng nhất. */
export async function countPendingLeaves(signal: AbortSignal): Promise<number> {
  const body = await request<unknown>('/doctor/leave-requests', {
    query: { trangThai: 'ChoDuyet', pageSize: 1 },
    signal,
  });
  if (!isRecord(body) || !isCount(body.total)) fail();
  return body.total;
}

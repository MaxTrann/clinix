import { request } from '../../../shared/api/client';
import type {
  LeaveStateCode,
  ShiftCode,
} from '../../../shared/schedule/shift-labels';
import {
  isCount,
  isIsoDateTime,
  isRecord,
  unexpectedShape as fail,
} from './read-helpers';
import { addDays, weekStartOf } from '../../../shared/schedule/week';

// Các nguồn của trang Tổng quan BÁC SĨ (dashboard F4; PLAN 5.15 dòng 7 đến 10, 5.17; T15, Q19): chỉ GHÉP API đã có, không route mới.
// Bố cục theo Figma 454:2 và mã Make `DoctorDashboard` (01/12/2026, Trung chọn "bố cục + dữ liệu API sẵn"): thêm lịch 7 ngày tới, hoàn thành tuần này,
// tin nhắn chưa đọc (`GET /chat/unread-count`, cùng nguồn với huy hiệu menu) và yêu cầu nghỉ gần nhất.
// Mỗi hàm gọi qua client chung `request`, chỉ gửi bộ lọc của chính trang (KHÔNG `bacSiId`, `chiNhanhId`: chủ sở hữu lấy từ token ở máy chủ, W5),
// chỉ đọc đúng các khoá cần (thiếu hay sai kiểu ⇒ lỗi của khối đó; khoá thừa bỏ qua) và chỉ GIỮ các trường trang hiện, nên SĐT, ngày sinh, lý do khám
// của người khám không đi vào giao diện (5.20).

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
  maLichHen: string;
  /** ISO 8601 UTC */
  thoiGian: string;
  trangThai: string;
  chuyenKhoa: string;
  hoTen: string;
  /** Có hồ sơ khám chưa (ca đã tiếp đón hay hoàn thành) */
  coHoSoKham: boolean;
}

export interface DoctorToday {
  /** Ngày đã gửi lên (hôm nay giờ Việt Nam lúc gọi) */
  ngay: string;
  counts: Record<TodayState, number>;
  /** Lịch hôm nay của bốn trạng thái, theo thứ tự máy chủ (sớm trước) */
  items: TodayAppointment[];
}

function parseItem(value: unknown): TodayAppointment {
  if (!isRecord(value) || !isRecord(value.nguoiKham)) fail();
  const { maLichHen, thoiGian, trangThai, chuyenKhoa, nguoiKham, coHoSoKham } =
    value;
  if (
    typeof maLichHen !== 'string' ||
    !isIsoDateTime(thoiGian) ||
    typeof trangThai !== 'string' ||
    typeof chuyenKhoa !== 'string' ||
    typeof nguoiKham.hoTen !== 'string' ||
    typeof coHoSoKham !== 'boolean'
  )
    fail();
  return {
    maLichHen,
    thoiGian,
    trangThai,
    chuyenKhoa,
    hoTen: nguoiKham.hoTen,
    coHoSoKham,
  };
}

/**
 * MỘT lời gọi cho thẻ "Lịch hôm nay", danh sách "Lịch hẹn hôm nay" và "ca chưa hoàn tất hồ sơ": `demTheoTrangThai` cho bốn số (MH11), `items` gồm đúng
 * bốn trạng thái đó. `pageSize=100` là trần: một bác sĩ có vài chục lịch mỗi ngày.
 */
export async function getDoctorToday(
  today: string,
  signal: AbortSignal,
): Promise<DoctorToday> {
  const body = await request<unknown>('/doctor/appointments', {
    query: {
      tuNgay: today,
      denNgay: today,
      trangThai: TODAY_STATES.join(','),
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

// ── Lịch sắp tới 7 ngày: `GET /doctor/appointments` (ngày mai tới hôm nay + 7, chỉ `DaXacNhan`, sớm trước) ──

/** Số mục hiện ở khối "Lịch sắp tới" (mã Make: 3). */
export const UPCOMING_LIMIT = 3;

export interface DoctorUpcoming {
  total: number;
  items: TodayAppointment[];
}

export async function getDoctorUpcoming(
  today: string,
  signal: AbortSignal,
): Promise<DoctorUpcoming> {
  const body = await request<unknown>('/doctor/appointments', {
    query: {
      tuNgay: addDays(today, 1),
      denNgay: addDays(today, 7),
      trangThai: 'DaXacNhan',
      sapXep: 'CuNhat',
      pageSize: UPCOMING_LIMIT,
    },
    signal,
  });
  if (!isRecord(body) || !isCount(body.total) || !Array.isArray(body.items))
    fail();
  return {
    total: body.total,
    items: body.items.slice(0, UPCOMING_LIMIT).map(parseItem),
  };
}

// ── Hoàn thành tuần này (thứ Hai tới Chủ nhật của tuần chứa hôm nay): chỉ cần `total` ──

export async function countCompletedThisWeek(
  today: string,
  signal: AbortSignal,
): Promise<number> {
  const start = weekStartOf(today);
  const body = await request<unknown>('/doctor/appointments', {
    query: {
      tuNgay: start,
      denNgay: addDays(start, 6),
      trangThai: 'HoanThanh',
      pageSize: 1,
    },
    signal,
  });
  if (!isRecord(body) || !isCount(body.total)) fail();
  return body.total;
}

// ── Tin nhắn chưa đọc: `GET /chat/unread-count` (số HỘI THOẠI có tin chưa đọc, trần 100; cùng số với huy hiệu menu) ──

export async function countUnreadConversations(
  signal: AbortSignal,
): Promise<number> {
  const body = await request<unknown>('/chat/unread-count', { signal });
  if (!isRecord(body) || !isCount(body.soHoiThoaiChuaDoc)) fail();
  return body.soHoiThoaiChuaDoc;
}

// ── Yêu cầu nghỉ gần nhất: `GET /doctor/leave-requests?pageSize=1` (máy chủ sắp mới nhất trước) ──

export interface LatestLeave {
  trangThai: string;
  /** `CaNgay` hay `TheoCa` */
  hinhThuc: string;
  tuNgay: string;
  denNgay: string;
  ca: ShiftCode | null;
  lyDo: string;
}

export async function getLatestLeave(
  signal: AbortSignal,
): Promise<LatestLeave | null> {
  const body = await request<unknown>('/doctor/leave-requests', {
    query: { pageSize: 1 },
    signal,
  });
  if (!isRecord(body) || !Array.isArray(body.items)) fail();
  const item: unknown = body.items[0];
  if (item === undefined) return null;
  if (!isRecord(item)) fail();
  const { trangThai, hinhThuc, tuNgay, denNgay, ca, lyDo } = item;
  if (
    typeof trangThai !== 'string' ||
    typeof hinhThuc !== 'string' ||
    typeof tuNgay !== 'string' ||
    typeof denNgay !== 'string' ||
    !(ca === null || (typeof ca === 'string' && SHIFT_CODES.includes(ca))) ||
    typeof lyDo !== 'string'
  )
    fail();
  return {
    trangThai,
    hinhThuc,
    tuNgay,
    denNgay,
    ca: ca as ShiftCode | null,
    lyDo,
  };
}

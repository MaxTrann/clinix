import { request } from '../../../shared/api/client';
import {
  isCount,
  isIsoDateTime,
  isRecord,
  unexpectedShape as fail,
} from './read-helpers';

// Các nguồn của trang Tổng quan BỆNH NHÂN (dashboard F5; PLAN 5.15 dòng 12 đến 14, 5.18; T15, Q19): chỉ GHÉP API đã có, không route mới.
// Không gửi `benhNhanId` (chủ sở hữu lấy từ token ở máy chủ, W5). Chỉ đọc khoá cần và chỉ GIỮ trường trang hiện.
// Chỉnh theo Figma 408:2 (Trung yêu cầu 01/12/2026): thẻ lịch có giá và tiền cọc. Từ 16/12/2026 lượt khám hoàn thành và hồ sơ người thân nằm ở "Lối tắt".

const DECIMAL = /^-?\d+(?:\.\d+)?$/;
const isDecimal = (value: unknown): value is string =>
  typeof value === 'string' && DECIMAL.test(value);

// ── Lịch hẹn sắp tới: `GET /patient/appointments?nhom=SapToi&tuNgay=<hôm nay>&pageSize=3` ──
// Nhóm `SapToi` lọc theo TRẠNG THÁI nên gồm cả lịch `DaTiepDon` từ ngày trước mà bác sĩ chưa bấm hoàn thành; `tuNgay` bỏ các lịch đó để chúng không
// đứng đầu và chiếm chỗ của lịch sắp tới thật (#907). Lịch HÔM NAY đã qua giờ hẹn vẫn giữ: bệnh nhân có thể đang chờ khám.

/** Số mục hiện tối đa (Q17). */
export const UPCOMING_LIMIT = 3;

export interface UpcomingAppointment {
  maLichHen: string;
  trangThai: string;
  /** ISO 8601 UTC */
  thoiGian: string;
  bacSi: string;
  /** Mã ENUM `chuc_danh` (TQ-03); nhãn do trang dựng */
  chucDanhBacSi: string;
  chuyenKhoa: string;
  nguoiKham: { hoTen: string; laBanThan: boolean };
  /** Chuỗi decimal: giá khám chụp lúc đặt và tiền cọc yêu cầu */
  giaSnapshot: string;
  tienCoc: string;
  /** ISO 8601 UTC; chỉ lịch `ChoThanhToan` có */
  hanThanhToan: string | null;
}

export interface UpcomingPage {
  /** Tổng số lịch sắp tới từ hôm nay (nhóm `SapToi`: chờ thanh toán, đã xác nhận, đã tiếp đón; gồm lịch người thân, MH12) */
  total: number;
  items: UpcomingAppointment[];
}

function parseUpcoming(value: unknown): UpcomingAppointment {
  if (!isRecord(value) || !isRecord(value.nguoiKham)) fail();
  const {
    maLichHen,
    trangThai,
    thoiGian,
    bacSi,
    chucDanhBacSi,
    chuyenKhoa,
    nguoiKham,
    giaSnapshot,
    tienCoc,
  } = value;
  const hanThanhToan = value.hanThanhToan ?? null;
  if (
    typeof maLichHen !== 'string' ||
    typeof trangThai !== 'string' ||
    !isIsoDateTime(thoiGian) ||
    typeof bacSi !== 'string' ||
    typeof chucDanhBacSi !== 'string' ||
    typeof chuyenKhoa !== 'string' ||
    typeof nguoiKham.hoTen !== 'string' ||
    typeof nguoiKham.laBanThan !== 'boolean' ||
    !isDecimal(giaSnapshot) ||
    !isDecimal(tienCoc) ||
    !(hanThanhToan === null || isIsoDateTime(hanThanhToan))
  )
    fail();
  return {
    maLichHen,
    trangThai,
    thoiGian,
    bacSi,
    chucDanhBacSi,
    chuyenKhoa,
    nguoiKham: { hoTen: nguoiKham.hoTen, laBanThan: nguoiKham.laBanThan },
    giaSnapshot,
    tienCoc,
    hanThanhToan,
  };
}

export async function getUpcomingAppointments(
  /** `yyyy-MM-dd`, giờ Việt Nam (`todayVn()`) */
  today: string,
  signal: AbortSignal,
): Promise<UpcomingPage> {
  const body = await request<unknown>('/patient/appointments', {
    query: { nhom: 'SapToi', tuNgay: today, pageSize: UPCOMING_LIMIT },
    signal,
  });
  if (!isRecord(body) || !isCount(body.total) || !Array.isArray(body.items))
    fail();
  // Máy chủ đã sắp theo `thoiGian` tăng; cắt thêm ở đây phòng khi trả nhiều hơn trang yêu cầu
  return {
    total: body.total,
    items: body.items.slice(0, UPCOMING_LIMIT).map(parseUpcoming),
  };
}

// ── Lịch chờ thanh toán cọc: `GET /patient/appointments?nhom=SapToi&trangThai=ChoThanhToan` ──
// Nguồn RIÊNG cho khung nhắc cọc: lịch giữ chỗ có thể đứng sau ba lịch sắp tới đầu nên không tìm trong danh sách ở trên được. Máy chủ sắp theo
// GIỜ HẸN, không theo hạn thanh toán, nên xin một trang đủ lớn rồi chọn ở đây lịch có hạn SỚM NHẤT (lịch sắp tự hủy trước).

const PENDING_PAGE_SIZE = 100;

export async function getUrgentPayment(
  signal: AbortSignal,
): Promise<UpcomingAppointment | null> {
  const body = await request<unknown>('/patient/appointments', {
    query: {
      nhom: 'SapToi',
      trangThai: 'ChoThanhToan',
      pageSize: PENDING_PAGE_SIZE,
    },
    signal,
  });
  if (!isRecord(body) || !Array.isArray(body.items)) fail();
  let urgent: UpcomingAppointment | null = null;
  let earliest = Number.POSITIVE_INFINITY;
  for (const item of body.items.map(parseUpcoming)) {
    if (item.trangThai !== 'ChoThanhToan' || item.hanThanhToan === null)
      continue;
    const deadline = Date.parse(item.hanThanhToan);
    if (deadline < earliest) {
      earliest = deadline;
      urgent = item;
    }
  }
  return urgent;
}

// ── Ví của tôi: `GET /patient/wallet` ──

export interface WalletBalance {
  /** Chuỗi decimal của API: giữ nguyên chuỗi tới `formatVnd`, không đổi qua `number` (không lệch chữ số với số rất lớn) */
  soDuKhaDung: string;
  soTienDangGiu: string;
}

export async function getWalletBalance(
  signal: AbortSignal,
): Promise<WalletBalance> {
  const body = await request<unknown>('/patient/wallet', { signal });
  if (
    !isRecord(body) ||
    !isDecimal(body.soDuKhaDung) ||
    !isDecimal(body.soTienDangGiu)
  )
    fail();
  return { soDuKhaDung: body.soDuKhaDung, soTienDangGiu: body.soTienDangGiu };
}

// ── Lượt khám hoàn thành: `GET /patient/appointments?nhom=LichSu&pageSize=1` ──
// `demTheoTrangThai` đếm theo mọi bộ lọc trừ `trangThai[]` (gồm `nhom`), nên `HoanThanh` của nhóm "Lịch sử" là số lượt khám đã hoàn thành
// (gồm lịch của người thân do mình quản lý, như "Lịch hẹn của tôi"). Chỉ cần số đếm: xin trang một dòng.

export async function getCompletedCount(signal: AbortSignal): Promise<number> {
  const body = await request<unknown>('/patient/appointments', {
    query: { nhom: 'LichSu', pageSize: 1 },
    signal,
  });
  if (!isRecord(body) || !isRecord(body.demTheoTrangThai)) fail();
  const completed = body.demTheoTrangThai.HoanThanh;
  if (!isCount(completed)) fail();
  return completed;
}

// ── Hồ sơ người thân: `GET /patient/relatives` ──
// Chỉ đếm hồ sơ còn hiệu lực (hồ sơ đã ngừng vẫn trả về để xem lịch cũ, không đặt lịch mới được).

export async function getRelativeCount(signal: AbortSignal): Promise<number> {
  const body = await request<unknown>('/patient/relatives', { signal });
  if (!isRecord(body) || !Array.isArray(body.items)) fail();
  let active = 0;
  for (const item of body.items) {
    if (!isRecord(item) || typeof item.trangThaiHieuLuc !== 'boolean') fail();
    if (item.trangThaiHieuLuc) active += 1;
  }
  return active;
}

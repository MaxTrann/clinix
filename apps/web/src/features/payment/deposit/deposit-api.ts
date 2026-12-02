import { request } from '../../../shared/api/client';
import {
  invalid,
  readAmount,
  readBoolean,
  readIso,
  readRecord,
  readText,
} from '../api/read-json';

// Hai API thanh toán cọc bằng ví của Bệnh nhân (payment F3; hợp đồng B5, PLAN 5.5, 5.11 #6, #7). Gắn access token (mặc định của `request()`); chủ lịch backend lấy từ token,
// web KHÔNG gửi `benhNhanId`, `viNoiBoId` hay `soTien`: thân POST là `{}` (Q14, QTT-03). Phản hồi sai hình dạng ⇒ `UnexpectedResponseError`.
// Mọi số tiền là CHUỖI decimal do máy chủ tính; client KHÔNG tự trừ (WTT-01).

const appointmentPath = (maLichHen: string) =>
  `/patient/appointments/${encodeURIComponent(maLichHen)}`;

export interface DepositPreview {
  soTienCan: string;
  soDuKhaDung: string;
  /** `null` khi `duSoDu = false` (máy chủ không trả "số dư âm"). */
  soDuSauThanhToan: string | null;
  duSoDu: boolean;
  /**
   * Số còn thiếu do MÁY CHỦ tính (TT-06, 02/12/2026): chuỗi decimal DƯƠNG khi `duSoDu = false`, `null` khi đủ. Web chỉ hiện, KHÔNG tự trừ (cùng nguồn `shortfallMoney` với
   * `POST /booking/checks`, nên Bước 5 và trang này nêu cùng một số).
   */
  soTienThieu: string | null;
  hanThanhToan: string | null;
  thoiGianMayChu: string;
}

export interface DepositPaymentResult {
  maLichHen: string;
  trangThai: 'DaXacNhan';
  soTien: string;
  soDuKhaDung: string;
  /** `true` khi lịch đã được thanh toán từ trước (bấm đúp, hai tab, gửi lại sau lỗi mạng): ví KHÔNG bị trừ lần hai. */
  daXuLyTruocDo: boolean;
}

// Số tiền dương trên CHUỖI (không `Number`): không dấu trừ và có ít nhất một chữ số khác 0 ("0.00" không phải số thiếu)
const isPositiveAmount = (value: string): boolean =>
  !value.startsWith('-') && /[1-9]/.test(value);

export function parseDepositPreview(raw: unknown): DepositPreview {
  const body = readRecord(raw);
  const duSoDu = readBoolean(body.duSoDu);
  const soTienThieu =
    body.soTienThieu === null ? null : readAmount(body.soTienThieu);
  // Bất biến của máy chủ: đủ ⇒ không có số thiếu; thiếu ⇒ có số thiếu DƯƠNG. Dữ liệu mâu thuẫn là phản hồi hỏng (đóng khi lỗi), không vẽ cảnh báo theo một nửa dữ liệu.
  if (duSoDu ? soTienThieu !== null : soTienThieu === null) return invalid();
  if (soTienThieu !== null && !isPositiveAmount(soTienThieu)) return invalid();
  return {
    soTienCan: readAmount(body.soTienCan),
    soDuKhaDung: readAmount(body.soDuKhaDung),
    soDuSauThanhToan:
      body.soDuSauThanhToan === null ? null : readAmount(body.soDuSauThanhToan),
    duSoDu,
    soTienThieu,
    hanThanhToan:
      body.hanThanhToan === null ? null : readIso(body.hanThanhToan),
    thoiGianMayChu: readIso(body.thoiGianMayChu),
  };
}

export function parseDepositPaymentResult(raw: unknown): DepositPaymentResult {
  const body = readRecord(raw);
  if (body.trangThai !== 'DaXacNhan') return invalid();
  return {
    maLichHen: readText(body.maLichHen),
    trangThai: 'DaXacNhan',
    soTien: readAmount(body.soTien),
    soDuKhaDung: readAmount(body.soDuKhaDung),
    daXuLyTruocDo: readBoolean(body.daXuLyTruocDo),
  };
}

export async function getDepositPreview(
  maLichHen: string,
  signal?: AbortSignal,
): Promise<DepositPreview> {
  return parseDepositPreview(
    await request<unknown>(`${appointmentPath(maLichHen)}/payment-preview`, {
      signal,
    }),
  );
}

/** Gửi lại an toàn: máy chủ idempotent theo lịch (`daXuLyTruocDo`), lần hai không trừ ví (TLK-04). */
export async function payDeposit(
  maLichHen: string,
): Promise<DepositPaymentResult> {
  return parseDepositPaymentResult(
    await request<unknown>(`${appointmentPath(maLichHen)}/payment`, {
      method: 'POST',
      json: {},
    }),
  );
}

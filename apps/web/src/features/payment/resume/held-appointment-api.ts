import { request } from '../../../shared/api/client';
import { invalid, readIso, readRecord, readText } from '../api/read-json';

// Tìm lịch hẹn đang giữ chỗ chờ thanh toán của Bệnh nhân (TT-07; Đại chốt 02/12/2026) để trang ví và trang kết quả nạp có đường quay lại trang thanh toán.
// HỎI MÁY CHỦ, không nhớ ở trình duyệt: nạp qua VNPay là chuyển nguyên trang (bộ nhớ của trang mất), đường dẫn quay về cổng cố định không mang theo mã lịch, và `sessionStorage`/`localStorage`
// bị cấm (WVI-06, WZ-09). NGOẠI LỆ CÓ CHỦ Ý, HẸP (13/12/2026, mở rộng 14/12/2026; không đổi hành vi của file này): đường quay lại ĐẶT LỊCH CHƯA CÓ lịch hẹn nào để hỏi máy chủ (lịch chỉ được tạo khi bấm "Xác nhận"), nên
// `return/booking-return.ts` nhớ bản nháp của Bước 5 (khung giờ, nhóm, dịch vụ, hồ sơ người khám, lý do khám, nhãn tài khoản) ở `sessionStorage`, 30 phút; lịch ĐÃ giữ chỗ vẫn chỉ hỏi máy chủ như dưới đây. Dùng lại `GET /patient/appointments?trangThai=ChoThanhToan` của booking F1 (payment không import booking nên đọc riêng đúng hai khoá cần).
// Trang 1 (20 lịch, sắp theo giờ khám) đủ vì số lịch chờ thanh toán cùng lúc của một Bệnh nhân bị giới hạn nhỏ hơn nhiều.

export interface HeldAppointment {
  maLichHen: string;
  hanThanhToan: string;
}

interface Candidate {
  maLichHen: string;
  hanThanhToan: string | null;
}

// Dòng không phải `ChoThanhToan` bị bỏ qua (máy chủ đã lọc; đây là lưới an toàn để không dẫn tới trang thanh toán của lịch đã xong). Sai hình dạng ⇒ `UnexpectedResponseError`.
export function parseHeldCandidates(raw: unknown): Candidate[] {
  const body = readRecord(raw);
  if (!Array.isArray(body.items)) return invalid();
  const candidates: Candidate[] = [];
  for (const item of body.items as unknown[]) {
    const row = readRecord(item);
    if (row.trangThai !== 'ChoThanhToan') continue;
    candidates.push({
      maLichHen: readText(row.maLichHen),
      hanThanhToan:
        row.hanThanhToan === null ? null : readIso(row.hanThanhToan),
    });
  }
  return candidates;
}

// Lịch có hạn GẦN NHẤT mà còn trong tương lai (đồng hồ giữ chỗ sắp hết nhất là lịch cần thanh toán trước). Bỏ lịch không có hạn và lịch đã quá hạn; bằng hạn thì lấy lịch đứng trước trong danh sách.
// Đồng hồ máy chỉ để quyết định có hiện liên kết hay không: hết hạn thật hay chưa do máy chủ quyết khi mở trang thanh toán.
export function pickNearestHeld(
  candidates: readonly Candidate[],
  nowMs: number,
): HeldAppointment | null {
  let best: HeldAppointment | null = null;
  let bestMs = Infinity;
  for (const { maLichHen, hanThanhToan } of candidates) {
    if (hanThanhToan === null) continue;
    const deadlineMs = Date.parse(hanThanhToan);
    if (deadlineMs <= nowMs || deadlineMs >= bestMs) continue;
    best = { maLichHen, hanThanhToan };
    bestMs = deadlineMs;
  }
  return best;
}

export async function getHeldAppointment(
  signal?: AbortSignal,
): Promise<HeldAppointment | null> {
  const raw = await request<unknown>('patient/appointments', {
    query: { page: 1, trangThai: 'ChoThanhToan' },
    signal,
  });
  return pickNearestHeld(parseHeldCandidates(raw), Date.now());
}

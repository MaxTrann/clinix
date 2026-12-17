import {
  DEFAULT_TITLE,
  baseCodeOf,
  findCatalogEntry,
} from '../catalog/notification-catalog.js';
import type {
  NotificationItem,
  NotificationLink,
} from './notification-center.dto.js';
import type { NotificationRow } from './notification-center.repository.js';

// Ghép một hàng `thong_bao` với danh mục sự kiện thành mục trả về (notification B2; PLAN 5.4, 5.3). Hàm THUẦN, không đọc DB.

/**
 * Liên kết theo thứ tự (PLAN 5.4): thông báo gắn lịch hẹn ⇒ `{ kieu: 'LichHen', maLichHen }` (mã, không id: nếp patient Q13);
 * không gắn lịch ⇒ kiểu của danh mục (`Vi`, `NghiPhep`, `LichLamViec`, `ThayDoiChiNhanh`); danh mục ghi `LichHen` mà không có lịch, hay mã lạ ⇒ `null`.
 * `YeuCauDoiLich` (Lễ tân, 17/12/2026) ⇒ `{ kieu, yeuCauId }` lấy từ cột yêu cầu của dòng; dòng không gắn yêu cầu ⇒ `null`.
 * `HoiThoai` (chat B6) ⇒ `{ kieu: 'HoiThoai', hoiThoaiId }` tách từ hậu tố `TinNhanMoi:{hoiThoaiId}`; hậu tố thiếu hay không phải id số ⇒ `null`.
 */
export function buildLink(
  loaiSuKien: string,
  maLichHen: string | null,
  yeuCauId: string | null = null,
): NotificationLink | null {
  if (maLichHen !== null) return { kieu: 'LichHen', maLichHen };
  const kieu = findCatalogEntry(loaiSuKien)?.lienKet ?? null;
  if (kieu === null || kieu === 'LichHen') return null;
  if (kieu === 'YeuCauDoiLich')
    return yeuCauId === null ? null : { kieu, yeuCauId };
  if (kieu === 'HoiThoai') {
    const hoiThoaiId = conversationIdOf(loaiSuKien);
    return hoiThoaiId === null ? null : { kieu, hoiThoaiId };
  }
  return { kieu };
}

/** Id BIGINT dương (không số 0 đầu) sau dấu `:` đầu tiên; khác thì `null`. */
const CONVERSATION_ID = /^[1-9][0-9]{0,18}$/;
function conversationIdOf(loaiSuKien: string): string | null {
  const at = loaiSuKien.indexOf(':');
  if (at < 0) return null;
  const id = loaiSuKien.slice(at + 1);
  return CONVERSATION_ID.test(id) ? id : null;
}

/** Mã lạ không làm lỗi (TTB-11): tiêu đề mặc định, nhóm `null`, không liên kết. */
export function toNotificationItem(row: NotificationRow): NotificationItem {
  const entry = findCatalogEntry(row.loai);
  return {
    id: row.id,
    loai: baseCodeOf(row.loai),
    nhom: entry?.nhom ?? null,
    tieuDe: entry?.tieuDe ?? DEFAULT_TITLE,
    noiDung: row.noiDung,
    daDoc: Number(row.daDoc) === 1,
    thoiDiemTao: row.thoiDiemTao.toISOString(),
    lienKet: buildLink(row.loai, row.maLichHen, row.yeuCauId),
  };
}

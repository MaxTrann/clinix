import { ApiError } from '../../../shared/api/errors';
import {
  BOOKING_ERROR_CODES,
  knownBookingErrorByCode,
} from '../api/booking-errors';

// Bốn nhóm lỗi CHẶN có tiêu đề và nút (C-02; Đại chốt 01/12/2026, chữ theo bảng quyết định). Mọi lỗi khác vẫn là hộp một câu như trước.
export type Blocker = 'overLimit' | 'overlap' | 'slot' | 'noShowLock';

export const BLOCKER_TITLE: Record<Blocker, string> = {
  overLimit: 'Đã đạt giới hạn lịch hẹn',
  overlap: 'Trùng lịch hẹn',
  slot: 'Khung giờ không đặt được',
  noShowLock: 'Tài khoản tạm khóa đặt lịch',
};

// Nhóm khung giờ lấy theo `scope` của bảng `knownBookingError` để không có danh sách mã thứ hai; ba nhóm còn lại mỗi nhóm đúng một mã
export function blockerOf(maLoi: string): Blocker | undefined {
  switch (maLoi) {
    case BOOKING_ERROR_CODES.OVER_MAX_APPOINTMENTS:
      return 'overLimit';
    case BOOKING_ERROR_CODES.OVERLAPPING_APPOINTMENT:
      return 'overlap';
    case BOOKING_ERROR_CODES.LOCKED_NO_SHOW:
      return 'noShowLock';
    default:
      return knownBookingErrorByCode(maLoi)?.scope === 'slot'
        ? 'slot'
        : undefined;
  }
}

export function blockerOfError(error: unknown): Blocker | undefined {
  return error instanceof ApiError ? blockerOf(error.maLoi) : undefined;
}

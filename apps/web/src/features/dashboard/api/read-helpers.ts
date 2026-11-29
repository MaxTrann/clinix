import { UnexpectedResponseError } from '../../../shared/api/errors';

// Hàm kiểm phản hồi dùng chung của các trang Tổng quan (dashboard F5 gom từ F3, F4): mỗi lớp API chỉ đọc đúng các khoá cần, thiếu hay sai kiểu thì báo lỗi
// của khối đó thay vì vẽ số sai (PLAN T15).

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

/** Số đếm: số nguyên không âm. */
export const isCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0;

const ISO_DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;

/** Mốc ISO 8601 của API (`Intl` ném lỗi với ngày sai nên phải kiểm trước khi định dạng). */
export const isIsoDateTime = (value: unknown): value is string =>
  typeof value === 'string' &&
  ISO_DATE_TIME.test(value) &&
  !Number.isNaN(Date.parse(value));

/** Phản hồi 2xx nhưng sai hình dạng: lỗi chung của client (khối hiện "Thử lại"). */
export function unexpectedShape(): never {
  throw new UnexpectedResponseError(200);
}

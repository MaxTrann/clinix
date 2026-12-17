import { ServerCrash, WifiOff, type LucideIcon } from 'lucide-react';
import {
  ApiError,
  NetworkError,
  TimeoutError,
  UnexpectedResponseError,
} from '../api/errors';
import type { RemoteState } from '../hooks/use-remote';

// Bộ chữ chung của màn lỗi 500 (cả trang) và khối lỗi nhỏ `ErrorState` (doctor UX4, G18, T9). Một nguồn duy nhất để hai nơi luôn cùng icon và tiêu đề.
// T9: MỘT màn 500 có HAI biến thể chữ: (1) sự cố hệ thống; (2) mất kết nối HOẶC quá thời gian (cùng một tiêu đề, câu phân biệt hai trường hợp).
// Chữ do UX4 đề xuất, Đại duyệt 23/11/2026. Chọn biến thể CHỈ theo loại lỗi (`instanceof`): không bao giờ đọc `.message`, `thongBao`, `requestId`, `chiTiet`,
// nên không thể in chi tiết lỗi ra màn hình.

export type ErrorVariant = 'system' | 'connection';

export const ERROR_VARIANTS: Record<
  ErrorVariant,
  { icon: LucideIcon; title: string }
> = {
  system: { icon: ServerCrash, title: 'Hệ thống đang gặp sự cố' },
  connection: { icon: WifiOff, title: 'Không kết nối được tới hệ thống' },
};

// Câu trên màn cả trang. Khối lỗi nhỏ KHÔNG dùng các câu này mà giữ câu cũ của `errorMessageFor` (dùng chung với nhiều form).
const SYSTEM_PAGE_MESSAGE =
  'Hệ thống chưa xử lý được yêu cầu. Vui lòng thử lại sau ít phút.';
const NETWORK_PAGE_MESSAGE = 'Hãy kiểm tra kết nối mạng rồi bấm Thử lại.';
const TIMEOUT_PAGE_MESSAGE =
  'Yêu cầu mất quá nhiều thời gian. Hãy bấm Thử lại sau ít phút.';

// Mọi thứ không phải lỗi mạng (5xx, `LOI_HE_THONG`, phản hồi không phải JSON, lỗi render, lỗi lạ) đều là sự cố hệ thống
export function errorVariantOf(error: unknown): ErrorVariant {
  return error instanceof NetworkError || error instanceof TimeoutError
    ? 'connection'
    : 'system';
}

export function pageMessageFor(error: unknown): string {
  if (error instanceof NetworkError) return NETWORK_PAGE_MESSAGE;
  if (error instanceof TimeoutError) return TIMEOUT_PAGE_MESSAGE;
  return SYSTEM_PAGE_MESSAGE;
}

/**
 * Lỗi đủ nặng để thay cả vùng nội dung (chốt 16/12/2026): mất mạng, quá thời gian, 5xx hay `LOI_HE_THONG`, phản hồi lạ. Lỗi nghiệp vụ theo `maLoi`
 * (không đủ quyền, không tìm thấy, lọc sai...) thì không: khối giữ cách báo riêng. Không dùng `errorVariantOf` để phân loại vì nó coi mọi thứ là "system".
 */
export function isSystemFailure(error: unknown): boolean {
  if (error instanceof ApiError)
    return error.status >= 500 || error.maLoi === 'LOI_HE_THONG';
  return (
    error instanceof NetworkError ||
    error instanceof TimeoutError ||
    error instanceof UnexpectedResponseError
  );
}

/**
 * "Thử lại" của màn lỗi lớn gọi lại cả những nguồn PHỤ đã lỗi (danh sách cho ô lọc): nguồn đang tải hay đã có dữ liệu thì để yên, không tải lại vô ích.
 * Nhận cả `useRemote` (`ready`) lẫn `useLoad` của doctor (`success`) vì chỉ nhìn trạng thái `error`.
 */
export function retryFailed(
  ...sources: readonly {
    state: { status: string };
    retry: () => void;
  }[]
): void {
  for (const source of sources)
    if (source.state.status === 'error') source.retry();
}

/**
 * Trang nhiều nguồn: MỌI nguồn đều hỏng vì hệ thống hay kết nối thì trả lỗi của nguồn đầu (để chọn chữ), ngược lại `null`. Còn một nguồn đang tải,
 * đã có dữ liệu hay lỗi nghiệp vụ là `null`, nên màn lỗi lớn không bao giờ che dữ liệu đã tải được.
 */
export function pageFailureOf(
  states: readonly RemoteState<unknown>[],
): { error: unknown } | null {
  const errors: unknown[] = [];
  for (const state of states) {
    if (state.status !== 'error' || !isSystemFailure(state.error)) return null;
    errors.push(state.error);
  }
  return errors.length > 0 ? { error: errors[0] } : null;
}

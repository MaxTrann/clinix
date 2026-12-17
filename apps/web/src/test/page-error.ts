import { screen, waitFor } from '@testing-library/react';
import {
  ERROR_VARIANTS,
  errorVariantOf,
  pageMessageFor,
} from '../shared/ui/error-variant';

// Màn lỗi lớn (`PageLoadError`, chốt 16/12/2026) của đúng loại lỗi `error`: trả về vùng `role="alert"` (chỉ chứa tiêu đề và câu, nút "Thử lại" đứng ngoài).
// Tìm theo tiêu đề cấp 2 nên hộp lỗi nhỏ `ErrorState` (tiêu đề là `<p>`) không bao giờ khớp.
export function getPageError(error: unknown): HTMLElement {
  const { title } = ERROR_VARIANTS[errorVariantOf(error)];
  const alert = screen
    .getByRole('heading', { level: 2, name: title })
    .closest<HTMLElement>('[role="alert"]');
  if (alert === null) throw new Error('Tiêu đề không nằm trong vùng cảnh báo');
  expect(alert).toHaveTextContent(pageMessageFor(error));
  return alert;
}

export const findPageError = (error: unknown) =>
  waitFor(() => getPageError(error));

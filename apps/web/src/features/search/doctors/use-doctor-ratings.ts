import { useEffect, useRef, useState } from 'react';
import { useRemote } from '../../../shared/hooks/use-remote';
import { getDoctorRatings } from '../api/search-service';
import type { DoctorRatings } from '../api/search-types';

export const REVIEW_PAGE_SIZE = 5;
// Trần `pageSize` của API
const MAX_PAGE_SIZE = 100;

/**
 * Trang nhận xét đầu tiên (đang tải / lỗi / có dữ liệu) và "Xem thêm" nối trang kế.
 * Chia trang theo số thứ tự nên có nhận xét mới hoặc bị ẩn giữa hai lần bấm là mốc trang lệch (trùng hoặc sót thẻ):
 * nhận ra bằng `total` đổi, khi đó tải lại một lần từ trang 1 đủ số thẻ cần hiện.
 * Người gọi đặt `key` theo bác sĩ để trạng thái không dùng lẫn giữa hai bác sĩ.
 */
export function useDoctorRatings(doctorId: string) {
  const { state, retry } = useRemote(
    (signal) =>
      getDoctorRatings(
        doctorId,
        { page: 1, pageSize: REVIEW_PAGE_SIZE },
        signal,
      ),
    [doctorId],
  );
  const [extended, setExtended] = useState<DoctorRatings | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState<unknown>(null);
  // Cờ đồng bộ: bấm hai lần trong cùng một nhịp chỉ gọi một lần
  const busy = useRef(false);
  const abort = useRef<AbortController | null>(null);
  useEffect(() => () => abort.current?.abort(), []);

  const data = extended ?? (state.status === 'ready' ? state.data : null);

  const loadMore = async () => {
    if (!data || busy.current) return;
    busy.current = true;
    const controller = new AbortController();
    abort.current = controller;
    setLoadingMore(true);
    setMoreError(null);
    const shown = data.items.length;
    try {
      const next = await getDoctorRatings(
        doctorId,
        {
          page: Math.floor(shown / REVIEW_PAGE_SIZE) + 1,
          pageSize: REVIEW_PAGE_SIZE,
        },
        controller.signal,
      );
      setExtended(
        next.total === data.total
          ? { ...next, items: [...data.items, ...next.items] }
          : await getDoctorRatings(
              doctorId,
              {
                page: 1,
                pageSize: Math.min(shown + REVIEW_PAGE_SIZE, MAX_PAGE_SIZE),
              },
              controller.signal,
            ),
      );
    } catch (error) {
      if (!controller.signal.aborted) setMoreError(error);
    } finally {
      busy.current = false;
      setLoadingMore(false);
    }
  };

  return { state, retry, data, loadMore, loadingMore, moreError };
}

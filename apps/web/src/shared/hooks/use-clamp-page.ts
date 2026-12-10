import { useEffect } from 'react';

/** Phản hồi của trang đang xem, đã tải xong. */
export interface PageResponse {
  rowCount: number;
  total: number;
  pageSize: number;
}

/**
 * Xử lý mục cuối của trang cuối (hay dữ liệu vừa ít đi ở nơi khác) thì trang đang xem vượt trang cuối: danh sách trống, hai nút phân trang mờ.
 * Hook lùi về trang cuối còn dữ liệu (không còn gì thì trang 1). Chỉ lùi khi phản hồi KHÔNG có dòng nào, nên dữ liệu của trang trước còn hiện
 * trong lúc tải không làm đổi trang. Đang tải hay lỗi thì truyền `null`.
 */
export function useClampPage(
  page: number,
  response: PageResponse | null,
  goToPage: (page: number) => void,
): void {
  let target: number | null = null;
  if (response !== null && response.rowCount === 0) {
    const lastPage = Math.max(
      1,
      Math.ceil(response.total / Math.max(1, response.pageSize)),
    );
    if (page > lastPage) target = lastPage;
  }
  useEffect(() => {
    if (target !== null) goToPage(target);
    // Chỉ chạy khi trang hay đích đổi: `goToPage` thường là hàm mới ở mỗi lần vẽ, đưa vào đây sẽ gọi lặp
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, target]);
}

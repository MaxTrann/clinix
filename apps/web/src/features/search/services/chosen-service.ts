// Dịch vụ vừa chọn trong luồng đặt lịch (search B2-02, Figma: thẻ đã chọn ở Bước 2). Bước 3 ghi, Bước 2 đọc.
// CHỈ giữ trong bộ nhớ của trang (không lưu ở trình duyệt): quay lại Bước 2 bằng liên kết, thanh bước, nút Back, hay chọn lại đúng nhóm đó ở Bước 1
// (đường "Sửa dịch vụ" của Bước 5, Đại chốt 01/12/2026) đều thấy lại; tải lại trang ở Bước 2 thì mất.
// Dùng đường dẫn thì không phủ được nút Back: mục lịch sử của Bước 2 không mang mã dịch vụ.
let chosen: { groupId: string; serviceId: string } | null = null;

export function rememberChosenService(
  groupId: string,
  serviceId: string,
): void {
  chosen = { groupId, serviceId };
}

/** Mã dịch vụ đã chọn nếu nó thuộc đúng nhóm này; nhóm khác hay chưa chọn gì thì `null`. */
export function chosenServiceIn(groupId: string): string | null {
  return chosen?.groupId === groupId ? chosen.serviceId : null;
}

export function resetChosenServiceForTest(): void {
  chosen = null;
}

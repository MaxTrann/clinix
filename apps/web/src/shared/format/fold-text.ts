// Bỏ dấu + chữ thường để "nguyen" tìm được "Nguyễn", "do" tìm được "Đỗ". Lọc trong danh sách đã tải, không gửi lên server.
export const foldText = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();

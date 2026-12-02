// Phản hồi `GET /reception/dashboard` "hôm nay chưa có lịch" cho bộ API giả dùng chung (dashboard F3). Từ F3, mở `/le-tan` là mở trang Tổng quan, nên mọi
// test của khung Lễ tân (khung, menu, đăng nhập) gọi đường dẫn này; trả thân đúng hình dạng để trang không báo lỗi giữa các ca không liên quan (nếp F1).
// Test của chính trang Tổng quan dùng `failNext` để trả số liệu riêng. Dữ liệu giả.
export const EMPTY_RECEPTION_DASHBOARD = {
  ngay: '2026-11-17',
  chiNhanh: { id: '1', ten: 'Chi nhánh thử' },
  lichKham: 0,
  choTiepDon: 0,
  daTiepDon: 0,
  hoanThanh: 0,
  vangMat: 0,
  yeuCauDoiLichChoDuyet: 0,
} as const;

/** `GET /reception/appointments` rỗng: bảng "Lịch hẹn hôm nay" của trang Tổng quan Lễ tân (chỉnh theo Figma 477:2 ngày 01/12/2026) gọi khi mở `/le-tan`. */
export const EMPTY_RECEPTION_APPOINTMENTS = {
  items: [],
  total: 0,
  page: 1,
  pageSize: 100,
} as const;

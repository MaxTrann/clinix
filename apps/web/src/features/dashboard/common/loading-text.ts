// Câu chờ dùng chung của các trang Tổng quan. Tách riêng để route (`overview-routes.tsx`) dùng câu chờ mà không kéo trang hay component nào
// vào gói chính (trang nạp lười, ADR 0002). dashboard F3 chuyển từ `admin/` sang `common/`.
export const LOADING_TEXT = 'Đang tải số liệu…';

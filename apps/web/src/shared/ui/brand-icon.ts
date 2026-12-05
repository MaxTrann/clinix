// Đường dẫn ảnh logo CLINIX (`public/assets/icons/clinix-icon.svg`). Nginx cho trình duyệt giữ `.svg` 7 ngày (`nginx.conf`), nên mỗi lần THAY HÌNH
// mà giữ tên file thì phải tăng `v` để trình duyệt tải lại; nhớ tăng cả `?v=` của favicon trong `index.html`.
export const BRAND_ICON_SRC = '/assets/icons/clinix-icon.svg?v=2';

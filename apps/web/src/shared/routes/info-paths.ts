// Bốn trang thông tin tĩnh của khung công khai (Đại duyệt 07/12/2026). Đặt ở `shared/` để `router/` (chân trang, route) và `features/wallet`
// (khối "Hỗ trợ & hướng dẫn") dùng chung mà không import chéo `features/`.
export const ABOUT_PATH = '/ve-chung-toi';
export const FAQ_PATH = '/cau-hoi-thuong-gap';
export const PRIVACY_PATH = '/chinh-sach-bao-mat';
export const TERMS_PATH = '/dieu-khoan-su-dung';

// Mục "Ví CLINIX" của trang Điều khoản: `id` đặt ở trang, liên kết từ Ví trỏ thẳng tới đây; trang mở ở đầu và tô nổi bật mục này (không cuộn tới)
export const TERMS_WALLET_HASH = 'vi';
export const TERMS_WALLET_PATH = `${TERMS_PATH}#${TERMS_WALLET_HASH}`;

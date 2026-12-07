import { describe, expect, it } from 'vitest';
import {
  ABOUT_PATH,
  FAQ_PATH,
  PRIVACY_PATH,
  TERMS_PATH,
  TERMS_WALLET_HASH,
  TERMS_WALLET_PATH,
} from './info-paths';

// Bốn trang thông tin tĩnh (Đại duyệt 07/12/2026). Mã TTI-nn là [đề xuất].
describe('đường dẫn bốn trang thông tin', () => {
  it('TTI-01 đúng từng chữ; liên kết "Điều khoản sử dụng ví" trỏ tới mục #vi', () => {
    expect(ABOUT_PATH).toBe('/ve-chung-toi');
    expect(FAQ_PATH).toBe('/cau-hoi-thuong-gap');
    expect(PRIVACY_PATH).toBe('/chinh-sach-bao-mat');
    expect(TERMS_PATH).toBe('/dieu-khoan-su-dung');
    expect(TERMS_WALLET_HASH).toBe('vi');
    expect(TERMS_WALLET_PATH).toBe('/dieu-khoan-su-dung#vi');
  });
});

import { ARTICLE_LIST_PATH } from '../features/article';
import {
  BOOKING_PATH,
  DOCTOR_TEAM_PATH,
  type PublicNavConfig,
} from '../features/search';
import {
  ABOUT_PATH,
  FAQ_PATH,
  PRIVACY_PATH,
  TERMS_PATH,
} from '../shared/routes/info-paths';

// Menu của khung công khai (PLAN search 5.7, Q19c), thứ tự theo Figma `257:6` và `257:1008`.
// Mục không có `to` là nút vô hiệu "Chưa được triển khai": module có trang mới chỉ thêm `to` ở đây, không sửa features/search/.
export const PUBLIC_NAV: PublicNavConfig = {
  navItems: [
    { label: 'Trang chủ', to: '/', end: true },
    { label: 'Dịch vụ khám', to: BOOKING_PATH, hasMenu: true },
    { label: 'Chuyên khoa', to: '/chuyen-khoa' },
    { label: 'Bác sĩ', to: DOCTOR_TEAM_PATH },
    { label: 'Cẩm nang', to: ARTICLE_LIST_PATH },
    // Không có trang liên hệ riêng: thông tin liên hệ là của từng chi nhánh
    { label: 'Liên hệ', to: '/chi-nhanh' },
  ],
  // Q19d: mở luồng chọn nhóm dịch vụ (TCBS b1) khi có trang
  bookingItem: { label: 'Đặt lịch khám', to: BOOKING_PATH },
  allBranchesTo: '/chi-nhanh',
  footerLinks: [
    { label: 'Trang chủ', to: '/', end: true },
    { label: 'Chuyên khoa', to: '/chuyen-khoa' },
    { label: 'Chi nhánh', to: '/chi-nhanh' },
    { label: 'Đội ngũ bác sĩ', to: DOCTOR_TEAM_PATH },
    { label: 'Cẩm nang sức khỏe', to: ARTICLE_LIST_PATH },
    { label: 'Về chúng tôi', to: ABOUT_PATH },
    { label: 'Câu hỏi thường gặp', to: FAQ_PATH },
  ],
  legalLinks: [
    { label: 'Chính sách bảo mật', to: PRIVACY_PATH },
    { label: 'Điều khoản sử dụng', to: TERMS_PATH },
  ],
};

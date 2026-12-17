import { strip } from './testing/static-scan';

// Đóng Epic booking (16/12/2026) — BB-05 (PLAN booking 7.x "Bảo mật", Q38): quét TĨNH toàn bộ mã web (không gồm test và `testing/`): không file nào chạm kho trình duyệt
// (`localStorage`, `sessionStorage`, `indexedDB`, cookie, Cache API) TRỪ hai chỗ đã duyệt có chủ ý:
//  - `payment/return/booking-return.ts`: bản nháp Bước 5 (có lý do khám) giữ ở `sessionStorage` tối đa 30 phút khi nạp ví qua VNPay rồi XOÁ ngay khi khôi phục (Đại duyệt 14/12/2026; chú thích đầu
//    `booking/wizard/booking-draft-context.ts`). Đây là ĐẢO MỘT PHẦN của BB-05; phần chạy thật "Bước 5 không chạm kho nếu không bấm nạp" là XNS-08, QLN-57.
//  - `shared/branch-selection/selected-branch-store.ts`: chỉ id chi nhánh đang chọn ở `localStorage` (dữ liệu công khai, không phải lịch hẹn hay dữ liệu cá nhân).
// File mới nào khác chạm kho trình duyệt làm ca này đỏ: người thêm phải được người phụ trách booking duyệt và thêm vào danh sách dưới đây kèm lý do.
const SOURCES = import.meta.glob(
  [
    '../../**/*.{ts,tsx}',
    '!../../**/*.test.{ts,tsx}',
    '!../../**/testing/**',
    '!../../**/*.d.ts',
  ],
  { query: '?raw', import: 'default', eager: true },
) as Record<string, string>;

const STORAGE =
  /\b(localStorage|sessionStorage|indexedDB)\b|document\.cookie|caches\./;
const ALLOWED = [
  '../payment/return/booking-return.ts',
  '../../shared/branch-selection/selected-branch-store.ts',
];

describe('BB-05 không kho trình duyệt nào chứa dữ liệu lịch hẹn hay lý do khám', () => {
  it('quét được phần lớn mã web (bộ quét không rỗng: đọc cả trang đặt lịch và trang lịch hẹn)', () => {
    const files = Object.keys(SOURCES);
    expect(files.length).toBeGreaterThan(200);
    expect(files).toContain('./wizard/booking-draft-context.ts');
  });

  it('chỉ hai file đã duyệt chạm kho trình duyệt; mọi file khác (kể cả toàn bộ features/booking) thì không', () => {
    const touching = Object.entries(SOURCES)
      .filter(([, source]) => STORAGE.test(strip(source)))
      .map(([file]) => file)
      .sort();
    expect(touching).toStrictEqual([...ALLOWED].sort());
  });

  it('ngoại lệ của payment chỉ dùng sessionStorage (mất khi đóng tab), không localStorage, indexedDB hay cookie', () => {
    const code = strip(SOURCES[ALLOWED[0]!]!);
    expect(code).toMatch(/\bsessionStorage\b/);
    expect(code).not.toMatch(/\blocalStorage\b|\bindexedDB\b|document\.cookie/);
    // Có đường xoá khoá sau khi dùng
    expect(code).toMatch(/sessionStorage\.removeItem\(/);
  });
});

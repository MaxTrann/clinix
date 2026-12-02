import { screen } from '@testing-library/react';
import {
  launcher,
  navigate,
  openWidget,
  renderWidget,
  resetWidgetTest,
} from '../testing/render-widget';

// booking, A-04 (Đại chốt 01/12/2026): nút "Trợ lý AI" ẩn dưới 640 px ở Bước 4, 5, Thanh toán, 6 của đặt lịch. Mã ca NUT-nn là [đề xuất].
// Vitest chạy `css: false`: ở đây khoá LỚP `max-sm:hidden`; ẩn thật (639 px ẩn, 640 px hiện) đo bằng Chromium.
afterEach(resetWidgetTest);

const LATE_STEPS = [
  '/dat-lich/thong-tin?khungGioId=5',
  '/dat-lich/xac-nhan?khungGioId=5',
  '/dat-lich/thanh-toan/CP1',
  '/dat-lich/hoan-tat/CP1',
];
const OTHER_PAGES = [
  '/',
  '/dat-lich',
  '/dat-lich/nhom/1',
  '/dat-lich/nhom/1/dich-vu/2',
  '/benh-nhan/lich-hen-cua-toi',
];

describe('Trợ lý AI — ẩn trên điện thoại từ Bước 4 của đặt lịch', () => {
  it('NUT-06 khách và Bệnh nhân: Bước 4, 5, Thanh toán, 6 mang lớp ẩn màn hẹp; Bước 1 đến 3, trang thường, cổng Bệnh nhân thì không', () => {
    for (const role of ['guest', 'BenhNhan'] as const) {
      for (const path of LATE_STEPS) {
        renderWidget({ role, path });
        expect(launcher(), `${role} ${path}`).toHaveClass('max-sm:hidden');
        resetWidgetTest();
      }
      for (const path of OTHER_PAGES) {
        renderWidget({ role, path });
        expect(launcher(), `${role} ${path}`).not.toHaveClass('max-sm:hidden');
        resetWidgetTest();
      }
    }
  });

  it('NUT-06 màn hẹp: đang mở khung ở Bước 3 rồi vào Bước 4 ⇒ khung đóng (hành vi có sẵn) và nút mang lớp ẩn', async () => {
    const { router } = renderWidget({
      role: 'BenhNhan',
      path: '/dat-lich/nhom/1/dich-vu/2',
      width: 390,
    });
    openWidget();
    expect(screen.getByRole('dialog', { name: 'Trợ lý AI' })).toHaveAttribute(
      'aria-modal',
      'true',
    );
    await navigate(router, '/dat-lich/thong-tin?khungGioId=5');
    expect(screen.queryByRole('dialog', { name: 'Trợ lý AI' })).toBeNull();
    expect(launcher()).toHaveClass('max-sm:hidden');
  });

  it('NUT-06 màn rộng: khung đang mở theo sang Bước 4 và vẫn mở (Từ 640 px giữ nút và khung)', async () => {
    const { router } = renderWidget({
      role: 'BenhNhan',
      path: '/dat-lich/nhom/1/dich-vu/2',
    });
    openWidget();
    await navigate(router, '/dat-lich/thong-tin?khungGioId=5');
    expect(
      screen.getByRole('dialog', { name: 'Trợ lý AI' }),
    ).toBeInTheDocument();
    expect(launcher()).toHaveClass('max-sm:hidden');
  });
});

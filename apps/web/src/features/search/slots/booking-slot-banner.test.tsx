import { render, screen } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { createAppRoutes } from '../../../router/routes';
import { resetSelectedBranchForTest } from '../../../shared/branch-selection';
import { createFakeAuthApi } from '../../../test/fake-auth-api';
import { resetAuthForTest } from '../../auth/auth-session';
import { setAuthState } from '../../auth/auth-store';
import { BookingSlotBanner } from './booking-slot-banner';

// B3-01 (Đại chốt 01/12/2026): dịch vụ cọc 0đ có câu báo riêng ở Bước 3. Mã UI35-10 là [đề xuất] (TRACKING booking). Hai câu viết thẳng ở đây, đúng nguyên văn đã chốt.
const WITH_DEPOSIT =
  'Chọn giờ chỉ ghi nhận lựa chọn của bạn. Khung giờ chỉ được giữ khi bạn bắt đầu thanh toán cọc ở bước cuối.';
const NO_DEPOSIT =
  'Dịch vụ này không cần cọc. Chọn giờ chỉ ghi nhận lựa chọn của bạn; lịch được xác nhận ngay khi bạn bấm "Xác nhận đặt lịch" ở bước cuối.';
const HEADING = 'Chọn bác sĩ và khung giờ';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

let services: () => Response | Promise<Response>;

// Dịch vụ để JSON thô (không gắn kiểu): thêm trường ở API dịch vụ không làm test này lỗi kiểu
const service = (mucDatCoc: string) => () =>
  json({
    items: [
      {
        dichVuKhamId: '20',
        ten: 'Tim mạch',
        nhomDichVu: { id: '5', ten: 'Khám theo chuyên khoa' },
        thoiLuong: 30,
        giaMacDinh: '300000.00',
        mucDatCoc,
        soBacSi: 0,
      },
    ],
  });

function renderStep3() {
  const router = createMemoryRouter(createAppRoutes(), {
    initialEntries: ['/dat-lich/nhom/5/dich-vu/20'],
  });
  render(<RouterProvider router={router} />);
}

beforeEach(() => {
  resetAuthForTest();
  resetSelectedBranchForTest();
  window.localStorage.clear();
  const auth = createFakeAuthApi();
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const { pathname } = new URL(String(input), 'http://localhost');
      if (!pathname.includes('/public/')) return auth.fetch(input, init);
      if (pathname.endsWith('/public/services')) return services();
      if (pathname.endsWith('/public/doctors'))
        return json({ items: [], total: 0, page: 1, pageSize: 20 });
      return json({}, 500);
    }),
  );
  setAuthState({ status: 'unauthenticated' });
});

afterEach(() => {
  resetAuthForTest();
  resetSelectedBranchForTest();
  vi.unstubAllGlobals();
});

describe('câu báo ở đầu Bước 3', () => {
  it('UI35-10 cọc "0.00" ⇒ đúng nguyên văn câu không cọc; có cọc ⇒ giữ câu cũ', () => {
    const { rerender } = render(<BookingSlotBanner mucDatCoc="0.00" />);
    expect(screen.getByText(NO_DEPOSIT)).toBeInTheDocument();
    expect(screen.queryByText(WITH_DEPOSIT)).toBeNull();

    rerender(<BookingSlotBanner mucDatCoc="100000.00" />);
    expect(screen.getByText(WITH_DEPOSIT)).toBeInTheDocument();
    expect(screen.queryByText(NO_DEPOSIT)).toBeNull();
  });

  it('UI35-10 trang Bước 3 lấy mức cọc của đúng dịch vụ: dịch vụ không cọc hiện câu không cọc', async () => {
    services = service('0.00');
    renderStep3();
    expect(await screen.findByText(NO_DEPOSIT)).toBeInTheDocument();
    expect(screen.queryByText(WITH_DEPOSIT)).toBeNull();
  });

  it('UI35-10 chưa tải xong danh sách dịch vụ ⇒ chưa có câu nào (không nháy câu sai)', async () => {
    services = () => new Promise<Response>(() => undefined);
    renderStep3();
    expect(
      await screen.findByRole('heading', { level: 1, name: HEADING }),
    ).toBeInTheDocument();
    expect(screen.queryByText(WITH_DEPOSIT)).toBeNull();
    expect(screen.queryByText(NO_DEPOSIT)).toBeNull();
  });

  it('UI35-10 tải dịch vụ lỗi ⇒ hộp lỗi có "Thử lại", không câu báo', async () => {
    services = () => json({}, 500);
    renderStep3();
    expect(
      await screen.findByRole('button', { name: 'Thử lại' }),
    ).toBeInTheDocument();
    expect(screen.queryByText(WITH_DEPOSIT)).toBeNull();
    expect(screen.queryByText(NO_DEPOSIT)).toBeNull();
  });
});

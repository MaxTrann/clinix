import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { createMemoryRouter, type RouteObject } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import {
  ROLE_HOME_PATHS,
  ROLE_LABELS,
  type AuthUser,
  type VaiTro,
} from '../features/auth';
import { resetAuthForTest } from '../features/auth/auth-session';
import { setAuthState } from '../features/auth/auth-store';
import { DOCTOR_PATHS } from '../features/doctor';
import { withEmptyLeaveHistory } from '../features/doctor/testing/fetch-routing';
import { apiError, createFakeAuthApi } from '../test/fake-auth-api';
import { fakeMatchMedia } from '../test/fake-match-media';
import { createAppRoutes } from './routes';

// doctor F1: khung Bác sĩ ghép vào router thật (WK-01…WK-07, PLAN doctor mục 7).
const DOCTOR_MENU = [
  'Tổng quan',
  'Lịch hẹn',
  'Lịch làm việc',
  'Tin nhắn',
  'Thông báo',
  'Thông tin cá nhân',
];

let api: ReturnType<typeof createFakeAuthApi>;

function signedInAs(vaiTro: VaiTro) {
  const user: AuthUser = {
    vaiTro,
    hoTen: `Họ tên ${vaiTro}`,
    taiKhoanId: '101',
    daXacMinhEmail: true,
  };
  setAuthState({ status: 'authenticated', user });
}

function renderAt(path: string, routes: RouteObject[] = createAppRoutes()) {
  const router = createMemoryRouter(routes, {
    initialEntries: ['/', path],
    initialIndex: 1,
  });
  render(<RouterProvider router={router} />);
  return router;
}

const shell = () =>
  screen.findByRole('complementary', { name: 'Điều hướng Bác sĩ' });
// Bỏ nút Đăng xuất ở thanh bên (nhóm chốt 14/12/2026): khung chỉ còn MỘT nút, ở thanh trên.
// `logoutButton` dùng `getByRole` nên tự đỏ nếu quay lại hai nút; `logoutButtons` để đếm
const logoutButton = () => screen.getByRole('button', { name: 'Đăng xuất' });
const logoutButtons = () =>
  screen.queryAllByRole('button', { name: 'Đăng xuất' });
const menuLabels = (container: HTMLElement) =>
  within(within(container).getByRole('navigation', { name: 'Menu chính' }))
    .getAllByRole('listitem')
    .map((item) => item.textContent?.replace(' (chưa được triển khai)', ''));

beforeEach(() => {
  resetAuthForTest();
  api = createFakeAuthApi();
  // Trang Lịch làm việc gọi GET /api/doctor/schedule: trả tuần trống để trang tải xong, mọi đường dẫn khác chuyển cho fake auth.
  // dashboard F4: trang Tổng quan (`/bac-si-portal`) gọi thêm GET /api/doctor/appointments: trả hôm nay trống, đủ sáu khoá đếm
  vi.stubGlobal(
    'fetch',
    vi.fn(
      withEmptyLeaveHistory((input: RequestInfo | URL, init?: RequestInit) =>
        String(input).startsWith('/api/doctor/appointments')
          ? Promise.resolve(
              new Response(
                JSON.stringify({
                  items: [],
                  total: 0,
                  page: 1,
                  pageSize: 100,
                  demTheoTrangThai: {
                    ChoThanhToan: 0,
                    DaXacNhan: 0,
                    DaTiepDon: 0,
                    HoanThanh: 0,
                    DaHuy: 0,
                    VangMat: 0,
                  },
                }),
                { headers: { 'Content-Type': 'application/json' } },
              ),
            )
          : String(input).startsWith('/api/doctor/schedule')
            ? Promise.resolve(
                new Response(
                  JSON.stringify({
                    tuNgay: '',
                    denNgay: '',
                    ca: [],
                    chiNhanhLoc: [],
                  }),
                  { headers: { 'Content-Type': 'application/json' } },
                ),
              )
            : api.fetch(input, init),
      ),
    ),
  );
  Object.defineProperty(navigator, 'locks', {
    configurable: true,
    value: undefined,
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('khung Bác sĩ', () => {
  // Đổi ở dashboard F4 (DNV-02): `/bac-si-portal` là trang Tổng quan, không còn chuyển hướng tới Lịch làm việc; "Tổng quan" là liên kết đang chọn
  it('WK-01 WK-03 DNV-02 BS vào /bac-si-portal: ở lại trang Tổng quan (không replace), menu đúng thứ tự Figma, họ tên + "Bác sĩ", không có "Về trang chủ"', async () => {
    signedInAs('BacSi');
    const router = renderAt(ROLE_HOME_PATHS.BacSi);

    expect(
      await screen.findByRole('heading', { level: 1, name: /^Xin chào, / }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(ROLE_HOME_PATHS.BacSi);
    expect(router.state.historyAction).toBe('POP');

    const aside = await shell();
    expect(within(aside).getByText('Họ tên BacSi')).toBeInTheDocument();
    expect(within(aside).getByText(ROLE_LABELS.BacSi)).toBeInTheDocument();
    expect(menuLabels(aside)).toEqual(DOCTOR_MENU);
    const overview = within(aside).getByRole('link', { name: 'Tổng quan' });
    expect(overview).toHaveAttribute('aria-current', 'page');
    expect(overview).toHaveAttribute('href', ROLE_HOME_PATHS.BacSi);
    const link = within(aside).getByRole('link', { name: 'Lịch làm việc' });
    expect(link).not.toHaveAttribute('aria-current');
    expect(link).toHaveAttribute('href', DOCTOR_PATHS.schedule);
    expect(
      within(aside).queryByRole('link', { name: 'Về trang chủ' }),
    ).toBeNull();
    // Một nút Đăng xuất, ở thanh trên; Figma `466:2` không có mục đáy nên thanh bên kết thúc ở menu chính (không dải đáy rỗng)
    expect(logoutButtons()).toHaveLength(1);
    expect(screen.getByRole('banner')).toContainElement(logoutButton());
    expect(
      within(aside).queryByRole('button', { name: 'Đăng xuất' }),
    ).toBeNull();
    expect(aside.lastElementChild).toBe(
      within(aside).getByRole('navigation', { name: 'Menu chính' }),
    );
  });

  // booking F11 (Đại duyệt 14/11/2026): mục "Lịch hẹn" nay có `to` nên là liên kết; còn bốn mục chưa có trang vẫn là nút vô hiệu
  // notification F1: "Thông báo" nay có `to` nên là liên kết thứ ba; ba mục còn lại vẫn vô hiệu
  // chat F1 (27/11/2026): "Tin nhắn" nay có `to` nên là liên kết thứ tư; hai mục còn lại ("Tổng quan", "Thông tin cá nhân") vẫn vô hiệu (tên ca giữ nguyên để truy vết)
  it('WK-02 mục chưa có trang là nút vô hiệu (chỉ "Lịch hẹn", "Lịch làm việc" và "Thông báo" là liên kết)', async () => {
    signedInAs('BacSi');
    renderAt(DOCTOR_PATHS.schedule);
    const aside = await shell();
    const menu = within(aside).getByRole('navigation', { name: 'Menu chính' });
    // dashboard F4 (29/11/2026): "Tổng quan" có trang ⇒ năm liên kết, một nút vô hiệu ("Thông tin cá nhân")
    // ảnh đại diện PR2b (03/12/2026): "Thông tin cá nhân" có trang ⇒ sáu liên kết, không còn nút vô hiệu
    expect(within(menu).getAllByRole('link')).toHaveLength(6);
    expect(within(menu).queryAllByRole('button')).toHaveLength(0);
  });

  it.each(['BenhNhan', 'LeTan', 'QuanTriVien'] as const)(
    'WK-04 %s mở /bac-si-portal: 404, không thấy khung Bác sĩ',
    async (vaiTro) => {
      signedInAs(vaiTro);
      renderAt(ROLE_HOME_PATHS.BacSi);
      expect(
        await screen.findByRole('heading', { name: 'Không tìm thấy trang' }),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole('complementary', { name: 'Điều hướng Bác sĩ' }),
      ).toBeNull();
      expect(screen.queryByRole('button', { name: 'Đăng xuất' })).toBeNull();
    },
  );

  it('WK-04b khách mở /bac-si-portal/lich-lam-viec: về /dang-nhap, không lộ khung', async () => {
    setAuthState({ status: 'unauthenticated', user: null });
    const router = renderAt(DOCTOR_PATHS.schedule);
    await waitFor(() =>
      expect(router.state.location.pathname).toBe('/dang-nhap'),
    );
    expect(screen.queryByRole('complementary')).toBeNull();
  });

  it('WK-05 /auth/logout 500: câu lỗi + "Thử lại", vẫn ở khung; Thử lại gửi request thứ hai và về đăng nhập', async () => {
    signedInAs('BacSi');
    api.failNext('/auth/logout', () => apiError(500, 'LOI_HE_THONG'));
    const router = renderAt(DOCTOR_PATHS.schedule);
    await shell();

    // Trang Lịch làm việc có thêm một `banner` của riêng nó: lấy thanh trên của khung qua nút Đăng xuất
    const topbar = logoutButton().closest('header') as HTMLElement;
    fireEvent.click(logoutButton());
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Không đăng xuất được, vui lòng thử lại');
    // Dải lỗi dưới thanh trên (cột nội dung), không ở thanh bên
    expect(topbar.parentElement).toContainElement(alert);
    expect(await shell()).not.toContainElement(alert);
    expect(router.state.location.pathname).toBe(DOCTOR_PATHS.schedule);

    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    await waitFor(() =>
      expect(router.state.location.pathname).toBe('/dang-nhap'),
    );
    expect(api.logoutCalls).toBe(2);
  });

  it('WK-06 390px: không có thanh bên, "Mở menu" mở ngăn kéo "Điều hướng Bác sĩ" đủ 6 mục', async () => {
    fakeMatchMedia(390);
    signedInAs('BacSi');
    renderAt(DOCTOR_PATHS.schedule);
    await screen.findByRole('heading', { name: 'Lịch làm việc' });
    expect(screen.queryByRole('complementary')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Mở menu' }));
    const dialog = await screen.findByRole('dialog', {
      name: 'Điều hướng Bác sĩ',
    });
    expect(menuLabels(dialog)).toEqual(DOCTOR_MENU);

    fireEvent.click(
      within(dialog).getByRole('link', { name: 'Lịch làm việc' }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('WK-07 trang con ném lỗi: khung và nút Đăng xuất còn, lỗi trong vùng nội dung, không lộ chi tiết', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    signedInAs('BacSi');
    function Broken(): never {
      throw new Error('chi tiết nội bộ');
    }
    const routes = createAppRoutes();
    // Gắn trang hỏng vào đúng chỗ module khác cắm trang Bác sĩ (mảng con của route bọc lỗi, cạnh DOCTOR_ROUTES)
    const doctorRoute = routes[0].children
      ?.flatMap((route) => route.children ?? [])
      .find((route) => route.path === ROLE_HOME_PATHS.BacSi);
    const pages = doctorRoute?.children?.[0].children;
    pages?.push({ path: 'hong', element: <Broken /> });
    onTestFinished(() => void pages?.pop());
    renderAt(`${ROLE_HOME_PATHS.BacSi}/hong`, routes);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Đã có lỗi xảy ra');
    expect(screen.queryByText(/chi tiết nội bộ/)).toBeNull();
    const aside = await shell();
    expect(screen.getByRole('main')).toContainElement(alert);
    expect(aside).not.toContainElement(alert);
    expect(logoutButtons()).toHaveLength(1);
  });
});

import { act, fireEvent, render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { fakeMatchMedia } from '../../../test/fake-match-media';
import { BranchPicker } from './branch-picker';
import { PublicShell } from './public-shell';

afterEach(() => vi.unstubAllGlobals());

function setup(width = 390, loggedIn = false, notificationBell?: ReactNode) {
  const media = fakeMatchMedia(width);
  const select = vi.fn();
  const logout = vi.fn();
  const router = createMemoryRouter([
    {
      path: '*',
      element: (
        <PublicShell
          navItems={[
            { label: 'Trang chủ', to: '/', end: true },
            { label: 'Bác sĩ', to: '/bac-si' },
            { label: 'Dịch vụ', hasMenu: true, to: '/dich-vu-kham' },
            { label: 'Liên hệ' },
          ]}
          serviceGroups={[
            { id: '1', label: 'Khám tổng quát', to: '/dich-vu-kham/1' },
          ]}
          bookingItem={{ label: 'Đặt lịch khám', to: '/dich-vu-kham' }}
          loginPath="/dang-nhap"
          notificationBell={notificationBell}
          user={
            loggedIn
              ? {
                  name: 'Người mẫu',
                  homePath: '/benh-nhan',
                  logout: {
                    onLogout: logout,
                    pending: false,
                    failed: false,
                    failedMessage: 'Thử lại',
                  },
                }
              : null
          }
          branchPicker={
            <BranchPicker
              branches={[]}
              loaded
              selectedId={null}
              locating={false}
              notice={null}
              canLocate
              onSelect={select}
              onLocate={vi.fn()}
              allBranchesTo="/chi-nhanh"
            />
          }
        >
          <main>
            <button>Nội dung trang</button>
          </main>
          <footer>Chân trang</footer>
        </PublicShell>
      ),
    },
  ]);
  const view = render(<RouterProvider router={router} />);
  const open = () => {
    fireEvent.click(screen.getByRole('button', { name: 'Mở menu' }));
    return screen.getByRole('dialog');
  };
  return { media, router, open, select, logout, ...view };
}

it('KC-08: 1280px có điều hướng đầy đủ; 1279px thu thành nút menu (ngưỡng nâng từ 1024, search F14 M5)', () => {
  const { media } = setup(1280);
  expect(screen.getByRole('navigation')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Mở menu' })).toBeNull();
  act(() => media.resize(1279));
  expect(screen.queryByRole('navigation')).toBeNull();
  expect(screen.getByRole('button', { name: 'Mở menu' })).toHaveAttribute(
    'aria-expanded',
    'false',
  );
});

it('UIS-18 ở 1279 px đầu trang có "Đặt lịch" cạnh "Mở menu" (khách và đã đăng nhập), ngăn kéo vẫn giữ "Đặt lịch khám"; 1280 px thì không', () => {
  for (const loggedIn of [false, true]) {
    const { media, open, unmount } = setup(1279, loggedIn);
    const header = screen.getByRole('banner');
    expect(
      within(header).getByRole('link', { name: 'Đặt lịch' }),
    ).toHaveAttribute('href', '/dich-vu-kham');

    const dialog = open();
    expect(
      within(dialog).getByRole('link', { name: 'Đặt lịch khám' }),
    ).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Đóng menu' }));

    act(() => media.resize(1280));
    expect(screen.queryByRole('link', { name: 'Đặt lịch' })).toBeNull();
    expect(
      screen.getByRole('link', { name: 'Đặt lịch khám' }),
    ).toBeInTheDocument();
    unmount();
  }
});

it('PNB-01 chuông thông báo (Q10 đổi 15/12/2026): 1280 px ở thanh trên ngoài điều hướng; 1279 px cạnh "Mở menu", KHÔNG có trong ngăn kéo; không truyền thì không có', () => {
  const bell = <button type="button">Chuông mẫu</button>;
  const { media, open, unmount } = setup(1280, true, bell);
  const header = screen.getByRole('banner');
  const chuong = within(header).getByRole('button', { name: 'Chuông mẫu' });
  expect(within(header).getByRole('navigation')).not.toContainElement(chuong);

  act(() => media.resize(1279));
  const dialog = open();
  expect(
    within(screen.getByRole('banner')).getByRole('button', {
      name: 'Chuông mẫu',
    }),
  ).toBeInTheDocument();
  expect(
    within(dialog).queryByRole('button', { name: 'Chuông mẫu' }),
  ).toBeNull();
  unmount();

  setup(1280, true);
  expect(screen.queryByRole('button', { name: 'Chuông mẫu' })).toBeNull();
});

it('KC-08/UIS-02: cửa sổ 1036 px (đo thật, header cần ≥ 1150 px) và 1024 px dùng nút menu, không dựng điều hướng', () => {
  for (const width of [1024, 1036]) {
    const { unmount } = setup(width, true);
    expect(screen.queryByRole('navigation')).toBeNull();
    expect(screen.getByRole('button', { name: 'Mở menu' })).toBeInTheDocument();
    unmount();
  }
});

it('KC-08/KC-09: focus đầu, bẫy Tab hai chiều, nền inert, Esc trả focus và nhả cuộn', () => {
  const { open } = setup();
  document.body.style.overflow = 'auto';
  const trigger = screen.getByRole('button', { name: 'Mở menu' });
  const dialog = open();
  const close = within(dialog).getByRole('button', { name: 'Đóng menu' });
  const last = within(dialog).getByRole('link', { name: 'Đăng nhập' });
  expect(close).toHaveFocus();
  expect(screen.getByRole('main').closest('[inert]')).not.toBeNull();
  expect(screen.getByRole('banner').closest('[inert]')).not.toBeNull();
  expect(document.body.style.overflow).toBe('hidden');
  fireEvent.keyDown(close, { key: 'Tab', shiftKey: true });
  expect(last).toHaveFocus();
  fireEvent.keyDown(last, { key: 'Tab' });
  expect(close).toHaveFocus();
  fireEvent.keyDown(close, { key: 'Escape' });
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(trigger).toHaveFocus();
  expect(document.body.style.overflow).toBe('auto');
  document.body.style.overflow = '';
});

it('KC-08: chọn chi nhánh giữ ngăn kéo, chọn liên kết chi nhánh đóng', async () => {
  const { open, select, router } = setup();
  const dialog = open();
  fireEvent.click(
    within(dialog).getByRole('button', { name: /Chi nhánh đang chọn/ }),
  );
  fireEvent.click(within(dialog).getByRole('button', { name: 'Toàn quốc' }));
  expect(select).toHaveBeenCalledWith(null);
  expect(dialog).toBeInTheDocument();
  fireEvent.click(
    within(dialog).getByRole('button', { name: /Chi nhánh đang chọn/ }),
  );
  await act(async () =>
    fireEvent.click(
      within(dialog).getByRole('link', { name: 'Xem tất cả chi nhánh' }),
    ),
  );
  expect(router.state.location.pathname).toBe('/chi-nhanh');
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('KC-01/KC-08: chọn lại trang hiện tại đóng; mục vô hiệu giữ nguyên; nhóm dịch vụ điều hướng và đóng', async () => {
  const { open, router } = setup();
  let dialog = open();
  expect(
    within(dialog).getByRole('button', { name: /Liên hệ/ }),
  ).toBeDisabled();
  expect(
    within(dialog).getByRole('link', { name: 'Trang chủ' }),
  ).toHaveAttribute('aria-current', 'page');
  await act(async () =>
    fireEvent.click(within(dialog).getByRole('link', { name: 'Trang chủ' })),
  );
  expect(screen.queryByRole('dialog')).toBeNull();
  dialog = open();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Dịch vụ' }));
  await act(async () =>
    fireEvent.click(
      within(dialog).getByRole('link', { name: 'Khám tổng quát' }),
    ),
  );
  expect(router.state.location.pathname).toBe('/dich-vu-kham/1');
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('KC-08: đổi route, mở rộng rồi thu hẹp và unmount đều nhả modal, không tự mở lại', async () => {
  const { open, media, router, unmount } = setup();
  open();
  await act(async () => router.navigate('/bac-si'));
  expect(screen.queryByRole('dialog')).toBeNull();
  open();
  act(() => media.resize(1280));
  expect(document.body.style.overflow).toBe('');
  act(() => media.resize(320));
  expect(screen.queryByRole('dialog')).toBeNull();
  open();
  unmount();
  expect(document.body.style.overflow).toBe('');
});

it('KC-02/KC-08: menu tài khoản trong ngăn kéo dùng callback đăng xuất chung', () => {
  const { open, logout } = setup(390, true);
  const dialog = open();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Người mẫu' }));
  expect(
    within(dialog).getByRole('link', { name: 'Trang của tôi' }),
  ).toHaveAttribute('href', '/benh-nhan');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Đăng xuất' }));
  expect(logout).toHaveBeenCalledTimes(1);
});

import type { ReactNode } from 'react';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { createMemoryRouter, type RouteObject } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { resetAuthStore, setAuthState } from '../features/auth/auth-store';
import type { VaiTro } from '../features/auth/roles';
import { AdminSidebar } from '../features/admin/components/admin-sidebar';
import { DoctorLayout } from '../features/doctor/shell/doctor-layout';
import { PatientLayout } from '../features/patient/shell/patient-layout';
import { ReceptionLayout } from '../features/patient/shell/reception-layout';
import { ForbiddenCard, NotFoundCard } from '../shared/ui/error-page-card';
import { ServerErrorCard } from '../shared/ui/server-error-card';
import { fakeMatchMedia } from '../test/fake-match-media';
import { createAppRoutes } from './routes';

// RHN-01…06 [đề xuất]: bắt lỗi nhân sự bị đưa ra Trang chủ từ logo, màn lỗi hoặc URL trực tiếp.
const STAFF = [
  ['QuanTriVien', '/admin'],
  ['BacSi', '/bac-si-portal'],
  ['LeTan', '/le-tan'],
] as const;
const TARGETS = ['/', '/admin', '/bac-si-portal', '/le-tan'];

function signIn(vaiTro?: VaiTro) {
  setAuthState({
    status: vaiTro ? 'authenticated' : 'unauthenticated',
    user: vaiTro
      ? {
          taiKhoanId: '1',
          vaiTro,
          hoTen: 'Người kiểm thử',
          daXacMinhEmail: true,
        }
      : null,
  });
}

function mount(element: ReactNode, entries = ['/probe']) {
  const router = createMemoryRouter(
    [
      {
        path: '/probe',
        element,
        children: [{ index: true, element: <p>Trang đang xem</p> }],
      },
      ...TARGETS.map((path) => ({ path, element: <p>Đích {path}</p> })),
      { path: '/before', element: <p>Trang trước</p> },
    ],
    { initialEntries: entries },
  );
  render(<RouterProvider router={router} />);
  return router;
}

beforeEach(() => {
  resetAuthStore();
  fakeMatchMedia(1280);
  // Trang chủ thật gọi API công khai; lỗi có kiểm soát để không nối mạng hay cần dữ liệu DB.
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response('{}', { status: 500 })),
  );
});
afterEach(() => {
  cleanup();
  resetAuthStore();
  vi.unstubAllGlobals();
});

function rootEntry() {
  const publicRoutes = createAppRoutes()[0].children![0].children!;
  return publicRoutes.find((route) => route.index)!.element;
}

function mountHome() {
  const router = createMemoryRouter(
    [
      { path: '/', element: rootEntry() },
      ...STAFF.map(([, path]) => ({ path, element: <p>Tổng quan {path}</p> })),
      { path: '/before', element: <p>Trang trước</p> },
    ],
    { initialEntries: ['/before', '/?from=test#top'] },
  );
  render(<RouterProvider router={router} />);
  return router;
}

it.each(STAFF)(
  'RHN-01 [đề xuất] %s mở / về %s bằng replace',
  async (role, path) => {
    signIn(role);
    const router = mountHome();
    await screen.findByText(`Tổng quan ${path}`);
    expect(router.state.location.pathname).toBe(path);
    expect(
      screen.queryByRole('heading', {
        name: 'Đặt lịch khám đúng bác sĩ, đúng giờ',
      }),
    ).toBeNull();
    await act(() => router.navigate(-1));
    expect(await screen.findByText('Trang trước')).toBeInTheDocument();
  },
);

it('RHN-02 [đề xuất] chờ khôi phục phiên ở /, rồi chuyển nhân sự về portal', async () => {
  const router = mountHome();
  expect(
    screen.queryByRole('heading', {
      name: 'Đặt lịch khám đúng bác sĩ, đúng giờ',
    }),
  ).toBeNull();
  expect(screen.getByRole('status')).toHaveTextContent('Đang tải');
  act(() => signIn('BacSi'));
  await waitFor(() =>
    expect(router.state.location.pathname).toBe('/bac-si-portal'),
  );
});

it.each([undefined, 'BenhNhan'] as const)(
  'RHN-03 [đề xuất] %s vẫn xem được Trang chủ',
  async (role) => {
    signIn(role);
    const router = mountHome();
    expect(
      await screen.findByRole('heading', {
        name: 'Đặt lịch khám đúng bác sĩ, đúng giờ',
      }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
  },
);

const ERRORS = [
  ['403', <ForbiddenCard />],
  ['404', <NotFoundCard />],
  ['500', <ServerErrorCard error={new Error('Chi tiết nội bộ')} />],
] as const;
for (const [code, card] of ERRORS) {
  it.each(STAFF)(
    `RHN-04 [đề xuất] ${code}: %s về %s qua nút Tổng quan`,
    async (role, path) => {
      signIn(role);
      const router = mount(card);
      expect(screen.queryByRole('link', { name: 'Về trang chủ' })).toBeNull();
      expect(screen.queryByText('Chi tiết nội bộ')).toBeNull();
      fireEvent.click(screen.getByRole('link', { name: 'Về Tổng quan' }));
      await waitFor(() => expect(router.state.location.pathname).toBe(path));
    },
  );
  it.each([undefined, 'BenhNhan'] as const)(
    `RHN-04 [đề xuất] ${code}: %s vẫn có nút về Trang chủ`,
    async (role) => {
      signIn(role);
      const router = mount(card);
      fireEvent.click(screen.getByRole('link', { name: 'Về trang chủ' }));
      await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    },
  );
}

it.each([
  ['BacSi', '/bac-si-portal', <DoctorLayout items={[]} />],
  ['LeTan', '/le-tan', <ReceptionLayout items={[]} />],
  ['BenhNhan', '/', <PatientLayout items={[]} />],
] as const)(
  'RHN-05 [đề xuất] logo %s đưa về %s',
  async (role, path, layout) => {
    signIn(role);
    const router = mount(layout);
    fireEvent.click(
      screen.getByRole('link', {
        name: path === '/' ? 'CLINIX – Trang chủ' : 'CLINIX – Tổng quan',
      }),
    );
    await waitFor(() => expect(router.state.location.pathname).toBe(path));
  },
);

it.each(['ToanHeThong', 'ChiNhanh'] as const)(
  'RHN-05 [đề xuất] logo Admin %s về /admin',
  async (phamVi) => {
    signIn('QuanTriVien');
    const adminMe =
      phamVi === 'ToanHeThong'
        ? ({ phamVi } as const)
        : ({ phamVi, chiNhanh: { id: '1', ten: 'Chi nhánh mẫu' } } as const);
    const router = mount(<AdminSidebar adminMe={adminMe} />);
    fireEvent.click(screen.getByRole('link', { name: 'CLINIX – Tổng quan' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin'));
  },
);

it('RHN-06 [đề xuất] nhân sự vẫn xem được Điều khoản, Chính sách và Cẩm nang', async () => {
  signIn('LeTan');
  // Dùng nguyên nhánh route công khai để bắt việc đặt guard nhầm lên toàn bộ PublicLayout.
  const publicRoute = createAppRoutes()[0].children![0];
  const routes: RouteObject[] = [publicRoute];
  const router = createMemoryRouter(routes, {
    initialEntries: ['/dieu-khoan-su-dung'],
  });
  render(<RouterProvider router={router} />);
  expect(
    await screen.findByRole('heading', { level: 1, name: /Điều khoản/i }),
  ).toBeInTheDocument();
  expect(router.state.location.pathname).toBe('/dieu-khoan-su-dung');
  await act(() => router.navigate('/chinh-sach-bao-mat'));
  expect(
    await screen.findByRole('heading', {
      level: 1,
      name: /Chính sách bảo mật/i,
    }),
  ).toBeInTheDocument();
  expect(router.state.location.pathname).toBe('/chinh-sach-bao-mat');
  await act(() => router.navigate('/cam-nang'));
  expect(
    await screen.findByRole('heading', { level: 1, name: /Cẩm nang/i }),
  ).toBeInTheDocument();
  expect(router.state.location.pathname).toBe('/cam-nang');
});

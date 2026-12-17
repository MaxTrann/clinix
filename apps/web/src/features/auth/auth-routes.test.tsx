import { StrictMode } from 'react';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { createAppRoutes } from '../../router/routes';
import { createFakeProfileApi } from '../patient/testing/fake-profile-api';
import { apiError, createFakeAuthApi } from '../../test/fake-auth-api';
import { resetAuthForTest, restoreSession } from './auth-session';
import { getAuthState, setAuthState, type AuthUser } from './auth-store';
import { ROLE_HOME_PATHS, ROLE_LABELS, type VaiTro } from './roles';
import { findEmptyPatientOverview } from '../../test/empty-patient-overview';

// Task F1. Mã ca AU-nn là [đề xuất]; ca nào phủ test case của PLAN thì ghi kèm mã đó.
const ROLES = Object.keys(ROLE_HOME_PATHS) as VaiTro[];
// Đổi có duyệt ở patient F1, F2 và doctor F1: cả ba vai trò Bệnh nhân, Lễ tân, Bác sĩ có khung thật (không còn trang giữ chỗ)
// (ca tương ứng: router/role-routes.test.tsx PL-01, PL-09; router/doctor-shell.test.tsx WK-01)
const doctorShell = () =>
  screen.findByRole('complementary', { name: 'Điều hướng Bác sĩ' });
const patientShell = () =>
  screen.findByRole('complementary', { name: 'Điều hướng Bệnh nhân' });

function userOf(vaiTro: VaiTro): AuthUser {
  return {
    vaiTro,
    hoTen: `Họ tên ${vaiTro}`,
    taiKhoanId: '101',
    daXacMinhEmail: true,
  };
}

function signedInAs(vaiTro: VaiTro) {
  setAuthState({ status: 'authenticated', user: userOf(vaiTro) });
}

function renderAt(path: string) {
  const router = createMemoryRouter(createAppRoutes(), {
    initialEntries: [path],
  });
  render(<RouterProvider router={router} />);
  return router;
}

let api: ReturnType<typeof createFakeAuthApi>;

beforeEach(() => {
  resetAuthForTest();
  api = createFakeAuthApi();
  // Đổi có duyệt ở patient F3: trang Hồ sơ người khám (route lazy) gửi GET /api/profile sau khi vào khung Bệnh nhân. Không có hàm giả này
  // thì ca kết thúc, gỡ fetch giả, rồi yêu cầu đi ra localhost:80 thật (dòng log 401 ở AU-65).
  const profile = createFakeProfileApi(api.fetch);
  vi.stubGlobal('fetch', vi.fn(profile.fetch));
  Object.defineProperty(navigator, 'locks', {
    configurable: true,
    value: undefined,
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('đường dẫn theo mã Figma Make', () => {
  it('AU-60 bảng đường dẫn đúng quyết định của nhóm', () => {
    expect(ROLE_HOME_PATHS).toEqual({
      BenhNhan: '/benh-nhan',
      BacSi: '/bac-si-portal',
      LeTan: '/le-tan',
      QuanTriVien: '/admin',
    });
  });
});

describe('trang giữ chỗ và cổng vai trò', () => {
  it('AU-61 (DN-03) BacSi vào khung Bác sĩ, có họ tên và nút Đăng xuất (duy nhất, ở thanh trên)', async () => {
    signedInAs('BacSi');
    renderAt(ROLE_HOME_PATHS.BacSi);
    const aside = await doctorShell();
    expect(within(aside).getByText('Họ tên BacSi')).toBeInTheDocument();
    // Bỏ nút ở thanh bên (nhóm chốt 14/12/2026): nút nằm ở thanh trên
    expect(
      within(aside).queryByRole('button', { name: 'Đăng xuất' }),
    ).toBeNull();
    expect(
      within(screen.getByRole('banner')).getByRole('button', {
        name: 'Đăng xuất',
      }),
    ).toBeInTheDocument();
  });

  it.each(
    ROLES.flatMap((a) => ROLES.filter((b) => a !== b).map((b) => [a, b])),
  )(
    'AU-62 %s vào trang của %s thấy 404, không lộ nội dung',
    (vaiTro, other) => {
      signedInAs(vaiTro as VaiTro);
      renderAt(ROLE_HOME_PATHS[other as VaiTro]);
      expect(
        screen.getByRole('heading', { name: 'Không tìm thấy trang' }),
      ).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Đăng xuất' })).toBeNull();
      expect(
        screen.queryByRole('heading', { name: ROLE_LABELS[other as VaiTro] }),
      ).toBeNull();
    },
  );

  it('AU-63 checking: hiện loading, không lộ con, không nháy trang đăng nhập', () => {
    const router = renderAt('/benh-nhan');
    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Đăng xuất' })).toBeNull();
    expect(router.state.location.pathname).toBe('/benh-nhan');
  });

  it('AU-64 chưa đăng nhập: chuyển tới /dang-nhap bằng replace', async () => {
    setAuthState({ status: 'unauthenticated' });
    const router = createMemoryRouter(createAppRoutes(), {
      initialEntries: ['/', '/benh-nhan'],
      initialIndex: 1,
    });
    render(<RouterProvider router={router} />);
    await waitFor(() =>
      expect(router.state.location.pathname).toBe('/dang-nhap'),
    );
    expect(router.state.historyAction).toBe('REPLACE');
    expect(screen.queryByRole('button', { name: 'Đăng xuất' })).toBeNull();
  });

  it('AU-65 trạng thái lỗi: có Thử lại, không chuyển về đăng nhập', async () => {
    setAuthState({ status: 'error', canRetry: true });
    api.startSession();
    const router = renderAt('/benh-nhan');
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/benh-nhan');

    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    // Đổi có duyệt ở patient F1: thử lại thành công thì vào khung Bệnh nhân và trang mặc định
    // dashboard F5: trang mặc định là Tổng quan tại `/benh-nhan` (không còn chuyển tới Hồ sơ người khám); đợi hai nguồn tải xong khi fetch giả còn gắn
    await patientShell();
    await findEmptyPatientOverview();
    expect(router.state.location.pathname).toBe(ROLE_HOME_PATHS.BenhNhan);
    expect(api.refreshCalls).toBe(1);
  });

  it('AU-66 lỗi cấu hình Origin: không có nút Thử lại', () => {
    setAuthState({ status: 'error', canRetry: false });
    renderAt('/benh-nhan');
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Thử lại' })).toBeNull();
  });

  // Sửa UI trước demo, mục 6: chỗ chưa có khung thì lỗi khôi phục phiên là màn lỗi cả trang, không phải hộp nhỏ trên trang trống
  it.each([
    ['khu vai trò', '/benh-nhan', []],
    [
      'route protected',
      '/bi-mat',
      [{ path: '/bi-mat', element: <p>Nội dung bí mật</p> }],
    ],
  ])(
    'AU-65 %s lỗi khôi phục phiên: thẻ lỗi cả trang có tiêu đề, "Thử lại" và đường về Trang chủ',
    async (_name, path, protectedChildren) => {
      setAuthState({ status: 'error', canRetry: true });
      const router = createMemoryRouter(createAppRoutes(protectedChildren), {
        initialEntries: [path],
      });
      render(<RouterProvider router={router} />);
      const alert = await screen.findByRole('alert');
      expect(
        within(alert).getByRole('heading', { level: 1 }),
      ).toBeInTheDocument();
      expect(screen.getByRole('main')).toContainElement(alert);
      expect(
        screen.getByRole('button', { name: 'Thử lại' }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole('link', { name: 'Về trang chủ' }),
      ).toHaveAttribute('href', '/');
      expect(screen.queryByText('Nội dung bí mật')).toBeNull();
    },
  );

  it('AU-66 khu vai trò với lỗi cấu hình Origin: thẻ cả trang, không có "Thử lại"', () => {
    setAuthState({ status: 'error', canRetry: false });
    renderAt('/benh-nhan');
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Thử lại' })).toBeNull();
  });

  it('AU-65 bước đặt lịch đã nằm trong khung công khai: vẫn là hộp nhỏ, không thay cả trang', async () => {
    setAuthState({ status: 'error', canRetry: true });
    renderAt('/dat-lich/thong-tin');
    // Trang đặt lịch là route `lazy` (lần tải module đầu có thể hơn 1 giây) và khung được dựng lại khi tải xong, nên tìm nút rồi mới lần ra hộp
    await waitFor(
      () => {
        const alert = screen
          .getByRole('button', { name: 'Thử lại' })
          .closest<HTMLElement>('[role="alert"]');
        expect(alert).toBeInTheDocument();
        expect(within(alert!).queryByRole('heading')).toBeNull();
      },
      { timeout: 15_000 },
    );
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull();
  });

  it('AU-67 route protected của createAppRoutes cần đăng nhập', async () => {
    setAuthState({ status: 'unauthenticated' });
    const router = createMemoryRouter(
      createAppRoutes([{ path: '/bi-mat', element: <p>Nội dung bí mật</p> }]),
      { initialEntries: ['/bi-mat'] },
    );
    render(<RouterProvider router={router} />);
    await waitFor(() =>
      expect(router.state.location.pathname).toBe('/dang-nhap'),
    );
    expect(screen.queryByText('Nội dung bí mật')).toBeNull();
  });

  it('AU-68 route protected hiện khi đã đăng nhập, mọi vai trò', () => {
    signedInAs('LeTan');
    const router = createMemoryRouter(
      createAppRoutes([{ path: '/bi-mat', element: <p>Nội dung bí mật</p> }]),
      { initialEntries: ['/bi-mat'] },
    );
    render(<RouterProvider router={router} />);
    expect(screen.getByText('Nội dung bí mật')).toBeInTheDocument();
  });

  it('AU-69 (DX-09) phiên hết giữa chừng: rời trang giữ chỗ về đăng nhập, có thông báo', async () => {
    signedInAs('BenhNhan');
    const router = renderAt('/benh-nhan');
    setAuthState({ status: 'unauthenticated', user: null, sessionEnded: true });
    await waitFor(() =>
      expect(router.state.location.pathname).toBe('/dang-nhap'),
    );
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Phiên đăng nhập đã kết thúc',
    );
  });
});

// Đổi có duyệt ở patient F1: hai ca dưới chuyển từ Bệnh nhân sang Bác sĩ (vẫn là trang giữ chỗ); đăng xuất ở khung Bệnh nhân: PL-03, PL-04
describe('đăng xuất trên trang giữ chỗ', () => {
  async function signInThroughApi() {
    await restoreSession();
    signedInAs('BacSi');
  }

  it('AU-70 (DX-08) 204: về đăng nhập bằng replace, Back không hiện trang cần đăng nhập', async () => {
    await signInThroughApi();
    const confirmSpy = vi.fn();
    vi.stubGlobal('confirm', confirmSpy);
    const router = createMemoryRouter(createAppRoutes(), {
      initialEntries: ['/', '/bac-si-portal'],
      initialIndex: 1,
    });
    render(<RouterProvider router={router} />);
    await doctorShell();

    // Khung chỉ có một nút Đăng xuất, ở thanh trên (`getByRole` đỏ nếu có hai nút)
    fireEvent.click(screen.getByRole('button', { name: 'Đăng xuất' }));

    await waitFor(() =>
      expect(router.state.location.pathname).toBe('/dang-nhap'),
    );
    expect(router.state.historyAction).toBe('REPLACE');
    expect(confirmSpy).not.toHaveBeenCalled();
    await router.navigate('/bac-si-portal');
    await waitFor(() =>
      expect(router.state.location.pathname).toBe('/dang-nhap'),
    );
  });

  it('AU-71 lỗi: giữ trang, báo câu đã chốt, Thử lại gửi lại', async () => {
    await signInThroughApi();
    api.failNext('/auth/logout', () => apiError(500, 'LOI_HE_THONG'));
    // Trang Lịch làm việc (doctor F2) gọi GET /doctor/schedule: trả tuần trống để không có hộp lỗi thứ hai lẫn với lỗi đăng xuất
    api.failNext(
      '/doctor/schedule',
      () =>
        new Response(JSON.stringify({ ca: [], chiNhanhLoc: [] }), {
          headers: { 'Content-Type': 'application/json' },
        }),
    );
    // dashboard F4: trang Tổng quan (route chỉ mục) gọi GET /doctor/appointments BA lần (hôm nay, 7 ngày tới, tuần này; chỉnh theo Figma 454:2 ngày
    // 01/12/2026): trả trống, đủ sáu khoá đếm, để không có hộp lỗi thứ hai và không lời gọi nào đi qua kiểm token (ca này không có token thật)
    for (let call = 0; call < 3; call++)
      api.failNext(
        '/doctor/appointments',
        () =>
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
      );
    // Cùng lý do: nghỉ phép gọi HAI lần (số chờ duyệt, yêu cầu gần nhất) và trang Nghỉ phép (doctor F4) gọi lịch sử: trả danh sách rỗng
    for (let call = 0; call < 2; call++)
      api.failNext(
        '/doctor/leave-requests',
        () =>
          new Response(
            JSON.stringify({ items: [], total: 0, page: 1, pageSize: 5 }),
            { headers: { 'Content-Type': 'application/json' } },
          ),
      );
    const router = renderAt('/bac-si-portal');
    await doctorShell();

    fireEvent.click(screen.getByRole('button', { name: 'Đăng xuất' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Không đăng xuất được, vui lòng thử lại',
    );
    // dashboard F4: route chỉ mục của khung Bác sĩ là trang Tổng quan, không còn chuyển tới Lịch làm việc
    expect(router.state.location.pathname).toBe('/bac-si-portal');

    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    await waitFor(() =>
      expect(router.state.location.pathname).toBe('/dang-nhap'),
    );
    expect(api.logoutCalls).toBe(2);
  });
});

describe('trang công khai', () => {
  it('AU-72 Bệnh nhân đã đăng nhập: / không chuyển hướng, menu tài khoản dẫn về khu Bệnh nhân', () => {
    signedInAs('BenhNhan');
    const router = renderAt('/');
    expect(router.state.location.pathname).toBe('/');
    expect(
      screen.getByRole('heading', {
        name: 'Đặt lịch khám đúng bác sĩ, đúng giờ',
      }),
    ).toBeInTheDocument();
    // jsdom ở dạng màn hẹp: nút tài khoản nằm trong ngăn kéo
    fireEvent.click(screen.getByRole('button', { name: 'Mở menu' }));
    fireEvent.click(screen.getByRole('button', { name: 'Họ tên BenhNhan' }));
    expect(screen.getByRole('link', { name: 'Trang của tôi' })).toHaveAttribute(
      'href',
      '/benh-nhan',
    );
  });

  it.each(['checking', 'unauthenticated', 'error'] as const)(
    'AU-73 %s: / chờ khôi phục phiên hoặc hiện Trang chủ của khách, không có lối vào trang vai trò',
    (status) => {
      // Khung công khai (search F1) gọi /public/clinic-info: giả API lỗi để không đi ra mạng thật
      vi.stubGlobal(
        'fetch',
        vi.fn(() => Promise.resolve(new Response('{}', { status: 500 }))),
      );
      setAuthState({ status });
      renderAt('/');
      if (status === 'checking') {
        expect(screen.getByRole('status')).toHaveTextContent('Đang tải');
        expect(
          screen.queryByRole('heading', {
            name: 'Đặt lịch khám đúng bác sĩ, đúng giờ',
          }),
        ).toBeNull();
        expect(
          screen.queryByRole('link', { name: 'Trang của tôi' }),
        ).toBeNull();
        return;
      }
      expect(
        screen.getByRole('heading', {
          name: 'Đặt lịch khám đúng bác sĩ, đúng giờ',
        }),
      ).toBeInTheDocument();
      // Header của khách có "Đăng nhập" thay cho nút tài khoản (nơi chứa "Trang của tôi"): không có lối vào trang vai trò
      fireEvent.click(screen.getByRole('button', { name: 'Mở menu' }));
      expect(
        screen.getByRole('link', { name: 'Đăng nhập' }),
      ).toBeInTheDocument();
      expect(screen.queryByRole('link', { name: 'Trang của tôi' })).toBeNull();
    },
  );

  it('AU-74 /dang-nhap khi đã đăng nhập chuyển về trang vai trò bằng replace', async () => {
    signedInAs('LeTan');
    const router = renderAt('/dang-nhap');
    await waitFor(() => expect(router.state.location.pathname).toBe('/le-tan'));
    expect(router.state.historyAction).toBe('REPLACE');
  });

  // AU-75, AU-76 đổi có duyệt ở F3 (D5): route đăng nhập là `lazy` nên phải chờ trang tải xong
  it('AU-75 /dang-nhap khi checking hiện loading', async () => {
    renderAt('/dang-nhap');
    expect(await screen.findByRole('status')).toHaveTextContent('Đang tải');
  });

  it('AU-76 /dang-nhap không có cờ thì không có thông báo phiên', async () => {
    setAuthState({ status: 'unauthenticated' });
    renderAt('/dang-nhap');
    expect(
      await screen.findByRole('heading', { name: 'Đăng nhập' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('AU-77 StrictMode không làm mới hai lần', async () => {
    api.startSession();
    const router = createMemoryRouter(createAppRoutes(), {
      initialEntries: ['/benh-nhan'],
    });
    void restoreSession();
    render(
      <StrictMode>
        <RouterProvider router={router} />
      </StrictMode>,
    );
    // Đổi có duyệt ở patient F1: vào khung Bệnh nhân thay cho heading của trang giữ chỗ
    // dashboard F5: trang mặc định là Tổng quan tại `/benh-nhan`; đợi hai nguồn tải xong khi fetch giả còn gắn
    await patientShell();
    await findEmptyPatientOverview();
    expect(router.state.location.pathname).toBe(ROLE_HOME_PATHS.BenhNhan);
    expect(api.refreshCalls).toBe(1);
    expect(getAuthState().status).toBe('authenticated');
  });

  it('AU-78 một vai trò không thấy nhãn vai trò khác trên trang mình', () => {
    signedInAs('BacSi');
    renderAt('/bac-si-portal');
    for (const role of ROLES.filter((r) => r !== 'BacSi')) {
      expect(screen.queryByText(ROLE_LABELS[role])).toBeNull();
    }
  });
});

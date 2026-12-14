import {
  act,
  fireEvent,
  render,
  screen,
  cleanup,
  within,
} from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { AdminMeProvider } from './admin-me-context';
import { AdminScopeGuard } from './admin-scope-guard';
import { createAppRoutes } from '../../router/routes';
import { apiError, createFakeAuthApi } from '../../test/fake-auth-api';
import { resetAuthForTest, restoreSession } from '../auth/auth-session';
import { setAuthState } from '../auth/auth-store';
import type { AdminMe } from './admin-me';

function response(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function renderAdmin(path = '/admin') {
  const router = createMemoryRouter(createAppRoutes(), {
    initialEntries: [path],
  });
  render(<RouterProvider router={router} />);
  return router;
}

let api: ReturnType<typeof createFakeAuthApi>;

beforeEach(() => {
  resetAuthForTest();
  api = createFakeAuthApi({
    vaiTro: 'QuanTriVien',
    hoTen: 'Trung VQ',
    daXacMinhEmail: true,
  });
  vi.stubGlobal('fetch', vi.fn(api.fetch));
  Object.defineProperty(navigator, 'locks', {
    configurable: true,
    value: undefined,
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Admin F1 shell', () => {
  async function signIn() {
    api.startSession();
    await restoreSession();
  }

  // dashboard F1: `/admin` nay là trang Tổng quan thật (module dashboard); ca này vẫn khẳng định KHÔNG có chỉ số mẫu của Figma ngoài phạm vi (doanh thu, tổng bệnh nhân)
  it('AF1-01 hiển thị shell và nhãn Toàn hệ thống, không có chỉ số mẫu ngoài phạm vi (doanh thu, tổng bệnh nhân)', async () => {
    await signIn();
    api.failNext('/admin/me', () => response({ phamVi: 'ToanHeThong' }));

    renderAdmin();

    expect(await screen.findByText('Trung VQ')).toBeInTheDocument();
    expect(screen.getByText('Quản trị viên')).toBeInTheDocument();
    expect(
      screen.getByRole('main', { name: 'Khu vực Admin' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/lịch hẹn hôm nay|doanh thu|tổng bệnh nhân/i),
    ).toBeNull();
  });

  it('AF1-02 lấy nhãn chi nhánh từ GET /admin/me', async () => {
    await signIn();
    api.failNext('/admin/me', () =>
      response({
        phamVi: 'ChiNhanh',
        chiNhanh: { id: 'branch-1', ten: 'Phòng khám Quận 1' },
      }),
    );

    renderAdmin('/admin?chiNhanhId=forged');

    expect(
      await screen.findByText('Quản trị viên · Phòng khám Quận 1'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/forged/)).toBeNull();
  });

  it('AF1-02 menu ẩn mục chỉ dành cho Toàn hệ thống với Admin Chi nhánh (Figma 628:2)', async () => {
    const systemOnlyItems = [
      // payment F7 (Q10): Admin chi nhánh không thấy màn tài chính ví
      'Yêu cầu rút tiền',
      'Đặt cọc & Hoàn tiền',
      'Cài đặt hệ thống',
      // article F1 (T14): Admin chi nhánh không thấy mục "Bài viết" (chỉ Toàn hệ thống biên tập)
      'Bài viết',
    ];
    await signIn();
    api.failNext('/admin/me', () =>
      response({
        phamVi: 'ChiNhanh',
        chiNhanh: { id: 'branch-1', ten: 'Phòng khám Quận 1' },
      }),
    );

    // DMT-03 (07/12/2026): bốn mục chưa làm đã bỏ khỏi menu của cả hai phạm vi
    const removedItems = [
      'Danh sách chờ',
      'Email Preview',
      'Nhật ký hành động',
      'Phụ phí bác sĩ',
    ];
    const groupHeading = (name: string) =>
      screen.queryByRole('heading', { level: 2, name });

    renderAdmin();
    expect(await screen.findByText('Bác sĩ')).toBeInTheDocument();
    for (const label of [...systemOnlyItems, ...removedItems]) {
      expect(screen.queryByText(label)).toBeNull();
    }
    // Nhóm "Hệ thống" của Admin Chi nhánh không còn mục nào nên ẩn cả tiêu đề nhóm
    expect(groupHeading('Hệ thống')).toBeNull();
    cleanup();

    api.failNext('/admin/me', () => response({ phamVi: 'ToanHeThong' }));
    renderAdmin();
    expect(await screen.findByText('Cài đặt hệ thống')).toBeInTheDocument();
    for (const label of systemOnlyItems) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
    for (const label of removedItems) {
      expect(screen.queryByText(label)).toBeNull();
    }
    expect(groupHeading('Hệ thống')).toBeInTheDocument();
  });

  it('AF1-03 loading che shell; 403 hiện trang Không đủ quyền', async () => {
    await signIn();
    let finishRequest!: (value: Response) => void;
    api.failNext(
      '/admin/me',
      () => new Promise<Response>((resolve) => (finishRequest = resolve)),
    );
    renderAdmin();

    expect(screen.getByRole('status')).toHaveTextContent('Đang tải phạm vi');
    expect(
      screen.queryByRole('navigation', { name: 'Điều hướng Admin' }),
    ).toBeNull();

    finishRequest(apiError(403, 'KHONG_DU_QUYEN'));
    expect(
      await screen.findByRole('heading', { name: 'Không đủ quyền truy cập' }),
    ).toBeInTheDocument();
  });

  it('AF1-03 lỗi tạm thời dùng ErrorState và thử lại GET /admin/me', async () => {
    await signIn();
    api.failNext('/admin/me', () => Promise.reject(new Error('network')));
    api.failNext('/admin/me', () => response({ phamVi: 'ToanHeThong' }));
    renderAdmin();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Không có kết nối mạng. Vui lòng kiểm tra và thử lại.',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }));

    expect(
      await screen.findByRole('navigation', { name: 'Điều hướng Admin' }),
    ).toBeInTheDocument();
  });

  it('AF1-05 giữ auth gate và placeholder của vai trò khác', async () => {
    setAuthState({
      status: 'authenticated',
      user: {
        vaiTro: 'BenhNhan',
        hoTen: 'Bệnh nhân mẫu',
        taiKhoanId: '101',
        daXacMinhEmail: true,
      },
    });

    renderAdmin();

    expect(
      await screen.findByRole('heading', { name: 'Không tìm thấy trang' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('navigation', { name: 'Điều hướng Admin' }),
    ).toBeNull();
  });

  it('AF1-05 khách mở /admin được chuyển về đăng nhập', async () => {
    setAuthState({ status: 'unauthenticated' });
    const router = renderAdmin();

    expect(
      await screen.findByRole('heading', { name: 'Đăng nhập' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/dang-nhap');
  });

  it('AF1-06 DMT-03 bật các menu F2-F4 đã triển khai, không còn mục vô hiệu nào, không badge giả', async () => {
    await signIn();
    api.failNext('/admin/me', () => response({ phamVi: 'ToanHeThong' }));
    renderAdmin();

    const navigation = await screen.findByRole('navigation', {
      name: 'Điều hướng Admin',
    });
    expect(screen.getByRole('link', { name: 'Tổng quan' })).toHaveAttribute(
      'href',
      '/admin',
    );
    expect(screen.getByRole('link', { name: 'Chuyên khoa' })).toHaveAttribute(
      'href',
      '/admin/chuyen-khoa',
    );
    expect(
      screen.getByRole('link', { name: 'Loại dịch vụ khám' }),
    ).toHaveAttribute('href', '/admin/dich-vu-kham');
    expect(
      screen.getByRole('link', { name: 'Thông tin phòng khám' }),
    ).toHaveAttribute('href', '/admin/thong-tin-phong-kham');
    // doctor-exam F7 (WKD-01): mục "Kiểm duyệt đánh giá" có `to`
    expect(
      screen.getByRole('link', { name: 'Kiểm duyệt đánh giá' }),
    ).toHaveAttribute('href', '/admin/kiem-duyet-danh-gia');
    expect(navigation.querySelectorAll('button')).toHaveLength(0);
    expect(navigation.querySelector('[data-badge]')).toBeNull();
  });

  it('AF4-01 mở route F4 từ menu và tải trang thông tin chung', async () => {
    await signIn();
    api.failNext('/admin/me', () => response({ phamVi: 'ToanHeThong' }));
    api.failNext('/admin/clinic-info', () =>
      response({
        tenThuongHieu: 'CLINIX Clinic',
        diaChiTruSo: '123 Nguyễn Thị Minh Khai',
        duongDayNong: '1900 1234',
        email: 'contact@clinix.vn',
      }),
    );

    renderAdmin('/admin/thong-tin-phong-kham');

    expect(
      await screen.findByRole('heading', { name: 'Thông tin phòng khám' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Thông tin phòng khám' }),
    ).toHaveAttribute('href', '/admin/thong-tin-phong-kham');
    expect(await screen.findByLabelText(/Tên thương hiệu/)).toHaveValue(
      'CLINIX Clinic',
    );
  });

  it('AF4-01 Admin Chi nhánh vào được route F4 và xem chỉ đọc', async () => {
    await signIn();
    api.failNext('/admin/me', () =>
      response({
        phamVi: 'ChiNhanh',
        chiNhanh: { id: 'branch-1', ten: 'Phòng khám Quận 1' },
      }),
    );
    api.failNext('/admin/clinic-info', () =>
      response({
        tenThuongHieu: 'CLINIX Clinic',
        diaChiTruSo: '123 Nguyễn Thị Minh Khai',
        duongDayNong: '1900 1234',
        email: 'contact@clinix.vn',
      }),
    );

    renderAdmin('/admin/thong-tin-phong-kham');

    expect(await screen.findByLabelText(/Tên thương hiệu/)).toBeDisabled();
    expect(
      screen.queryByRole('heading', { name: 'Không đủ quyền truy cập' }),
    ).toBeNull();
  });
});

// Bỏ nút Đăng xuất ở thanh bên của Admin (nhóm chốt 14/12/2026): chỉ còn nút ở thanh trên, màu đỏ; lỗi đăng xuất hiện ở dải dưới thanh trên.
// Các test chạy với `css: false` nên không kiểm được màu bằng class; màu thật đo ở app thật (báo cáo của PR). Mã ca AF1-07 đến AF1-10 là [đề xuất].
describe('Admin: Đăng xuất chỉ ở thanh trên', () => {
  const PAGE = '/admin/thong-tin-phong-kham';

  async function openAdminPage() {
    api.startSession();
    await restoreSession();
    api.failNext('/admin/me', () => response({ phamVi: 'ToanHeThong' }));
    api.failNext('/admin/clinic-info', () =>
      response({
        tenThuongHieu: 'CLINIX Clinic',
        diaChiTruSo: '123 Nguyễn Thị Minh Khai',
        duongDayNong: '1900 1234',
        email: 'contact@clinix.vn',
      }),
    );
    const router = renderAdmin(PAGE);
    await screen.findByLabelText(/Tên thương hiệu/);
    return router;
  }

  const logoutButton = () => screen.getByRole('button', { name: 'Đăng xuất' });
  // Cột chứa thanh trên, dải lỗi và vùng nội dung
  const topbar = () => logoutButton().closest('header') as HTMLElement;

  it('AF1-07 đúng MỘT nút Đăng xuất, ở thanh trên, không ở thanh bên; dùng biểu tượng đỏ của nút thanh bên cũ', async () => {
    await openAdminPage();
    expect(screen.getAllByRole('button', { name: 'Đăng xuất' })).toHaveLength(
      1,
    );
    const aside = screen.getByRole('complementary', {
      name: 'Điều hướng Admin',
    });
    expect(aside).not.toContainElement(logoutButton());
    expect(
      within(aside).queryByRole('button', { name: /đăng xuất/i }),
    ).toBeNull();
    expect(topbar()).toContainElement(logoutButton());
    expect(logoutButton().querySelector('img')).toHaveAttribute(
      'src',
      '/assets/admin/logout.svg',
    );
  });

  it('AF1-08 bấm hai lần liền: nút khoá ngay, một request, về /dang-nhap bằng replace', async () => {
    const release = api.hold('/auth/logout');
    const router = await openAdminPage();
    const button = logoutButton();
    fireEvent.click(button);
    expect(button).toBeDisabled();
    fireEvent.click(button);
    await vi.waitFor(() => expect(api.logoutCalls).toBe(1));
    await act(async () => {
      release(204, null);
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    await vi.waitFor(() =>
      expect(router.state.location.pathname).toBe('/dang-nhap'),
    );
    expect(router.state.historyAction).toBe('REPLACE');
    expect(api.logoutCalls).toBe(1);
  });

  it('AF1-09 lỗi đăng xuất: dải role="alert" câu cũ ngay dưới thanh trên (trước vùng nội dung), không ở thanh bên; nút bấm lại được, bấm lại thì về /dang-nhap', async () => {
    api.failNext('/auth/logout', () => apiError(500, 'LOI_HE_THONG'));
    const router = await openAdminPage();
    expect(screen.queryByRole('alert')).toBeNull();

    fireEvent.click(logoutButton());
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Không đăng xuất được, vui lòng thử lại');
    expect(screen.getAllByRole('alert')).toHaveLength(1);
    expect(
      screen.getByRole('complementary', { name: 'Điều hướng Admin' }),
    ).not.toContainElement(alert);
    // Thứ tự trong cột: thanh trên, dải lỗi, vùng nội dung
    expect(topbar().nextElementSibling).toBe(alert);
    expect(alert.nextElementSibling).toBe(
      screen.getByRole('main', { name: 'Khu vực Admin' }),
    );
    expect(logoutButton()).toBeEnabled();
    expect(router.state.location.pathname).toBe(PAGE);

    fireEvent.click(logoutButton());
    await vi.waitFor(() =>
      expect(router.state.location.pathname).toBe('/dang-nhap'),
    );
    expect(api.logoutCalls).toBe(2);
  });

  it('AF1-10 bấm lại lúc đang thử lại thì dải lỗi cũ biến mất (không nhắc lỗi cũ khi đang chờ)', async () => {
    api.failNext('/auth/logout', () => apiError(500, 'LOI_HE_THONG'));
    await openAdminPage();
    fireEvent.click(logoutButton());
    await screen.findByRole('alert');

    const release = api.hold('/auth/logout');
    fireEvent.click(logoutButton());
    expect(logoutButton()).toBeDisabled();
    expect(screen.queryByRole('alert')).toBeNull();
    await act(async () => {
      release(204, null);
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  });
});

function GuardHarness({
  adminMe,
  policy,
}: {
  adminMe: AdminMe;
  policy: 'Any' | 'ToanHeThong';
}) {
  return (
    <AdminMeProvider value={adminMe}>
      <AdminScopeGuard policy={policy} />
    </AdminMeProvider>
  );
}

describe('AdminScopeGuard', () => {
  function renderGuard(adminMe: AdminMe, policy: 'Any' | 'ToanHeThong') {
    const router = createMemoryRouter(
      [
        {
          path: '/admin/secret',
          element: <GuardHarness adminMe={adminMe} policy={policy} />,
          children: [{ index: true, element: <p>Nội dung hạn chế</p> }],
        },
      ],
      { initialEntries: ['/admin/secret'] },
    );
    render(<RouterProvider router={router} />);
  }

  it('AF1-04 từ chối route Toàn hệ thống với scope Chi nhánh', () => {
    renderGuard(
      { phamVi: 'ChiNhanh', chiNhanh: { id: 'branch-1', ten: 'Quận 1' } },
      'ToanHeThong',
    );
    expect(
      screen.getByRole('heading', { name: 'Không đủ quyền truy cập' }),
    ).toBeInTheDocument();
    expect(screen.queryByText('Nội dung hạn chế')).toBeNull();
  });

  it('AF1-04 cho phép route Toàn hệ thống với scope Toàn hệ thống', () => {
    renderGuard({ phamVi: 'ToanHeThong' }, 'ToanHeThong');
    expect(screen.getByText('Nội dung hạn chế')).toBeInTheDocument();
  });
});

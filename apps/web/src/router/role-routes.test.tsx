import {
  act,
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
import {
  resetAuthForTest,
  restoreSession,
} from '../features/auth/auth-session';
import { getAuthState, setAuthState } from '../features/auth/auth-store';
import { PATIENT_PATHS, RECEPTION_PATHS } from '../features/patient';
import {
  PATIENT_APPOINTMENTS_PATH,
  RECEPTION_APPOINTMENTS_PATH,
} from '../shared/routes/booking-paths';
import { PATIENT_WALLET_PATH } from '../shared/routes/wallet-paths';
import { createFakeProfileApi } from '../features/patient/testing/fake-profile-api';
import { apiError, createFakeAuthApi } from '../test/fake-auth-api';
import { fakeMatchMedia } from '../test/fake-match-media';
import { createAppRoutes } from './routes';
import { findEmptyPatientOverview } from '../test/empty-patient-overview';
import { findPageError } from '../test/page-error';

// patient F1 (TRACKING F1-H): khung Bệnh nhân ghép vào router thật. Mã ca PL-nn là [đề xuất]; mỗi ca ghi mã KG của PLAN mục 7.5.
const PATIENT_MENU = [
  'Tổng quan',
  'Lịch hẹn của tôi',
  'Hồ sơ khám bệnh',
  'Ví của tôi',
  'Tin nhắn',
  'Thông báo',
  'Hồ sơ người khám',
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
  screen.findByRole('complementary', { name: 'Điều hướng Bệnh nhân' });
// Bỏ nút Đăng xuất ở thanh bên (nhóm chốt 14/12/2026): mỗi khung chỉ còn MỘT nút, ở thanh trên.
// `logoutButton` dùng `getByRole` nên tự đỏ nếu quay lại hai nút; `logoutButtons` để đếm
const logoutButton = () => screen.getByRole('button', { name: 'Đăng xuất' });
const logoutButtons = () =>
  screen.queryAllByRole('button', { name: 'Đăng xuất' });

beforeEach(() => {
  resetAuthForTest();
  api = createFakeAuthApi();
  // Đổi có duyệt ở patient F3: trang Hồ sơ người khám thật gọi GET /api/profile (fake auth trả { ok: true } hoặc 401 cho đường dẫn này), nên ca PL-01, PL-01b, PL-04, PL-16, PL-18 cần /profile giả.
  vi.stubGlobal('fetch', vi.fn(createFakeProfileApi(api.fetch).fetch));
  Object.defineProperty(navigator, 'locks', {
    configurable: true,
    value: undefined,
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('khung Bệnh nhân', () => {
  // Đổi ở dashboard F5 (DNV-03): `/benh-nhan` là trang Tổng quan, không còn chuyển hướng tới Hồ sơ người khám; "Tổng quan" là liên kết đang chọn
  it('PL-01 DNV-03 KG-01 BN vào /benh-nhan: ở lại trang Tổng quan (không replace), menu đúng thứ tự Figma (DMT-02), họ tên + "Bệnh nhân"', async () => {
    // Trang Tổng quan gọi lịch sắp tới và ví nên cần phiên THẬT qua API giả (chỉ `signedInAs` thì không có token, API trả 401)
    api.startSession();
    await restoreSession();
    const router = renderAt(ROLE_HOME_PATHS.BenhNhan);

    expect(
      await screen.findByRole('heading', { level: 1, name: /^Xin chào, / }),
    ).toBeInTheDocument();
    await findEmptyPatientOverview();
    expect(router.state.location.pathname).toBe(ROLE_HOME_PATHS.BenhNhan);
    expect(router.state.historyAction).toBe('POP');

    const aside = await shell();
    expect(within(aside).getByText('Bệnh nhân mẫu')).toBeInTheDocument();
    expect(within(aside).getByText(ROLE_LABELS.BenhNhan)).toBeInTheDocument();
    const menu = within(aside).getByRole('navigation', { name: 'Menu chính' });
    const labels = within(menu)
      .getAllByRole('listitem')
      .map((item) => item.textContent?.replace(' (chưa được triển khai)', ''));
    expect(labels).toEqual(PATIENT_MENU);
    expect(
      within(menu).getByRole('link', { name: 'Tổng quan' }),
    ).toHaveAttribute('aria-current', 'page');
    expect(
      within(menu).getByRole('link', { name: 'Tổng quan' }),
    ).toHaveAttribute('href', ROLE_HOME_PATHS.BenhNhan);
    expect(
      within(menu).getByRole('link', { name: 'Hồ sơ người khám' }),
    ).not.toHaveAttribute('aria-current');
    // `to` của mục trong role-nav.ts phải trỏ đúng trang, không phải gốc khung (vẫn sáng ở trang con nếu trỏ gốc)
    expect(
      within(menu).getByRole('link', { name: 'Hồ sơ người khám' }),
    ).toHaveAttribute('href', PATIENT_PATHS.profile);
    // "Hồ sơ người khám" (patient F1), "Lịch hẹn của tôi" (booking F1), "Hồ sơ khám bệnh" (doctor-exam F5, WXH-01) và "Ví của tôi" (payment F1, WVI-03) có trang;
    // bốn mục còn lại vô hiệu (KG-04). Đổi có duyệt ở booking F1 và doctor-exam F5 (Đại, 16/11/2026); payment F1 đổi 3 ⇒ 4 liên kết, 5 ⇒ 4 nút vô hiệu;
    // notification F1 đổi 4 ⇒ 5 liên kết ("Thông báo", WTB-05), 4 ⇒ 3 nút vô hiệu; chat F1 (27/11/2026) đổi 5 ⇒ 6 liên kết ("Tin nhắn", WCH-01), 3 ⇒ 2 nút vô hiệu.
    // dashboard F5 (29/11/2026) mở "Tổng quan": 7 liên kết, 1 nút vô hiệu ("Danh sách chờ")
    // DMT-02 (07/12/2026) bỏ mục "Danh sách chờ" chưa làm: menu còn 7 liên kết, không còn nút vô hiệu
    expect(within(menu).getAllByRole('link')).toHaveLength(7);
    expect(
      within(menu).getByRole('link', { name: 'Lịch hẹn của tôi' }),
    ).toHaveAttribute('href', PATIENT_APPOINTMENTS_PATH);
    expect(
      within(menu).getByRole('link', { name: 'Hồ sơ khám bệnh' }),
    ).toHaveAttribute('href', `${ROLE_HOME_PATHS.BenhNhan}/ho-so-kham-benh`);
    expect(
      within(menu).getByRole('link', { name: 'Ví của tôi' }),
    ).toHaveAttribute('href', PATIENT_WALLET_PATH);
    expect(within(menu).queryByRole('button')).toBeNull();
    expect(
      within(aside).getByRole('link', { name: 'Về trang chủ' }),
    ).toHaveAttribute('href', '/');
    // Đúng một nút Đăng xuất, ở thanh trên; khối đáy của thanh bên chỉ còn "Về trang chủ"
    expect(logoutButtons()).toHaveLength(1);
    expect(screen.getByRole('banner')).toContainElement(logoutButton());
    expect(
      within(aside).queryByRole('button', { name: 'Đăng xuất' }),
    ).toBeNull();
    const footer = aside.lastElementChild as HTMLElement;
    expect(footer).not.toBe(menu);
    expect(within(footer).getAllByRole('link')).toHaveLength(1);
    expect(within(footer).queryByRole('button')).toBeNull();

    // Bệnh nhân vẫn được quay về Trang chủ công khai.
    await act(() => router.navigate(-1));
    expect(router.state.location.pathname).toBe('/');
  });

  it('PL-01b KG-01 mở thẳng /benh-nhan/ho-so-nguoi-kham không bị chuyển hướng', async () => {
    signedInAs('BenhNhan');
    const router = renderAt(PATIENT_PATHS.profile);
    await screen.findByRole('heading', { name: 'Hồ sơ người khám' });
    expect(router.state.historyAction).toBe('POP');
    // Đổi có duyệt ở patient F3: trang thật hiện hồ sơ (họ tên từ GET /api/profile) và nút "Chỉnh sửa", thay cho câu "Chưa được triển khai."
    expect(
      await screen.findByRole('button', { name: 'Chỉnh sửa' }),
    ).toBeVisible();
    expect(
      screen.getByText('Nguyễn Văn A', { selector: 'dd' }),
    ).toBeInTheDocument();
  });

  it.each([
    ['BenhNhan', ROLE_HOME_PATHS.LeTan],
    ['BenhNhan', ROLE_HOME_PATHS.QuanTriVien],
    ['BenhNhan', ROLE_HOME_PATHS.BacSi],
    ['LeTan', ROLE_HOME_PATHS.BenhNhan],
    ['LeTan', PATIENT_PATHS.profile],
    ['BacSi', ROLE_HOME_PATHS.BenhNhan],
    ['QuanTriVien', PATIENT_PATHS.profile],
  ] as const)(
    'PL-02 KG-03 %s mở %s: 404, không thấy khung Bệnh nhân',
    async (vaiTro, path) => {
      signedInAs(vaiTro);
      const router = renderAt(path);
      expect(
        await screen.findByRole('heading', { name: 'Không tìm thấy trang' }),
      ).toBeInTheDocument();
      expect(router.state.location.pathname).toBe(path);
      expect(
        screen.queryByRole('complementary', { name: 'Điều hướng Bệnh nhân' }),
      ).toBeNull();
      expect(screen.queryByRole('button', { name: 'Đăng xuất' })).toBeNull();
    },
  );

  it('PL-02b KG-03 khách mở /benh-nhan/ho-so-nguoi-kham: về /dang-nhap bằng replace, không lộ khung', async () => {
    setAuthState({ status: 'unauthenticated' });
    const router = renderAt(PATIENT_PATHS.profile);
    await vi.waitFor(() =>
      expect(router.state.location.pathname).toBe('/dang-nhap'),
    );
    expect(router.state.historyAction).toBe('REPLACE');
    expect(
      screen.queryByRole('complementary', { name: 'Điều hướng Bệnh nhân' }),
    ).toBeNull();
  });

  it('PL-02c KG-03 đang kiểm phiên: loading, không lộ khung, không chuyển hướng', () => {
    const router = renderAt(ROLE_HOME_PATHS.BenhNhan);
    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.queryByRole('complementary')).toBeNull();
    expect(router.state.location.pathname).toBe(ROLE_HOME_PATHS.BenhNhan);
  });

  it('PL-03 KG-05 G5 bấm Đăng xuất ở thanh trên hai lần liền: một request, nút khoá ngay, không hộp xác nhận, về /dang-nhap', async () => {
    api.startSession();
    await restoreSession();
    expect(getAuthState().user?.vaiTro).toBe('BenhNhan');
    const confirmSpy = vi.fn(() => true);
    vi.stubGlobal('confirm', confirmSpy);
    const release = api.hold('/auth/logout');
    const router = renderAt(PATIENT_PATHS.profile);
    await shell();

    const topbar = logoutButton();
    fireEvent.click(topbar);
    // Đang chờ thì nút khoá ngay nên lần bấm thứ hai không gửi thêm
    expect(topbar).toBeDisabled();
    fireEvent.click(topbar);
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
    expect(confirmSpy).not.toHaveBeenCalled();
    expect(getAuthState().status).toBe('unauthenticated');
  });

  it('PL-04 KG-05 /auth/logout 500: câu lỗi + "Thử lại", vẫn ở khung; Thử lại gửi request thứ hai và về đăng nhập', async () => {
    api.startSession();
    await restoreSession();
    expect(getAuthState().user?.vaiTro).toBe('BenhNhan');
    api.failNext('/auth/logout', () => apiError(500, 'LOI_HE_THONG'));
    const router = renderAt(PATIENT_PATHS.profile);
    await shell();

    fireEvent.click(logoutButton());
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Không đăng xuất được, vui lòng thử lại');
    // Dải lỗi dưới thanh trên (cột nội dung), không ở thanh bên
    expect(screen.getByRole('banner').parentElement).toContainElement(alert);
    expect(await shell()).not.toContainElement(alert);
    expect(router.state.location.pathname).toBe(PATIENT_PATHS.profile);
    expect(logoutButton()).toBeEnabled();

    fireEvent.click(within(alert).getByRole('button', { name: 'Thử lại' }));
    await vi.waitFor(() =>
      expect(router.state.location.pathname).toBe('/dang-nhap'),
    );
    expect(api.logoutCalls).toBe(2);
  });

  // Đổi có duyệt ở patient F2: tên ca bỏ "LeTan" (Lễ tân có khung ở F2, xem PL-09); thân ca, mã ca và mã KG giữ nguyên
  // Đổi có duyệt ở doctor F1: BacSi có khung thật (ca khung Bác sĩ: router/doctor-shell.test.tsx WK-01…WK-07); không còn trang giữ chỗ
  it('PL-05 KG-07 BacSi không còn trang giữ chỗ: không thấy khung Bệnh nhân', async () => {
    signedInAs('BacSi');
    renderAt(ROLE_HOME_PATHS.BacSi);
    await screen.findByRole('complementary', { name: 'Điều hướng Bác sĩ' });
    expect(
      screen.queryByRole('complementary', { name: 'Điều hướng Bệnh nhân' }),
    ).toBeNull();
  });

  // PL-05b ("LeTan vẫn là trang giữ chỗ") bỏ, đổi có duyệt ở patient F2: Lễ tân có khung thật, ca kiểm ngược lại là PL-09

  it('PL-05c KG-07 QuanTriVien vẫn vào khung Admin', async () => {
    signedInAs('QuanTriVien');
    api.failNext(
      '/admin/me',
      () =>
        new Response(JSON.stringify({ phamVi: 'ToanHeThong' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
    );
    renderAt(ROLE_HOME_PATHS.QuanTriVien);
    expect(
      await screen.findByRole('complementary', { name: 'Điều hướng Admin' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('complementary', { name: 'Điều hướng Bệnh nhân' }),
    ).toBeNull();
  });

  it('MLB-13 [đề xuất] trang con của khung Admin ném lỗi: thanh bên và Đăng xuất còn, màn lỗi trong vùng nội dung; "Thử lại" tải lại trang', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const reload = vi
      .spyOn(window.location, 'reload')
      .mockImplementation(() => undefined);
    signedInAs('QuanTriVien');
    api.failNext(
      '/admin/me',
      () =>
        new Response(JSON.stringify({ phamVi: 'ToanHeThong' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
    );
    function Broken(): never {
      throw new Error('chi tiết nội bộ');
    }
    const routes = createAppRoutes();
    const adminRoute = routes[0].children
      ?.flatMap((route) => route.children ?? [])
      .find((route) => route.path === ROLE_HOME_PATHS.QuanTriVien);
    const pages = adminRoute?.children?.[0].children;
    pages?.push({ path: 'hong', element: <Broken /> });
    onTestFinished(() => void pages?.pop());
    renderAt(`${ROLE_HOME_PATHS.QuanTriVien}/hong`, routes);

    const alert = await findPageError(new Error());
    expect(screen.queryByText(/chi tiết nội bộ/)).toBeNull();
    const aside = await screen.findByRole('complementary', {
      name: 'Điều hướng Admin',
    });
    expect(screen.getByRole('main')).toContainElement(alert);
    expect(aside).not.toContainElement(alert);
    expect(logoutButtons()).toHaveLength(1);
    expect(
      within(screen.getByRole('main')).getByRole('link', {
        name: 'Về Tổng quan',
      }),
    ).toHaveAttribute('href', ROLE_HOME_PATHS.QuanTriVien);
    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('PL-06 F1-F trang con ném lỗi: khung và nút Đăng xuất còn, lỗi hiện câu chung, không lộ chi tiết', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    signedInAs('BenhNhan');
    function Broken(): never {
      throw new Error('chi tiết nội bộ');
    }
    const routes = createAppRoutes();
    // Gắn thêm một trang con hỏng vào đúng chỗ module khác sẽ cắm trang (mảng con của route bọc lỗi)
    const patientRoute = routes[0].children
      ?.flatMap((route) => route.children ?? [])
      .find((route) => route.path === ROLE_HOME_PATHS.BenhNhan);
    const pages = patientRoute?.children?.[0].children;
    pages?.push({ path: 'hong', element: <Broken /> });
    // Mảng route là hằng của module: gỡ trang hỏng khi xong để không ảnh hưởng ca khác
    onTestFinished(() => void pages?.pop());
    renderAt(`${ROLE_HOME_PATHS.BenhNhan}/hong`, routes);

    const alert = await findPageError(new Error());
    expect(screen.queryByText(/chi tiết nội bộ/)).toBeNull();
    const aside = await shell();
    expect(screen.getByRole('main')).toContainElement(alert);
    expect(aside).not.toContainElement(alert);
    expect(logoutButtons()).toHaveLength(1);
  });

  it('PL-07 đường lạ trong khu Bệnh nhân: trang 404 của gốc', async () => {
    signedInAs('BenhNhan');
    renderAt(`${ROLE_HOME_PATHS.BenhNhan}/duong-la`);
    expect(
      await screen.findByRole('heading', { name: 'Không tìm thấy trang' }),
    ).toBeInTheDocument();
  });
});

// patient F2 (TRACKING F2-E): khung Lễ tân ghép vào router thật, dùng lại trợ giúp ở trên. Mã ca PL-nn tiếp nối F1 là [đề xuất].
const RECEPTION_MENU = [
  'Tổng quan',
  'Quản lý lịch hẹn',
  'Tra cứu bệnh nhân',
  'Lịch làm việc bác sĩ',
  'Yêu cầu đổi lịch',
  'Tin nhắn',
  'Thông báo',
  'Thông tin cá nhân',
];

const receptionShell = () =>
  screen.findByRole('complementary', { name: 'Điều hướng Lễ tân' });

describe('khung Lễ tân', () => {
  beforeEach(() => {
    // Phiên thật qua API giả cho các ca đăng xuất: tài khoản là Lễ tân
    api = createFakeAuthApi({
      vaiTro: 'LeTan',
      hoTen: 'Lễ tân mẫu',
      daXacMinhEmail: true,
    });
    vi.stubGlobal('fetch', vi.fn(api.fetch));
  });

  // Đổi ở dashboard F3 (DNV-01): `/le-tan` là trang Tổng quan, không còn chuyển hướng tới Tra cứu bệnh nhân; "Tổng quan" là liên kết đang chọn
  it('PL-09 DNV-01 KG-02 KG-04 KG-06 LT vào /le-tan: ở lại trang Tổng quan (không replace), 8 mục đúng thứ tự Figma (DMT-02), họ tên + "Lễ tân", không có "Về trang chủ"', async () => {
    // Trang Tổng quan gọi GET /api/reception/dashboard nên cần phiên THẬT qua API giả (chỉ `signedInAs` thì không có token, API trả 401)
    api.startSession();
    await restoreSession();
    const router = renderAt(ROLE_HOME_PATHS.LeTan);

    expect(
      await screen.findByRole('heading', { level: 1, name: /^Xin chào, / }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(ROLE_HOME_PATHS.LeTan);
    expect(router.state.historyAction).toBe('POP');

    const aside = await receptionShell();
    expect(within(aside).getByText('Lễ tân mẫu')).toBeInTheDocument();
    expect(within(aside).getByText(ROLE_LABELS.LeTan)).toBeInTheDocument();
    const menu = within(aside).getByRole('navigation', { name: 'Menu chính' });
    const labels = within(menu)
      .getAllByRole('listitem')
      .map((item) => item.textContent?.replace(' (chưa được triển khai)', ''));
    expect(labels).toEqual(RECEPTION_MENU);
    const overview = within(menu).getByRole('link', { name: 'Tổng quan' });
    expect(overview).toHaveAttribute('aria-current', 'page');
    expect(overview).toHaveAttribute('href', ROLE_HOME_PATHS.LeTan);
    const lookup = within(menu).getByRole('link', {
      name: 'Tra cứu bệnh nhân',
    });
    expect(lookup).not.toHaveAttribute('aria-current');
    expect(lookup).toHaveAttribute('href', RECEPTION_PATHS.lookup);
    // "Tra cứu bệnh nhân" (F2), "Thông tin cá nhân" (F4), "Lịch làm việc bác sĩ" (doctor F5) và "Quản lý lịch hẹn" (booking F8) có trang; năm mục còn lại vô hiệu (KG-04).
    // Đổi có duyệt ở patient F4, doctor F5, booking F8; notification F1 mở thêm "Thông báo" (5 liên kết, 4 nút vô hiệu).
    // reschedule F4 (WXD-01, Đại và phiên kiểm duyệt 25/11/2026) mở thêm "Yêu cầu đổi lịch": 6 liên kết, 3 nút vô hiệu.
    // chat F1 (27/11/2026) (WCH-01) mở thêm "Tin nhắn": 7 liên kết, 2 nút vô hiệu.
    // dashboard F3 (29/11/2026) mở "Tổng quan": 8 liên kết, 1 nút vô hiệu ("Danh sách chờ").
    // DMT-02 (07/12/2026) bỏ mục "Danh sách chờ" chưa làm: còn 8 liên kết, không còn nút vô hiệu.
    expect(within(menu).getAllByRole('link')).toHaveLength(8);
    const appointments = within(menu).getByRole('link', {
      name: 'Quản lý lịch hẹn',
    });
    expect(appointments).toHaveAttribute('href', RECEPTION_APPOINTMENTS_PATH);
    expect(appointments).not.toHaveAttribute('aria-current');
    const profile = within(menu).getByRole('link', {
      name: 'Thông tin cá nhân',
    });
    expect(profile).toHaveAttribute('href', RECEPTION_PATHS.profile);
    expect(profile).not.toHaveAttribute('aria-current');
    expect(within(menu).queryByRole('button')).toBeNull();
    // Figma `483:2` có nút Đăng xuất ở cuối thanh bên, bỏ ngày 14/12/2026: thanh bên kết thúc ở menu chính, không còn dải đáy rỗng
    expect(screen.queryByRole('link', { name: 'Về trang chủ' })).toBeNull();
    expect(logoutButtons()).toHaveLength(1);
    expect(screen.getByRole('banner')).toContainElement(logoutButton());
    expect(aside.lastElementChild).toBe(
      within(aside).getByRole('navigation', { name: 'Menu chính' }),
    );
    // Q21b: không chuông (thanh trên chỉ có nút Đăng xuất), không số đếm nào trong khung
    expect(
      within(screen.getByRole('banner')).getAllByRole('button'),
    ).toHaveLength(1);
    expect(within(aside).queryByText(/\d/)).toBeNull();

    // 16/12/2026: Back tới `/` cũng phải đưa nhân sự về Tổng quan của mình.
    await act(() => router.navigate(-1));
    await waitFor(() => expect(router.state.location.pathname).toBe('/le-tan'));
  });

  it('PL-09b KG-02 mở thẳng /le-tan/tra-cuu-benh-nhan không bị chuyển hướng, có trang tra cứu', async () => {
    // Đường dẫn đã chốt ở Q21g; các ca khác dùng hằng nên không bắt được hằng sai (đột biến M19 của F2)
    expect(RECEPTION_PATHS.lookup).toBe('/le-tan/tra-cuu-benh-nhan');
    signedInAs('LeTan');
    const router = renderAt(RECEPTION_PATHS.lookup);
    await screen.findByRole('heading', { name: 'Tra cứu bệnh nhân' });
    expect(router.state.historyAction).toBe('POP');
    expect(router.state.location.pathname).toBe(RECEPTION_PATHS.lookup);
    // Đổi có duyệt ở patient F8: trang thật hiện lời mời chọn bệnh nhân, thay cho câu "Chưa được triển khai." của trang giữ chỗ
    expect(screen.getByRole('main')).toHaveTextContent(
      'Chọn một bệnh nhân để xem hồ sơ',
    );
    expect(await receptionShell()).toBeInTheDocument();
  });

  it('PL-09c KG-06 trang con dưới "Tra cứu bệnh nhân" (chỗ của F8) vẫn làm sáng mục này: mục không đặt `end`', async () => {
    signedInAs('LeTan');
    const routes = createAppRoutes();
    // Gắn thử một trang con như F8 sẽ làm (mảng con của route bọc lỗi), gỡ khi xong
    const receptionRoute = routes[0].children
      ?.flatMap((route) => route.children ?? [])
      .find((route) => route.path === ROLE_HOME_PATHS.LeTan);
    const pages = receptionRoute?.children?.[0].children;
    pages?.push({
      path: 'tra-cuu-benh-nhan/chi-tiet',
      element: <h1>Chi tiết thử</h1>,
    });
    onTestFinished(() => void pages?.pop());
    renderAt(`${RECEPTION_PATHS.lookup}/chi-tiet`, routes);

    await screen.findByRole('heading', { name: 'Chi tiết thử' });
    const menu = within(await receptionShell()).getByRole('navigation', {
      name: 'Menu chính',
    });
    expect(
      within(menu).getByRole('link', { name: 'Tra cứu bệnh nhân' }),
    ).toHaveAttribute('aria-current', 'page');
  });

  it.each(['BenhNhan', 'BacSi', 'QuanTriVien'] as const)(
    'PL-10 KG-03 %s mở /le-tan/tra-cuu-benh-nhan: 404, không thấy khung Lễ tân',
    async (vaiTro) => {
      signedInAs(vaiTro);
      const router = renderAt(RECEPTION_PATHS.lookup);
      expect(
        await screen.findByRole('heading', { name: 'Không tìm thấy trang' }),
      ).toBeInTheDocument();
      expect(router.state.location.pathname).toBe(RECEPTION_PATHS.lookup);
      expect(
        screen.queryByRole('complementary', { name: 'Điều hướng Lễ tân' }),
      ).toBeNull();
      expect(
        screen.queryByRole('heading', { name: 'Tra cứu bệnh nhân' }),
      ).toBeNull();
      expect(screen.queryByRole('button', { name: 'Đăng xuất' })).toBeNull();
    },
  );

  it('PL-10b KG-03 khách mở /le-tan/tra-cuu-benh-nhan: về /dang-nhap bằng replace, không lộ khung', async () => {
    setAuthState({ status: 'unauthenticated' });
    const router = renderAt(RECEPTION_PATHS.lookup);
    await vi.waitFor(() =>
      expect(router.state.location.pathname).toBe('/dang-nhap'),
    );
    expect(router.state.historyAction).toBe('REPLACE');
    expect(
      screen.queryByRole('complementary', { name: 'Điều hướng Lễ tân' }),
    ).toBeNull();
  });

  it('PL-11 KG-05 G5 bấm Đăng xuất ở thanh trên hai lần liền: một request, nút khoá ngay, không hộp xác nhận, về /dang-nhap', async () => {
    api.startSession();
    await restoreSession();
    expect(getAuthState().user?.vaiTro).toBe('LeTan');
    const confirmSpy = vi.fn(() => true);
    vi.stubGlobal('confirm', confirmSpy);
    const release = api.hold('/auth/logout');
    const router = renderAt(RECEPTION_PATHS.lookup);
    const aside = await receptionShell();
    expect(within(aside).getByText('Lễ tân mẫu')).toBeInTheDocument();

    const topbar = logoutButton();
    fireEvent.click(topbar);
    expect(topbar).toBeDisabled();
    fireEvent.click(topbar);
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
    expect(confirmSpy).not.toHaveBeenCalled();
    expect(getAuthState().status).toBe('unauthenticated');
  });

  it('PL-12 KG-05 /auth/logout 500: câu lỗi + "Thử lại", vẫn ở khung Lễ tân; Thử lại gửi request thứ hai và về đăng nhập', async () => {
    api.startSession();
    await restoreSession();
    expect(getAuthState().user?.vaiTro).toBe('LeTan');
    api.failNext('/auth/logout', () => apiError(500, 'LOI_HE_THONG'));
    const router = renderAt(RECEPTION_PATHS.lookup);
    const aside = await receptionShell();

    fireEvent.click(logoutButton());
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Không đăng xuất được, vui lòng thử lại');
    // Dải lỗi dưới thanh trên (cột nội dung), không ở thanh bên
    expect(screen.getByRole('banner').parentElement).toContainElement(alert);
    expect(aside).not.toContainElement(alert);
    expect(router.state.location.pathname).toBe(RECEPTION_PATHS.lookup);
    expect(logoutButton()).toBeEnabled();

    fireEvent.click(within(alert).getByRole('button', { name: 'Thử lại' }));
    await vi.waitFor(() =>
      expect(router.state.location.pathname).toBe('/dang-nhap'),
    );
    expect(api.logoutCalls).toBe(2);
  });

  it('PL-13 F1-F trang con của khung Lễ tân ném lỗi: khung và nút Đăng xuất còn, lỗi trong vùng nội dung', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    signedInAs('LeTan');
    function Broken(): never {
      throw new Error('chi tiết nội bộ');
    }
    const routes = createAppRoutes();
    // Gắn trang hỏng vào đúng chỗ module khác sẽ cắm trang Lễ tân (mảng con của route bọc lỗi, cạnh RECEPTION_ROUTES)
    const receptionRoute = routes[0].children
      ?.flatMap((route) => route.children ?? [])
      .find((route) => route.path === ROLE_HOME_PATHS.LeTan);
    const pages = receptionRoute?.children?.[0].children;
    pages?.push({ path: 'hong', element: <Broken /> });
    onTestFinished(() => void pages?.pop());
    renderAt(`${ROLE_HOME_PATHS.LeTan}/hong`, routes);

    const alert = await findPageError(new Error());
    expect(screen.queryByText(/chi tiết nội bộ/)).toBeNull();
    const aside = await receptionShell();
    expect(screen.getByRole('main')).toContainElement(alert);
    expect(aside).not.toContainElement(alert);
    expect(logoutButtons()).toHaveLength(1);
  });

  it('PL-14 đường lạ trong khu Lễ tân: trang 404 của gốc, không có khung', async () => {
    signedInAs('LeTan');
    renderAt(`${ROLE_HOME_PATHS.LeTan}/duong-la`);
    expect(
      await screen.findByRole('heading', { name: 'Không tìm thấy trang' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('complementary', { name: 'Điều hướng Lễ tân' }),
    ).toBeNull();
  });

  it('PL-15 KG-09 thứ tự phần tử nhận focus của khung Lễ tân theo Figma; mọi nút có tên', async () => {
    signedInAs('LeTan');
    renderAt(RECEPTION_PATHS.lookup);
    await screen.findByRole('heading', { name: 'Tra cứu bệnh nhân' });
    const focusable = Array.from(
      document.querySelectorAll<HTMLElement>('a[href], button:not([disabled])'),
    ).map((element) => element.textContent?.trim());
    // Đổi có duyệt ở patient F4: "Thông tin cá nhân" nay là liên kết nhận focus, đứng sau "Tra cứu bệnh nhân" như thứ tự menu Figma
    expect(focusable).toEqual([
      'CLINIX',
      // Đổi ở dashboard F3: "Tổng quan" có trang, là mục đầu của menu
      'Tổng quan',
      // Đổi có duyệt ở booking F8: "Quản lý lịch hẹn" có trang, đứng đầu danh sách mục theo thứ tự menu Figma
      'Quản lý lịch hẹn',
      'Tra cứu bệnh nhân',
      // Đổi có duyệt ở doctor F5: "Lịch làm việc bác sĩ" có trang, đứng giữa hai mục trên theo thứ tự menu Figma
      'Lịch làm việc bác sĩ',
      // Đổi ở reschedule F4: "Yêu cầu đổi lịch" có trang, đứng sau "Lịch làm việc bác sĩ" và trước "Thông báo" theo thứ tự menu Figma
      'Yêu cầu đổi lịch',
      // Đổi ở chat F1 (27/11/2026): "Tin nhắn" có trang, đứng sau "Yêu cầu đổi lịch" và trước "Thông báo"
      'Tin nhắn',
      // Đổi ở notification F1: "Thông báo" là liên kết theo thứ tự menu; chuông (liên kết chỉ có biểu tượng, tên truy cập ở `aria-label`) đứng trước nút Đăng xuất của thanh trên
      'Thông báo',
      'Thông tin cá nhân',
      // Thanh bên không còn nút Đăng xuất (14/12/2026): sau mục menu cuối chỉ còn thanh trên (chuông rồi Đăng xuất)
      '',
      'Đăng xuất',
    ]);
    for (const button of screen.getAllByRole('button')) {
      expect(button).toHaveAccessibleName();
    }
  });
});

// patient F11 (TRACKING F11-G): ngăn kéo màn hẹp của hai khung qua router thật. Các ca trên chạy ở màn rộng (happy-dom 1024px);
// ca dưới giả `matchMedia` ở 390px (afterEach ở đầu file đã gỡ). Mã ca PL-nn tiếp nối là [đề xuất].
describe('màn hẹp của hai khung', () => {
  const openDrawer = async (label: string) => {
    fireEvent.click(screen.getByRole('button', { name: 'Mở menu' }));
    return screen.findByRole('dialog', { name: label });
  };
  const menuLabels = (dialog: HTMLElement) =>
    within(within(dialog).getByRole('navigation', { name: 'Menu chính' }))
      .getAllByRole('listitem')
      .map((item) => item.textContent?.replace(' (chưa được triển khai)', ''));

  it('PL-16 KG-08 Bệnh nhân 390px: không có thanh bên, "Mở menu" mở ngăn kéo "Điều hướng Bệnh nhân" đủ 7 mục; chọn mục thì đóng', async () => {
    fakeMatchMedia(390);
    signedInAs('BenhNhan');
    const router = renderAt(PATIENT_PATHS.profile);
    await screen.findByRole('heading', { name: 'Hồ sơ người khám' });
    expect(screen.queryByRole('complementary')).toBeNull();

    const dialog = await openDrawer('Điều hướng Bệnh nhân');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(within(dialog).getByText('Họ tên BenhNhan')).toBeInTheDocument();
    expect(menuLabels(dialog)).toEqual(PATIENT_MENU);
    expect(
      within(dialog).getByRole('link', { name: 'Về trang chủ' }),
    ).toHaveAttribute('href', '/');

    fireEvent.click(
      within(dialog).getByRole('link', { name: 'Hồ sơ người khám' }),
    );
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(router.state.location.pathname).toBe(PATIENT_PATHS.profile);
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Mở menu' }),
    );
  });

  it('PL-17 KG-08 Lễ tân 390px: ngăn kéo "Điều hướng Lễ tân" đủ 8 mục, không có "Về trang chủ"; Esc đóng', async () => {
    fakeMatchMedia(390);
    signedInAs('LeTan');
    renderAt(RECEPTION_PATHS.lookup);
    await screen.findByRole('heading', { name: 'Tra cứu bệnh nhân' });
    expect(screen.queryByRole('complementary')).toBeNull();

    const dialog = await openDrawer('Điều hướng Lễ tân');
    expect(within(dialog).getByText('Họ tên LeTan')).toBeInTheDocument();
    expect(within(dialog).getByText(ROLE_LABELS.LeTan)).toBeInTheDocument();
    expect(menuLabels(dialog)).toEqual(RECEPTION_MENU);
    expect(
      within(dialog).queryByRole('link', { name: 'Về trang chủ' }),
    ).toBeNull();
    fireEvent.keyDown(document.activeElement ?? document.body, {
      key: 'Escape',
    });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('PL-18 KG-05 Bệnh nhân 390px: ngăn kéo không có nút Đăng xuất; Đăng xuất ở thanh trên bị 500 ⇒ dải lỗi + "Thử lại" ngoài ngăn kéo; Thử lại về đăng nhập', async () => {
    api.startSession();
    await restoreSession();
    api.failNext('/auth/logout', () => apiError(500, 'LOI_HE_THONG'));
    fakeMatchMedia(390);
    const router = renderAt(PATIENT_PATHS.profile);
    await screen.findByRole('heading', { name: 'Hồ sơ người khám' });

    const dialog = await openDrawer('Điều hướng Bệnh nhân');
    expect(
      within(dialog).queryByRole('button', { name: 'Đăng xuất' }),
    ).toBeNull();
    fireEvent.keyDown(document.activeElement ?? document.body, {
      key: 'Escape',
    });
    expect(screen.queryByRole('dialog')).toBeNull();

    fireEvent.click(logoutButton());
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Không đăng xuất được, vui lòng thử lại');
    expect(screen.getAllByRole('alert')).toHaveLength(1);
    expect(screen.getByRole('banner').parentElement).toContainElement(alert);
    expect(router.state.location.pathname).toBe(PATIENT_PATHS.profile);

    fireEvent.click(within(alert).getByRole('button', { name: 'Thử lại' }));
    await vi.waitFor(() =>
      expect(router.state.location.pathname).toBe('/dang-nhap'),
    );
    expect(api.logoutCalls).toBe(2);
    expect(document.body.style.overflow).toBe('');
  });

  it('PL-19 KG-05 Lễ tân 390px: Đăng xuất ở thanh trên bị 500 ⇒ dải lỗi nhìn thấy; bấm lại rồi mở ngăn kéo (không có nút Đăng xuất) ⇒ một request', async () => {
    api = createFakeAuthApi({
      vaiTro: 'LeTan',
      hoTen: 'Lễ tân mẫu',
      daXacMinhEmail: true,
    });
    // Đổi có duyệt ở patient F3: trang Hồ sơ người khám thật gọi GET /api/profile (fake auth trả { ok: true } hoặc 401 cho đường dẫn này), nên ca PL-01, PL-01b, PL-04, PL-16, PL-18 cần /profile giả.
    vi.stubGlobal('fetch', vi.fn(createFakeProfileApi(api.fetch).fetch));
    api.startSession();
    await restoreSession();
    expect(getAuthState().user?.vaiTro).toBe('LeTan');
    const confirmSpy = vi.fn(() => true);
    vi.stubGlobal('confirm', confirmSpy);
    api.failNext('/auth/logout', () => apiError(500, 'LOI_HE_THONG'));
    fakeMatchMedia(390);
    const router = renderAt(RECEPTION_PATHS.lookup);
    await screen.findByRole('heading', { name: 'Tra cứu bệnh nhân' });

    // Chỉ có nút Đăng xuất ở thanh trên
    fireEvent.click(logoutButton());
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Không đăng xuất được, vui lòng thử lại');
    expect(alert.closest('[hidden]')).toBeNull();
    expect(screen.getByRole('banner').parentElement).toContainElement(alert);
    expect(api.logoutCalls).toBe(1);

    const release = api.hold('/auth/logout');
    const topbar = logoutButton();
    fireEvent.click(topbar);
    expect(topbar).toBeDisabled();
    const dialog = await openDrawer('Điều hướng Lễ tân');
    // Ngăn kéo không có nút Đăng xuất; bấm lại nút thanh trên đang khoá không gửi thêm
    expect(
      within(dialog).queryByRole('button', { name: 'Đăng xuất' }),
    ).toBeNull();
    fireEvent.click(topbar);
    await vi.waitFor(() => expect(api.logoutCalls).toBe(2));
    await act(async () => {
      release(204, null);
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    await vi.waitFor(() =>
      expect(router.state.location.pathname).toBe('/dang-nhap'),
    );
    expect(api.logoutCalls).toBe(2);
    expect(confirmSpy).not.toHaveBeenCalled();
    expect(document.body.style.overflow).toBe('');
  });
});

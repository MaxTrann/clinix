import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import {
  createMemoryRouter,
  type NonIndexRouteObject,
  type RouteObject,
} from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { createAppRoutes } from '../../../router/routes';
import {
  bookingConfirmPath,
  bookingInfoPath,
} from '../../../shared/routes/booking-paths';
import { PATIENT_WALLET_PATH } from '../../../shared/routes/wallet-paths';
import { createFakeAuthApi } from '../../../test/fake-auth-api';
import { resetAuthForTest } from '../../auth/auth-session';
import { setAuthState, type AuthUser } from '../../auth/auth-store';
import { RequireAuth } from '../../auth';
import { rememberBookingReturn } from '../../payment';
import {
  WALLET_SHORT,
  createFakeBookingApi,
  makeCheckResult,
} from '../testing/fake-booking-api';
import { useBookingDraft } from './booking-draft-context';
import { BOOKING_WIZARD_ROUTES } from './wizard-routes';

// Quay lại THẲNG Bước 5 sau khi nạp ví (Đại duyệt 14/12/2026): Bước 5 khôi phục bản nháp (hồ sơ người khám, lý do khám) từ chỗ nhớ của nút "Nạp tiền vào ví" rồi XOÁ kho ngay.
// Đi qua ứng dụng thật (`createAppRoutes`) với API giả, như `wizard-routes.test.tsx`. Mã ca QLN-55 đến QLN-59 là [đề xuất] (chưa có trong PLAN).
// Chủ sở hữu kho là `taiKhoanId` của `/auth/me` (14/12/2026, thay cho băm họ tên): `TK` là id GIẢ của người đang đăng nhập, `TK_KHAC` của một tài khoản khác CÙNG họ tên.
const HO_TEN = 'Nguyễn Thị Bệnh Nhân Mẫu';
const TK = '101';
const TK_KHAC = '202';
const LY_DO = 'đau ngực dữ dội, khó thở về đêm';
const KEY = 'clinix.quayLaiDatLich';
const CHOICE = { groupId: '3', serviceId: '17' };
const STEP5 = bookingConfirmPath('5', CHOICE);
const STEP4 = bookingInfoPath('5', CHOICE);

let booking: ReturnType<typeof createFakeBookingApi>;

function renderApp(path: string) {
  const router = createMemoryRouter(createAppRoutes(), {
    initialEntries: [path],
  });
  render(<RouterProvider router={router} />);
  return router;
}
const here = (router: ReturnType<typeof renderApp>) => {
  const { pathname, search } = router.state.location;
  return pathname + search;
};
const remember = (
  patch: Partial<Parameters<typeof rememberBookingReturn>[0]> = {},
  nowMs = Date.now(),
) =>
  rememberBookingReturn(
    {
      khungGioId: '5',
      choice: CHOICE,
      hoSoNguoiThanId: '101',
      lyDoKham: LY_DO,
      taiKhoanId: TK,
      ...patch,
    },
    nowMs,
  );
// Sửa tay một vài trường của bản đã ghi
function tamper(patch: Record<string, unknown>) {
  const raw = window.sessionStorage.getItem(KEY);
  window.sessionStorage.setItem(
    KEY,
    JSON.stringify({ ...JSON.parse(raw ?? '{}'), ...patch }),
  );
}
const storageLength = () => window.sessionStorage.length;

beforeEach(() => {
  resetAuthForTest();
  setAuthState({
    status: 'authenticated',
    user: {
      vaiTro: 'BenhNhan',
      hoTen: HO_TEN,
      taiKhoanId: TK,
      daXacMinhEmail: true,
    },
  });
  booking = createFakeBookingApi(createFakeAuthApi().fetch);
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL, init?: RequestInit) =>
      String(input).includes('/public/')
        ? Promise.resolve(new Response('{}', { status: 500 }))
        : booking.fetch(input, init),
    ),
  );
  window.localStorage.clear();
  window.sessionStorage.clear();
});
afterEach(() => {
  vi.restoreAllMocks();
  resetAuthForTest();
  vi.unstubAllGlobals();
  window.sessionStorage.clear();
});

describe('QLN-55 khôi phục thành công: Bước 5 hiện đúng hồ sơ và lý do khám, kho TRỐNG ngay sau đó', () => {
  it('QLN-55 ★ hồ sơ người thân và lý do khám đúng như trước khi đi nạp: ở lại Bước 5 (không qua Bước 4), `checks` nhận đúng hồ sơ, kho trống, không có lời gọi ghi', async () => {
    remember();
    const router = renderApp(STEP5);

    const body = await screen.findByTestId('booking-step-5-body');
    expect(body).toHaveAttribute('data-reference', '5');
    expect(here(router)).toBe(STEP5);
    expect(await screen.findByText(LY_DO)).toBeInTheDocument();
    // Không có lần nào về Bước 4: mục lịch sử không bị thay
    expect(router.state.historyAction).toBe('POP');
    await waitFor(() => expect(booking.checkBodies.length).toBeGreaterThan(0));
    expect(booking.checkBodies.at(-1)).toMatchObject({
      khungGioId: '5',
      hoSoNguoiThanId: '101',
    });
    // Kho chỉ giữ lý do khám tới lúc quay lại Bước 5: xoá NGAY
    await waitFor(() => expect(storageLength()).toBe(0));
    expect(window.localStorage.length).toBe(0);
    expect(booking.bookingWrites()).toEqual([]);
    expect(booking.count('POST', '/booking/appointments')).toBe(0);
    // Chưa có hộp "Ví còn thiếu" nào ghi lại kho: chỉ bấm nút mới ghi
    expect(storageLength()).toBe(0);
  });

  it('QLN-55 ★ bản thân và không nhập lý do (`null`, `null`) vẫn khôi phục: hàng "Lý do khám" là "Không nhập", `checks` nhận hoSoNguoiThanId null', async () => {
    remember({ hoSoNguoiThanId: null, lyDoKham: null });
    const router = renderApp(STEP5);

    await screen.findByTestId('booking-step-5-body');
    expect(here(router)).toBe(STEP5);
    expect(await screen.findByText('Không nhập')).toBeInTheDocument();
    await waitFor(() => expect(booking.checkBodies.length).toBeGreaterThan(0));
    expect(booking.checkBodies.at(-1)).toMatchObject({
      khungGioId: '5',
      hoSoNguoiThanId: null,
    });
    await waitFor(() => expect(storageLength()).toBe(0));
  });

  it('QLN-55 khôi phục xong rồi bấm xác nhận ⇒ tạo lịch đúng MỘT lần với đúng hồ sơ và lý do khám đã khôi phục', async () => {
    remember();
    renderApp(STEP5);
    await screen.findByText(LY_DO);
    const confirm = await screen.findByRole('button', {
      name: /^Xác nhận/,
    });
    await waitFor(() => expect(confirm).toBeEnabled());
    fireEvent.click(confirm);
    await waitFor(() => expect(booking.createBodies).toHaveLength(1));
    expect(booking.createBodies[0]).toEqual({
      khungGioId: '5',
      hoSoNguoiThanId: '101',
      lyDoKham: LY_DO,
    });
    expect(storageLength()).toBe(0);
  });
});

describe('QLN-56 không đủ điều kiện ⇒ KHÔNG khôi phục: về Bước 4 như khi thiếu bản nháp, XOÁ kho, không lộ lý do khám', () => {
  async function expectBackAtStep4(
    router: ReturnType<typeof renderApp>,
    path = STEP4,
  ) {
    await screen.findByTestId('booking-step-4-body');
    await waitFor(() => expect(here(router)).toBe(path));
    expect(screen.queryByTestId('booking-step-5-body')).toBeNull();
    expect(document.body.textContent).not.toContain(LY_DO);
    await waitFor(() => expect(storageLength()).toBe(0));
    expect(booking.bookingWrites()).toEqual([]);
  }

  it('QLN-56 ★ khung giờ trên URL khác khung giờ trong kho', async () => {
    remember();
    const router = renderApp(bookingConfirmPath('6', CHOICE));
    await expectBackAtStep4(router, bookingInfoPath('6', CHOICE));
  });

  it('QLN-56 ★ khác tài khoản (CÙNG họ tên, KHÁC taiKhoanId): không khôi phục, kho bị xoá, chữ lý do khám của người kia không hiện', async () => {
    remember();
    setAuthState({
      status: 'authenticated',
      user: {
        vaiTro: 'BenhNhan',
        hoTen: HO_TEN,
        taiKhoanId: TK_KHAC,
        daXacMinhEmail: true,
      },
    });
    const router = renderApp(STEP5);
    await expectBackAtStep4(router);
  });

  it('QLN-56 chưa biết taiKhoanId (API cũ chưa trả mã trong lúc triển khai) ⇒ không khôi phục, kho bị xoá, không ném lỗi', async () => {
    remember();
    setAuthState({
      status: 'authenticated',
      user: {
        vaiTro: 'BenhNhan',
        hoTen: HO_TEN,
        // Mô phỏng API cũ: `/auth/me` chưa có khoá này nên giá trị là undefined lúc chạy
        taiKhoanId: undefined as unknown as AuthUser['taiKhoanId'],
        daXacMinhEmail: true,
      },
    });
    const router = renderApp(STEP5);
    await expectBackAtStep4(router);
  });

  it('QLN-56 kho của bản trước (nhãn băm họ tên ở khoá `chuSoHuu`, không có `taiKhoanId`) ⇒ không khôi phục, kho bị xoá', async () => {
    remember();
    const old = JSON.parse(window.sessionStorage.getItem(KEY) ?? '{}');
    delete old.taiKhoanId;
    window.sessionStorage.setItem(
      KEY,
      JSON.stringify({ ...old, chuSoHuu: 'a1b2c3d4' }),
    );
    const router = renderApp(STEP5);
    await expectBackAtStep4(router);
  });

  it('QLN-56 hết hạn (quá 30 phút)', async () => {
    remember({}, Date.now() - 31 * 60 * 1000);
    const router = renderApp(STEP5);
    await expectBackAtStep4(router);
  });

  it.each<[string, unknown]>([
    ['dài hơn 500 điểm mã', 'a'.repeat(501)],
    ['có ký tự điều khiển (Tab)', 'đau\tđầu'],
    ['là chuỗi rỗng', ''],
    ['không phải chuỗi', 12345],
    ['chưa chuẩn hoá (thừa khoảng trắng đầu)', ` ${LY_DO}`],
  ])('QLN-56 lý do khám hỏng: %s', async (_name, lyDoKham) => {
    remember();
    tamper({ lyDoKham });
    const router = renderApp(STEP5);
    await expectBackAtStep4(router);
  });

  it.each<[string, unknown]>([
    ['là chữ', 'abc'],
    ['là số', 101],
    ['bằng 0', '0'],
    ['là địa chỉ ngoài', '//evil.com'],
  ])('QLN-56 id hồ sơ người khám hỏng: %s', async (_name, hoSoNguoiThanId) => {
    remember();
    tamper({ hoSoNguoiThanId });
    const router = renderApp(STEP5);
    await expectBackAtStep4(router);
    expect(
      booking.checkBodies.every((b) => b.hoSoNguoiThanId !== '//evil.com'),
    ).toBe(true);
  });

  it('QLN-56 ★ sửa tay khung giờ thành `//evil.com`: không bao giờ thành địa chỉ, ở lại trong `/dat-lich/`', async () => {
    remember();
    tamper({ khungGioId: '//evil.com' });
    const router = renderApp(STEP5);
    await expectBackAtStep4(router);
    expect(here(router)).toMatch(/^\/dat-lich\/thong-tin\?khungGioId=5/);
  });

  it('QLN-56 kho bị chặn (truy cập sessionStorage ném lỗi): không vỡ trang, về Bước 4', async () => {
    remember();
    vi.spyOn(window, 'sessionStorage', 'get').mockImplementation(() => {
      throw new DOMException('bị chặn', 'SecurityError');
    });
    const router = renderApp(STEP5);
    await screen.findByTestId('booking-step-4-body');
    await waitFor(() => expect(here(router)).toBe(STEP4));
    expect(document.body.textContent).not.toContain(LY_DO);
  });
});

describe('QLN-57 kho TRỐNG: Bước 5 không chạm kho (XNS-08)', () => {
  it('QLN-57 ★ mở Bước 5 khi chưa có bản nháp và kho trống ⇒ về Bước 4; `sessionStorage` và `localStorage` vẫn 0, không `setItem` và không `removeItem`', async () => {
    // Kho giả đếm lời gọi ghi và xoá (thay `window.sessionStorage` bằng getter giả)
    const calls = { setItem: 0, removeItem: 0 };
    const items: Record<string, string> = {};
    const stub = {
      get length() {
        return Object.keys(items).length;
      },
      getItem: (key: string) => items[key] ?? null,
      setItem: (key: string, value: string) => {
        calls.setItem += 1;
        items[key] = value;
      },
      removeItem: (key: string) => {
        calls.removeItem += 1;
        delete items[key];
      },
      clear: () => undefined,
      key: () => null,
    } as unknown as Storage;
    vi.spyOn(window, 'sessionStorage', 'get').mockReturnValue(stub);
    const router = renderApp(STEP5);
    await screen.findByTestId('booking-step-4-body');
    await waitFor(() => expect(here(router)).toBe(STEP4));
    expect(calls).toEqual({ setItem: 0, removeItem: 0 });
    expect(stub.length).toBe(0);
    expect(window.localStorage.length).toBe(0);
  });
});

// Vòng đi trọn trong ứng dụng: Bước 5 thiếu tiền ⇒ bấm "Nạp tiền vào ví" ⇒ rời wizard (bản nháp ở bộ nhớ mất) ⇒ quay lại URL Bước 5 ⇒ khôi phục
function DraftSetter() {
  const { setDraft } = useBookingDraft();
  return (
    <button
      type="button"
      onClick={() =>
        setDraft({ khungGioId: '5', hoSoNguoiThanId: '101', lyDoKham: LY_DO })
      }
    >
      Ghi nháp
    </button>
  );
}

function renderWithDraftSetter() {
  const [layout] = BOOKING_WIZARD_ROUTES as NonIndexRouteObject[];
  const routes: RouteObject[] = [
    {
      element: <RequireAuth roles={['BenhNhan']} />,
      children: [
        {
          ...layout,
          children: [
            ...(layout.children ?? []),
            { path: '/thu-ghi-nhap', element: <DraftSetter /> },
          ],
        },
        { path: PATIENT_WALLET_PATH, element: <p>Trang Ví của tôi</p> },
      ],
    },
  ];
  const router = createMemoryRouter(routes, {
    initialEntries: ['/thu-ghi-nhap'],
  });
  render(<RouterProvider router={router} />);
  return router;
}

describe('QLN-58 vòng trọn: thiếu tiền ⇒ nạp ⇒ quay lại Bước 5', () => {
  it('QLN-58 ★ bấm "Nạp tiền vào ví" ghi đủ năm trường; rời wizard rồi vào lại Bước 5 ⇒ khôi phục đúng hồ sơ và lý do khám, kho trống', async () => {
    booking.check = makeCheckResult(WALLET_SHORT);
    const router = renderWithDraftSetter();
    fireEvent.click(await screen.findByRole('button', { name: 'Ghi nháp' }));
    // Có nhóm và dịch vụ trên URL, như khi đi từ Bước 3
    await act(async () => {
      await router.navigate(STEP5);
    });
    await screen.findByTestId('booking-step-5-body');
    // Chưa bấm gì ⇒ kho trống (XNS-08)
    expect(storageLength()).toBe(0);
    const topup = await screen.findByRole('link', { name: 'Nạp tiền vào ví' });
    fireEvent.click(topup);
    await screen.findByText('Trang Ví của tôi');

    expect(storageLength()).toBe(1);
    expect(JSON.parse(window.sessionStorage.getItem(KEY) ?? '')).toMatchObject({
      khungGioId: '5',
      nhomId: '3',
      dichVuId: '17',
      hoSoNguoiThanId: '101',
      lyDoKham: LY_DO,
    });

    // Rời wizard: layout gỡ, bản nháp ở bộ nhớ mất. Quay lại đúng URL Bước 5 (như bấm "Quay lại đặt lịch")
    await act(async () => {
      await router.navigate(STEP5);
    });
    await screen.findByTestId('booking-step-5-body');
    expect(here(router)).toBe(STEP5);
    expect(await screen.findByText(LY_DO)).toBeInTheDocument();
    await waitFor(() => expect(storageLength()).toBe(0));
  });

  it('QLN-58 ★ như VNPay tải lại cả trang: dựng ứng dụng mới ở đúng URL Bước 5 với kho đã ghi ⇒ khôi phục đúng, kho trống', async () => {
    booking.check = makeCheckResult(WALLET_SHORT);
    const first = renderWithDraftSetter();
    fireEvent.click(await screen.findByRole('button', { name: 'Ghi nháp' }));
    await act(async () => {
      await first.navigate(STEP5);
    });
    fireEvent.click(
      await screen.findByRole('link', { name: 'Nạp tiền vào ví' }),
    );
    await screen.findByText('Trang Ví của tôi');
    const saved = window.sessionStorage.getItem(KEY);
    expect(saved).not.toBeNull();
    cleanup();

    // Tải lại = dựng ứng dụng mới: bộ nhớ của trang mất, chỉ còn `sessionStorage`
    const reloaded = renderApp(STEP5);
    await screen.findByTestId('booking-step-5-body');
    expect(here(reloaded)).toBe(STEP5);
    expect(await screen.findByText(LY_DO)).toBeInTheDocument();
    await waitFor(() => expect(storageLength()).toBe(0));
    expect(booking.bookingWrites()).toEqual([]);
  });

  it('QLN-58 ★ người dùng KHÁC (CÙNG họ tên, KHÁC taiKhoanId) đăng nhập trong cùng tab rồi vào Bước 5 ⇒ không thấy lý do khám của người trước, kho bị xoá', async () => {
    booking.check = makeCheckResult(WALLET_SHORT);
    const first = renderWithDraftSetter();
    fireEvent.click(await screen.findByRole('button', { name: 'Ghi nháp' }));
    await act(async () => {
      await first.navigate(STEP5);
    });
    fireEvent.click(
      await screen.findByRole('link', { name: 'Nạp tiền vào ví' }),
    );
    await screen.findByText('Trang Ví của tôi');
    expect(storageLength()).toBe(1);
    cleanup();

    setAuthState({
      status: 'authenticated',
      user: {
        vaiTro: 'BenhNhan',
        hoTen: HO_TEN,
        taiKhoanId: TK_KHAC,
        daXacMinhEmail: true,
      },
    });
    const second = renderApp(STEP5);
    await screen.findByTestId('booking-step-4-body');
    await waitFor(() => expect(here(second)).toBe(STEP4));
    expect(document.body.textContent).not.toContain(LY_DO);
    await waitFor(() => expect(storageLength()).toBe(0));
  });

  it('QLN-59 ★ ĐỔI HỌ TÊN giữa lúc đi nạp (cùng taiKhoanId) vẫn khôi phục đúng hồ sơ và lý do khám, kho trống', async () => {
    remember();
    setAuthState({
      status: 'authenticated',
      user: {
        vaiTro: 'BenhNhan',
        hoTen: 'Tên Đã Đổi Giữa Chừng',
        taiKhoanId: TK,
        daXacMinhEmail: true,
      },
    });
    const router = renderApp(STEP5);

    await screen.findByTestId('booking-step-5-body');
    expect(here(router)).toBe(STEP5);
    expect(await screen.findByText(LY_DO)).toBeInTheDocument();
    await waitFor(() => expect(storageLength()).toBe(0));
  });
});

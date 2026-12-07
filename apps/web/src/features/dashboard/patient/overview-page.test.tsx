import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createAppRoutes } from '../../../router/routes';
import { NETWORK_ERROR_MESSAGE } from '../../../shared/api/error-message';
import {
  BOOKING_PATH,
  bookingPaymentPath,
  PATIENT_APPOINTMENTS_PATH,
  PATIENT_PROFILE_PATH,
  patientAppointmentDetailPath,
} from '../../../shared/routes/booking-paths';
import { PATIENT_WALLET_PATH } from '../../../shared/routes/wallet-paths';
import { createFakeAuthApi } from '../../../test/fake-auth-api';
import { fakeMatchMedia } from '../../../test/fake-match-media';
import { resetAuthForTest, restoreSession } from '../../auth/auth-session';
import type { VaiTro } from '../../auth';
import {
  createFakeProfileApi,
  type FakeRelative,
} from '../../patient/testing/fake-profile-api';
import { PATIENT_TEXT as TEXT } from './overview-text';

// dashboard F5 — trang Tổng quan Bệnh nhân qua ROUTER THẬT (khung Bệnh nhân, `RequireAuth`, `lazy`) với API giả: DBN-01…DBN-08, DNV-03, DNV-04, DNV-06…DNV-08
// (PLAN dashboard 7.10, 7.12, mức GỌN); bố cục theo Figma 408:2 và mã Make (01/12/2026): DBN-09, DBN-10 là `[đề xuất]`. Dữ liệu giả theo ĐÚNG hình dạng
// của các API thật (13 khoá một lịch, 7 khoá ví, 7 khoá một người thân), tự viết ở đây.
// Đồng hồ giả chỉ thay `Date`: 04/12/2026 10:00 giờ Việt Nam (Thứ 6). DNV-05 phủ ở `features/auth` (LP-78, AU-74, BRT-08).

const NOW = new Date('2026-12-04T10:00:00+07:00');
const vn = (date: string, time: string) =>
  new Date(`${date}T${time}:00+07:00`).toISOString();

const appointment = (over: Record<string, unknown>) => ({
  maLichHen: 'LH-A1',
  trangThai: 'DaXacNhan',
  thoiGian: vn('2026-12-05', '08:30'),
  bacSi: 'Nguyễn Văn An',
  chucDanhBacSi: 'ThS_BS',
  chuyenKhoa: 'Nội tổng quát',
  chiNhanh: 'Chi nhánh A',
  dichVu: 'Khám tổng quát',
  nguoiKham: { hoTen: 'Bệnh nhân mẫu', laBanThan: true },
  giaSnapshot: '300000.00',
  tienCoc: '50000.00',
  hanThanhToan: null,
  choPhepHuy: true,
  ...over,
});
const THREE = [
  appointment({
    maLichHen: 'LH-P1',
    trangThai: 'ChoThanhToan',
    thoiGian: vn('2026-12-04', '14:00'),
    hanThanhToan: vn('2026-12-04', '10:15'),
  }),
  appointment({}),
  appointment({
    maLichHen: 'LH-C3',
    trangThai: 'DaTiepDon',
    thoiGian: vn('2026-12-06', '09:00'),
    bacSi: 'Trần Thị Bình',
    chucDanhBacSi: 'BS_CKII',
    chuyenKhoa: 'Nhi',
    nguoiKham: { hoTen: 'Bé Na', laBanThan: false },
  }),
];
const upcoming = (
  total: number,
  items = THREE.slice(0, Math.min(total, 3)),
) => ({
  items,
  total,
  page: 1,
  pageSize: 3,
  demTheoTrangThai: {
    ChoThanhToan: 1,
    DaXacNhan: 1,
    DaTiepDon: 1,
    HoanThanh: 0,
    DaHuy: 0,
    VangMat: 0,
  },
});
const wallet = (soDuKhaDung: string, soTienDangGiu: string) => ({
  soDuKhaDung,
  soTienDangGiu,
  soDu: '0.00',
  napChoXacNhan: '0.00',
  yeuCauRutGanNhat: null,
  hanMucNap: { toiThieu: '10000.00', toiDa: '50000000.00' },
  congThanhToan: [],
});
const history = (completed: number) => ({
  items: [],
  total: completed,
  page: 1,
  pageSize: 1,
  demTheoTrangThai: {
    ChoThanhToan: 0,
    DaXacNhan: 0,
    DaTiepDon: 0,
    HoanThanh: completed,
    DaHuy: 2,
    VangMat: 1,
  },
});
const relative = (id: string, trangThaiHieuLuc: boolean): FakeRelative => ({
  hoSoNguoiThanId: id,
  hoTen: `Người thân ${id}`,
  moiQuanHe: 'Con',
  gioiTinh: 'Nu',
  ngaySinh: '2018-01-01',
  soDienThoai: null,
  trangThaiHieuLuc,
});
// Hai hồ sơ còn hiệu lực, một đã ngừng (không đếm)
const RELATIVES = [
  relative('1', true),
  relative('2', true),
  relative('3', false),
];

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

let api: ReturnType<typeof createFakeAuthApi>;
let urls: string[];
// Lời gọi "Lịch sử" (`nhom=LichSu`) trả riêng: cùng đường dẫn với "Sắp tới" nên không xếp chung hàng `failNext`
let answerHistory: () => Response;

async function signIn(vaiTro: VaiTro = 'BenhNhan') {
  vi.useFakeTimers({ toFake: ['Date'], shouldAdvanceTime: true });
  vi.setSystemTime(NOW);
  resetAuthForTest();
  api = createFakeAuthApi({
    vaiTro,
    hoTen: 'Bệnh nhân mẫu',
    daXacMinhEmail: true,
  });
  urls = [];
  answerHistory = () => json(history(8));
  // Hồ sơ người khám (DNV-07) và người thân gọi /api/profile, /api/patient/relatives: bọc bộ giả của patient quanh bộ giả auth
  const profile = createFakeProfileApi(api.fetch, {}, RELATIVES);
  const seen = urls;
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      seen.push(url);
      if (url.includes('/patient/appointments') && url.includes('nhom=LichSu'))
        return Promise.resolve(answerHistory());
      return profile.fetch(input, init);
    }),
  );
  Object.defineProperty(navigator, 'locks', {
    configurable: true,
    value: undefined,
  });
  api.startSession();
  await restoreSession();
}

function answer({
  appointments = upcoming(3),
  balance = wallet('1250000.00', '50000.00'),
}: { appointments?: unknown; balance?: unknown } = {}) {
  api.failNext('/patient/appointments', () => json(appointments));
  api.failNext('/patient/wallet', () => json(balance));
}

function renderAt(path: string) {
  const router = createMemoryRouter(createAppRoutes(), {
    initialEntries: ['/', path],
    initialIndex: 1,
  });
  render(<RouterProvider router={router} />);
  return router;
}

const SOURCES = [
  '/patient/appointments',
  '/patient/wallet',
  '/patient/relatives',
];
const callsTo = (path: string) =>
  urls
    .filter((url) => url.split('?')[0]?.endsWith(path))
    .map((url) =>
      Object.fromEntries(new URL(url, 'http://web.invalid').searchParams),
    );
const findRegion = (name: string) => screen.findByRole('region', { name });
const region = (name: string) => screen.getByRole('region', { name });
const UPCOMING = 'Lịch hẹn sắp tới';
const STATS = 'Số liệu';
/** Thẻ số theo nhãn */
const stat = (label: string) => {
  const found = within(within(region(STATS)).getByRole('list'))
    .getAllByRole('listitem')
    .find((item) => item.textContent?.includes(label));
  if (!found) throw new Error(`Không có thẻ ${label}`);
  return found;
};
const statValue = (label: string) =>
  (stat(label).textContent ?? '').replace(label, '');
// Bốn nguồn đã về: không thẻ số nào còn "…"
async function ready() {
  await findRegion(STATS);
  await waitFor(() =>
    expect(within(region(STATS)).queryByText('…')).toBeNull(),
  );
}
const cards = () =>
  within(within(region(UPCOMING)).getByRole('list')).getAllByRole('listitem');

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('dashboard F5 — trang mở đầu và điều hướng', () => {
  it('DNV-03: Bệnh nhân vào /benh-nhan ⇒ ở lại (không replace), "Tổng quan" sáng, menu bảy mục (DMT-02) và "Về trang chủ", mỗi nguồn MỘT lời gọi', async () => {
    await signIn();
    answer();
    const router = renderAt('/benh-nhan');
    expect(
      await screen.findByRole('heading', { level: 1, name: /^Xin chào, / }),
    ).toBeInTheDocument();
    await ready();
    expect(router.state.location.pathname).toBe('/benh-nhan');
    expect(router.state.historyAction).toBe('POP');
    expect(
      screen.getByText('Hôm nay là Thứ 6, 04/12/2026'),
    ).toBeInTheDocument();
    const aside = screen.getByRole('complementary', {
      name: 'Điều hướng Bệnh nhân',
    });
    const nav = within(aside).getByRole('navigation', { name: 'Menu chính' });
    expect(within(nav).getAllByRole('listitem')).toHaveLength(7);
    expect(
      within(nav).getByRole('link', { name: 'Tổng quan' }),
    ).toHaveAttribute('aria-current', 'page');
    expect(
      within(aside).getByRole('link', { name: 'Về trang chủ' }),
    ).toBeInTheDocument();
    // "Sắp tới" (3 mục) và "Lịch sử" (chỉ lấy số đếm) là HAI lời gọi cùng đường dẫn
    const appointmentCalls = callsTo('/patient/appointments');
    expect(appointmentCalls).toHaveLength(2);
    expect(appointmentCalls).toEqual(
      expect.arrayContaining([
        { nhom: 'SapToi', pageSize: '3' },
        { nhom: 'LichSu', pageSize: '1' },
      ]),
    );
    expect(callsTo('/patient/wallet')).toHaveLength(1);
    expect(callsTo('/patient/relatives')).toHaveLength(1);
  });

  it('DNV-04: mở Lịch hẹn của tôi ⇒ "Tổng quan" KHÔNG sáng, mục của trang con sáng', async () => {
    await signIn();
    renderAt(PATIENT_APPOINTMENTS_PATH);
    const nav = within(
      await screen.findByRole('complementary', {
        name: 'Điều hướng Bệnh nhân',
      }),
    ).getByRole('navigation', { name: 'Menu chính' });
    await waitFor(() =>
      expect(
        within(nav).getByRole('link', { name: 'Lịch hẹn của tôi' }),
      ).toHaveAttribute('aria-current', 'page'),
    );
    expect(
      within(nav).getByRole('link', { name: 'Tổng quan' }),
    ).not.toHaveAttribute('aria-current');
    expect(callsTo('/patient/wallet')).toHaveLength(0);
  });

  it('DNV-07: mở thẳng Hồ sơ người khám ⇒ đúng trang, không chuyển hướng; `href` của menu không đổi', async () => {
    await signIn();
    const router = renderAt('/benh-nhan/ho-so-nguoi-kham');
    await screen.findByRole('button', { name: 'Chỉnh sửa' });
    expect(router.state.location.pathname).toBe('/benh-nhan/ho-so-nguoi-kham');
    const nav = within(
      screen.getByRole('complementary', { name: 'Điều hướng Bệnh nhân' }),
    ).getByRole('navigation', { name: 'Menu chính' });
    expect(
      within(nav).getByRole('link', { name: 'Hồ sơ người khám' }),
    ).toHaveAttribute('href', '/benh-nhan/ho-so-nguoi-kham');
    expect(callsTo('/patient/wallet')).toHaveLength(0);
  });

  it.each(['LeTan', 'BacSi', 'QuanTriVien'] as const)(
    'DNV-06: %s mở /benh-nhan ⇒ 404 của gốc, không khung Bệnh nhân, KHÔNG gọi nguồn nào của Tổng quan Bệnh nhân',
    async (vaiTro) => {
      await signIn(vaiTro);
      renderAt('/benh-nhan');
      expect(
        await screen.findByRole('heading', { name: 'Không tìm thấy trang' }),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole('complementary', { name: 'Điều hướng Bệnh nhân' }),
      ).toBeNull();
      for (const path of SOURCES) expect(callsTo(path)).toHaveLength(0);
    },
  );
});

describe('dashboard F5 — lịch hẹn sắp tới', () => {
  it.each([
    [2, null],
    [3, null],
    [7, 'Còn 4 lịch khác trong Lịch hẹn của tôi.'],
  ] as const)(
    'DBN-01: `total` = %i ⇒ số ở thẻ "Lịch sắp tới", tối đa 3 thẻ lịch có "Chi tiết" tới trang chi tiết, "Xem tất cả"; dòng "Còn … lịch khác" chỉ khi hơn 3',
    async (total, moreText) => {
      await signIn();
      answer({ appointments: upcoming(total) });
      renderAt('/benh-nhan');
      await ready();
      expect(statValue(TEXT.statUpcoming)).toBe(String(total));
      const block = region(UPCOMING);
      expect(cards()).toHaveLength(Math.min(total, 3));
      const details = within(block).getAllByRole('link', {
        name: /^Chi tiết lịch /,
      });
      expect(details.map((link) => link.getAttribute('href'))).toEqual(
        THREE.slice(0, details.length).map((item) =>
          patientAppointmentDetailPath(item.maLichHen),
        ),
      );
      expect(
        within(block).getByRole('link', { name: 'Xem tất cả' }),
      ).toHaveAttribute('href', PATIENT_APPOINTMENTS_PATH);
      const more = within(block).queryByRole('link', {
        name: 'Lịch hẹn của tôi',
      });
      if (moreText) {
        expect(more).toHaveAttribute('href', PATIENT_APPOINTMENTS_PATH);
        expect(more?.parentElement).toHaveTextContent(moreText);
      } else expect(more).toBeNull();
    },
  );

  it('DBN-01, UICD-09: mỗi thẻ có thứ và ngày, giờ Việt Nam, nhãn trạng thái, chức danh và bác sĩ · chuyên khoa, người khám · quan hệ, giá khám · cọc, mã lịch', async () => {
    await signIn();
    answer();
    renderAt('/benh-nhan');
    await ready();
    const [first, second, third] = cards();
    expect(first).toHaveTextContent('Thứ 6, 04/12/2026');
    expect(first).toHaveTextContent('14:00');
    expect(first).toHaveTextContent('Chờ thanh toán');
    expect(second).toHaveTextContent('Thứ 7, 05/12/2026');
    expect(second).toHaveTextContent('08:30');
    expect(second).toHaveTextContent('ThS.BS Nguyễn Văn An · Nội tổng quát');
    expect(second).toHaveTextContent('Bệnh nhân mẫu · Bản thân');
    expect(second).toHaveTextContent('Giá khám 300.000đ · Cọc yêu cầu 50.000đ');
    expect(second).toHaveTextContent('LH-A1');
    expect(second).toHaveTextContent('Đã xác nhận');
    expect(third).toHaveTextContent('Bé Na · Người thân');
    expect(third).toHaveTextContent('Đã tiếp đón');
    expect(third).toHaveTextContent('BS.CKII Trần Thị Bình · Nhi');
    // Chi nhánh và dịch vụ không thuộc thẻ
    const text = region(UPCOMING).textContent ?? '';
    for (const hidden of ['Chi nhánh A', 'Khám tổng quát'])
      expect(text).not.toContain(hidden);
  });

  it('DBN-02, UICD-09: lịch chờ thanh toán có hạn ⇒ khung nhắc cọc và dòng "Chờ thanh toán trước 10:15 04/12", "Thanh toán ngay" tới trang thanh toán; KHÔNG đếm ngược; không có hạn ⇒ không dòng đó', async () => {
    const intervals = vi.spyOn(globalThis, 'setInterval');
    await signIn();
    answer({
      appointments: upcoming(2, [
        THREE[0],
        appointment({ maLichHen: 'LH-P2', trangThai: 'ChoThanhToan' }),
      ]),
    });
    renderAt('/benh-nhan');
    await ready();
    const notice = screen
      .getByText(TEXT.pendingTitle)
      .closest('[role="status"]') as HTMLElement;
    expect(notice).toHaveTextContent(
      'Lịch ThS.BS Nguyễn Văn An lúc 14:00 ngày 04/12/2026 sẽ tự hủy nếu chưa thanh toán trước 10:15 04/12.',
    );
    expect(
      within(notice).getByRole('link', { name: TEXT.payNow }),
    ).toHaveAttribute('href', bookingPaymentPath('LH-P1'));
    const [withDeadline, withoutDeadline] = cards();
    expect(withDeadline).toHaveTextContent('Chờ thanh toán trước 10:15 04/12');
    expect(withoutDeadline).not.toHaveTextContent('Chờ thanh toán trước');
    // Cả hai lịch chờ thanh toán có nút "Thanh toán ngay" trên thẻ
    for (const [card, code] of [
      [withDeadline, 'LH-P1'],
      [withoutDeadline, 'LH-P2'],
    ] as const)
      expect(
        within(card).getByRole('link', { name: TEXT.payNow }),
      ).toHaveAttribute('href', bookingPaymentPath(code));
    const before = intervals.mock.calls.length;
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(withDeadline).toHaveTextContent('Chờ thanh toán trước 10:15 04/12');
    // Không bộ hẹn giờ lặp nào do trang tạo (thăm dò huy hiệu menu của khung có sẵn từ trước nên đo SAU khi trang đã dựng)
    expect(intervals.mock.calls.length).toBe(before);
  });

  it('DBN-04: không lịch sắp tới; ví 0 ⇒ khung rỗng kèm nút "Đặt lịch khám", không "Xem tất cả", không khung nhắc cọc, ví "0đ" không dòng đang giữ', async () => {
    await signIn();
    answer({ appointments: upcoming(0, []), balance: wallet('0.00', '0.00') });
    renderAt('/benh-nhan');
    expect(await screen.findByText(TEXT.upcomingEmpty)).toBeInTheDocument();
    await ready();
    const block = region(UPCOMING);
    expect(
      within(block).getByRole('link', { name: 'Đặt lịch khám' }),
    ).toHaveAttribute('href', BOOKING_PATH);
    expect(
      within(block).queryByRole('link', { name: 'Xem tất cả' }),
    ).toBeNull();
    expect(screen.queryByText(TEXT.pendingTitle)).toBeNull();
    expect(statValue(TEXT.statUpcoming)).toBe('0');
    expect(statValue(TEXT.statWallet)).toBe('0đ');
  });
});

describe('dashboard F5 — thẻ số', () => {
  it.each([
    ['nhỏ', '5000.00', '1.50', '5.000đ', 'Đang giữ 1,5đ'],
    ['0', '0.00', '0.00', '0đ', null],
    [
      'rất lớn (hơn 2^53)',
      '123456789012345678.00',
      '9007199254740993.00',
      '123.456.789.012.345.678đ',
      'Đang giữ 9.007.199.254.740.993đ',
    ],
  ])(
    'DBN-03: số dư %s ⇒ `formatVnd` trên CHUỖI, đủ chữ số; tiền đang giữ khác 0 mới hiện',
    async (_case, available, held, availableText, heldText) => {
      await signIn();
      answer({ balance: wallet(available, held) });
      renderAt('/benh-nhan');
      await ready();
      const card = stat(TEXT.statWallet);
      expect(within(card).getByText(availableText)).toBeInTheDocument();
      if (heldText) expect(card).toHaveTextContent(heldText);
      else expect(card).not.toHaveTextContent('Đang giữ');
    },
  );

  it('DBN-09 [đề xuất]: "Lượt khám hoàn thành" = `demTheoTrangThai.HoanThanh` của nhóm "Lịch sử"; "Hồ sơ người thân" chỉ đếm hồ sơ còn hiệu lực', async () => {
    await signIn();
    answer();
    renderAt('/benh-nhan');
    await ready();
    expect(statValue(TEXT.statCompleted)).toBe('8');
    expect(statValue(TEXT.statRelatives)).toBe('2');
  });

  it('DBN-05, DNV-08: "Đặt lịch khám" tới `BOOKING_PATH`; bốn thẻ số tới Lịch hẹn của tôi, Hồ sơ người khám, Ví của tôi; "Xem tất cả" tới Lịch hẹn của tôi', async () => {
    expect(BOOKING_PATH).toBe('/dat-lich');
    expect(PATIENT_WALLET_PATH).toBe('/benh-nhan/vi-cua-toi');
    expect(PATIENT_APPOINTMENTS_PATH).toBe('/benh-nhan/lich-hen-cua-toi');
    expect(PATIENT_PROFILE_PATH).toBe('/benh-nhan/ho-so-nguoi-kham');
    await signIn();
    answer({ appointments: upcoming(7) });
    renderAt('/benh-nhan');
    await ready();
    const main = screen.getByRole('main');
    expect(
      within(main).getAllByRole('link', { name: 'Đặt lịch khám' })[0],
    ).toHaveAttribute('href', BOOKING_PATH);
    const hrefOf = (label: string) =>
      within(stat(label)).getByRole('link').getAttribute('href');
    expect(hrefOf(TEXT.statUpcoming)).toBe(PATIENT_APPOINTMENTS_PATH);
    expect(hrefOf(TEXT.statCompleted)).toBe(PATIENT_APPOINTMENTS_PATH);
    expect(hrefOf(TEXT.statRelatives)).toBe(PATIENT_PROFILE_PATH);
    expect(hrefOf(TEXT.statWallet)).toBe(PATIENT_WALLET_PATH);
    expect(
      within(main).getByRole('link', { name: 'Xem tất cả' }),
    ).toHaveAttribute('href', PATIENT_APPOINTMENTS_PATH);
  });
});

describe('dashboard F5 — lỗi từng nguồn (DBN-06)', () => {
  it('W2: ví lỗi 500 ⇒ CHỈ thẻ ví báo lỗi, thẻ lịch vẫn còn; "Thử lại" CHỈ gọi lại ví', async () => {
    await signIn();
    api.failNext('/patient/appointments', () => json(upcoming(3)));
    api.failNext('/patient/wallet', () =>
      json({ maLoi: 'LOI_HE_THONG', thongBao: 'Lỗi' }, 500),
    );
    renderAt('/benh-nhan');
    await findRegion(STATS);
    const alert = await waitFor(() =>
      within(stat(TEXT.statWallet)).getByRole('alert'),
    );
    await screen.findByText('LH-A1');
    expect(screen.getAllByRole('alert')).toHaveLength(1);
    api.failNext('/patient/wallet', () => json(wallet('10000.00', '0.00')));
    fireEvent.click(within(alert).getByRole('button', { name: 'Thử lại' }));
    await waitFor(() => expect(statValue(TEXT.statWallet)).toBe('10.000đ'));
    expect(callsTo('/patient/wallet')).toHaveLength(2);
    expect(callsTo('/patient/appointments')).toHaveLength(2);
  });

  it('W2: lịch hẹn sắp tới mất mạng ⇒ khối lịch và thẻ "Lịch sắp tới" báo lỗi, ví vẫn có số; khung trang còn', async () => {
    await signIn();
    api.failNext('/patient/appointments', () =>
      Promise.reject(new TypeError('Failed to fetch')),
    );
    api.failNext('/patient/wallet', () => json(wallet('1250000.00', '0.00')));
    renderAt('/benh-nhan');
    expect(
      await within(await findRegion(UPCOMING)).findByText(
        NETWORK_ERROR_MESSAGE,
      ),
    ).toBeInTheDocument();
    await waitFor(() => expect(statValue(TEXT.statWallet)).toBe('1.250.000đ'));
    expect(
      within(stat(TEXT.statUpcoming)).getByRole('alert'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 1, name: /^Xin chào, / }),
    ).toBeInTheDocument();
  });

  it.each([
    ['thiếu `total`', { ...upcoming(3), total: undefined }],
    [
      '`nguoiKham.laBanThan` là chuỗi',
      upcoming(1, [
        appointment({ nguoiKham: { hoTen: 'A', laBanThan: 'true' } }),
      ]),
    ],
    [
      '`hanThanhToan` không phải ngày giờ',
      upcoming(1, [appointment({ hanThanhToan: 'sớm' })]),
    ],
    ['`tienCoc` là số', upcoming(1, [appointment({ tienCoc: 50000 })])],
    [
      'UICD-10 thiếu `chucDanhBacSi`',
      upcoming(1, [appointment({ chucDanhBacSi: undefined })]),
    ],
    [
      'UICD-10 `chucDanhBacSi` là null',
      upcoming(1, [appointment({ chucDanhBacSi: null })]),
    ],
  ] as const)(
    'thiếu hay sai kiểu khoá cần của lịch sắp tới (%s) ⇒ lỗi của khối lịch, thẻ ví vẫn có số',
    async (_case, body) => {
      await signIn();
      answer({ appointments: body });
      renderAt('/benh-nhan');
      expect(
        await within(await findRegion(UPCOMING)).findByRole('alert'),
      ).toBeInTheDocument();
      await waitFor(() =>
        expect(statValue(TEXT.statWallet)).toContain('1.250.000đ'),
      );
    },
  );

  it('sai kiểu khoá cần của ví và của lịch sử ⇒ CHỈ hai thẻ đó báo lỗi; thẻ người thân và thẻ lịch vẫn có số', async () => {
    await signIn();
    answer({ balance: { ...wallet('0.00', '0.00'), soDuKhaDung: 1000 } });
    answerHistory = () =>
      json({ ...history(1), demTheoTrangThai: { HoanThanh: '1' } });
    renderAt('/benh-nhan');
    await findRegion(STATS);
    await waitFor(() => {
      expect(within(stat(TEXT.statWallet)).getByRole('alert')).toBeTruthy();
      expect(within(stat(TEXT.statCompleted)).getByRole('alert')).toBeTruthy();
    });
    await waitFor(() => expect(statValue(TEXT.statRelatives)).toBe('2'));
    expect(await screen.findByText('LH-A1')).toBeInTheDocument();
  });

  it('UICD-11: mã chức danh lạ hiện nguyên mã trên thẻ, trang không báo lỗi', async () => {
    await signIn();
    answer({
      appointments: upcoming(1, [appointment({ chucDanhBacSi: 'ChucDanhLa' })]),
    });
    renderAt('/benh-nhan');
    await ready();
    expect(cards()[0]).toHaveTextContent('ChucDanhLa Nguyễn Văn An');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('khoá thừa ở các nguồn không làm vỡ trang', async () => {
    await signIn();
    answer({
      appointments: { ...upcoming(3), khoaMoi: 1 },
      balance: { ...wallet('1250000.00', '0.00'), them: true },
    });
    answerHistory = () => json({ ...history(8), khac: [] });
    renderAt('/benh-nhan');
    await ready();
    expect(screen.getByText('LH-A1')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('W6: "Tải lại" khi lần trước còn bay, phản hồi CŨ về sau ⇒ không đè số mới', async () => {
    await signIn();
    answer();
    renderAt('/benh-nhan');
    await ready();
    const releaseOld = api.hold('/patient/wallet');
    api.failNext('/patient/appointments', () => json(upcoming(3)));
    fireEvent.click(screen.getByRole('button', { name: 'Tải lại' }));
    await waitFor(() => expect(callsTo('/patient/wallet')).toHaveLength(2));
    answer({ balance: wallet('900000.00', '0.00') });
    fireEvent.click(screen.getByRole('button', { name: 'Tải lại' }));
    expect(await screen.findByText('900.000đ')).toBeInTheDocument();
    releaseOld(200, wallet('500000.00', '0.00'));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.getByText('900.000đ')).toBeInTheDocument();
    expect(screen.queryByText('500.000đ')).toBeNull();
  });
});

describe('dashboard F5 — riêng tư và trợ năng', () => {
  it('DBN-07 (W5): lời gọi không mang `benhNhanId`; không kho trình duyệt, không `console`; đăng xuất thì không còn số cũ', async () => {
    const logs = [
      vi.spyOn(console, 'log'),
      vi.spyOn(console, 'info'),
      vi.spyOn(console, 'warn'),
      vi.spyOn(console, 'error'),
    ];
    localStorage.clear();
    sessionStorage.clear();
    await signIn();
    answer();
    const router = renderAt('/benh-nhan');
    await ready();
    for (const path of SOURCES)
      for (const params of callsTo(path)) {
        expect(params).not.toHaveProperty('benhNhanId');
        expect(params).not.toHaveProperty('hoSoNguoiThanId');
      }
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
    for (const spy of logs) expect(spy).not.toHaveBeenCalled();
    fireEvent.click(screen.getAllByRole('button', { name: 'Đăng xuất' })[0]);
    await waitFor(() =>
      expect(router.state.location.pathname).toBe('/dang-nhap'),
    );
    expect(screen.queryByText('1.250.000đ')).toBeNull();
    expect(screen.queryByText('LH-A1')).toBeNull();
  });

  it('DBN-08: một h1; hai vùng có tên truy cập; thẻ số và thẻ lịch là danh sách; liên kết và nút nhận focus, vùng bấm tối thiểu 44 px; thẻ lịch một cột ở màn hẹp', async () => {
    await signIn();
    answer({ appointments: upcoming(7) });
    renderAt('/benh-nhan');
    await ready();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    const main = screen.getByRole('main');
    // Thẻ số: 2 cột ở màn hẹp, 4 cột từ `lg` (mã Make); thẻ lịch: 1 cột ở màn hẹp
    expect(within(region(STATS)).getByRole('list').className).toMatch(
      /(^|\s)grid-cols-2(\s|$)/,
    );
    const cardList = within(region(UPCOMING)).getByRole('list');
    expect(cardList.className).toMatch(/^grid /);
    expect(cardList.className).not.toMatch(/(^|\s)grid-cols-/);
    const controls = [
      ...within(main).getAllByRole('link'),
      screen.getByRole('button', { name: 'Tải lại' }),
    ];
    // Đặt lịch khám, khung nhắc cọc, 4 thẻ số, Xem tất cả, thẻ lịch (Thanh toán ngay + Chi tiết, Chi tiết, Chi tiết), "Lịch hẹn của tôi", Tải lại
    expect(controls).toHaveLength(13);
    for (const control of controls) {
      expect(control.className).toMatch(/(^|\s)min-h-11(\s|$)/);
      control.focus();
      expect(control).toHaveFocus();
    }
  });
});

describe('dashboard F5 — bố cục Figma 408:2', () => {
  it('DBN-10 [đề xuất]: không lịch chờ thanh toán ⇒ không khung nhắc cọc; thẻ lịch không có nút "Thanh toán ngay"', async () => {
    await signIn();
    answer({ appointments: upcoming(2, [THREE[1], THREE[2]]) });
    renderAt('/benh-nhan');
    await ready();
    expect(screen.queryByText(TEXT.pendingTitle)).toBeNull();
    expect(
      within(region(UPCOMING)).queryByRole('link', { name: TEXT.payNow }),
    ).toBeNull();
  });
});

// TQ-06 (Đại chốt 03/12/2026): dưới 640 px nút chính của đầu trang rộng hết hàng như Make, "Tải lại" xuống dòng riêng. Mã DBN-11, DBN-12 là [đề xuất].
// `fakeMatchMedia` được dọn bởi `vi.unstubAllGlobals()` ở `afterEach`.
describe('dashboard TQ-06 — nút đầu trang theo bề ngang', () => {
  // `getByRole` ném lỗi nếu mỗi bố cục không có ĐÚNG một nút mỗi loại
  const headerControls = () => {
    const main = within(screen.getByRole('main'));
    return {
      book: main.getByRole('link', { name: 'Đặt lịch khám' }),
      reload: main.getByRole('button', { name: 'Tải lại' }),
    };
  };
  const comesBefore = (first: Element, second: Element) =>
    Boolean(
      first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING,
    );
  const hasClass = (element: Element | null, name: string) =>
    element?.classList.contains(name) ?? false;

  it('DBN-11 [đề xuất]: 390 px ⇒ "Đặt lịch khám" rộng hết hàng, đứng dưới lời chào và trước "Tải lại"; "Tải lại" ở dòng riêng vẫn gọi lại cả bốn nguồn', async () => {
    fakeMatchMedia(390);
    await signIn();
    answer();
    renderAt('/benh-nhan');
    await ready();
    const { book, reload } = headerControls();
    expect(book).toHaveAttribute('href', BOOKING_PATH);
    expect(hasClass(book, 'w-full')).toBe(true);
    expect(hasClass(book, 'min-h-12')).toBe(true);
    expect(hasClass(reload, 'self-start')).toBe(true);
    expect(hasClass(reload, 'min-h-11')).toBe(true);
    expect(comesBefore(screen.getByRole('heading', { level: 1 }), book)).toBe(
      true,
    );
    expect(comesBefore(book, reload)).toBe(true);
    // Xếp dọc, không nằm trong khung nút của đầu trang (khung đó rộng theo nội dung nên nút không giãn được)
    expect(book.parentElement).toBe(reload.parentElement);
    expect(hasClass(book.parentElement, 'flex-col')).toBe(true);

    const counts = () => SOURCES.map((path) => callsTo(path).length);
    const [appointments, walletCalls, relativeCalls] = counts();
    answer();
    fireEvent.click(reload);
    // `/patient/appointments` phục vụ HAI nguồn (sắp tới và lịch sử)
    await waitFor(() =>
      expect(counts()).toEqual([
        appointments + 2,
        walletCalls + 1,
        relativeCalls + 1,
      ]),
    );
  });

  it('DBN-12 [đề xuất]: từ 640 px giữ bố cục cũ ("Tải lại" rồi "Đặt lịch khám" cùng hàng); xuống 639 px đổi sang hàng riêng, về 640 px trả như cũ', async () => {
    const media = fakeMatchMedia(640);
    await signIn();
    answer();
    renderAt('/benh-nhan');
    await ready();
    const expectOneRow = () => {
      const { book, reload } = headerControls();
      expect(comesBefore(reload, book)).toBe(true);
      expect(book.parentElement).toBe(reload.parentElement);
      expect(hasClass(book.parentElement, 'flex-wrap')).toBe(true);
      expect(hasClass(book, 'min-h-11')).toBe(true);
      expect(hasClass(book, 'min-h-12')).toBe(false);
      expect(hasClass(book, 'w-full')).toBe(false);
      expect(hasClass(reload, 'self-start')).toBe(false);
    };
    expectOneRow();
    act(() => media.resize(639));
    expect(hasClass(headerControls().book, 'w-full')).toBe(true);
    expect(comesBefore(headerControls().book, headerControls().reload)).toBe(
      true,
    );
    act(() => media.resize(640));
    expectOneRow();
  });
});

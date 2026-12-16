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
import { ERROR_VARIANTS } from '../../../shared/ui/error-variant';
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
// (PLAN dashboard 7.10, 7.12, mức GỌN). Làm lại theo việc cần làm (chốt 16/12/2026): DBN-09, DBN-10, DBN-13, DBN-14, DBN-15 và MLB (màn lỗi lớn) là
// `[đề xuất]`. Dữ liệu giả theo ĐÚNG hình dạng của các API thật (13 khoá một lịch, 7 khoá ví, 7 khoá một người thân), tự viết ở đây.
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
const pendingPage = (items: unknown[]) => ({
  ...upcoming(items.length, items as typeof THREE),
  pageSize: 100,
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

type Reply = () => Response | Promise<Response>;
let api: ReturnType<typeof createFakeAuthApi>;
let urls: string[];
// "Lịch sử" (`nhom=LichSu`) và "chờ thanh toán" (`trangThai=ChoThanhToan`) trả riêng: cùng đường dẫn với "Sắp tới" nên không xếp chung hàng `failNext`
let answerHistory: Reply;
let answerPending: Reply;
// Khi khác `null`: MỌI nguồn của trang đều trả cái này (cả hồ sơ người thân, vốn do bộ giả của patient trả)
let outage: Reply | null;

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
  answerPending = () => json(pendingPage([THREE[0]]));
  outage = null;
  // Hồ sơ người khám (DNV-07) và người thân gọi /api/profile, /api/patient/relatives: bọc bộ giả của patient quanh bộ giả auth
  const profile = createFakeProfileApi(api.fetch, {}, RELATIVES);
  const seen = urls;
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      seen.push(url);
      const { pathname, searchParams } = new URL(url, 'http://web.invalid');
      if (outage && SOURCES.some((path) => pathname.endsWith(path)))
        return Promise.resolve(outage());
      if (pathname.endsWith('/patient/appointments')) {
        if (searchParams.get('nhom') === 'LichSu')
          return Promise.resolve(answerHistory());
        if (searchParams.get('trangThai') === 'ChoThanhToan')
          return Promise.resolve(answerPending());
      }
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
  pending = [THREE[0]],
  balance = wallet('1250000.00', '50000.00'),
}: {
  appointments?: unknown;
  pending?: unknown[];
  balance?: unknown;
} = {}) {
  api.failNext('/patient/appointments', () => json(appointments));
  api.failNext('/patient/wallet', () => json(balance));
  answerPending = () => json(pendingPage(pending));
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
/** Dòng của lối tắt theo tên */
const shortcut = (label: string) => {
  const found = within(region(TEXT.shortcutsTitle))
    .getAllByRole('listitem')
    .find((item) => item.textContent?.startsWith(label));
  if (!found) throw new Error(`Không có lối tắt ${label}`);
  return found;
};
const shortcutValue = (label: string) =>
  (shortcut(label).textContent ?? '').replace(label, '');
// Năm nguồn đã về: không còn dấu "…" và chữ "Đang tải" nào
async function ready() {
  await findRegion(TEXT.shortcutsTitle);
  await waitFor(() => {
    const text = screen.getByRole('main').textContent ?? '';
    expect(text).not.toContain('…');
    expect(text).not.toContain('Đang tải');
  });
}
/** Thẻ lớn của "Lịch khám gần nhất" */
const nextCard = () =>
  within(within(region(TEXT.nextTitle)).getByRole('list')).getByRole(
    'listitem',
  );
/** Các dòng của "Lịch khác" */
const otherRows = () =>
  within(within(region(TEXT.othersTitle)).getByRole('list')).getAllByRole(
    'listitem',
  );
const notice = async () =>
  (await screen.findByText(TEXT.pendingTitle)).closest(
    '[role="status"]',
  ) as HTMLElement;
const bigError = () =>
  screen.queryByRole('heading', {
    level: 2,
    name: /đang gặp sự cố|Không kết nối được/,
  });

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
    // "Sắp tới" (3 mục), "chờ thanh toán" (khung nhắc cọc) và "Lịch sử" (chỉ lấy số đếm) là BA lời gọi cùng đường dẫn
    const appointmentCalls = callsTo('/patient/appointments');
    expect(appointmentCalls).toHaveLength(3);
    expect(appointmentCalls).toEqual(
      expect.arrayContaining([
        { nhom: 'SapToi', pageSize: '3' },
        { nhom: 'SapToi', trangThai: 'ChoThanhToan', pageSize: '100' },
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
  it.each([1, 2, 3, 7])(
    'DBN-01: `total` = %i ⇒ một thẻ lớn cho lịch gần nhất, tối đa 2 dòng "Lịch khác", "Xem tất cả (N)" đúng MỘT chỗ',
    async (total) => {
      await signIn();
      answer({ appointments: upcoming(total) });
      renderAt('/benh-nhan');
      await ready();
      expect(
        within(nextCard()).getByRole('link', { name: /^Chi tiết lịch / }),
      ).toHaveAttribute('href', patientAppointmentDetailPath('LH-P1'));
      const shown = Math.min(total, 3);
      if (shown === 1)
        expect(
          screen.queryByRole('region', { name: TEXT.othersTitle }),
        ).toBeNull();
      else
        expect(
          otherRows().map((row) =>
            within(row).getByRole('link').getAttribute('href'),
          ),
        ).toEqual(
          THREE.slice(1, shown).map((item) =>
            patientAppointmentDetailPath(item.maLichHen),
          ),
        );
      const seeAll = screen.getByRole('link', {
        name: `Xem tất cả (${total})`,
      });
      expect(seeAll).toHaveAttribute('href', PATIENT_APPOINTMENTS_PATH);
      expect(
        region(shown === 1 ? TEXT.nextTitle : TEXT.othersTitle),
      ).toContainElement(seeAll);
      expect(screen.queryByText(/lịch khác trong/)).toBeNull();
    },
  );

  it('DBN-01, UICD-09: thẻ lớn đủ thứ ngày, giờ, trạng thái, bác sĩ · chuyên khoa, người khám · quan hệ, giá · cọc, mã lịch; dòng "Lịch khác" gọn', async () => {
    await signIn();
    answer({
      appointments: upcoming(3, [THREE[1], THREE[2], THREE[0]]),
    });
    renderAt('/benh-nhan');
    await ready();
    const card = nextCard();
    for (const text of [
      'Thứ 7, 05/12/2026',
      '08:30',
      'Đã xác nhận',
      'ThS.BS Nguyễn Văn An · Nội tổng quát',
      'Bệnh nhân mẫu · Bản thân',
      'Giá khám 300.000đ · Cọc yêu cầu 50.000đ',
      'LH-A1',
    ])
      expect(card).toHaveTextContent(text);
    expect(otherRows().map((row) => row.textContent)).toEqual([
      '09:00 06/12BS.CKII Trần Thị Bình · Bé NaĐã tiếp đónChi tiết',
      '14:00 04/12ThS.BS Nguyễn Văn An · Bệnh nhân mẫuChờ thanh toánChi tiết',
    ]);
    // Dòng không có nút trả tiền; nút đó ở khung nhắc cọc
    expect(
      within(region(TEXT.othersTitle)).queryByRole('link', {
        name: TEXT.payNow,
      }),
    ).toBeNull();
    // Chi nhánh và dịch vụ không thuộc trang
    const text = screen.getByRole('main').textContent ?? '';
    for (const hidden of ['Chi nhánh A', 'Khám tổng quát'])
      expect(text).not.toContain(hidden);
  });

  it('UICD-09: thẻ lớn của người thân ghi "Người thân"', async () => {
    await signIn();
    answer({ appointments: upcoming(1, [THREE[2]]), pending: [] });
    renderAt('/benh-nhan');
    await ready();
    expect(nextCard()).toHaveTextContent('Bé Na · Người thân');
  });

  it('DBN-02: khung nhắc cọc và thẻ lớn ghi hạn, "Thanh toán ngay" tới trang thanh toán; KHÔNG đếm ngược', async () => {
    const intervals = vi.spyOn(globalThis, 'setInterval');
    await signIn();
    answer();
    renderAt('/benh-nhan');
    await ready();
    const box = await notice();
    expect(box).toHaveTextContent(
      'Lịch ThS.BS Nguyễn Văn An lúc 14:00 ngày 04/12/2026 sẽ tự hủy nếu chưa thanh toán trước 10:15 04/12.',
    );
    expect(
      within(box).getByRole('link', { name: TEXT.payNow }),
    ).toHaveAttribute('href', bookingPaymentPath('LH-P1'));
    expect(nextCard()).toHaveTextContent('Chờ thanh toán trước 10:15 04/12');
    expect(
      within(nextCard()).getByRole('link', { name: TEXT.payNow }),
    ).toHaveAttribute('href', bookingPaymentPath('LH-P1'));
    const before = intervals.mock.calls.length;
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(box).toHaveTextContent('10:15 04/12');
    // Không bộ hẹn giờ lặp nào do trang tạo (thăm dò huy hiệu menu của khung có sẵn từ trước nên đo SAU khi trang đã dựng)
    expect(intervals.mock.calls.length).toBe(before);
  });

  it('DBN-02: lịch chờ thanh toán không có hạn ⇒ thẻ không ghi dòng hạn, vẫn có "Thanh toán ngay"', async () => {
    const noDeadline = appointment({
      maLichHen: 'LH-P2',
      trangThai: 'ChoThanhToan',
    });
    await signIn();
    answer({ appointments: upcoming(1, [noDeadline]), pending: [noDeadline] });
    renderAt('/benh-nhan');
    await ready();
    expect(nextCard()).not.toHaveTextContent('Chờ thanh toán trước');
    expect(
      within(nextCard()).getByRole('link', { name: TEXT.payNow }),
    ).toHaveAttribute('href', bookingPaymentPath('LH-P2'));
  });

  it('DBN-13 [đề xuất]: lịch giữ chỗ đứng THỨ TƯ (ngoài ba lịch đầu) vẫn được nhắc cọc', async () => {
    const fourth = appointment({
      maLichHen: 'LH-P4',
      trangThai: 'ChoThanhToan',
      thoiGian: vn('2026-12-09', '10:00'),
      hanThanhToan: vn('2026-12-04', '10:20'),
    });
    await signIn();
    answer({
      appointments: upcoming(4, [
        appointment({}),
        THREE[2],
        appointment({ maLichHen: 'LH-C9' }),
      ]),
      pending: [fourth],
    });
    renderAt('/benh-nhan');
    await ready();
    const box = await notice();
    expect(box).toHaveTextContent('lúc 10:00 ngày 09/12/2026');
    expect(
      within(box).getByRole('link', { name: TEXT.payNow }),
    ).toHaveAttribute('href', bookingPaymentPath('LH-P4'));
    expect(screen.queryByText('LH-P4')).toBeNull();
  });

  it('DBN-14 [đề xuất]: nhiều lịch chờ cọc ⇒ nhắc lịch có HẠN sớm nhất (không theo thứ tự trả về); bỏ mục không có hạn hay không phải chờ thanh toán', async () => {
    const item = (maLichHen: string, trangThai: string, deadline: unknown) =>
      appointment({ maLichHen, trangThai, hanThanhToan: deadline });
    await signIn();
    answer({
      pending: [
        item('LH-KHONG-HAN', 'ChoThanhToan', null),
        item('LH-TRE', 'ChoThanhToan', vn('2026-12-04', '10:25')),
        item('LH-SOM', 'ChoThanhToan', vn('2026-12-04', '10:05')),
        item('LH-XN', 'DaXacNhan', vn('2026-12-04', '10:01')),
      ],
    });
    renderAt('/benh-nhan');
    await ready();
    expect(
      within(await notice()).getByRole('link', { name: TEXT.payNow }),
    ).toHaveAttribute('href', bookingPaymentPath('LH-SOM'));
  });

  it('DBN-10 [đề xuất]: không lịch chờ thanh toán ⇒ không khung nhắc cọc, không nút "Thanh toán ngay" nào', async () => {
    await signIn();
    answer({ appointments: upcoming(2, [THREE[1], THREE[2]]), pending: [] });
    renderAt('/benh-nhan');
    await ready();
    expect(screen.queryByText(TEXT.pendingTitle)).toBeNull();
    expect(screen.queryByRole('link', { name: TEXT.payNow })).toBeNull();
  });

  it('DBN-04: không lịch sắp tới; ví 0 ⇒ khung rỗng kèm nút "Đặt lịch khám", không "Xem tất cả", không "Lịch khác", không khung nhắc cọc, ví "0đ" không dòng đang giữ', async () => {
    await signIn();
    answer({
      appointments: upcoming(0, []),
      pending: [],
      balance: wallet('0.00', '0.00'),
    });
    renderAt('/benh-nhan');
    expect(await screen.findByText(TEXT.upcomingEmpty)).toBeInTheDocument();
    await ready();
    const block = region(TEXT.nextTitle);
    expect(
      within(block).getByRole('link', { name: 'Đặt lịch khám' }),
    ).toHaveAttribute('href', BOOKING_PATH);
    expect(screen.queryByRole('link', { name: /^Xem tất cả/ })).toBeNull();
    expect(screen.queryByRole('region', { name: TEXT.othersTitle })).toBeNull();
    expect(screen.queryByText(TEXT.pendingTitle)).toBeNull();
    expect(shortcutValue(TEXT.shortcutWallet)).toBe('0đ');
  });
});

describe('dashboard F5 — lối tắt', () => {
  it.each([
    ['nhỏ', '5000.00', '1.50', '5.000đ', 'Đang giữ 1,5đ'],
    ['0', '0.00', '0.00', '0đ', ''],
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
      expect(shortcutValue(TEXT.shortcutWallet)).toBe(availableText + heldText);
    },
  );

  it('DBN-09 [đề xuất]: "Lịch sử khám" = `demTheoTrangThai.HoanThanh` của nhóm "Lịch sử"; "Hồ sơ người khám" chỉ đếm người thân còn hiệu lực', async () => {
    await signIn();
    answer();
    renderAt('/benh-nhan');
    await ready();
    expect(shortcutValue(TEXT.shortcutHistory)).toBe('8 lượt');
    expect(shortcutValue(TEXT.shortcutProfiles)).toBe('2 người thân');
  });

  it('DBN-05, DNV-08: "Đặt lịch khám" tới `BOOKING_PATH`; lối tắt tới Ví của tôi, Hồ sơ người khám, Lịch hẹn của tôi', async () => {
    expect(BOOKING_PATH).toBe('/dat-lich');
    expect(PATIENT_WALLET_PATH).toBe('/benh-nhan/vi-cua-toi');
    expect(PATIENT_APPOINTMENTS_PATH).toBe('/benh-nhan/lich-hen-cua-toi');
    expect(PATIENT_PROFILE_PATH).toBe('/benh-nhan/ho-so-nguoi-kham');
    await signIn();
    answer({ appointments: upcoming(7) });
    renderAt('/benh-nhan');
    await ready();
    expect(
      within(screen.getByRole('main')).getAllByRole('link', {
        name: 'Đặt lịch khám',
      })[0],
    ).toHaveAttribute('href', BOOKING_PATH);
    const hrefOf = (label: string) =>
      within(shortcut(label)).getByRole('link').getAttribute('href');
    expect(hrefOf(TEXT.shortcutWallet)).toBe(PATIENT_WALLET_PATH);
    expect(hrefOf(TEXT.shortcutProfiles)).toBe(PATIENT_PROFILE_PATH);
    expect(hrefOf(TEXT.shortcutHistory)).toBe(PATIENT_APPOINTMENTS_PATH);
  });

  it('DBN-15 [đề xuất]: không còn dãy bốn thẻ số', async () => {
    await signIn();
    answer();
    renderAt('/benh-nhan');
    await ready();
    expect(screen.queryByRole('region', { name: 'Số liệu' })).toBeNull();
    const text = screen.getByRole('main').textContent ?? '';
    for (const removed of [
      'Lịch sắp tới',
      'Lượt khám hoàn thành',
      'Hồ sơ người thân',
      'Số dư ví',
    ])
      expect(text).not.toContain(removed);
  });
});

describe('dashboard F5 — lỗi từng nguồn (DBN-06)', () => {
  const serverError = () =>
    json({ maLoi: 'LOI_HE_THONG', thongBao: 'Lỗi' }, 500);

  it('W2: ví lỗi 500 ⇒ CHỈ dòng ví báo lỗi, lịch và lối tắt khác vẫn còn; "Thử lại" CHỈ gọi lại ví', async () => {
    await signIn();
    api.failNext('/patient/appointments', () => json(upcoming(3)));
    api.failNext('/patient/wallet', serverError);
    renderAt('/benh-nhan');
    await findRegion(TEXT.shortcutsTitle);
    const alert = await waitFor(() =>
      within(shortcut(TEXT.shortcutWallet)).getByRole('alert'),
    );
    await screen.findByText('LH-P1');
    expect(screen.getAllByRole('alert')).toHaveLength(1);
    expect(bigError()).toBeNull();
    api.failNext('/patient/wallet', () => json(wallet('10000.00', '0.00')));
    fireEvent.click(within(alert).getByRole('button', { name: 'Thử lại' }));
    await waitFor(() =>
      expect(shortcutValue(TEXT.shortcutWallet)).toBe('10.000đ'),
    );
    expect(callsTo('/patient/wallet')).toHaveLength(2);
    expect(callsTo('/patient/appointments')).toHaveLength(3);
  });

  it('W2: lịch sắp tới mất mạng ⇒ khối "Lịch khám gần nhất" báo lỗi, ví vẫn có số; khung trang còn', async () => {
    await signIn();
    api.failNext('/patient/appointments', () =>
      Promise.reject(new TypeError('Failed to fetch')),
    );
    api.failNext('/patient/wallet', () => json(wallet('1250000.00', '0.00')));
    renderAt('/benh-nhan');
    expect(
      await within(await findRegion(TEXT.nextTitle)).findByText(
        NETWORK_ERROR_MESSAGE,
      ),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(shortcutValue(TEXT.shortcutWallet)).toBe('1.250.000đ'),
    );
    expect(bigError()).toBeNull();
    expect(
      screen.getByRole('heading', { level: 1, name: /^Xin chào, / }),
    ).toBeInTheDocument();
  });

  it('nguồn "chờ thanh toán" lỗi ⇒ nói rõ chưa kiểm tra được, có "Thử lại" CHỈ gọi lại nguồn đó', async () => {
    await signIn();
    answer();
    answerPending = serverError;
    renderAt('/benh-nhan');
    await ready();
    const alert = await screen.findByRole('alert');
    expect(screen.getByText(TEXT.pendingUnknown)).toBeInTheDocument();
    expect(screen.queryByText(TEXT.pendingTitle)).toBeNull();
    answerPending = () => json(pendingPage([THREE[0]]));
    const before = callsTo('/patient/appointments').length;
    fireEvent.click(within(alert).getByRole('button', { name: 'Thử lại' }));
    expect(await screen.findByText(TEXT.pendingTitle)).toBeInTheDocument();
    expect(screen.queryByText(TEXT.pendingUnknown)).toBeNull();
    expect(callsTo('/patient/appointments')).toHaveLength(before + 1);
    expect(callsTo('/patient/wallet')).toHaveLength(1);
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
    'thiếu hay sai kiểu khoá cần của lịch sắp tới (%s) ⇒ lỗi của khối lịch, ví vẫn có số',
    async (_case, body) => {
      await signIn();
      answer({ appointments: body });
      renderAt('/benh-nhan');
      expect(
        await within(await findRegion(TEXT.nextTitle)).findByRole('alert'),
      ).toBeInTheDocument();
      await waitFor(() =>
        expect(shortcutValue(TEXT.shortcutWallet)).toContain('1.250.000đ'),
      );
    },
  );

  it('sai kiểu khoá cần của lịch chờ cọc ⇒ lỗi ở chỗ khung nhắc, lịch vẫn hiện', async () => {
    await signIn();
    answer();
    answerPending = () => json({ items: [appointment({ maLichHen: 1 })] });
    renderAt('/benh-nhan');
    await ready();
    expect(await screen.findByText(TEXT.pendingUnknown)).toBeInTheDocument();
    expect(nextCard()).toHaveTextContent('LH-P1');
  });

  it('sai kiểu khoá cần của ví và của lịch sử ⇒ CHỈ hai dòng đó báo lỗi; người thân và lịch vẫn có số', async () => {
    await signIn();
    answer({ balance: { ...wallet('0.00', '0.00'), soDuKhaDung: 1000 } });
    answerHistory = () =>
      json({ ...history(1), demTheoTrangThai: { HoanThanh: '1' } });
    renderAt('/benh-nhan');
    await findRegion(TEXT.shortcutsTitle);
    await waitFor(() => {
      expect(
        within(shortcut(TEXT.shortcutWallet)).getByRole('alert'),
      ).toBeTruthy();
      expect(
        within(shortcut(TEXT.shortcutHistory)).getByRole('alert'),
      ).toBeTruthy();
    });
    await waitFor(() =>
      expect(shortcutValue(TEXT.shortcutProfiles)).toBe('2 người thân'),
    );
    expect(await screen.findByText('LH-P1')).toBeInTheDocument();
  });

  it('UICD-11: mã chức danh lạ hiện nguyên mã trên thẻ, trang không báo lỗi', async () => {
    await signIn();
    answer({
      appointments: upcoming(1, [appointment({ chucDanhBacSi: 'ChucDanhLa' })]),
      pending: [],
    });
    renderAt('/benh-nhan');
    await ready();
    expect(nextCard()).toHaveTextContent('ChucDanhLa Nguyễn Văn An');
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
    expect(screen.getByText('LH-P1')).toBeInTheDocument();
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

describe('dashboard F5 — màn lỗi lớn (mọi nguồn hỏng)', () => {
  const serverError = () =>
    json({ maLoi: 'LOI_HE_THONG', thongBao: 'Lỗi' }, 500);

  it.each([
    ['500', serverError, ERROR_VARIANTS.system.title],
    [
      'mất mạng',
      () => Promise.reject(new TypeError('Failed to fetch')),
      ERROR_VARIANTS.connection.title,
    ],
  ])(
    'MLB-04 [đề xuất] (%s): một màn lỗi trong vùng nội dung, còn lời chào; "Về trang chủ"; "Thử lại" gọi lại cả năm nguồn và phục hồi',
    async (_case, failure, title) => {
      await signIn();
      outage = failure;
      renderAt('/benh-nhan');
      expect(
        await screen.findByRole('heading', { level: 2, name: title }),
      ).toBeInTheDocument();
      expect(screen.getAllByRole('alert')).toHaveLength(1);
      expect(
        screen.queryByRole('region', { name: TEXT.shortcutsTitle }),
      ).toBeNull();
      expect(
        screen.getByRole('heading', { level: 1, name: /^Xin chào, / }),
      ).toBeInTheDocument();
      expect(
        within(screen.getByRole('main')).getByRole('link', {
          name: 'Về trang chủ',
        }),
      ).toHaveAttribute('href', '/');
      const counts = () => SOURCES.map((path) => callsTo(path).length);
      const [appointments, walletCalls, relativeCalls] = counts();
      outage = null;
      fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
      await ready();
      expect(screen.queryByRole('alert')).toBeNull();
      expect(counts()).toEqual([
        appointments + 3,
        walletCalls + 1,
        relativeCalls + 1,
      ]);
    },
  );

  it('MLB-05 [đề xuất]: còn MỘT nguồn chạy được thì không có màn lỗi lớn', async () => {
    await signIn();
    api.failNext('/patient/appointments', serverError);
    api.failNext('/patient/wallet', serverError);
    answerPending = serverError;
    answerHistory = serverError;
    renderAt('/benh-nhan');
    await waitFor(() => expect(screen.getAllByRole('alert')).toHaveLength(4));
    expect(bigError()).toBeNull();
    await waitFor(() =>
      expect(shortcutValue(TEXT.shortcutProfiles)).toBe('2 người thân'),
    );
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
    await screen.findByText(TEXT.pendingTitle);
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

  it('DBN-08: một h1; ba vùng có tên truy cập; lịch và lối tắt là danh sách; liên kết và nút nhận focus, vùng bấm tối thiểu 44 px; một cột ở màn hẹp', async () => {
    await signIn();
    answer({ appointments: upcoming(7) });
    renderAt('/benh-nhan');
    await ready();
    await screen.findByText(TEXT.pendingTitle);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    const main = screen.getByRole('main');
    for (const name of [TEXT.nextTitle, TEXT.othersTitle, TEXT.shortcutsTitle])
      expect(within(region(name)).getByRole('list')).toBeInTheDocument();
    // Lưới lịch và lối tắt: một cột ở màn hẹp, hai cột từ `lg`
    const grid = region(TEXT.shortcutsTitle).parentElement;
    expect(grid?.className).toMatch(/(^|\s)grid-cols-1(\s|$)/);
    const controls = [
      ...within(main).getAllByRole('link'),
      screen.getByRole('button', { name: 'Tải lại' }),
    ];
    // Đặt lịch khám, khung nhắc cọc, thẻ lớn (Thanh toán ngay + Chi tiết), Xem tất cả, hai dòng "Chi tiết", ba lối tắt, Tải lại
    expect(controls).toHaveLength(11);
    for (const control of controls) {
      // `min-h-14` (lối tắt) cao hơn mức tối thiểu `min-h-11`
      expect(control.className).toMatch(/(^|\s)min-h-(11|14)(\s|$)/);
      control.focus();
      expect(control).toHaveFocus();
    }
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

  it('DBN-11 [đề xuất]: 390 px ⇒ "Đặt lịch khám" rộng hết hàng, đứng dưới lời chào và trước "Tải lại"; "Tải lại" ở dòng riêng vẫn gọi lại cả năm nguồn', async () => {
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
    // `/patient/appointments` phục vụ BA nguồn (sắp tới, chờ thanh toán, lịch sử)
    await waitFor(() =>
      expect(counts()).toEqual([
        appointments + 3,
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

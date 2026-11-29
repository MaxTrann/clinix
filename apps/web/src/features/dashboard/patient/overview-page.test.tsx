import {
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
  PATIENT_APPOINTMENTS_PATH,
  patientAppointmentDetailPath,
} from '../../../shared/routes/booking-paths';
import { PATIENT_WALLET_PATH } from '../../../shared/routes/wallet-paths';
import { createFakeAuthApi } from '../../../test/fake-auth-api';
import { resetAuthForTest, restoreSession } from '../../auth/auth-session';
import type { VaiTro } from '../../auth';
import { createFakeProfileApi } from '../../patient/testing/fake-profile-api';
import { PATIENT_TEXT as TEXT } from './overview-text';

// dashboard F5 — trang Tổng quan Bệnh nhân qua ROUTER THẬT (khung Bệnh nhân, `RequireAuth`, `lazy`) với API giả: DBN-01…DBN-08, DNV-03, DNV-04, DNV-06…DNV-08
// (PLAN dashboard 7.10, 7.12, mức GỌN). Dữ liệu giả theo ĐÚNG hình dạng của hai API thật (12 khoá một lịch, 7 khoá ví), tự viết ở đây.
// Đồng hồ giả chỉ thay `Date`: 04/12/2026 10:00 giờ Việt Nam (Thứ 6). DNV-05 phủ ở `features/auth` (LP-78, AU-74, BRT-08).

const NOW = new Date('2026-12-04T10:00:00+07:00');
const vn = (date: string, time: string) =>
  new Date(`${date}T${time}:00+07:00`).toISOString();

const appointment = (over: Record<string, unknown>) => ({
  maLichHen: 'LH-A1',
  trangThai: 'DaXacNhan',
  thoiGian: vn('2026-12-05', '08:30'),
  bacSi: 'Nguyễn Văn An',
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

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

let api: ReturnType<typeof createFakeAuthApi>;
let urls: string[];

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
  // Hồ sơ người khám (DNV-07) gọi /api/profile: bọc bộ giả của patient quanh bộ giả auth
  const profile = createFakeProfileApi(api.fetch);
  const seen = urls;
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      seen.push(String(input));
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

const SOURCES = ['/patient/appointments', '/patient/wallet'];
const callsTo = (path: string) =>
  urls
    .filter((url) => url.split('?')[0]?.endsWith(path))
    .map((url) =>
      Object.fromEntries(new URL(url, 'http://web.invalid').searchParams),
    );
const findRegion = (name: string) => screen.findByRole('region', { name });
const region = (name: string) => screen.getByRole('region', { name });
const ready = () => screen.findByText(TEXT.available);

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('dashboard F5 — trang mở đầu và điều hướng', () => {
  it('DNV-03: Bệnh nhân vào /benh-nhan ⇒ ở lại (không replace), "Tổng quan" sáng, menu tám mục và "Về trang chủ", mỗi nguồn MỘT lời gọi', async () => {
    await signIn();
    answer();
    const router = renderAt('/benh-nhan');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Tổng quan' }),
    ).toBeInTheDocument();
    await ready();
    expect(router.state.location.pathname).toBe('/benh-nhan');
    expect(router.state.historyAction).toBe('POP');
    expect(screen.getByText('Hôm nay, Thứ 6, 04/12/2026')).toBeInTheDocument();
    const aside = screen.getByRole('complementary', {
      name: 'Điều hướng Bệnh nhân',
    });
    const nav = within(aside).getByRole('navigation', { name: 'Menu chính' });
    expect(within(nav).getAllByRole('listitem')).toHaveLength(8);
    expect(
      within(nav).getByRole('link', { name: 'Tổng quan' }),
    ).toHaveAttribute('aria-current', 'page');
    expect(
      within(aside).getByRole('link', { name: 'Về trang chủ' }),
    ).toBeInTheDocument();
    for (const path of SOURCES) expect(callsTo(path)).toHaveLength(1);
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
    [2, false],
    [3, false],
    [7, true],
  ] as const)(
    'DBN-01: `total` = %i ⇒ số đúng, tối đa 3 mục là liên kết tới chi tiết; "Xem tất cả" chỉ khi hơn 3 (%s)',
    async (total, seeAll) => {
      await signIn();
      answer({ appointments: upcoming(total) });
      renderAt('/benh-nhan');
      await ready();
      const block = region('Lịch hẹn sắp tới');
      expect(within(block).getByText(String(total))).toBeInTheDocument();
      const links = within(within(block).getByRole('list')).getAllByRole(
        'link',
      );
      expect(links).toHaveLength(Math.min(total, 3));
      expect(links.map((link) => link.getAttribute('href'))).toEqual(
        THREE.slice(0, links.length).map((item) =>
          patientAppointmentDetailPath(item.maLichHen),
        ),
      );
      const all = within(block).queryByRole('link', { name: 'Xem tất cả' });
      if (seeAll)
        expect(all).toHaveAttribute('href', PATIENT_APPOINTMENTS_PATH);
      else expect(all).toBeNull();
      expect(callsTo('/patient/appointments')).toEqual([
        { nhom: 'SapToi', pageSize: '3' },
      ]);
    },
  );

  it('DBN-01: mỗi mục có giờ Việt Nam, bác sĩ · chuyên khoa, người khám ("Bản thân" hay họ tên), nhãn trạng thái; không giá, tiền cọc', async () => {
    await signIn();
    answer();
    renderAt('/benh-nhan');
    await ready();
    const [first, second, third] = within(
      within(region('Lịch hẹn sắp tới')).getByRole('list'),
    ).getAllByRole('listitem');
    expect(first).toHaveTextContent('04/12/2026 14:00');
    expect(first).toHaveTextContent('Chờ thanh toán');
    expect(second).toHaveTextContent('05/12/2026 08:30');
    expect(second).toHaveTextContent('Bác sĩ Nguyễn Văn An · Nội tổng quát');
    expect(second).toHaveTextContent('Người khám: Bản thân');
    expect(second).toHaveTextContent('Đã xác nhận');
    expect(third).toHaveTextContent('Người khám: Bé Na');
    expect(third).toHaveTextContent('Đã tiếp đón');
    // Chỉ trong khối lịch (khối ví có số "đang giữ" riêng)
    const text = region('Lịch hẹn sắp tới').textContent ?? '';
    for (const hidden of [
      // Giá (300.000) và tiền cọc (50.000) của lịch; chi nhánh và dịch vụ không thuộc khối này
      '300.000',
      '50.000',
      'Chi nhánh A',
      'Khám tổng quát',
    ])
      expect(text).not.toContain(hidden);
  });

  it('DBN-02: lịch chờ thanh toán có hạn ⇒ "Chờ thanh toán trước 10:15 04/12", KHÔNG đếm ngược (`setInterval` không được gọi); không có hạn ⇒ không dòng đó', async () => {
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
    const [withDeadline, withoutDeadline] = within(
      within(region('Lịch hẹn sắp tới')).getByRole('list'),
    ).getAllByRole('listitem');
    expect(withDeadline).toHaveTextContent('Chờ thanh toán trước 10:15 04/12');
    expect(withoutDeadline).not.toHaveTextContent('Chờ thanh toán trước');
    const before = intervals.mock.calls.length;
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(withDeadline).toHaveTextContent('Chờ thanh toán trước 10:15 04/12');
    // Không bộ hẹn giờ lặp nào do trang tạo (thăm dò huy hiệu menu của khung có sẵn từ trước nên đo SAU khi trang đã dựng)
    expect(intervals.mock.calls.length).toBe(before);
  });

  it('DBN-04: không lịch sắp tới; ví 0 ⇒ câu rỗng kèm nút "Đặt lịch khám", ví "0đ"', async () => {
    await signIn();
    answer({ appointments: upcoming(0, []), balance: wallet('0.00', '0.00') });
    renderAt('/benh-nhan');
    expect(await screen.findByText(TEXT.upcomingEmpty)).toBeInTheDocument();
    expect(
      within(region('Lịch hẹn sắp tới')).getByRole('link', {
        name: 'Đặt lịch khám',
      }),
    ).toHaveAttribute('href', BOOKING_PATH);
    expect(within(region('Ví của tôi')).getAllByText('0đ')).toHaveLength(2);
  });
});

describe('dashboard F5 — ví', () => {
  it.each([
    ['nhỏ', '5000.00', '1.50', '5.000đ', '1,5đ'],
    ['0', '0.00', '0.00', '0đ', '0đ'],
    [
      'rất lớn (hơn 2^53)',
      '123456789012345678.00',
      '9007199254740993.00',
      '123.456.789.012.345.678đ',
      '9.007.199.254.740.993đ',
    ],
  ])(
    'DBN-03: số dư %s ⇒ `formatVnd` trên CHUỖI, đủ chữ số',
    async (_case, available, held, availableText, heldText) => {
      await signIn();
      answer({ balance: wallet(available, held) });
      renderAt('/benh-nhan');
      await ready();
      const block = region('Ví của tôi');
      // Hai cặp nhãn và giá trị theo đúng thứ tự (`dt`, `dd`)
      expect(
        within(block)
          .getAllByRole('term')
          .map((term) => term.textContent),
      ).toEqual([TEXT.available, TEXT.held]);
      expect(
        within(block)
          .getAllByRole('definition')
          .map((value) => value.textContent),
      ).toEqual([availableText, heldText]);
    },
  );

  it('DBN-05, DNV-08: "Đặt lịch khám" tới `BOOKING_PATH`, "Mở ví" tới Ví của tôi, "Xem tất cả" tới Lịch hẹn của tôi (hằng `shared/routes` viết bằng chữ)', async () => {
    expect(BOOKING_PATH).toBe('/dat-lich');
    expect(PATIENT_WALLET_PATH).toBe('/benh-nhan/vi-cua-toi');
    expect(PATIENT_APPOINTMENTS_PATH).toBe('/benh-nhan/lich-hen-cua-toi');
    await signIn();
    answer({ appointments: upcoming(7) });
    renderAt('/benh-nhan');
    await ready();
    const main = screen.getByRole('main');
    expect(
      within(main).getAllByRole('link', { name: 'Đặt lịch khám' })[0],
    ).toHaveAttribute('href', BOOKING_PATH);
    expect(within(main).getByRole('link', { name: 'Mở ví' })).toHaveAttribute(
      'href',
      PATIENT_WALLET_PATH,
    );
    expect(
      within(main).getByRole('link', { name: 'Xem tất cả' }),
    ).toHaveAttribute('href', PATIENT_APPOINTMENTS_PATH);
  });
});

describe('dashboard F5 — lỗi từng nguồn (DBN-06)', () => {
  it('W2: ví lỗi 500 ⇒ CHỈ khối ví báo lỗi, danh sách lịch vẫn còn; "Thử lại" CHỈ gọi lại ví', async () => {
    await signIn();
    api.failNext('/patient/appointments', () => json(upcoming(3)));
    api.failNext('/patient/wallet', () =>
      json({ maLoi: 'LOI_HE_THONG', thongBao: 'Lỗi' }, 500),
    );
    renderAt('/benh-nhan');
    const block = await findRegion('Ví của tôi');
    const alert = await within(block).findByRole('alert');
    await screen.findByText('05/12/2026 08:30');
    expect(screen.getAllByRole('alert')).toHaveLength(1);
    api.failNext('/patient/wallet', () => json(wallet('10000.00', '0.00')));
    fireEvent.click(within(alert).getByRole('button', { name: 'Thử lại' }));
    expect(await within(block).findByText('10.000đ')).toBeInTheDocument();
    expect(callsTo('/patient/wallet')).toHaveLength(2);
    expect(callsTo('/patient/appointments')).toHaveLength(1);
  });

  it('W2: lịch hẹn mất mạng ⇒ CHỈ khối lịch báo lỗi, ví vẫn có số; khung trang còn', async () => {
    await signIn();
    api.failNext('/patient/appointments', () =>
      Promise.reject(new TypeError('Failed to fetch')),
    );
    api.failNext('/patient/wallet', () => json(wallet('1250000.00', '0.00')));
    renderAt('/benh-nhan');
    await ready();
    expect(
      await within(region('Lịch hẹn sắp tới')).findByText(
        NETWORK_ERROR_MESSAGE,
      ),
    ).toBeInTheDocument();
    expect(
      within(region('Ví của tôi')).getByText('1.250.000đ'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Tổng quan' }),
    ).toBeInTheDocument();
  });

  it.each([
    [
      'thiếu `total`',
      'appointments',
      { ...upcoming(3), total: undefined },
      'Lịch hẹn sắp tới',
    ],
    [
      '`nguoiKham.laBanThan` là chuỗi',
      'appointments',
      upcoming(1, [
        appointment({ nguoiKham: { hoTen: 'A', laBanThan: 'true' } }),
      ]),
      'Lịch hẹn sắp tới',
    ],
    [
      '`hanThanhToan` không phải ngày giờ',
      'appointments',
      upcoming(1, [appointment({ hanThanhToan: 'sớm' })]),
      'Lịch hẹn sắp tới',
    ],
    [
      '`soDuKhaDung` là số',
      'balance',
      { ...wallet('0.00', '0.00'), soDuKhaDung: 1000 },
      'Ví của tôi',
    ],
  ] as const)(
    'thiếu hay sai kiểu khoá cần (%s) ⇒ lỗi của khối đó, khối kia vẫn hiện',
    async (_case, source, body, blockName) => {
      await signIn();
      answer({ [source]: body });
      renderAt('/benh-nhan');
      expect(
        await within(await findRegion(blockName)).findByRole('alert'),
      ).toBeInTheDocument();
      expect(
        await screen.findByText(
          source === 'balance' ? '05/12/2026 08:30' : '1.250.000đ',
        ),
      ).toBeInTheDocument();
    },
  );

  it('khoá thừa ở hai nguồn không làm vỡ trang', async () => {
    await signIn();
    answer({
      appointments: { ...upcoming(3), khoaMoi: 1 },
      balance: { ...wallet('1250000.00', '0.00'), them: true },
    });
    renderAt('/benh-nhan');
    await ready();
    expect(screen.getByText('05/12/2026 08:30')).toBeInTheDocument();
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
    expect(screen.queryByText('05/12/2026 08:30')).toBeNull();
  });

  it('DBN-08: một h1; hai khối có tên truy cập; mục lịch là danh sách; liên kết và nút nhận focus, vùng bấm tối thiểu 44 px; lưới một cột ở màn hẹp', async () => {
    await signIn();
    answer({ appointments: upcoming(7) });
    renderAt('/benh-nhan');
    await ready();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(region('Lịch hẹn sắp tới')).toBeInTheDocument();
    expect(region('Ví của tôi')).toBeInTheDocument();
    const main = screen.getByRole('main');
    const grid = region('Ví của tôi').parentElement;
    expect(grid?.className).toMatch(/^grid /);
    expect(grid?.className).not.toMatch(/(^|\s)grid-cols-/);
    const controls = [
      ...within(main).getAllByRole('link'),
      screen.getByRole('button', { name: 'Tải lại' }),
    ];
    // Đặt lịch khám, ba mục lịch, Xem tất cả, Mở ví, Tải lại
    expect(controls).toHaveLength(7);
    for (const control of controls) {
      expect(control.className).toMatch(/(^|\s)min-h-11(\s|$)/);
      control.focus();
      expect(control).toHaveFocus();
    }
  });
});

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
  DOCTOR_APPOINTMENTS_PATH,
  doctorAppointmentDetailPath,
} from '../../../shared/routes/booking-paths';
import { DOCTOR_CHAT_PATH } from '../../../shared/routes/chat-paths';
import { createFakeAuthApi } from '../../../test/fake-auth-api';
import { resetAuthForTest, restoreSession } from '../../auth/auth-session';
import type { VaiTro } from '../../auth';
import {
  DOCTOR_LEAVE_PATH,
  DOCTOR_SCHEDULE_PATH,
} from '../common/overview-paths';
import { TEXT } from './overview-text';

// dashboard F4 — trang Tổng quan Bác sĩ qua ROUTER THẬT (khung Bác sĩ, `RequireAuth`, `lazy`) với API giả: DBS-01…DBS-09, DNV-02, DNV-04, DNV-06, DNV-07
// (PLAN dashboard 7.10, 7.11, mức GỌN); bố cục theo Figma 454:2 (01/12/2026): DBS-10, DBS-11 là `[đề xuất]`. Dữ liệu giả theo ĐÚNG hình dạng của các API thật,
// tự viết ở đây. Cùng đường dẫn `/doctor/appointments` được gọi ba lần (hôm nay, 7 ngày tới, tuần này) nên bộ `fetch` giả phân luồng theo THAM SỐ.
// Đồng hồ giả chỉ thay `Date`: "bây giờ" là 04/12/2026 10:00 giờ Việt Nam (Thứ 6; tuần 30/11 đến 06/12). DNV-05 phủ ở `features/auth` (LP-78, AU-74).

const NOW = new Date('2026-12-04T10:00:00+07:00');
const vn = (date: string, time: string) =>
  new Date(`${date}T${time}:00+07:00`).toISOString();

const COUNTS = {
  ChoThanhToan: 4,
  DaXacNhan: 2,
  DaTiepDon: 1,
  HoanThanh: 3,
  DaHuy: 5,
  VangMat: 1,
};
const person = (hoTen: string, quanHe = 'BanThan') => ({
  hoTen,
  quanHe,
  gioiTinh: 'Nu',
  ngaySinh: '1990-01-01',
  soDienThoai: '0901234567',
});
const item = (over: Record<string, unknown>) => ({
  maLichHen: 'LH001',
  thoiGian: vn('2026-12-04', '08:30'),
  ca: 'CaSang',
  trangThai: 'DaXacNhan',
  nguoiKham: person('Trần Văn Qua'),
  dichVu: 'Khám tổng quát',
  chuyenKhoa: 'Nội',
  lyDoKham: 'Đau đầu kéo dài',
  coHoSoKham: false,
  ...over,
});
const ITEMS = [
  item({}),
  item({
    maLichHen: 'LH002',
    thoiGian: vn('2026-12-04', '09:00'),
    trangThai: 'HoanThanh',
    nguoiKham: person('Lê Thị Mẹ', 'Me'),
    chuyenKhoa: 'Tim mạch',
    lyDoKham: 'Hồi hộp',
  }),
  item({
    maLichHen: 'LH003',
    thoiGian: vn('2026-12-04', '09:30'),
    trangThai: 'DaTiepDon',
    nguoiKham: person('Phạm Văn Có'),
    coHoSoKham: true,
  }),
];
const page = (items: unknown[], total = items.length, pageSize = 100) => ({
  items,
  total,
  page: 1,
  pageSize,
  demTheoTrangThai: COUNTS,
});
const EMPTY_COUNTS = {
  ChoThanhToan: 0,
  DaXacNhan: 0,
  DaTiepDon: 0,
  HoanThanh: 0,
  DaHuy: 0,
  VangMat: 0,
};
const UPCOMING = page(
  [
    item({
      maLichHen: 'LH010',
      thoiGian: vn('2026-12-07', '14:00'),
      nguoiKham: person('Ngô Sắp Tới'),
    }),
  ],
  5,
  3,
);
const shift = (over: Record<string, unknown>) => ({
  lichLamViecId: '11',
  ngay: '2026-12-04',
  ca: 'CaSang',
  chiNhanh: { chiNhanhId: '1', ten: 'Chi nhánh A' },
  batDau: '08:00',
  ketThuc: '11:30',
  gioCaKhongCon: false,
  nghiPhep: null,
  soLichHen: 3,
  ...over,
});
const SCHEDULE = {
  tuNgay: '2026-12-04',
  denNgay: '2026-12-04',
  ca: [
    shift({}),
    shift({
      lichLamViecId: '12',
      ca: 'CaChieu',
      chiNhanh: { chiNhanhId: '2', ten: 'Chi nhánh B' },
      batDau: null,
      ketThuc: null,
      gioCaKhongCon: true,
      nghiPhep: 'ChoDuyet',
      soLichHen: 0,
    }),
  ],
  chiNhanhLoc: [],
};
const leave = (over: Record<string, unknown> = {}) => ({
  yeuCauNghiPhepId: '7',
  trangThai: 'ChoDuyet',
  hinhThuc: 'CaNgay',
  tuNgay: '2026-12-10',
  denNgay: '2026-12-11',
  ca: null,
  lyDo: 'Việc gia đình',
  thoiDiemTao: vn('2026-12-01', '09:00'),
  thoiDiemXuLy: null,
  ...over,
});
const leaves = (total: number, items: unknown[] = []) => ({
  items,
  total,
  page: 1,
  pageSize: 1,
});

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

type Reply = () => Response | Promise<Response>;
type Kind =
  'today' | 'upcoming' | 'week' | 'schedule' | 'pending' | 'latest' | 'unread';
const DEFAULTS: Record<Kind, Reply> = {
  today: () => json(page(ITEMS)),
  upcoming: () => json(UPCOMING),
  week: () => json({ ...page([], 6, 1) }),
  schedule: () => json(SCHEDULE),
  pending: () => json(leaves(2)),
  latest: () => json(leaves(3, [leave()])),
  unread: () => json({ soHoiThoaiChuaDoc: 4 }),
};

/** Nguồn của một lời gọi theo đường dẫn và tham số; `null` = không thuộc trang Tổng quan */
function kindOf(url: string): Kind | null {
  const parsed = new URL(url, 'http://web.invalid');
  const q = parsed.searchParams;
  if (parsed.pathname.endsWith('/doctor/schedule')) return 'schedule';
  if (parsed.pathname.endsWith('/chat/unread-count')) return 'unread';
  if (parsed.pathname.endsWith('/doctor/leave-requests'))
    return q.get('trangThai') === 'ChoDuyet' ? 'pending' : 'latest';
  if (parsed.pathname.endsWith('/doctor/appointments')) {
    if (q.get('pageSize') === '100') return 'today';
    if (q.get('trangThai') === 'HoanThanh') return 'week';
    return 'upcoming';
  }
  return null;
}

let api: ReturnType<typeof createFakeAuthApi>;
let urls: string[];
let queue: Record<Kind, Reply[]>;
let base: Record<Kind, Reply>;

async function signIn(vaiTro: VaiTro = 'BacSi') {
  vi.useFakeTimers({ toFake: ['Date'], shouldAdvanceTime: true });
  vi.setSystemTime(NOW);
  resetAuthForTest();
  api = createFakeAuthApi({
    vaiTro,
    hoTen: 'Bác sĩ thử',
    daXacMinhEmail: true,
  });
  urls = [];
  base = { ...DEFAULTS };
  queue = {
    today: [],
    upcoming: [],
    week: [],
    schedule: [],
    pending: [],
    latest: [],
    unread: [],
  };
  const current = api;
  const seen = urls;
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      seen.push(url);
      const kind = kindOf(url);
      if (kind === null) return current.fetch(input, init);
      const reply = queue[kind].shift() ?? base[kind];
      return Promise.resolve(reply());
    }),
  );
  Object.defineProperty(navigator, 'locks', {
    configurable: true,
    value: undefined,
  });
  api.startSession();
  await restoreSession();
}

/** Lần gọi KẾ TIẾP của một nguồn trả `reply` (một lần). */
const once = (kind: Kind, reply: Reply) => queue[kind].push(reply);

function renderAt(path: string) {
  const router = createMemoryRouter(createAppRoutes(), {
    initialEntries: ['/', path],
    initialIndex: 1,
  });
  render(<RouterProvider router={router} />);
  return router;
}

const callsOf = (kind: Kind) =>
  urls
    .filter((url) => kindOf(url) === kind)
    .map((url) =>
      Object.fromEntries(new URL(url, 'http://web.invalid').searchParams),
    );
const region = (name: string) => screen.getByRole('region', { name });
const findRegion = (name: string) => screen.findByRole('region', { name });
/** Giá trị của thẻ số theo nhãn (tiêu đề h3 của thẻ) */
const kpi = (label: string) => {
  const card = within(region('Số liệu'))
    .getAllByRole('listitem')
    .find(
      (li) =>
        within(li).getByRole('heading', { level: 3 }).textContent === label,
    );
  return (card?.textContent ?? '').replace(label, '');
};
/** Trang đã có đủ các nguồn */
async function ready() {
  await screen.findByText('Ca sáng · Chi nhánh A');
  await waitFor(() =>
    expect(within(region('Số liệu')).queryByText('…')).toBeNull(),
  );
}
const rows = (name: string) =>
  within(within(region(name)).getByRole('list')).getAllByRole('listitem');

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('dashboard F4 — trang mở đầu và điều hướng', () => {
  it('DNV-02: Bác sĩ vào /bac-si-portal ⇒ ở lại (không replace), "Tổng quan" sáng, ngày giờ Việt Nam, mỗi nguồn MỘT lời gọi', async () => {
    await signIn();
    const router = renderAt('/bac-si-portal');
    expect(
      await screen.findByRole('heading', { level: 1, name: /^Xin chào, / }),
    ).toBeInTheDocument();
    await ready();
    expect(router.state.location.pathname).toBe('/bac-si-portal');
    expect(router.state.historyAction).toBe('POP');
    expect(screen.getByText('Thứ 6, 04/12/2026')).toBeInTheDocument();
    const nav = within(
      screen.getByRole('complementary', { name: 'Điều hướng Bác sĩ' }),
    ).getByRole('navigation', { name: 'Menu chính' });
    expect(
      within(nav).getByRole('link', { name: 'Tổng quan' }),
    ).toHaveAttribute('aria-current', 'page');
    for (const kind of [
      'today',
      'upcoming',
      'week',
      'schedule',
      'pending',
      'latest',
    ] as const)
      expect(callsOf(kind)).toHaveLength(1);
  });

  it('DNV-04, DNV-07: mở Lịch hẹn ⇒ "Tổng quan" KHÔNG sáng, đúng trang, không chuyển hướng', async () => {
    await signIn();
    const router = renderAt(DOCTOR_APPOINTMENTS_PATH);
    const nav = within(
      await screen.findByRole('complementary', { name: 'Điều hướng Bác sĩ' }),
    ).getByRole('navigation', { name: 'Menu chính' });
    await waitFor(() =>
      expect(
        within(nav).getByRole('link', { name: 'Lịch hẹn' }),
      ).toHaveAttribute('aria-current', 'page'),
    );
    expect(
      within(nav).getByRole('link', { name: 'Tổng quan' }),
    ).not.toHaveAttribute('aria-current');
    expect(router.state.location.pathname).toBe(DOCTOR_APPOINTMENTS_PATH);
    expect(
      within(nav).getByRole('link', { name: 'Lịch làm việc' }),
    ).toHaveAttribute('href', DOCTOR_SCHEDULE_PATH);
    expect(callsOf('latest')).toHaveLength(0);
  });

  it.each(['LeTan', 'BenhNhan', 'QuanTriVien'] as const)(
    'DNV-06: %s mở /bac-si-portal ⇒ 404 của gốc, không khung Bác sĩ, KHÔNG gọi nguồn nào của Tổng quan Bác sĩ',
    async (vaiTro) => {
      await signIn(vaiTro);
      renderAt('/bac-si-portal');
      expect(
        await screen.findByRole('heading', { name: 'Không tìm thấy trang' }),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole('complementary', { name: 'Điều hướng Bác sĩ' }),
      ).toBeNull();
      for (const kind of ['today', 'upcoming', 'week', 'schedule'] as const)
        expect(callsOf(kind)).toHaveLength(0);
    },
  );
});

describe('dashboard F4 — thẻ số và danh sách', () => {
  it('DBS-01: bốn thẻ số: hôm nay = bốn trạng thái (không chờ thanh toán, đã hủy), 7 ngày tới = `total`, tuần này = `total`, tin chưa đọc; lời gọi đúng tham số', async () => {
    await signIn();
    renderAt('/bac-si-portal');
    await ready();
    // 2 + 1 + 3 + 1 = 7 (không cộng 4 chờ thanh toán, 5 đã hủy)
    expect(kpi(TEXT.statToday)).toBe('7');
    expect(kpi(TEXT.statUpcoming)).toBe('5');
    expect(kpi(TEXT.statCompleted)).toBe('6');
    expect(kpi(TEXT.statUnread)).toBe('4');
    expect(callsOf('today')).toEqual([
      {
        tuNgay: '2026-12-04',
        denNgay: '2026-12-04',
        trangThai: 'DaXacNhan,DaTiepDon,HoanThanh,VangMat',
        sapXep: 'CuNhat',
        pageSize: '100',
      },
    ]);
    expect(callsOf('upcoming')).toEqual([
      {
        tuNgay: '2026-12-05',
        denNgay: '2026-12-11',
        trangThai: 'DaXacNhan',
        sapXep: 'CuNhat',
        pageSize: '3',
      },
    ]);
    // Tuần thứ Hai 30/11 tới Chủ nhật 06/12
    expect(callsOf('week')).toEqual([
      {
        tuNgay: '2026-11-30',
        denNgay: '2026-12-06',
        trangThai: 'HoanThanh',
        pageSize: '1',
      },
    ]);
  });

  it('DBS-02 (W4): "Lịch hẹn hôm nay" mỗi dòng có giờ Việt Nam, tên, chuyên khoa, nhãn trạng thái, "Xem chi tiết" tới chi tiết; KHÔNG SĐT, ngày sinh, lý do khám', async () => {
    await signIn();
    renderAt('/bac-si-portal');
    await ready();
    const list = rows('Lịch hẹn hôm nay');
    expect(list.map((row) => row.textContent)).toEqual([
      '08:30Trần Văn QuaNộiĐã xác nhậnXem chi tiết',
      '09:00Lê Thị MẹTim mạchHoàn thànhXem chi tiết',
      '09:30Phạm Văn CóNộiĐã tiếp đónXem chi tiết',
    ]);
    expect(within(list[0]).getByRole('link')).toHaveAttribute(
      'href',
      doctorAppointmentDetailPath('LH001'),
    );
    expect(
      within(region('Lịch hẹn hôm nay')).getByRole('link', {
        name: 'Xem tất cả',
      }),
    ).toHaveAttribute('href', DOCTOR_APPOINTMENTS_PATH);
    const text = screen.getByRole('main').textContent ?? '';
    for (const secret of ['0901234567', '1990', 'Hồi hộp', 'Đau đầu'])
      expect(text).not.toContain(secret);
  });

  it('DBS-10 [đề xuất]: "Lịch sắp tới" có ngày và giờ, tên, chuyên khoa, "Xem chi tiết"', async () => {
    await signIn();
    renderAt('/bac-si-portal');
    await ready();
    const [row] = rows('Lịch sắp tới');
    expect(row).toHaveTextContent('07/1214:00Ngô Sắp TớiNộiXem chi tiết');
    expect(within(row).getByRole('link')).toHaveAttribute(
      'href',
      doctorAppointmentDetailPath('LH010'),
    );
  });

  it('DBS-03: mỗi ca một dòng đúng chữ (ca, chi nhánh, giờ, số lịch, trạng thái nghỉ); giờ không xác định không vỡ trang', async () => {
    await signIn();
    renderAt('/bac-si-portal');
    await ready();
    expect(rows('Ca làm việc hôm nay').map((row) => row.textContent)).toEqual([
      'Ca sáng · Chi nhánh A08:00 – 11:30 · 3 lịch hẹn',
      'Ca chiều · Chi nhánh B' + TEXT.unknownHours + ' · 0 lịch hẹnChờ duyệt',
    ]);
    expect(
      within(region('Ca làm việc hôm nay')).getByRole('link', {
        name: 'Xem lịch',
      }),
    ).toHaveAttribute('href', DOCTOR_SCHEDULE_PATH);
  });

  it('DBS-04: "Việc cần chú ý": ca đã tiếp đón hay hoàn thành chưa có hồ sơ (hôm nay), yêu cầu nghỉ chờ duyệt, hội thoại chưa đọc; mỗi mục tới đúng màn', async () => {
    await signIn();
    renderAt('/bac-si-portal');
    await ready();
    const links = within(region('Việc cần chú ý')).getAllByRole('link');
    // LH002 hoàn thành chưa hồ sơ; LH003 đã có hồ sơ; LH001 mới xác nhận
    expect(
      links.map((link) => [link.textContent, link.getAttribute('href')]),
    ).toEqual([
      ['1 ca khám chưa hoàn tất hồ sơ', DOCTOR_APPOINTMENTS_PATH],
      ['2 yêu cầu nghỉ đang chờ duyệt', DOCTOR_LEAVE_PATH],
      ['4 hội thoại có tin nhắn chưa đọc', DOCTOR_CHAT_PATH],
    ]);
    expect(callsOf('pending')).toEqual([
      { trangThai: 'ChoDuyet', pageSize: '1' },
    ]);
  });

  it('DBS-11 [đề xuất]: "Yêu cầu nghỉ gần nhất" hiện khoảng ngày, hình thức, trạng thái, lý do; theo ca ⇒ tên ca', async () => {
    await signIn();
    base.latest = () =>
      json(
        leaves(1, [
          leave({
            hinhThuc: 'TheoCa',
            ca: 'CaChieu',
            tuNgay: '2026-12-10',
            denNgay: '2026-12-10',
            trangThai: 'DaDuyet',
          }),
        ]),
      );
    renderAt('/bac-si-portal');
    await ready();
    const block = region('Yêu cầu nghỉ gần nhất');
    expect(block).toHaveTextContent('10/12/2026Đã duyệtCa chiềuViệc gia đình');
    expect(
      within(block).getByRole('link', { name: 'Xem nghỉ phép' }),
    ).toHaveAttribute('href', DOCTOR_LEAVE_PATH);
    expect(callsOf('latest')).toEqual([{ pageSize: '1' }]);
  });

  it('DBS-06: mọi nguồn rỗng ⇒ câu rỗng đúng chữ, số 0, không lỗi', async () => {
    await signIn();
    base.today = () => json({ ...page([]), demTheoTrangThai: EMPTY_COUNTS });
    base.upcoming = () => json(page([], 0, 3));
    base.week = () => json(page([], 0, 1));
    base.schedule = () => json({ ...SCHEDULE, ca: [] });
    base.pending = () => json(leaves(0));
    base.latest = () => json(leaves(0));
    base.unread = () => json({ soHoiThoaiChuaDoc: 0 });
    renderAt('/bac-si-portal');
    expect(await screen.findByText(TEXT.shiftsEmpty)).toBeInTheDocument();
    await waitFor(() =>
      expect(within(region('Số liệu')).queryByText('…')).toBeNull(),
    );
    for (const text of [
      TEXT.todayEmpty,
      TEXT.upcomingEmpty,
      TEXT.attentionEmpty,
      TEXT.leaveEmpty,
    ])
      expect(screen.getByText(text)).toBeInTheDocument();
    for (const label of [
      TEXT.statToday,
      TEXT.statUpcoming,
      TEXT.statCompleted,
      TEXT.statUnread,
    ])
      expect(kpi(label)).toBe('0');
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('dashboard F4 — lỗi từng nguồn (DBS-05)', () => {
  it.each([
    ['500', () => json({ maLoi: 'LOI_HE_THONG', thongBao: 'Lỗi' }, 500)],
    ['403', () => json({ maLoi: 'KHONG_DU_QUYEN', thongBao: 'Không' }, 403)],
  ])(
    'lịch làm việc lỗi %s ⇒ CHỈ khối của nó báo lỗi; khối khác giữ số; "Thử lại" CHỈ gọi lại nguồn đó',
    async (_status, failure) => {
      await signIn();
      once('schedule', failure);
      renderAt('/bac-si-portal');
      const block = await findRegion('Ca làm việc hôm nay');
      const alert = await within(block).findByRole('alert');
      await waitFor(() => expect(kpi(TEXT.statToday)).toBe('7'));
      expect(screen.getAllByRole('alert')).toHaveLength(1);
      fireEvent.click(within(alert).getByRole('button', { name: 'Thử lại' }));
      await ready();
      expect(callsOf('schedule')).toHaveLength(2);
      expect(callsOf('today')).toHaveLength(1);
      expect(callsOf('latest')).toHaveLength(1);
    },
  );

  it('lịch hôm nay mất mạng ⇒ thẻ "Lịch hôm nay", danh sách hôm nay và "Việc cần chú ý" (dùng chung nguồn) báo lỗi; phần khác vẫn có số', async () => {
    await signIn();
    once('today', () => Promise.reject(new TypeError('Failed to fetch')));
    renderAt('/bac-si-portal');
    await screen.findByText('Ca sáng · Chi nhánh A');
    await waitFor(() =>
      expect(screen.getAllByText(NETWORK_ERROR_MESSAGE)).toHaveLength(3),
    );
    expect(
      within(region('Lịch hẹn hôm nay')).getByRole('alert'),
    ).toBeInTheDocument();
    expect(
      within(region('Việc cần chú ý')).getByRole('alert'),
    ).toBeInTheDocument();
    expect(kpi(TEXT.statUpcoming)).toBe('5');
    expect(
      screen.getByRole('heading', { level: 1, name: /^Xin chào, / }),
    ).toBeInTheDocument();
  });

  it.each([
    [
      'thiếu `demTheoTrangThai.VangMat`',
      'today',
      {
        ...page(ITEMS),
        demTheoTrangThai: { ...COUNTS, VangMat: undefined },
      },
      'Lịch hẹn hôm nay',
    ],
    [
      '`coHoSoKham` là chuỗi',
      'today',
      page([item({ coHoSoKham: 'false' })]),
      'Lịch hẹn hôm nay',
    ],
    [
      '`thoiGian` không phải ngày giờ',
      'upcoming',
      page([item({ thoiGian: '10:30' })], 1, 3),
      'Lịch sắp tới',
    ],
    [
      '`ca` lạ',
      'schedule',
      { ...SCHEDULE, ca: [shift({ ca: 'CaToi' })] },
      'Ca làm việc hôm nay',
    ],
    [
      '`lyDo` thiếu',
      'latest',
      leaves(1, [leave({ lyDo: undefined })]),
      'Yêu cầu nghỉ gần nhất',
    ],
  ] as const)(
    'thiếu hay sai kiểu khoá cần (%s) ⇒ lỗi của khối đó, phần khác vẫn hiện',
    async (_case, kind, body, blockName) => {
      await signIn();
      once(kind, () => json(body));
      renderAt('/bac-si-portal');
      expect(
        await within(await findRegion(blockName)).findByRole('alert'),
      ).toBeInTheDocument();
      await waitFor(() => expect(kpi(TEXT.statUnread)).toBe('4'));
    },
  );

  it('khoá thừa ở các nguồn không làm vỡ trang', async () => {
    await signIn();
    once('today', () => json({ ...page(ITEMS), khoaMoi: 1 }));
    once('schedule', () =>
      json({ ...SCHEDULE, ca: [shift({ x: 1 })], them: [] }),
    );
    once('latest', () => json({ ...leaves(1, [leave({ y: 1 })]), z: true }));
    renderAt('/bac-si-portal');
    await ready();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('W6: "Tải lại" khi lần trước còn bay, phản hồi CŨ về sau ⇒ không đè số mới', async () => {
    await signIn();
    renderAt('/bac-si-portal');
    await ready();
    let releaseOld: (() => void) | undefined;
    once(
      'week',
      () =>
        new Promise<Response>((resolve) => {
          releaseOld = () => resolve(json(page([], 50, 1)));
        }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Tải lại' }));
    await waitFor(() => expect(callsOf('week')).toHaveLength(2));
    once('week', () => json(page([], 9, 1)));
    fireEvent.click(screen.getByRole('button', { name: 'Tải lại' }));
    await waitFor(() => expect(kpi(TEXT.statCompleted)).toBe('9'));
    releaseOld?.();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(kpi(TEXT.statCompleted)).toBe('9');
  });
});

describe('dashboard F4 — hôm nay, riêng tư, trợ năng', () => {
  it.each(['UTC', 'Asia/Ho_Chi_Minh'])(
    'DBS-07 (TZ=%s): mở lúc 23:59:59 giờ Việt Nam ⇒ hôm nay 04/12; "Tải lại" lúc 00:00:00 ⇒ 05/12; không tự làm mới',
    async (zone) => {
      // `vi.stubEnv('TZ', …)` gán `process.env.TZ`: Node đọc lại múi giờ ngay (nếp `booking/appointments/common/appointment-format.test.ts`)
      vi.stubEnv('TZ', zone);
      try {
        await signIn();
        vi.setSystemTime(new Date('2026-12-04T23:59:59+07:00'));
        renderAt('/bac-si-portal');
        await ready();
        expect(screen.getByText('Thứ 6, 04/12/2026')).toBeInTheDocument();
        expect(callsOf('schedule')[0]).toEqual({
          tuNgay: '2026-12-04',
          denNgay: '2026-12-04',
        });
        vi.setSystemTime(new Date('2026-12-05T00:00:00+07:00'));
        await new Promise((resolve) => setTimeout(resolve, 20));
        // Không tự làm mới khi qua nửa đêm
        expect(callsOf('schedule')).toHaveLength(1);
        fireEvent.click(screen.getByRole('button', { name: 'Tải lại' }));
        expect(
          await screen.findByText('Thứ 7, 05/12/2026'),
        ).toBeInTheDocument();
        await waitFor(() => expect(callsOf('schedule')).toHaveLength(2));
        expect(callsOf('schedule')[1]).toEqual({
          tuNgay: '2026-12-05',
          denNgay: '2026-12-05',
        });
        expect(callsOf('today').at(-1)).toMatchObject({
          tuNgay: '2026-12-05',
          denNgay: '2026-12-05',
        });
      } finally {
        vi.unstubAllEnvs();
      }
    },
  );

  it('DBS-08 (W5): lời gọi không mang `bacSiId`, `benhNhanId`, `chiNhanhId`; không kho trình duyệt, không `console`; đăng xuất thì không còn số cũ', async () => {
    const logs = [
      vi.spyOn(console, 'log'),
      vi.spyOn(console, 'info'),
      vi.spyOn(console, 'warn'),
      vi.spyOn(console, 'error'),
    ];
    localStorage.clear();
    sessionStorage.clear();
    await signIn();
    const router = renderAt('/bac-si-portal');
    await ready();
    for (const kind of Object.keys(DEFAULTS) as Kind[])
      for (const params of callsOf(kind))
        for (const key of ['bacSiId', 'benhNhanId', 'chiNhanhId'])
          expect(params).not.toHaveProperty(key);
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
    for (const spy of logs) expect(spy).not.toHaveBeenCalled();
    fireEvent.click(screen.getAllByRole('button', { name: 'Đăng xuất' })[0]);
    await waitFor(() =>
      expect(router.state.location.pathname).toBe('/dang-nhap'),
    );
    expect(screen.queryByText('Ca sáng · Chi nhánh A')).toBeNull();
    expect(screen.queryByText('Trần Văn Qua')).toBeNull();
  });

  it('DBS-09: một h1; các khối có tên truy cập; thẻ số là danh sách có tiêu đề; liên kết và nút nhận focus, vùng bấm tối thiểu 44 px; thẻ số 2 cột ở màn hẹp', async () => {
    await signIn();
    renderAt('/bac-si-portal');
    await ready();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    for (const name of [
      'Số liệu',
      'Lịch hẹn hôm nay',
      'Lịch sắp tới',
      'Ca làm việc hôm nay',
      'Việc cần chú ý',
      'Yêu cầu nghỉ gần nhất',
    ])
      expect(region(name)).toBeInTheDocument();
    const stats = within(region('Số liệu')).getByRole('list');
    expect(within(stats).getAllByRole('heading', { level: 3 })).toHaveLength(4);
    expect(stats.className).toMatch(/(^|\s)grid-cols-2(\s|$)/);
    const main = screen.getByRole('main');
    const controls = [
      ...within(main).getAllByRole('link'),
      screen.getByRole('button', { name: 'Tải lại' }),
    ];
    for (const control of controls) {
      expect(control.className).toMatch(/(^|\s)min-h-11(\s|$)/);
      control.focus();
      expect(control).toHaveFocus();
    }
  });
});

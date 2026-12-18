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
import { ERROR_VARIANTS } from '../../../shared/ui/error-variant';
import { createFakeAuthApi } from '../../../test/fake-auth-api';
import { resetAuthForTest, restoreSession } from '../../auth/auth-session';
import type { VaiTro } from '../../auth';
import {
  DOCTOR_LEAVE_PATH,
  DOCTOR_SCHEDULE_PATH,
} from '../common/overview-paths';
import { TEXT } from './overview-text';

// dashboard F4 — trang Tổng quan Bác sĩ qua ROUTER THẬT (khung Bác sĩ, `RequireAuth`, `lazy`) với API giả: DBS-01…DBS-09, DNV-02, DNV-04, DNV-06, DNV-07
// (PLAN dashboard 7.10, 7.11, mức GỌN). Làm lại theo việc cần làm (chốt 16/12/2026): DBS-12…DBS-15 và MLB (màn lỗi lớn) là `[đề xuất]`. Khối "Lịch 7 ngày tới" (góp ý của Trung, Đại đồng ý 18/12/2026): DBS-13, DBS-05, DBS-06 đổi theo. Dữ liệu
// giả theo ĐÚNG hình dạng của các API thật, tự viết ở đây. `/doctor/appointments` được gọi hai lần (hôm nay, 7 ngày tới) nên bộ `fetch` giả phân luồng
// theo THAM SỐ. Đồng hồ giả chỉ thay `Date`: "bây giờ" là 04/12/2026 10:00 giờ Việt Nam (Thứ 6). DNV-05 phủ ở `features/auth` (LP-78, AU-74).

const NOW = new Date('2026-12-04T10:00:00+07:00');
const vn = (date: string, time: string) =>
  new Date(`${date}T${time}:00+07:00`).toISOString();

// Số đếm của máy chủ CỐ Ý khác số dòng trong `ITEMS`: thẻ phải lấy số của máy chủ, không đếm mảng
const COUNTS = {
  ChoThanhToan: 4,
  DaXacNhan: 2,
  DaTiepDon: 4,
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
  item({
    maLichHen: 'LH004',
    thoiGian: vn('2026-12-04', '10:30'),
    trangThai: 'DaTiepDon',
    nguoiKham: person('Đỗ Thị Chưa'),
  }),
  item({
    maLichHen: 'LH005',
    thoiGian: vn('2026-12-04', '11:00'),
    trangThai: 'HoanThanh',
    nguoiKham: person('Võ Văn Xong'),
    coHoSoKham: true,
  }),
  item({
    maLichHen: 'LH006',
    thoiGian: vn('2026-12-04', '14:00'),
    nguoiKham: person('Mai Thị Chờ'),
  }),
  item({
    maLichHen: 'LH007',
    thoiGian: vn('2026-12-04', '15:00'),
    trangThai: 'VangMat',
    nguoiKham: person('Bùi Văn Vắng'),
  }),
];
// Lịch 7 ngày tới (từ 05/12): số dòng CỐ Ý khác `total` (14) để "Xem tất cả (N)" phải lấy số của máy chủ; mỗi dòng có SĐT, ngày sinh, lý do khám mà trang không được hiện
const UPCOMING_ITEMS = [
  item({
    maLichHen: 'LH101',
    thoiGian: vn('2026-12-05', '08:00'),
    nguoiKham: person('Nguyễn Văn Sau'),
  }),
  item({
    maLichHen: 'LH102',
    thoiGian: vn('2026-12-06', '09:30'),
    nguoiKham: person('Hoàng Thị Mai'),
    chuyenKhoa: 'Tim mạch',
  }),
  item({
    maLichHen: 'LH103',
    thoiGian: vn('2026-12-11', '14:15'),
    nguoiKham: person('Lý Văn Ba'),
    chuyenKhoa: 'Nhi',
  }),
];
const page = (
  items: unknown[],
  total = items.length,
  pageSize = 100,
  demTheoTrangThai: unknown = COUNTS,
) => ({ items, total, page: 1, pageSize, demTheoTrangThai });
const EMPTY_COUNTS = {
  ChoThanhToan: 0,
  DaXacNhan: 0,
  DaTiepDon: 0,
  HoanThanh: 0,
  DaHuy: 0,
  VangMat: 0,
};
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
const leaves = (total: number) => ({
  items: [],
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
const KINDS = ['today', 'upcoming', 'schedule', 'pending', 'unread'] as const;
type Kind = (typeof KINDS)[number];
const DEFAULTS: Record<Kind, Reply> = {
  today: () => json(page(ITEMS)),
  upcoming: () => json(page(UPCOMING_ITEMS, 14, 5)),
  schedule: () => json(SCHEDULE),
  pending: () => json(leaves(2)),
  unread: () => json({ soHoiThoaiChuaDoc: 4 }),
};
const serverError: Reply = () =>
  json({ maLoi: 'LOI_HE_THONG', thongBao: 'Lỗi' }, 500);
const forbidden: Reply = () =>
  json({ maLoi: 'KHONG_DU_QUYEN', thongBao: 'Không' }, 403);
const offline: Reply = () => Promise.reject(new TypeError('Failed to fetch'));

/** Nguồn của một lời gọi theo đường dẫn và tham số; `null` = không thuộc trang Tổng quan */
function kindOf(url: string): Kind | null {
  const parsed = new URL(url, 'http://web.invalid');
  const q = parsed.searchParams;
  if (parsed.pathname.endsWith('/doctor/schedule')) return 'schedule';
  if (parsed.pathname.endsWith('/chat/unread-count')) return 'unread';
  if (parsed.pathname.endsWith('/doctor/leave-requests'))
    return q.get('trangThai') === 'ChoDuyet' ? 'pending' : null;
  if (parsed.pathname.endsWith('/doctor/appointments'))
    return q.get('pageSize') === '100' ? 'today' : 'upcoming';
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
    schedule: [],
    pending: [],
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
/** Mọi nguồn của trang cùng hỏng cho tới khi đặt lại `base` */
const breakAll = (reply: Reply) => {
  for (const kind of KINDS) base[kind] = reply;
};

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
/** Trang đã có đủ các nguồn: không còn dấu "…" và chữ "Đang tải" nào */
async function ready() {
  await screen.findByText('Ca sáng · Chi nhánh A');
  await waitFor(() => {
    const text = screen.getByRole('main').textContent ?? '';
    expect(text).not.toContain('…');
    expect(text).not.toContain('Đang tải');
  });
}
const rows = (name: string) =>
  within(within(region(name)).getByRole('list')).getAllByRole('listitem');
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
    for (const kind of ['today', 'upcoming', 'schedule', 'pending'] as const)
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
    expect(callsOf('pending')).toHaveLength(0);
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
      for (const kind of ['today', 'upcoming', 'schedule', 'pending'] as const)
        expect(callsOf(kind)).toHaveLength(0);
    },
  );
});

describe('dashboard F4 — thẻ số và danh sách', () => {
  it('DBS-01: bốn thẻ số lấy số đếm của máy chủ (không đếm mảng), thẻ chưa ghi hồ sơ chỉ tính ca HOÀN THÀNH; lời gọi đúng tham số', async () => {
    await signIn();
    renderAt('/bac-si-portal');
    await ready();
    // 2 + 4 + 3 + 1 = 10 (không cộng 4 chờ thanh toán, 5 đã hủy); mảng chỉ có 7 dòng
    expect(kpi(TEXT.statToday)).toBe('10');
    expect(kpi(TEXT.statReceived)).toBe('4');
    expect(kpi(TEXT.statCompleted)).toBe('3');
    // Chỉ LH002 (hoàn thành, chưa hồ sơ); LH004 đã tiếp đón chưa khám xong thì không tính
    expect(kpi(TEXT.statNoRecord)).toBe('1');
    expect(callsOf('today')).toEqual([
      {
        tuNgay: '2026-12-04',
        denNgay: '2026-12-04',
        trangThai: 'DaXacNhan,DaTiepDon,HoanThanh,VangMat',
        sapXep: 'CuNhat',
        pageSize: '100',
      },
    ]);
    // 7 ngày tới: ngày mai (05/12) đến hôm nay + 7 (11/12, ngày thứ 7 tính, 12/12 không); CHỈ đã xác nhận; sớm trước; 5 dòng đầu
    expect(callsOf('upcoming')).toEqual([
      {
        tuNgay: '2026-12-05',
        denNgay: '2026-12-11',
        trangThai: 'DaXacNhan',
        sapXep: 'CuNhat',
        pageSize: '5',
      },
    ]);
    expect(callsOf('pending')).toEqual([
      { trangThai: 'ChoDuyet', pageSize: '1' },
    ]);
  });

  it('DBS-02: khối "Đã tiếp đón" chỉ có ca đã tiếp đón, có chip hồ sơ và nút "Mở ca khám" tới chi tiết; KHÔNG SĐT, ngày sinh, lý do khám', async () => {
    await signIn();
    renderAt('/bac-si-portal');
    await ready();
    const list = rows(TEXT.received);
    expect(list.map((row) => row.textContent)).toEqual([
      '09:30Phạm Văn CóNộiĐã ghi hồ sơMở ca khám',
      '10:30Đỗ Thị ChưaNộiChưa có hồ sơMở ca khám',
    ]);
    expect(
      within(list[1]).getByRole('link', {
        name: 'Mở ca khám lịch 10:30 của Đỗ Thị Chưa',
      }),
    ).toHaveAttribute('href', doctorAppointmentDetailPath('LH004'));
    expect(screen.queryByText(/Ghi hồ sơ khám/)).toBeNull();
    const text = screen.getByRole('main').textContent ?? '';
    for (const secret of ['0901234567', '1990', 'Hồi hộp', 'Đau đầu'])
      expect(text).not.toContain(secret);
  });

  it('DBS-12 [đề xuất]: "Còn lại trong ngày" chỉ có lịch đã xác nhận, có nhãn, "Xem chi tiết" và "Xem tất cả"', async () => {
    await signIn();
    renderAt('/bac-si-portal');
    await ready();
    const list = rows(TEXT.later);
    expect(list.map((row) => row.textContent)).toEqual([
      '08:30Trần Văn QuaNộiĐã xác nhậnXem chi tiết',
      '14:00Mai Thị ChờNộiĐã xác nhậnXem chi tiết',
    ]);
    expect(within(list[0]).getByRole('link')).toHaveAttribute(
      'href',
      doctorAppointmentDetailPath('LH001'),
    );
    expect(
      within(region(TEXT.later)).getByRole('link', { name: 'Xem tất cả' }),
    ).toHaveAttribute('href', DOCTOR_APPOINTMENTS_PATH);
  });

  it('DBS-13 [đề xuất]: khối "Lịch 7 ngày tới" cùng kiểu hai khối trên, nằm SAU "Còn lại trong ngày": giờ ngày/tháng, người khám, chuyên khoa, "Xem chi tiết"; "Xem tất cả (N)" lấy N của máy chủ', async () => {
    await signIn();
    renderAt('/bac-si-portal');
    await ready();
    const list = rows(TEXT.upcoming);
    expect(list.map((row) => row.textContent)).toEqual([
      '08:00 05/12Nguyễn Văn SauNộiXem chi tiết',
      '09:30 06/12Hoàng Thị MaiTim mạchXem chi tiết',
      '14:15 11/12Lý Văn BaNhiXem chi tiết',
    ]);
    // Chỉ có nút tới chi tiết, không chip trạng thái (toàn đã xác nhận)
    expect(
      within(list[1]).getByRole('link', {
        name: 'Xem chi tiết lịch 09:30 06/12 của Hoàng Thị Mai',
      }),
    ).toHaveAttribute('href', doctorAppointmentDetailPath('LH102'));
    expect(within(list[0]).queryByText('Đã xác nhận')).toBeNull();
    const seeAll = within(region(TEXT.upcoming)).getByRole('link', {
      name: 'Xem tất cả (14)',
    });
    expect(seeAll).toHaveAttribute('href', DOCTOR_APPOINTMENTS_PATH);
    // Cùng cột trái, ngay sau "Còn lại trong ngày"
    const left = region(TEXT.later).parentElement;
    expect(left).toBe(region(TEXT.upcoming).parentElement);
    expect(left?.lastElementChild).toBe(region(TEXT.upcoming));
    expect(region(TEXT.later).nextElementSibling).toBe(region(TEXT.upcoming));
    // Dòng chữ cũ đã bỏ
    expect(screen.queryByText(/lịch trong 7 ngày tới\./)).toBeNull();
    expect(screen.queryByRole('link', { name: 'Xem lịch hẹn' })).toBeNull();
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

  it('DBS-04: "Việc cần chú ý": ca đã khám chưa ghi hồ sơ (khớp thẻ), yêu cầu nghỉ chờ duyệt, hội thoại chưa đọc; mỗi mục tới đúng màn', async () => {
    await signIn();
    renderAt('/bac-si-portal');
    await ready();
    const links = within(region('Việc cần chú ý')).getAllByRole('link');
    expect(
      links.map((link) => [link.textContent, link.getAttribute('href')]),
    ).toEqual([
      ['1 ca đã khám chưa ghi hồ sơ', DOCTOR_APPOINTMENTS_PATH],
      ['2 yêu cầu nghỉ đang chờ duyệt', DOCTOR_LEAVE_PATH],
      ['4 hội thoại có tin nhắn chưa đọc', DOCTOR_CHAT_PATH],
    ]);
  });

  it('DBS-06: cả ngày không có lịch, mọi nguồn rỗng ⇒ câu rỗng đúng chữ, số 0, không lỗi', async () => {
    await signIn();
    base.today = () => json(page([], 0, 100, EMPTY_COUNTS));
    base.upcoming = () => json(page([], 0, 5, EMPTY_COUNTS));
    base.schedule = () => json({ ...SCHEDULE, ca: [] });
    base.pending = () => json(leaves(0));
    base.unread = () => json({ soHoiThoaiChuaDoc: 0 });
    renderAt('/bac-si-portal');
    expect(await screen.findByText(TEXT.shiftsEmpty)).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole('main').textContent).not.toContain('…'),
    );
    expect(
      within(region(TEXT.later)).getByText(TEXT.todayEmpty),
    ).toBeInTheDocument();
    expect(
      within(region(TEXT.received)).getByText(TEXT.receivedEmpty),
    ).toBeInTheDocument();
    expect(screen.queryByText(TEXT.laterEmpty)).toBeNull();
    expect(screen.getByText(TEXT.attentionEmpty)).toBeInTheDocument();
    for (const label of [
      TEXT.statToday,
      TEXT.statReceived,
      TEXT.statCompleted,
      TEXT.statNoRecord,
    ])
      expect(kpi(label)).toBe('0');
    // 7 ngày tới rỗng: câu rỗng đúng chữ, không còn "Xem tất cả (0)"
    expect(
      within(region(TEXT.upcoming)).getByText(TEXT.upcomingEmpty),
    ).toBeInTheDocument();
    expect(TEXT.upcomingEmpty).toBe(
      'Bạn chưa có lịch hẹn nào trong 7 ngày tới.',
    );
    expect(within(region(TEXT.upcoming)).queryByRole('link')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('DBS-14 [đề xuất]: có lịch trong ngày nhưng không còn ai chờ tiếp đón ⇒ "Không còn lịch nào chờ tiếp đón."', async () => {
    await signIn();
    base.today = () =>
      json(page([ITEMS[1]], 1, 100, { ...EMPTY_COUNTS, HoanThanh: 1 }));
    renderAt('/bac-si-portal');
    await ready();
    expect(
      within(region(TEXT.later)).getByText(TEXT.laterEmpty),
    ).toBeInTheDocument();
    expect(
      within(region(TEXT.received)).getByText(TEXT.receivedEmpty),
    ).toBeInTheDocument();
    expect(screen.queryByText(TEXT.todayEmpty)).toBeNull();
  });

  it('DBS-15 [đề xuất]: không còn thẻ, khối đã bỏ và không gọi nguồn của chúng', async () => {
    await signIn();
    renderAt('/bac-si-portal');
    await ready();
    const text = screen.getByRole('main').textContent ?? '';
    for (const removed of [
      'Lịch sắp tới 7 ngày',
      'Hoàn thành tuần này',
      'Tin nhắn chưa đọc',
      'Lịch sắp tới',
      'Yêu cầu nghỉ gần nhất',
      'Chờ khám',
    ])
      expect(text).not.toContain(removed);
    const appointmentCalls = urls.filter((url) =>
      url.includes('/doctor/appointments'),
    );
    expect(appointmentCalls).toHaveLength(2);
    expect(appointmentCalls.join()).not.toContain('trangThai=HoanThanh');
    // Mọi lời gọi nghỉ phép đều là đếm yêu cầu đang chờ, không còn lấy "yêu cầu gần nhất"
    expect(
      urls.filter(
        (url) =>
          url.includes('/doctor/leave-requests') &&
          !url.includes('trangThai=ChoDuyet'),
      ),
    ).toEqual([]);
  });
});

describe('dashboard F4 — lỗi từng nguồn (DBS-05)', () => {
  it.each([
    ['500', serverError],
    ['403', forbidden],
  ])(
    'lịch làm việc lỗi %s ⇒ CHỈ khối của nó báo lỗi; khối khác giữ số; "Thử lại" CHỈ gọi lại nguồn đó',
    async (_status, failure) => {
      await signIn();
      once('schedule', failure);
      renderAt('/bac-si-portal');
      const block = await findRegion('Ca làm việc hôm nay');
      const alert = await within(block).findByRole('alert');
      await waitFor(() => expect(kpi(TEXT.statToday)).toBe('10'));
      expect(screen.getAllByRole('alert')).toHaveLength(1);
      expect(bigError()).toBeNull();
      fireEvent.click(within(alert).getByRole('button', { name: 'Thử lại' }));
      await ready();
      expect(callsOf('schedule')).toHaveLength(2);
      expect(callsOf('today')).toHaveLength(1);
      expect(callsOf('upcoming')).toHaveLength(1);
    },
  );

  it('lịch hôm nay mất mạng ⇒ thẻ hiện "—", hai khối danh sách và "Việc cần chú ý" (chung nguồn) báo lỗi; phần khác vẫn có số', async () => {
    await signIn();
    once('today', offline);
    renderAt('/bac-si-portal');
    await screen.findByText('Ca sáng · Chi nhánh A');
    await waitFor(() =>
      expect(screen.getAllByText(NETWORK_ERROR_MESSAGE)).toHaveLength(3),
    );
    for (const name of [TEXT.received, TEXT.later, 'Việc cần chú ý'])
      expect(within(region(name)).getByRole('alert')).toBeInTheDocument();
    for (const label of [TEXT.statToday, TEXT.statNoRecord])
      expect(kpi(label)).toBe('—' + TEXT.statUnavailable);
    // Nguồn 7 ngày tới độc lập với lịch hôm nay: vẫn hiện đủ dòng và "Xem tất cả (14)"
    expect(rows(TEXT.upcoming)).toHaveLength(3);
    expect(
      within(region(TEXT.upcoming)).getByRole('link', {
        name: 'Xem tất cả (14)',
      }),
    ).toBeInTheDocument();
    expect(bigError()).toBeNull();
  });

  it('nguồn 7 ngày tới lỗi ⇒ CHỈ khối đó báo lỗi kèm "Thử lại" (không im lặng), bấm thì hiện lại khối', async () => {
    await signIn();
    once('upcoming', serverError);
    renderAt('/bac-si-portal');
    await ready();
    expect(screen.getAllByRole('alert')).toHaveLength(1);
    const alert = within(region(TEXT.upcoming)).getByRole('alert');
    expect(within(region(TEXT.upcoming)).queryByRole('list')).toBeNull();
    expect(within(region(TEXT.later)).queryByRole('alert')).toBeNull();
    fireEvent.click(within(alert).getByRole('button', { name: 'Thử lại' }));
    await waitFor(() => expect(rows(TEXT.upcoming)).toHaveLength(3));
    expect(
      within(region(TEXT.upcoming)).getByRole('link', {
        name: 'Xem tất cả (14)',
      }),
    ).toBeInTheDocument();
    expect(callsOf('upcoming')).toHaveLength(2);
    expect(callsOf('today')).toHaveLength(1);
  });

  it.each([
    [
      'thiếu `demTheoTrangThai.VangMat`',
      'today',
      page(ITEMS, 7, 100, { ...COUNTS, VangMat: undefined }),
      TEXT.received,
    ],
    [
      '`coHoSoKham` là chuỗi',
      'today',
      page([item({ coHoSoKham: 'false' })]),
      TEXT.later,
    ],
    [
      '`ca` lạ',
      'schedule',
      { ...SCHEDULE, ca: [shift({ ca: 'CaToi' })] },
      'Ca làm việc hôm nay',
    ],
    ['`total` thiếu của nghỉ phép', 'pending', { items: [] }, 'Việc cần chú ý'],
    ['`items` thiếu của 7 ngày tới', 'upcoming', { total: 3 }, TEXT.upcoming],
    [
      'dòng 7 ngày tới thiếu `nguoiKham`',
      'upcoming',
      page([item({ nguoiKham: undefined })], 1, 5),
      TEXT.upcoming,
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
      expect(bigError()).toBeNull();
    },
  );

  it('`total` của 7 ngày tới là chuỗi ⇒ lỗi của khối đó', async () => {
    await signIn();
    once('upcoming', () => json({ ...page([], 0, 5), total: '3' }));
    renderAt('/bac-si-portal');
    await ready();
    expect(
      within(region(TEXT.upcoming)).getByRole('alert'),
    ).toBeInTheDocument();
    expect(
      within(region(TEXT.upcoming)).queryByRole('link', {
        name: /^Xem tất cả/,
      }),
    ).toBeNull();
    expect(screen.getAllByRole('alert')).toHaveLength(1);
  });

  it('khoá thừa ở các nguồn không làm vỡ trang', async () => {
    await signIn();
    once('today', () => json({ ...page(ITEMS), khoaMoi: 1 }));
    once('schedule', () =>
      json({ ...SCHEDULE, ca: [shift({ x: 1 })], them: [] }),
    );
    once('pending', () => json({ ...leaves(2), z: true }));
    renderAt('/bac-si-portal');
    await ready();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('W6: "Tải lại" khi lần trước còn bay, phản hồi CŨ về sau ⇒ không đè số mới', async () => {
    await signIn();
    renderAt('/bac-si-portal');
    await ready();
    const line = () =>
      within(region(TEXT.upcoming)).getByRole('link', { name: /^Xem tất cả/ });
    let releaseOld: (() => void) | undefined;
    once(
      'upcoming',
      () =>
        new Promise<Response>((resolve) => {
          releaseOld = () => resolve(json(page(UPCOMING_ITEMS, 50, 5)));
        }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Tải lại' }));
    await waitFor(() => expect(callsOf('upcoming')).toHaveLength(2));
    once('upcoming', () => json(page(UPCOMING_ITEMS, 9, 5)));
    fireEvent.click(screen.getByRole('button', { name: 'Tải lại' }));
    await waitFor(() => expect(line()).toHaveTextContent('Xem tất cả (9)'));
    releaseOld?.();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(line()).toHaveTextContent('Xem tất cả (9)');
  });
});

describe('dashboard F4 — màn lỗi lớn (mọi nguồn hỏng)', () => {
  it.each([
    ['500', serverError, ERROR_VARIANTS.system.title],
    ['mất mạng', offline, ERROR_VARIANTS.connection.title],
  ])(
    'MLB-01 [đề xuất] (%s): một màn lỗi trong vùng nội dung, còn lời chào và menu; "Thử lại" gọi lại mọi nguồn và phục hồi',
    async (_case, failure, title) => {
      await signIn();
      breakAll(failure);
      renderAt('/bac-si-portal');
      expect(
        await screen.findByRole('heading', { level: 2, name: title }),
      ).toBeInTheDocument();
      expect(screen.getAllByRole('alert')).toHaveLength(1);
      expect(screen.queryByRole('region', { name: 'Số liệu' })).toBeNull();
      expect(screen.queryByRole('region', { name: TEXT.received })).toBeNull();
      // Đang đứng ở Tổng quan nên không có nút "Về Tổng quan"
      expect(
        within(screen.getByRole('main')).queryByRole('link', {
          name: 'Về Tổng quan',
        }),
      ).toBeNull();
      expect(
        screen.getByRole('heading', { level: 1, name: /^Xin chào, / }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole('complementary', { name: 'Điều hướng Bác sĩ' }),
      ).toBeInTheDocument();
      base = { ...DEFAULTS };
      fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
      await ready();
      expect(screen.queryByRole('alert')).toBeNull();
      for (const kind of ['today', 'upcoming', 'schedule', 'pending'] as const)
        expect(callsOf(kind)).toHaveLength(2);
    },
  );

  it('MLB-02 [đề xuất]: còn MỘT nguồn chạy được thì không có màn lỗi lớn', async () => {
    await signIn();
    breakAll(serverError);
    base.schedule = DEFAULTS.schedule;
    renderAt('/bac-si-portal');
    await screen.findByText('Ca sáng · Chi nhánh A');
    await waitFor(() =>
      expect(screen.getAllByRole('alert').length).toBeGreaterThan(1),
    );
    expect(bigError()).toBeNull();
    expect(region('Số liệu')).toBeInTheDocument();
  });

  it('MLB-03 [đề xuất]: mọi nguồn lỗi NGHIỆP VỤ (403) ⇒ giữ các hộp nhỏ, không màn lỗi lớn', async () => {
    await signIn();
    breakAll(forbidden);
    renderAt('/bac-si-portal');
    await waitFor(() =>
      expect(screen.getAllByRole('alert').length).toBeGreaterThan(3),
    );
    expect(bigError()).toBeNull();
    expect(region('Số liệu')).toBeInTheDocument();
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
    for (const kind of KINDS)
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
    expect(screen.queryByText('Phạm Văn Có')).toBeNull();
  });

  it('DBS-09: một h1; các khối có tên truy cập; thẻ số là danh sách có tiêu đề; liên kết và nút nhận focus, vùng bấm tối thiểu 44 px; thẻ số 2 cột ở màn hẹp', async () => {
    await signIn();
    renderAt('/bac-si-portal');
    await ready();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    for (const name of [
      'Số liệu',
      TEXT.received,
      TEXT.later,
      'Ca làm việc hôm nay',
      'Việc cần chú ý',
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

// Góp ý khảo sát 18/12/2026 (mục 4): mọi liên kết từ Tổng quan tới chi tiết ca khám mang `state` để trang chi tiết có nút "Quay lại" về Tổng quan (bảng đích ở
// `booking/appointments/doctor/detail/doctor-detail-back.test.tsx`, SBK-2x). Mã SBK-6x là [đề xuất]. Router thật: bấm liên kết rồi đọc `location.state` sau khi điều hướng xong.
describe('SBK-60 liên kết tới chi tiết ca khám mang state "quay lại về Tổng quan"', () => {
  it.each([
    [
      'Đã tiếp đón',
      () =>
        within(rows(TEXT.received)[1]).getByRole('link', {
          name: 'Mở ca khám lịch 10:30 của Đỗ Thị Chưa',
        }),
      'LH004',
    ],
    [
      'Còn lại trong ngày',
      () => within(rows(TEXT.later)[0]).getByRole('link'),
      'LH001',
    ],
    [
      'Lịch 7 ngày tới',
      () =>
        within(rows(TEXT.upcoming)[1]).getByRole('link', {
          name: 'Xem chi tiết lịch 09:30 06/12 của Hoàng Thị Mai',
        }),
      'LH102',
    ],
  ])(
    'SBK-60 bấm liên kết ở khối "%s" ⇒ tới chi tiết đúng mã với state `{ backFrom: TongQuan, backSearch: "" }`',
    async (_block, link, code) => {
      await signIn();
      const router = renderAt('/bac-si-portal');
      await ready();
      fireEvent.click(link());
      await waitFor(() =>
        expect(router.state.location.pathname).toBe(
          doctorAppointmentDetailPath(code),
        ),
      );
      expect(router.state.location.state).toEqual({
        backFrom: 'TongQuan',
        backSearch: '',
      });
    },
  );
});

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
import { DOCTOR_APPOINTMENTS_PATH } from '../../../shared/routes/booking-paths';
import { createFakeAuthApi } from '../../../test/fake-auth-api';
import { resetAuthForTest, restoreSession } from '../../auth/auth-session';
import type { VaiTro } from '../../auth';
import {
  DOCTOR_LEAVE_PATH,
  DOCTOR_SCHEDULE_PATH,
} from '../common/overview-paths';
import { TEXT } from './overview-text';

// dashboard F4 — trang Tổng quan Bác sĩ qua ROUTER THẬT (khung Bác sĩ, `RequireAuth`, `lazy`) với API giả: DBS-01…DBS-09, DNV-02, DNV-04, DNV-06, DNV-07
// (PLAN dashboard 7.10, 7.11, mức GỌN). Dữ liệu giả theo ĐÚNG hình dạng của ba API thật, tự viết ở đây (không import fixture của module khác).
// Đồng hồ giả chỉ thay `Date`: "bây giờ" là 04/12/2026 10:00 giờ Việt Nam (Thứ 6). DNV-05 phủ ở `features/auth` (LP-78, AU-74).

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
const ITEMS = [
  {
    maLichHen: 'LH001',
    thoiGian: vn('2026-12-04', '08:30'),
    ca: 'CaSang',
    trangThai: 'DaXacNhan',
    nguoiKham: person('Trần Văn Qua'),
    dichVu: 'Khám tổng quát',
    chuyenKhoa: 'Nội',
    lyDoKham: 'Đau đầu kéo dài',
    coHoSoKham: false,
  },
  {
    maLichHen: 'LH002',
    thoiGian: vn('2026-12-04', '10:30'),
    ca: 'CaSang',
    trangThai: 'DaXacNhan',
    nguoiKham: person('Lê Thị Mẹ', 'Me'),
    dichVu: 'Khám tim mạch',
    chuyenKhoa: 'Tim mạch',
    lyDoKham: 'Hồi hộp',
    coHoSoKham: false,
  },
];
const APPOINTMENTS = {
  items: ITEMS,
  total: 2,
  page: 1,
  pageSize: 100,
  demTheoTrangThai: COUNTS,
};
const EMPTY_APPOINTMENTS = {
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
const EMPTY_SCHEDULE = { ...SCHEDULE, ca: [] };
const leaves = (total: number) => ({ items: [], total, page: 1, pageSize: 1 });

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

let api: ReturnType<typeof createFakeAuthApi>;
let urls: string[];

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
  const current = api;
  const seen = urls;
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      seen.push(String(input));
      return current.fetch(input, init);
    }),
  );
  Object.defineProperty(navigator, 'locks', {
    configurable: true,
    value: undefined,
  });
  api.startSession();
  await restoreSession();
}

type Answers = { appointments?: unknown; schedule?: unknown; leaves?: unknown };
/** Xếp phản hồi cho lần gọi KẾ TIẾP của từng nguồn (mặc định: có số liệu). */
function answer({
  appointments = APPOINTMENTS,
  schedule = SCHEDULE,
  leaves: leaveBody = leaves(2),
}: Answers = {}) {
  api.failNext('/doctor/appointments', () => json(appointments));
  api.failNext('/doctor/schedule', () => json(schedule));
  api.failNext('/doctor/leave-requests', () => json(leaveBody));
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
  '/doctor/appointments',
  '/doctor/schedule',
  '/doctor/leave-requests',
];
const callsTo = (path: string) =>
  urls
    .filter((url) => url.split('?')[0]?.endsWith(path))
    .map((url) =>
      Object.fromEntries(new URL(url, 'http://web.invalid').searchParams),
    );
const region = (name: string) => screen.getByRole('region', { name });
/** Chờ trang (route nạp lười) dựng xong khối rồi mới tìm bên trong. */
const findRegion = (name: string) => screen.findByRole('region', { name });
const ready = () => screen.findByText('Ca sáng · Chi nhánh A');

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('dashboard F4 — trang mở đầu và điều hướng', () => {
  it('DNV-02: Bác sĩ vào /bac-si-portal ⇒ ở lại (không replace), "Tổng quan" sáng, dòng ngày giờ Việt Nam, mỗi nguồn MỘT lời gọi', async () => {
    await signIn();
    answer();
    const router = renderAt('/bac-si-portal');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Tổng quan' }),
    ).toBeInTheDocument();
    await ready();
    expect(router.state.location.pathname).toBe('/bac-si-portal');
    expect(router.state.historyAction).toBe('POP');
    expect(screen.getByText('Hôm nay, Thứ 6, 04/12/2026')).toBeInTheDocument();
    const nav = within(
      screen.getByRole('complementary', { name: 'Điều hướng Bác sĩ' }),
    ).getByRole('navigation', { name: 'Menu chính' });
    expect(
      within(nav).getByRole('link', { name: 'Tổng quan' }),
    ).toHaveAttribute('aria-current', 'page');
    for (const path of SOURCES) expect(callsTo(path)).toHaveLength(1);
  });

  it('DNV-04, DNV-07: mở Lịch hẹn hay Lịch làm việc ⇒ "Tổng quan" KHÔNG sáng, đúng trang, không chuyển hướng', async () => {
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
    // Trang Tổng quan không dựng ở trang con nên không gọi lịch hẹn kiểu "hôm nay" của nó
    expect(callsTo('/doctor/leave-requests')).toHaveLength(0);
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
      for (const path of SOURCES) expect(callsTo(path)).toHaveLength(0);
    },
  );
});

describe('dashboard F4 — số liệu bốn khối', () => {
  it('DBS-01: tổng = bốn trạng thái (không gồm chờ thanh toán, đã hủy); bốn số nhỏ đúng nhãn MH13; lời gọi đúng tham số', async () => {
    await signIn();
    answer();
    renderAt('/bac-si-portal');
    await ready();
    const today = region('Lịch hôm nay');
    // 2 + 1 + 3 + 1 = 7 (không cộng 4 chờ thanh toán, 5 đã hủy)
    expect(within(today).getByText('7')).toBeInTheDocument();
    expect(within(today).getByText(TEXT.todayNote)).toBeInTheDocument();
    const cards = within(today)
      .getAllByRole('listitem')
      .map((card) => [
        within(card).getByRole('heading', { level: 3 }).textContent,
        within(card).getByText(/^\d+$/).textContent,
      ]);
    expect(cards).toEqual([
      ['Đã xác nhận', '2'],
      ['Đã tiếp đón', '1'],
      ['Hoàn thành', '3'],
      ['Vắng mặt', '1'],
    ]);
    expect(
      within(today).getByRole('link', { name: 'Mở Lịch hẹn' }),
    ).toHaveAttribute('href', DOCTOR_APPOINTMENTS_PATH);
    expect(callsTo('/doctor/appointments')).toEqual([
      {
        tuNgay: '2026-12-04',
        denNgay: '2026-12-04',
        trangThai: 'DaTiepDon,DaXacNhan',
        sapXep: 'CuNhat',
        pageSize: '100',
      },
    ]);
  });

  it('DBS-02 (W4): ca kế tiếp bỏ lịch đã qua giờ, hiện giờ Việt Nam, nhãn, dịch vụ, tên kèm quan hệ; KHÔNG SĐT, ngày sinh, lý do khám', async () => {
    await signIn();
    answer();
    renderAt('/bac-si-portal');
    await ready();
    const next = region('Ca kế tiếp');
    // 08:30 đã qua lúc 10:00 ⇒ chọn 10:30
    expect(within(next).getByText('10:30')).toBeInTheDocument();
    expect(within(next).getByText('Đã xác nhận')).toBeInTheDocument();
    expect(within(next).getByText('Khám tim mạch')).toBeInTheDocument();
    expect(within(next).getByText('Lê Thị Mẹ (Mẹ)')).toBeInTheDocument();
    expect(within(next).queryByText('Trần Văn Qua')).toBeNull();
    const page = screen.getByRole('main').textContent ?? '';
    for (const secret of ['0901234567', '1990', 'Hồi hộp', 'Đau đầu'])
      expect(page).not.toContain(secret);
  });

  it('DBS-02 (e): chỉ còn lịch đã qua giờ ⇒ "Hôm nay không còn ca nào."; khối Lịch hôm nay vẫn có số', async () => {
    await signIn();
    const firstOnly = ITEMS[0];
    answer({ appointments: { ...APPOINTMENTS, items: [firstOnly] } });
    renderAt('/bac-si-portal');
    await ready();
    expect(
      within(region('Ca kế tiếp')).getByText(TEXT.nextEmpty),
    ).toBeInTheDocument();
    expect(within(region('Lịch hôm nay')).getByText('7')).toBeInTheDocument();
  });

  it('DBS-03: mỗi ca một dòng đúng chữ (ca, chi nhánh, giờ, số lịch, trạng thái nghỉ); giờ không xác định không vỡ trang', async () => {
    await signIn();
    answer();
    renderAt('/bac-si-portal');
    await ready();
    const shifts = region('Ca làm việc hôm nay');
    const rows = within(shifts)
      .getAllByRole('listitem')
      .map((row) => row.textContent);
    expect(rows).toEqual([
      'Ca sáng · Chi nhánh A08:00 – 11:30 · 3 lịch hẹn',
      'Ca chiều · Chi nhánh B' + TEXT.unknownHours + ' · 0 lịch hẹnChờ duyệt',
    ]);
    expect(
      within(shifts).getByRole('link', { name: 'Mở Lịch làm việc' }),
    ).toHaveAttribute('href', DOCTOR_SCHEDULE_PATH);
  });

  it.each([
    ['DaDuyet', 'Nghỉ đã duyệt'],
    ['TuChoi', 'Yêu cầu bị từ chối'],
  ])('DBS-03: `nghiPhep` = %s ⇒ nhãn "%s"', async (nghiPhep, label) => {
    await signIn();
    answer({ schedule: { ...SCHEDULE, ca: [shift({ nghiPhep })] } });
    renderAt('/bac-si-portal');
    await ready();
    expect(
      within(region('Ca làm việc hôm nay')).getByText(label),
    ).toBeInTheDocument();
  });

  it.each([
    [0, TEXT.leaveNone],
    [1, '1 yêu cầu đang chờ duyệt'],
    [12, '12 yêu cầu đang chờ duyệt'],
  ])(
    'DBS-04: `total` = %i ⇒ "%s"; lời gọi `trangThai=ChoDuyet`, `pageSize=1`',
    async (total, text) => {
      await signIn();
      answer({ leaves: leaves(total) });
      renderAt('/bac-si-portal');
      await ready();
      const block = region('Yêu cầu nghỉ phép');
      expect(within(block).getByText(text)).toBeInTheDocument();
      expect(
        within(block).getByRole('link', { name: 'Xem nghỉ phép' }),
      ).toHaveAttribute('href', DOCTOR_LEAVE_PATH);
      expect(callsTo('/doctor/leave-requests')).toEqual([
        { trangThai: 'ChoDuyet', pageSize: '1' },
      ]);
    },
  );

  it('DBS-06: cả ba nguồn rỗng ⇒ ba câu rỗng đúng chữ, số 0, không lỗi', async () => {
    await signIn();
    answer({
      appointments: EMPTY_APPOINTMENTS,
      schedule: EMPTY_SCHEDULE,
      leaves: leaves(0),
    });
    renderAt('/bac-si-portal');
    expect(await screen.findByText(TEXT.shiftsEmpty)).toBeInTheDocument();
    expect(screen.getByText(TEXT.todayEmpty)).toBeInTheDocument();
    expect(screen.getByText(TEXT.nextEmpty)).toBeInTheDocument();
    expect(screen.getByText(TEXT.leaveNone)).toBeInTheDocument();
    expect(within(region('Lịch hôm nay')).getAllByText('0')).toHaveLength(5);
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('dashboard F4 — lỗi từng nguồn (DBS-05)', () => {
  it.each([
    ['500', () => json({ maLoi: 'LOI_HE_THONG', thongBao: 'Lỗi' }, 500)],
    ['403', () => json({ maLoi: 'KHONG_DU_QUYEN', thongBao: 'Không' }, 403)],
  ])(
    'lịch làm việc lỗi %s ⇒ CHỈ khối của nó báo lỗi; hai khối kia giữ số; "Thử lại" CHỈ gọi lại nguồn đó',
    async (_status, failure) => {
      await signIn();
      api.failNext('/doctor/appointments', () => json(APPOINTMENTS));
      api.failNext('/doctor/schedule', failure);
      api.failNext('/doctor/leave-requests', () => json(leaves(2)));
      renderAt('/bac-si-portal');
      const block = await findRegion('Ca làm việc hôm nay');
      const alert = await within(block).findByRole('alert');
      await screen.findByText('2 yêu cầu đang chờ duyệt');
      expect(screen.getAllByRole('alert')).toHaveLength(1);
      expect(within(region('Lịch hôm nay')).getByText('7')).toBeInTheDocument();
      expect(screen.getByText('2 yêu cầu đang chờ duyệt')).toBeInTheDocument();
      api.failNext('/doctor/schedule', () => json(SCHEDULE));
      fireEvent.click(within(alert).getByRole('button', { name: 'Thử lại' }));
      await ready();
      expect(callsTo('/doctor/schedule')).toHaveLength(2);
      expect(callsTo('/doctor/appointments')).toHaveLength(1);
      expect(callsTo('/doctor/leave-requests')).toHaveLength(1);
    },
  );

  it('nguồn lịch hẹn mất mạng ⇒ "Lịch hôm nay" và "Ca kế tiếp" (cùng nguồn) báo lỗi; hai khối kia vẫn có số; không trắng trang', async () => {
    await signIn();
    api.failNext('/doctor/appointments', () =>
      Promise.reject(new TypeError('Failed to fetch')),
    );
    api.failNext('/doctor/schedule', () => json(SCHEDULE));
    api.failNext('/doctor/leave-requests', () => json(leaves(2)));
    renderAt('/bac-si-portal');
    await ready();
    await waitFor(() =>
      expect(screen.getAllByText(NETWORK_ERROR_MESSAGE)).toHaveLength(2),
    );
    expect(
      within(region('Lịch hôm nay')).getByRole('alert'),
    ).toBeInTheDocument();
    expect(within(region('Ca kế tiếp')).getByRole('alert')).toBeInTheDocument();
    expect(screen.getByText('2 yêu cầu đang chờ duyệt')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Tổng quan' }),
    ).toBeInTheDocument();
  });

  it('nghỉ phép quá giờ (15 giây) ⇒ chỉ khối nghỉ phép báo quá giờ', async () => {
    await signIn();
    vi.useFakeTimers({
      toFake: ['Date', 'setTimeout', 'clearTimeout'],
      shouldAdvanceTime: true,
    });
    vi.setSystemTime(NOW);
    api.failNext('/doctor/appointments', () => json(APPOINTMENTS));
    api.failNext('/doctor/schedule', () => json(SCHEDULE));
    vi.stubGlobal(
      'fetch',
      vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
        urls.push(String(input));
        return String(input).includes('/doctor/leave-requests')
          ? api.hang(init)
          : api.fetch(input, init);
      }),
    );
    renderAt('/bac-si-portal');
    await ready();
    await vi.advanceTimersByTimeAsync(15_100);
    const block = region('Yêu cầu nghỉ phép');
    expect(
      await within(block).findByText(/mất quá nhiều thời gian/i),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('alert')).toHaveLength(1);
  });

  it.each([
    [
      'thiếu `demTheoTrangThai.VangMat`',
      'appointments',
      { ...APPOINTMENTS, demTheoTrangThai: { ...COUNTS, VangMat: undefined } },
      'Lịch hôm nay',
    ],
    [
      '`thoiGian` không phải ngày giờ',
      'appointments',
      { ...APPOINTMENTS, items: [{ ...ITEMS[0], thoiGian: '10:30' }] },
      'Ca kế tiếp',
    ],
    [
      '`ca` lạ',
      'schedule',
      { ...SCHEDULE, ca: [shift({ ca: 'CaToi' })] },
      'Ca làm việc hôm nay',
    ],
    [
      '`total` là chuỗi',
      'leaves',
      { ...leaves(2), total: '2' },
      'Yêu cầu nghỉ phép',
    ],
  ] as const)(
    'thiếu hay sai kiểu khoá cần (%s) ⇒ lỗi của khối đó, khối khác vẫn hiện',
    async (_case, source, body, blockName) => {
      await signIn();
      answer({ [source]: body });
      renderAt('/bac-si-portal');
      expect(
        await within(await findRegion(blockName)).findByRole('alert'),
      ).toBeInTheDocument();
      // Khối của nguồn KHÁC vẫn hiện số
      expect(
        await screen.findByText(
          source === 'leaves'
            ? 'Ca sáng · Chi nhánh A'
            : '2 yêu cầu đang chờ duyệt',
        ),
      ).toBeInTheDocument();
    },
  );

  it('khoá thừa ở cả ba nguồn không làm vỡ trang', async () => {
    await signIn();
    answer({
      appointments: { ...APPOINTMENTS, khoaMoi: 1 },
      schedule: { ...SCHEDULE, ca: [shift({ x: 1 })], them: [] },
      leaves: { ...leaves(1), y: true },
    });
    renderAt('/bac-si-portal');
    await ready();
    expect(screen.getByText('1 yêu cầu đang chờ duyệt')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('W6: "Tải lại" khi lần trước còn bay, phản hồi CŨ về sau ⇒ không đè số mới', async () => {
    await signIn();
    answer();
    renderAt('/bac-si-portal');
    await ready();
    const releaseOld = api.hold('/doctor/leave-requests');
    api.failNext('/doctor/appointments', () => json(APPOINTMENTS));
    api.failNext('/doctor/schedule', () => json(SCHEDULE));
    fireEvent.click(screen.getByRole('button', { name: 'Tải lại' }));
    await waitFor(() =>
      expect(callsTo('/doctor/leave-requests')).toHaveLength(2),
    );
    answer({ leaves: leaves(9) });
    fireEvent.click(screen.getByRole('button', { name: 'Tải lại' }));
    expect(
      await screen.findByText('9 yêu cầu đang chờ duyệt'),
    ).toBeInTheDocument();
    releaseOld(200, leaves(5));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.getByText('9 yêu cầu đang chờ duyệt')).toBeInTheDocument();
    expect(screen.queryByText('5 yêu cầu đang chờ duyệt')).toBeNull();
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
        answer();
        renderAt('/bac-si-portal');
        await ready();
        expect(
          screen.getByText('Hôm nay, Thứ 6, 04/12/2026'),
        ).toBeInTheDocument();
        expect(callsTo('/doctor/schedule')[0]).toEqual({
          tuNgay: '2026-12-04',
          denNgay: '2026-12-04',
        });
        vi.setSystemTime(new Date('2026-12-05T00:00:00+07:00'));
        await new Promise((resolve) => setTimeout(resolve, 20));
        // Không tự làm mới khi qua nửa đêm
        expect(callsTo('/doctor/schedule')).toHaveLength(1);
        answer({
          schedule: {
            ...SCHEDULE,
            tuNgay: '2026-12-05',
            denNgay: '2026-12-05',
          },
        });
        fireEvent.click(screen.getByRole('button', { name: 'Tải lại' }));
        expect(
          await screen.findByText('Hôm nay, Thứ 7, 05/12/2026'),
        ).toBeInTheDocument();
        await waitFor(() =>
          expect(callsTo('/doctor/schedule')).toHaveLength(2),
        );
        expect(callsTo('/doctor/schedule')[1]).toEqual({
          tuNgay: '2026-12-05',
          denNgay: '2026-12-05',
        });
        expect(callsTo('/doctor/appointments').at(-1)).toMatchObject({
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
    answer();
    const router = renderAt('/bac-si-portal');
    await ready();
    for (const path of SOURCES)
      for (const params of callsTo(path))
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
    expect(screen.queryByText('2 yêu cầu đang chờ duyệt')).toBeNull();
  });

  it('DBS-09: một h1; bốn khối có tên truy cập; thẻ là danh sách có tiêu đề; liên kết và nút nhận focus, vùng bấm tối thiểu 44 px (`min-h-11`); lưới một cột ở màn hẹp', async () => {
    await signIn();
    answer();
    renderAt('/bac-si-portal');
    await ready();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    for (const name of [
      'Lịch hôm nay',
      'Ca kế tiếp',
      'Ca làm việc hôm nay',
      'Yêu cầu nghỉ phép',
    ])
      expect(region(name)).toBeInTheDocument();
    const cardList = within(region('Lịch hôm nay')).getByRole('list');
    expect(within(cardList).getAllByRole('heading', { level: 3 })).toHaveLength(
      4,
    );
    expect(cardList.className).not.toMatch(/(^|\s)grid-cols-/);
    const main = screen.getByRole('main');
    const controls = [
      ...within(main).getAllByRole('link'),
      screen.getByRole('button', { name: 'Tải lại' }),
    ];
    expect(controls.length).toBe(5);
    for (const control of controls) {
      expect(control.className).toMatch(/(^|\s)min-h-11(\s|$)/);
      control.focus();
      expect(control).toHaveFocus();
    }
  });
});

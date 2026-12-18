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
  RECEPTION_APPOINTMENTS_PATH,
  RECEPTION_RESCHEDULE_REQUESTS_PATH,
  receptionAppointmentDetailPath,
} from '../../../shared/routes/booking-paths';
import { createFakeAuthApi } from '../../../test/fake-auth-api';
import { fakeMatchMedia } from '../../../test/fake-match-media';
import { resetAuthForTest, restoreSession } from '../../auth/auth-session';
import type { VaiTro } from '../../auth';
import type { ReceptionDashboard } from '../api/reception-overview-api';
import { RECEPTION_SCHEDULE_PATH } from '../common/overview-paths';
import { RECEPTION_TEXT, receptionNoteText } from './overview-text';

// dashboard F3 — trang Tổng quan Lễ tân qua ROUTER THẬT (khung Lễ tân, `RequireAuth`, `lazy`) với API giả: DLW-01…DLW-06, DNV-01, DNV-04, DNV-06…DNV-08 (PLAN
// dashboard 7.8, 7.10, mức GỌN). Làm lại 16/12/2026 (tiếp đón và thu tiền ngay trên dòng): DLW-07…DLW-15 là `[đề xuất]`. `/reception/dashboard` và
// `/reception/appointments` trả qua `failNext` (mặc định của bộ giả là "hôm nay chưa có lịch"). Dữ liệu giả.
// DNV-05 (đăng nhập không `from` về `/le-tan`, có `from` về `from`) chạy ở `features/auth` (LP-78, return-flow); ca này không lặp lại.

const SAMPLE: ReceptionDashboard = {
  ngay: '2026-12-04',
  chiNhanh: { id: '7', ten: 'Chi nhánh Trung tâm' },
  lichKham: 6,
  choTiepDon: 4,
  daTiepDon: 1,
  hoanThanh: 1,
  vangMat: 0,
  yeuCauDoiLichChoDuyet: 2,
  quaGioTiepDon: 1,
};
const ZERO: ReceptionDashboard = {
  ...SAMPLE,
  lichKham: 0,
  choTiepDon: 0,
  daTiepDon: 0,
  hoanThanh: 0,
  vangMat: 0,
  yeuCauDoiLichChoDuyet: 0,
  quaGioTiepDon: 0,
};

const at = (time: string) =>
  new Date(`2026-12-04T${time}:00+07:00`).toISOString();
const row = (over: Record<string, unknown>) => ({
  maLichHen: 'LH-1',
  trangThai: 'DaXacNhan',
  thoiGian: at('08:00'),
  bacSi: 'BS Nguyễn An',
  chuyenKhoa: 'Tim mạch',
  chiNhanh: 'Chi nhánh Trung tâm',
  dichVu: 'Khám tim',
  nguoiKham: { hoTen: 'Nguyễn Văn A', laBanThan: true },
  giaSnapshot: '300000.00',
  tienCoc: '0.00',
  nguoiDat: { hoTen: 'Nguyễn Văn A', soDienThoai: '0901234567' },
  conPhaiThu: '200000.00',
  thaoTac: 'ThuTienTiepDon',
  tiepDonTu: null,
  ...over,
});
const person = (hoTen: string) => ({ hoTen, laBanThan: false });
const page = (items: unknown[], total = items.length) => ({
  items,
  total,
  page: 1,
  pageSize: 100,
});

// Đủ bốn trạng thái của cột thao tác
const OWED = row({});
const PAID = row({
  maLichHen: 'LH-2',
  thoiGian: at('08:15'),
  nguoiKham: person('Trần Thị B'),
  conPhaiThu: '0.00',
  thaoTac: 'TiepDon',
});
const EARLY = row({
  maLichHen: 'LH-3',
  thoiGian: at('10:00'),
  nguoiKham: person('Lê Văn C'),
  thaoTac: 'ChuaDenGio',
  tiepDonTu: at('09:30'),
});
const LATE = row({
  maLichHen: 'LH-4',
  thoiGian: at('07:00'),
  nguoiKham: person('Phạm Thị D'),
  thaoTac: 'QuaGio',
});
const WAITING = page([LATE, OWED, PAID, EARLY]);
const ARRIVED = page([
  row({
    maLichHen: 'LH-5',
    trangThai: 'DaTiepDon',
    nguoiKham: person('Đỗ Văn E'),
    conPhaiThu: '0.00',
    thaoTac: null,
  }),
]);

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
const failure = (status: number, maLoi: string, chiTiet?: unknown) =>
  json({ maLoi, thongBao: 'câu của API', chiTiet }, status);

const DASHBOARD = '/reception/dashboard';
const LIST = '/reception/appointments';
const STATUS_PAID = `${LIST}/LH-2/status`;
const PREVIEW = `${LIST}/LH-1/cash-preview`;
const COLLECT = `${LIST}/LH-1/collect-cash`;
const PREVIEW_BODY = {
  maLichHen: 'LH-1',
  giaKham: '300000.00',
  daThanhToanTruoc: '100000.00',
  thuTaiQuay: '200000.00',
};
const COLLECTED_BODY = {
  maLichHen: 'LH-1',
  trangThai: 'DaTiepDon',
  phieuThu: {
    soPhieu: '77',
    giaKham: '300000.00',
    daThanhToanTruoc: '100000.00',
    thuTaiQuay: '200000.00',
    thoiDiem: at('08:01'),
    nguoiThu: 'Lễ tân thử',
  },
};

let api: ReturnType<typeof createFakeAuthApi>;
let calls: { url: string; method: string }[];

/** Đăng nhập (phiên thật qua API giả) với vai trò cho trước; ghi lại MỌI lời gọi. */
async function signIn(vaiTro: VaiTro = 'LeTan') {
  resetAuthForTest();
  api = createFakeAuthApi({
    vaiTro,
    hoTen: 'Lễ tân thử',
    daXacMinhEmail: true,
  });
  calls = [];
  // Giữ bộ giả và mảng CỦA CA NÀY: lời gọi muộn của ca trước không được ăn phản hồi đã xếp cho ca sau
  const current = api;
  const seen = calls;
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      seen.push({ url: String(input), method: init?.method ?? 'GET' });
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

function renderAt(path: string) {
  const router = createMemoryRouter(createAppRoutes(), {
    initialEntries: ['/', path],
    initialIndex: 1,
  });
  render(<RouterProvider router={router} />);
  return router;
}

const callsTo = (path: string) =>
  calls.filter((call) => call.url.split('?')[0]?.endsWith(path));
const dashboardCalls = () => callsTo(DASHBOARD);
const listParams = () =>
  callsTo(LIST).map(({ url }) =>
    Object.fromEntries(new URL(url, 'http://web.invalid').searchParams),
  );
const query = (over: Record<string, string> = {}) => ({
  tuNgay: '2026-12-04',
  denNgay: '2026-12-04',
  trangThai: 'DaXacNhan',
  kemThaoTac: 'true',
  pageSize: '100',
  ...over,
});

const next = (path: string, body: unknown, status = 200) =>
  api.failNext(path, () => json(body, status));
const answer = (body: unknown = SAMPLE, list: unknown = WAITING) => {
  next(DASHBOARD, body);
  next(LIST, list);
};

const menu = async () =>
  within(
    await screen.findByRole('complementary', { name: 'Điều hướng Lễ tân' }),
  ).getByRole('navigation', { name: 'Menu chính' });

/** Số trên thẻ có nhãn cho trước (thẻ là `<li>` có tiêu đề `<h3>`). */
const cardValue = (label: string) =>
  within(
    screen.getByRole('heading', { level: 3, name: label }).closest('li')!,
  ).getByText(/^\d[\d.]*$/).textContent;

const CARD_LABELS = [
  'Lịch còn hiệu lực hôm nay',
  'Chờ tiếp đón',
  'Đã tiếp đón',
  'Đã hoàn thành',
];
const region = (name: string) => screen.getByRole('region', { name });
const board = () => region('Lịch hẹn hôm nay');
const ready = () =>
  screen.findByRole('heading', { level: 3, name: 'Đã tiếp đón' });
const table = async () => {
  await ready();
  return within(board()).findByRole('table');
};
const rowOf = (name: string) => within(board()).getByText(name).closest('tr')!;
const tabButton = (name: RegExp) =>
  within(board()).getByRole('button', { name });
const button = (name: string) => screen.getByRole('button', { name });
const CHECK_IN_B = 'Tiếp đón: Trần Thị B, 08:15';
const COLLECT_A = 'Thu tiền & tiếp đón: Nguyễn Văn A, 08:00';
// Nút khoá bằng `aria-disabled` (giữ được tiêu điểm) nên không dùng `toBeDisabled`
const expectLocked = (name: string, locked: boolean) =>
  expect(button(name)).toHaveAttribute('aria-disabled', String(locked));

/** Mở `/le-tan` với bảng đủ bốn trạng thái, chờ bảng hiện. */
async function openPage(path = '/le-tan') {
  await signIn();
  answer();
  const router = renderAt(path);
  await table();
  return router;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('dashboard F3 — trang mở đầu và điều hướng', () => {
  it('DLW-01, DNV-01: Lễ tân vào /le-tan ⇒ ở lại (không replace), "Tổng quan" sáng, menu tám mục (DMT-02); số không tham số, bảng theo NGÀY của máy chủ', async () => {
    await signIn();
    answer();
    const router = renderAt('/le-tan');
    expect(
      await screen.findByRole('heading', { level: 1, name: /^Xin chào, / }),
    ).toBeInTheDocument();
    await table();
    expect(router.state.location.pathname).toBe('/le-tan');
    expect(router.state.historyAction).toBe('POP');
    const nav = await menu();
    expect(
      within(nav).getByRole('link', { name: 'Tổng quan' }),
    ).toHaveAttribute('aria-current', 'page');
    expect(within(nav).getAllByRole('listitem')).toHaveLength(8);
    expect(dashboardCalls()).toHaveLength(1);
    expect(dashboardCalls()[0].url).not.toContain('?');
    // Ngày và tên chi nhánh lấy từ máy chủ; bảng dùng đúng ngày đó, tab mặc định, không gửi chi nhánh, không gửi từ khoá (W5)
    expect(
      screen.getByText('Thứ 6, 04/12/2026 — Chi nhánh Trung tâm'),
    ).toBeInTheDocument();
    expect(listParams()).toEqual([query()]);
  });

  it('DNV-04: mở trang con (Quản lý lịch hẹn) ⇒ "Tổng quan" KHÔNG sáng (có `end`), mục của trang con sáng; không gọi API Tổng quan', async () => {
    await signIn();
    renderAt(RECEPTION_APPOINTMENTS_PATH);
    const nav = await menu();
    await waitFor(() =>
      expect(
        within(nav).getByRole('link', { name: 'Quản lý lịch hẹn' }),
      ).toHaveAttribute('aria-current', 'page'),
    );
    expect(
      within(nav).getByRole('link', { name: 'Tổng quan' }),
    ).not.toHaveAttribute('aria-current');
    expect(dashboardCalls()).toHaveLength(0);
  });

  it('DNV-07: mở thẳng Tra cứu bệnh nhân ⇒ đúng trang, không chuyển hướng; bấm "Tổng quan" ở menu ⇒ về /le-tan', async () => {
    await signIn();
    const router = renderAt('/le-tan/tra-cuu-benh-nhan');
    await screen.findByRole('heading', { name: 'Tra cứu bệnh nhân' });
    expect(router.state.location.pathname).toBe('/le-tan/tra-cuu-benh-nhan');
    const nav = await menu();
    expect(
      within(nav).getByRole('link', { name: 'Tra cứu bệnh nhân' }),
    ).toHaveAttribute('href', '/le-tan/tra-cuu-benh-nhan');
    fireEvent.click(within(nav).getByRole('link', { name: 'Tổng quan' }));
    await screen.findByRole('heading', { level: 1, name: /^Xin chào, / });
    expect(router.state.location.pathname).toBe('/le-tan');
  });

  it.each(['BacSi', 'BenhNhan', 'QuanTriVien'] as const)(
    'DNV-06: %s mở /le-tan ⇒ cổng chặn như cũ, không dựng trang Tổng quan Lễ tân, KHÔNG gọi API Tổng quan Lễ tân',
    async (vaiTro) => {
      await signIn(vaiTro);
      renderAt('/le-tan');
      expect(
        await screen.findByRole('heading', { name: 'Không tìm thấy trang' }),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole('complementary', { name: 'Điều hướng Lễ tân' }),
      ).toBeNull();
      expect(dashboardCalls()).toHaveLength(0);
      expect(listParams()).toHaveLength(0);
    },
  );
});

describe('dashboard F3 — số liệu, việc cần xử lý, bảng', () => {
  it('DLW-02 (W1): bốn thẻ hiện ĐÚNG số máy chủ trả, kể cả tổng (web không tự cộng lại); ghi chú; "Việc cần xử lý" chỉ còn quá giờ và yêu cầu đổi lịch', async () => {
    await signIn();
    // Tổng cố ý khác tổng các số: web phải hiện 9 của máy chủ
    answer({ ...SAMPLE, lichKham: 9, choTiepDon: 3, vangMat: 2 });
    renderAt('/le-tan');
    await table();
    expect(CARD_LABELS.map(cardValue)).toEqual(['9', '3', '1', '1']);
    expect(screen.getByText(receptionNoteText(2))).toBeInTheDocument();
    // "Chờ khám" không còn ở chỗ nào của trang
    expect(screen.queryByText(/chờ khám/i)).toBeNull();
    const tasks = within(region('Việc cần xử lý'))
      .getAllByRole('link')
      .map((link) => [link.textContent, link.getAttribute('href')]);
    expect(tasks).toEqual([
      [
        '1 lịch quá giờ tiếp đónGọi người khám hoặc ghi vắng mặt',
        RECEPTION_APPOINTMENTS_PATH,
      ],
      [
        '2 yêu cầu đổi lịch đang chờXem và duyệt yêu cầu',
        RECEPTION_RESCHEDULE_REQUESTS_PATH,
      ],
    ]);
    const quick = region('Thao tác nhanh');
    expect(
      within(quick).getByRole('link', { name: 'Quản lý lịch hẹn' }),
    ).toHaveAttribute('href', RECEPTION_APPOINTMENTS_PATH);
    expect(
      within(quick).getByRole('link', { name: 'Lịch làm việc bác sĩ' }),
    ).toHaveAttribute('href', RECEPTION_SCHEDULE_PATH);
  });

  it('DLW-05 [đề xuất]: tab mặc định: sáu cột; mỗi dòng giờ Việt Nam, người khám kèm SĐT, bác sĩ, số còn phải thu; cột thao tác đủ BỐN trạng thái theo máy chủ', async () => {
    await openPage();
    const grid = within(board()).getByRole('table');
    expect(
      within(grid)
        .getAllByRole('columnheader')
        .map((cell) => cell.textContent),
    ).toEqual([
      'Giờ',
      'Người khám',
      'Bác sĩ / Chuyên khoa',
      'Còn phải thu',
      'Thao tác',
      'Chi tiết',
    ]);
    expect(rowOf('Nguyễn Văn A')).toHaveTextContent(
      '08:00Nguyễn Văn A0901234567BS Nguyễn AnTim mạch200.000đThu tiền & tiếp đón',
    );
    expectLocked(COLLECT_A, false);
    expect(rowOf('Trần Thị B')).toHaveTextContent('Đã đủTiếp đón');
    expectLocked(CHECK_IN_B, false);
    // Chưa tới giờ và quá giờ: chỉ có chữ, không nút
    expect(rowOf('Lê Văn C')).toHaveTextContent('Tiếp đón từ 09:30');
    expect(within(rowOf('Lê Văn C')).queryByRole('button')).toBeNull();
    expect(rowOf('Phạm Thị D')).toHaveTextContent('Quá giờ tiếp đón');
    expect(within(rowOf('Phạm Thị D')).queryByRole('button')).toBeNull();
    expect(
      within(rowOf('Nguyễn Văn A')).getByRole('link', {
        name: 'Chi tiết lịch 08:00 của Nguyễn Văn A',
      }),
    ).toHaveAttribute('href', receptionAppointmentDetailPath('LH-1'));
  });

  it('DLW-07 [đề xuất]: ba tab kèm số của máy chủ; tab lên URL và đổi truy vấn; "Đã tiếp đón" không có cột thao tác; "Cả ngày" cho biết trạng thái', async () => {
    const router = await openPage();
    expect(
      within(board())
        .getAllByRole('button', { pressed: false })
        .map((tab) => tab.textContent),
    ).toEqual(['Đã tiếp đón (1)', 'Cả ngày (6)']);
    expect(tabButton(/^Chờ tiếp đón \(4\)$/)).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    next(LIST, ARRIVED);
    fireEvent.click(tabButton(/^Đã tiếp đón/));
    expect(await within(board()).findByText('Đỗ Văn E')).toBeInTheDocument();
    // Dòng của tab trước không còn
    expect(within(board()).queryByText('Nguyễn Văn A')).toBeNull();
    expect(router.state.location.search).toBe('?tab=da-tiep-don');
    expect(listParams()[1]).toEqual(query({ trangThai: 'DaTiepDon' }));
    expect(
      within(board())
        .getAllByRole('columnheader')
        .map((cell) => cell.textContent),
    ).not.toContain('Thao tác');

    next(
      LIST,
      page([
        OWED,
        row({
          maLichHen: 'LH-6',
          trangThai: 'HoanThanh',
          nguoiKham: person('Vũ Thị F'),
          thaoTac: null,
        }),
      ]),
    );
    fireEvent.click(tabButton(/^Cả ngày/));
    expect(await within(board()).findByText('Vũ Thị F')).toBeInTheDocument();
    expect(router.state.location.search).toBe('?tab=ca-ngay');
    expect(listParams()[2]).toEqual(
      query({ trangThai: 'DaXacNhan,DaTiepDon,HoanThanh,VangMat' }),
    );
    expect(rowOf('Vũ Thị F')).toHaveTextContent('Hoàn thành');
    expectLocked(COLLECT_A, false);

    next(LIST, WAITING);
    fireEvent.click(tabButton(/^Chờ tiếp đón/));
    await within(board()).findByText('Lê Văn C');
    expect(router.state.location.search).toBe('');
  });

  it.each([
    ['?tab=ca-ngay', 'DaXacNhan,DaTiepDon,HoanThanh,VangMat', /^Cả ngày/],
    ['?tab=da-tiep-don', 'DaTiepDon', /^Đã tiếp đón/],
    ['?tab=la-hoac', 'DaXacNhan', /^Chờ tiếp đón/],
  ])(
    'DLW-07 [đề xuất]: mở thẳng %s ⇒ đúng tab (giá trị lạ về mặc định)',
    async (search, trangThai, name) => {
      await openPage(`/le-tan${search}`);
      expect(listParams()).toEqual([query({ trangThai })]);
      expect(tabButton(name)).toHaveAttribute('aria-pressed', 'true');
    },
  );

  it('DLW-08 [đề xuất]: tìm bằng Enter ⇒ gửi `q`, KHÔNG lên URL, số ở tab giữ nguyên; không khớp ⇒ câu rỗng của tìm; một ký tự ⇒ gợi ý, không gọi', async () => {
    const router = await openPage();
    const box = screen.getByRole('searchbox', {
      name: RECEPTION_TEXT.search,
    });
    fireEvent.change(box, { target: { value: 'a' } });
    fireEvent.submit(box.closest('form')!);
    expect(await screen.findByText(/2 ký tự/)).toBeInTheDocument();
    expect(listParams()).toHaveLength(1);

    next(LIST, page([]));
    fireEvent.change(box, { target: { value: '0901234567' } });
    fireEvent.submit(box.closest('form')!);
    expect(
      await within(board()).findByText(RECEPTION_TEXT.emptySearch),
    ).toBeInTheDocument();
    expect(listParams()[1]).toEqual(query({ q: '0901234567' }));
    expect(router.state.location.search).toBe('');
    expect(tabButton(/^Chờ tiếp đón \(4\)$/)).toBeInTheDocument();
  });

  it.each([
    ['', RECEPTION_TEXT.emptyWaiting],
    ['?tab=da-tiep-don', RECEPTION_TEXT.emptyArrived],
    ['?tab=ca-ngay', RECEPTION_TEXT.emptyDay],
  ])(
    'DLW-03: toàn 0, tab "%s" ⇒ bốn thẻ "0", câu rỗng đúng tab, "Không có việc cần xử lý."',
    async (search, message) => {
      await signIn();
      answer(ZERO, page([]));
      renderAt(`/le-tan${search}`);
      expect(await screen.findByText(message)).toBeInTheDocument();
      expect(CARD_LABELS.map(cardValue)).toEqual(['0', '0', '0', '0']);
      expect(screen.getByText('Không có việc cần xử lý.')).toBeInTheDocument();
    },
  );

  it('DLW-05 [đề xuất]: hơn 100 lịch ⇒ câu báo đang hiện một phần', async () => {
    await signIn();
    answer(SAMPLE, page([OWED], 130));
    renderAt('/le-tan');
    expect(
      await screen.findByText(
        'Đang hiện 1 trên 130 lịch; xem đủ ở Quản lý lịch hẹn.',
      ),
    ).toBeInTheDocument();
  });

  it('DNV-08: khoá đường dẫn các liên kết (hằng viết bằng chữ)', () => {
    expect(RECEPTION_APPOINTMENTS_PATH).toBe('/le-tan/quan-ly-lich-hen');
    expect(RECEPTION_RESCHEDULE_REQUESTS_PATH).toBe('/le-tan/yeu-cau-doi-lich');
    expect(RECEPTION_SCHEDULE_PATH).toBe('/le-tan/lich-lam-viec-bac-si');
  });
});

describe('dashboard F3 — tiếp đón trên dòng', () => {
  it('DLW-09 [đề xuất]: bấm đúp "Tiếp đón" ⇒ MỘT yêu cầu, các nút tạm khoá; xong thì báo, đưa tiêu điểm tới câu báo, tải lại cả số và bảng', async () => {
    await openPage();
    const release = api.hold(STATUS_PAID);
    const checkIn = button(CHECK_IN_B);
    fireEvent.click(checkIn);
    fireEvent.click(checkIn);
    expectLocked('Đang tiếp đón…: Trần Thị B, 08:15', true);
    expectLocked(COLLECT_A, true);
    await waitFor(() => expect(callsTo(STATUS_PAID)).toHaveLength(1));
    expect(callsTo(STATUS_PAID)[0].method).toBe('POST');
    expect(api.bodies.at(-1)?.body).toEqual({ trangThai: 'DaTiepDon' });

    answer({ ...SAMPLE, choTiepDon: 3, daTiepDon: 2 }, page([OWED]));
    release(200, { maLichHen: 'LH-2', trangThai: 'DaTiepDon' });
    const notice = await screen.findByText('Đã tiếp đón Trần Thị B.');
    expect(notice).toHaveAttribute('role', 'status');
    await waitFor(() => expect(notice).toHaveFocus());
    await waitFor(() => expect(cardValue('Đã tiếp đón')).toBe('2'));
    await waitFor(() =>
      expect(within(board()).queryByText('Trần Thị B')).toBeNull(),
    );
    expect(dashboardCalls()).toHaveLength(2);
    expect(listParams()).toEqual([query(), query()]);
    expectLocked(COLLECT_A, false);
    expect(callsTo(STATUS_PAID)).toHaveLength(1);
  });

  it.each([
    [
      'ngoài khung giờ',
      () =>
        failure(409, 'NGOAI_KHUNG_GIO_TIEP_DON', {
          tu: at('07:45'),
          den: at('08:30'),
        }),
      /07:45.*08:30/,
    ],
    [
      'còn phải thu',
      () => failure(409, 'CON_PHAN_CHUA_THANH_TOAN', { conPhaiThu: '50000' }),
      /50\.000đ/,
    ],
    [
      'mất mạng',
      () => Promise.reject(new TypeError('Failed to fetch')),
      /chưa rõ bệnh nhân/,
    ],
  ])(
    'DLW-10 [đề xuất]: máy chủ từ chối (%s) ⇒ báo đúng câu kèm tên, tải lại, KHÔNG gửi lại',
    async (_case, reply, message) => {
      await openPage();
      api.failNext(STATUS_PAID, reply);
      answer();
      fireEvent.click(button(CHECK_IN_B));
      const alert = await within(board()).findByRole('alert');
      expect(alert).toHaveTextContent(/^Trần Thị B: /);
      expect(alert).toHaveTextContent(message);
      await waitFor(() => expect(listParams()).toHaveLength(2));
      expect(dashboardCalls()).toHaveLength(2);
      expect(callsTo(STATUS_PAID)).toHaveLength(1);
      expect(screen.queryByText(/^Đã tiếp đón Trần/)).toBeNull();
    },
  );

  it('DLW-15 [đề xuất]: đang tải lại thì giữ dòng cũ (không nhấp nháy) và bỏ qua lần bấm vào dòng sắp được thay', async () => {
    await openPage();
    const releaseDashboard = api.hold(DASHBOARD);
    const releaseList = api.hold(LIST);
    fireEvent.click(button('Tải lại'));
    await waitFor(() => expect(listParams()).toHaveLength(2));
    expect(within(board()).getByText('Trần Thị B')).toBeInTheDocument();
    expect(CARD_LABELS.map(cardValue)).toEqual(['6', '4', '1', '1']);
    expectLocked(CHECK_IN_B, true);
    expectLocked(COLLECT_A, true);
    fireEvent.click(button(CHECK_IN_B));
    fireEvent.click(button(COLLECT_A));
    expect(callsTo(STATUS_PAID)).toHaveLength(0);
    expect(screen.queryByRole('dialog')).toBeNull();
    releaseDashboard(200, SAMPLE);
    releaseList(200, WAITING);
    await waitFor(() =>
      expect(
        within(board()).getByRole('table').closest('[aria-busy]'),
      ).toHaveAttribute('aria-busy', 'false'),
    );
  });
});

describe('dashboard F3 — sau khi ghi: không thao tác trên dữ liệu cũ', () => {
  /** Tiếp đón lịch của B thành công (chưa nói gì tới phản hồi tải lại). */
  async function checkInB() {
    api.failNext(STATUS_PAID, () =>
      json({ maLichHen: 'LH-2', trangThai: 'DaTiepDon' }),
    );
    fireEvent.click(button(CHECK_IN_B));
    await screen.findByText('Đã tiếp đón Trần Thị B.');
  }

  /** Thu tiền lịch của A thành công, rồi đóng hộp. */
  async function collectA() {
    next(PREVIEW, PREVIEW_BODY);
    fireEvent.click(button(COLLECT_A));
    const dialog = screen.getByRole('dialog');
    const submit = await within(dialog).findByRole('button', {
      name: 'Thu tiền & tiếp đón',
    });
    next(COLLECT, COLLECTED_BODY);
    fireEvent.click(submit);
    await within(dialog).findAllByText(/77/);
    fireEvent.click(
      within(dialog).getAllByRole('button', { name: 'Đóng' }).at(-1)!,
    );
  }

  it.each([
    ['tiếp đón', checkInB],
    ['thu tiền', collectA],
  ])(
    'DLW-16 [đề xuất]: %s xong mà dữ liệu mới chưa về ⇒ MỌI nút trên mọi dòng khoá; về rồi mới mở',
    async (_case, act) => {
      await openPage();
      const releaseDashboard = api.hold(DASHBOARD);
      const releaseList = api.hold(LIST);
      await act();
      await waitFor(() => expect(listParams()).toHaveLength(2));
      expectLocked(CHECK_IN_B, true);
      expectLocked(COLLECT_A, true);
      const before = calls.length;
      fireEvent.click(button(CHECK_IN_B));
      fireEvent.click(button(COLLECT_A));
      expect(calls).toHaveLength(before);
      expect(screen.queryByRole('dialog')).toBeNull();
      releaseDashboard(200, SAMPLE);
      releaseList(200, WAITING);
      await waitFor(() => expectLocked(COLLECT_A, false));
      expectLocked(CHECK_IN_B, false);
    },
  );

  it.each([
    ['tiếp đón', checkInB],
    ['thu tiền', collectA],
  ])(
    'DLW-17 [đề xuất]: %s xong mà tải lại BẢNG lỗi ⇒ không còn dòng cũ để bấm, có câu báo lỗi và "Thử lại"',
    async (_case, act) => {
      await openPage();
      next(DASHBOARD, SAMPLE);
      api.failNext(LIST, () => failure(500, 'LOI_HE_THONG'));
      await act();
      const alert = await within(board()).findByRole('alert');
      expect(
        within(alert).getByRole('button', { name: 'Thử lại' }),
      ).toBeInTheDocument();
      expect(within(board()).queryByRole('table')).toBeNull();
      expect(screen.queryByRole('button', { name: COLLECT_A })).toBeNull();
      expect(screen.queryByRole('button', { name: CHECK_IN_B })).toBeNull();
    },
  );

  it.each([
    ['tiếp đón', checkInB, 'Đã tiếp đón Trần Thị B.'],
    ['thu tiền', collectA, null],
  ] as const)(
    'DLW-17 [đề xuất]: %s xong mà tải lại CẢ HAI mất mạng ⇒ màn lỗi lớn, không còn dòng cũ, câu đã tiếp đón vẫn thấy',
    async (_case, act, notice) => {
      await openPage();
      const offline = () => Promise.reject(new TypeError('Failed to fetch'));
      api.failNext(DASHBOARD, offline);
      api.failNext(LIST, offline);
      await act();
      expect(
        await screen.findByRole('heading', {
          name: 'Không kết nối được tới hệ thống',
        }),
      ).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: COLLECT_A })).toBeNull();
      expect(screen.queryByRole('button', { name: CHECK_IN_B })).toBeNull();
      // Việc vừa làm xong không được biến mất theo bảng cũ
      if (notice !== null) expect(screen.getByText(notice)).toBeVisible();
    },
  );
});

describe('dashboard F3 — thu tiền trên dòng', () => {
  it('DLW-11 [đề xuất]: mở hộp đúng lịch, thu xong ⇒ tải lại số và bảng; đóng hộp ⇒ tiêu điểm về tab đang chọn (dòng đã rời bảng)', async () => {
    await openPage();
    next(PREVIEW, PREVIEW_BODY);
    fireEvent.click(button(COLLECT_A));
    const dialog = screen.getByRole('dialog', { name: 'Thu tiền & tiếp đón' });
    expect(dialog).toHaveTextContent('Nguyễn Văn A');
    expect(dialog).toHaveTextContent('#LH-1');
    expect(dialog).toHaveTextContent('04/12/2026 lúc 08:00');
    const submit = await within(dialog).findByRole('button', {
      name: 'Thu tiền & tiếp đón',
    });
    next(COLLECT, COLLECTED_BODY);
    answer(SAMPLE, page([PAID]));
    fireEvent.click(submit);
    fireEvent.click(submit);
    await waitFor(() => expect(listParams()).toHaveLength(2));
    await waitFor(() =>
      expect(within(board()).queryByText('Nguyễn Văn A')).toBeNull(),
    );
    expect(callsTo(COLLECT)).toHaveLength(1);
    expect(dashboardCalls()).toHaveLength(2);
    fireEvent.click(
      within(dialog).getAllByRole('button', { name: 'Đóng' }).at(-1)!,
    );
    expect(screen.queryByRole('dialog')).toBeNull();
    await waitFor(() => expect(tabButton(/^Chờ tiếp đón/)).toHaveFocus());
    // Đã tải lại lúc thu xong, đóng hộp không tải thêm
    expect(listParams()).toHaveLength(2);
  });

  it('DLW-18 [đề xuất]: mở hộp thu tiền thì xoá câu báo của lần tiếp đón trước', async () => {
    await openPage();
    answer(SAMPLE, page([OWED]));
    next(STATUS_PAID, { maLichHen: 'LH-2', trangThai: 'DaTiepDon' });
    fireEvent.click(button(CHECK_IN_B));
    expect(
      await screen.findByText('Đã tiếp đón Trần Thị B.'),
    ).toBeInTheDocument();
    await waitFor(() => expectLocked(COLLECT_A, false));
    next(PREVIEW, PREVIEW_BODY);
    fireEvent.click(button(COLLECT_A));
    const dialog = screen.getByRole('dialog');
    await within(dialog).findByRole('button', { name: 'Thu tiền & tiếp đón' });
    expect(screen.queryByText('Đã tiếp đón Trần Thị B.')).toBeNull();
  });

  it('DLW-12 [đề xuất]: bấm "Hủy" ⇒ không thu; tiêu điểm về nút đã mở; vẫn tải lại (máy chủ có thể vừa từ chối trong hộp)', async () => {
    await openPage();
    const opener = button(COLLECT_A);
    opener.focus();
    next(PREVIEW, PREVIEW_BODY);
    fireEvent.click(opener);
    const dialog = screen.getByRole('dialog');
    await within(dialog).findByRole('button', { name: 'Thu tiền & tiếp đón' });
    answer();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Hủy' }));
    await waitFor(() => expect(listParams()).toHaveLength(2));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(callsTo(COLLECT)).toHaveLength(0);
    expect(button(COLLECT_A)).toHaveFocus();
  });

  it('DLW-12 [đề xuất]: máy chủ từ chối lúc thu (sai trạng thái) ⇒ hộp báo, trang tải lại', async () => {
    await openPage();
    next(PREVIEW, PREVIEW_BODY);
    fireEvent.click(button(COLLECT_A));
    const dialog = screen.getByRole('dialog');
    const submit = await within(dialog).findByRole('button', {
      name: 'Thu tiền & tiếp đón',
    });
    api.failNext(COLLECT, () => failure(409, 'LICH_HEN_KHONG_CHO_THU_TIEN'));
    answer(SAMPLE, page([PAID]));
    fireEvent.click(submit);
    await waitFor(() => expect(listParams()).toHaveLength(2));
    expect(dashboardCalls()).toHaveLength(2);
    expect(
      within(dialog).queryByRole('button', { name: 'Thu tiền & tiếp đón' }),
    ).toBeNull();
  });
});

describe('dashboard F3 — tải, lỗi, hình dạng phản hồi', () => {
  it('DLW-03, DLW-13: đang tải ⇒ câu chờ; 500 ⇒ MỘT màn lỗi lớn, tiêu đề và "Tải lại" vẫn còn, KHÔNG số nào; "Thử lại" gọi lại; mất mạng ở "Tải lại" ⇒ màn mất mạng', async () => {
    await signIn();
    const release = api.hold(DASHBOARD);
    renderAt('/le-tan');
    expect(
      (await screen.findAllByText('Đang tải số liệu…')).length,
    ).toBeGreaterThan(0);
    await waitFor(() => expect(dashboardCalls()).toHaveLength(1));
    release(500, { maLoi: 'LOI_HE_THONG', thongBao: 'Lỗi' });
    expect(
      await screen.findByRole('heading', { name: 'Hệ thống đang gặp sự cố' }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('alert')).toHaveLength(1);
    expect(
      screen.getByRole('heading', { level: 1, name: /^Xin chào, / }),
    ).toBeInTheDocument();
    expect(button('Tải lại')).toBeInTheDocument();
    expect(
      screen.queryByRole('region', { name: 'Lịch hẹn hôm nay' }),
    ).toBeNull();
    // Chưa biết ngày thì chưa gọi bảng
    expect(listParams()).toHaveLength(0);
    answer();
    fireEvent.click(button('Thử lại'));
    await table();
    expect(dashboardCalls()).toHaveLength(2);
    api.failNext(DASHBOARD, () =>
      Promise.reject(new TypeError('Failed to fetch')),
    );
    api.failNext(LIST, () => Promise.reject(new TypeError('Failed to fetch')));
    fireEvent.click(button('Tải lại'));
    expect(
      await screen.findByRole('heading', {
        name: 'Không kết nối được tới hệ thống',
      }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('DLW-06 [đề xuất]: bảng lỗi 500 ⇒ CHỈ bảng báo lỗi, bốn thẻ vẫn có số; "Thử lại" CHỈ gọi lại bảng', async () => {
    await signIn();
    next(DASHBOARD, SAMPLE);
    api.failNext(LIST, () => failure(500, 'LOI_HE_THONG'));
    renderAt('/le-tan');
    await ready();
    const alert = await within(board()).findByRole('alert');
    expect(screen.getAllByRole('alert')).toHaveLength(1);
    expect(cardValue('Lịch còn hiệu lực hôm nay')).toBe('6');
    next(LIST, WAITING);
    fireEvent.click(within(alert).getByRole('button', { name: 'Thử lại' }));
    expect(await within(board()).findByRole('table')).toBeInTheDocument();
    expect(dashboardCalls()).toHaveLength(1);
    expect(listParams()).toHaveLength(2);
  });

  it('DLW-13 [đề xuất]: tải lại mà chỉ SỐ lỗi mạng ⇒ màn lỗi lớn (bảng phụ thuộc ngày của số)', async () => {
    await openPage();
    api.failNext(DASHBOARD, () =>
      Promise.reject(new TypeError('Failed to fetch')),
    );
    next(LIST, WAITING);
    fireEvent.click(button('Tải lại'));
    expect(
      await screen.findByRole('heading', {
        name: 'Không kết nối được tới hệ thống',
      }),
    ).toBeInTheDocument();
  });

  it('DLW-15 [đề xuất]: tải lại bị từ chối (403) ⇒ số cũ mất, "Thử lại" không hiện lại số cũ trong lúc chờ', async () => {
    await openPage();
    next(DASHBOARD, { maLoi: 'KHONG_DU_QUYEN', thongBao: 'x' }, 403);
    next(LIST, WAITING);
    fireEvent.click(button('Tải lại'));
    const stats = () => region('Số liệu hôm nay');
    const alert = await within(
      await screen.findByRole('region', { name: 'Số liệu hôm nay' }),
    ).findByRole('alert');
    expect(screen.queryByRole('heading', { name: 'Đã tiếp đón' })).toBeNull();
    expect(screen.queryByRole('table')).toBeNull();
    api.hold(DASHBOARD);
    fireEvent.click(within(alert).getByRole('button', { name: 'Thử lại' }));
    await waitFor(() => expect(dashboardCalls()).toHaveLength(3));
    expect(within(stats()).queryByRole('heading', { level: 3 })).toBeNull();
    expect(screen.queryByText(/Chi nhánh Trung tâm/)).toBeNull();
  });

  it('DLW-13 [đề xuất]: mất mạng chỉ ở bảng ⇒ hộp nhỏ với câu mất mạng, số vẫn còn', async () => {
    await signIn();
    next(DASHBOARD, SAMPLE);
    api.failNext(LIST, () => Promise.reject(new TypeError('Failed to fetch')));
    renderAt('/le-tan');
    await ready();
    expect(
      await within(board()).findByText(NETWORK_ERROR_MESSAGE),
    ).toBeInTheDocument();
    expect(cardValue('Lịch còn hiệu lực hôm nay')).toBe('6');
  });

  it('DLW-03 (5.20): 403 KHONG_DU_QUYEN (không còn chi nhánh hiệu lực) ⇒ lỗi cục bộ, khung còn, KHÔNG lộ số, không gọi bảng', async () => {
    await signIn();
    next(DASHBOARD, { maLoi: 'KHONG_DU_QUYEN', thongBao: 'x' }, 403);
    renderAt('/le-tan');
    expect((await screen.findAllByRole('alert')).length).toBeGreaterThan(0);
    expect(await menu()).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Hệ thống đang gặp sự cố' }),
    ).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Đã tiếp đón' })).toBeNull();
    expect(screen.queryByText(/Chi nhánh Trung tâm/)).toBeNull();
    expect(listParams()).toHaveLength(0);
  });

  it.each([
    ['thiếu `vangMat`', { ...SAMPLE, vangMat: undefined }],
    ['thiếu `quaGioTiepDon`', { ...SAMPLE, quaGioTiepDon: undefined }],
    ['`lichKham` là chuỗi', { ...SAMPLE, lichKham: '3' }],
    ['thiếu `chiNhanh.ten`', { ...SAMPLE, chiNhanh: { id: '7' } }],
    ['`ngay` sai dạng', { ...SAMPLE, ngay: '04/12/2026' }],
  ])('DLW-03 (T15): %s ⇒ báo lỗi, không vẽ số sai', async (_case, body) => {
    await signIn();
    next(DASHBOARD, body);
    renderAt('/le-tan');
    expect((await screen.findAllByRole('alert')).length).toBeGreaterThan(0);
    expect(screen.queryByRole('heading', { name: 'Đã tiếp đón' })).toBeNull();
  });

  it.each([
    ['thiếu `nguoiDat.soDienThoai`', { nguoiDat: { hoTen: 'A' } }],
    ['thiếu `thaoTac` (máy chủ bản cũ)', { thaoTac: undefined }],
    ['`thaoTac` lạ', { thaoTac: 'Khac' }],
    ['`conPhaiThu` là số', { conPhaiThu: 200000 }],
    ['chưa tới giờ mà thiếu `tiepDonTu`', { thaoTac: 'ChuaDenGio' }],
  ])('DLW-03 (T15): dòng bảng %s ⇒ CHỈ bảng báo lỗi', async (_case, over) => {
    await signIn();
    answer(SAMPLE, page([row(over)]));
    renderAt('/le-tan');
    await ready();
    expect(await within(board()).findByRole('alert')).toBeInTheDocument();
    expect(within(board()).queryByRole('table')).toBeNull();
    expect(cardValue('Chờ tiếp đón')).toBe('4');
  });

  it('DLW-03 (T15): khoá thừa không làm vỡ trang', async () => {
    await signIn();
    answer(
      { ...SAMPLE, khoaMoi: 5, chiNhanh: { ...SAMPLE.chiNhanh, x: 1 } },
      { ...page([row({ y: 2 })]), them: 1 },
    );
    renderAt('/le-tan');
    await table();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('DLW-03 (W6): bấm "Tải lại" khi lần trước còn bay, phản hồi CŨ về sau ⇒ không đè số mới', async () => {
    await openPage();
    const releaseOld = api.hold(DASHBOARD);
    next(LIST, WAITING);
    fireEvent.click(button('Tải lại'));
    await waitFor(() => expect(dashboardCalls()).toHaveLength(2));
    answer({ ...SAMPLE, lichKham: 8 });
    fireEvent.click(button('Tải lại'));
    await waitFor(() =>
      expect(cardValue('Lịch còn hiệu lực hôm nay')).toBe('8'),
    );
    releaseOld(200, { ...SAMPLE, lichKham: 5 });
    // Chờ một nhịp cho phản hồi cũ (đã bị huỷ) có cơ hội đè lên nếu mã sai
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(cardValue('Lịch còn hiệu lực hôm nay')).toBe('8');
  });
});

describe('dashboard F3 — trợ năng và màn hẹp', () => {
  it('DLW-04: một h1; các khối có tiêu đề; thẻ là danh sách 2 cột ở màn hẹp; mọi liên kết và nút của trang nhận focus, vùng bấm tối thiểu 44 px', async () => {
    await openPage();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    for (const name of [
      'Số liệu hôm nay',
      'Lịch hẹn hôm nay',
      'Việc cần xử lý',
      'Thao tác nhanh',
    ])
      expect(region(name)).toBeInTheDocument();
    const list = within(region('Số liệu hôm nay')).getByRole('list');
    expect(within(list).getAllByRole('listitem')).toHaveLength(4);
    expect(list.className).toMatch(/(^|\s)grid-cols-2(\s|$)/);
    const main = within(screen.getByRole('main'));
    for (const control of [
      ...main.getAllByRole('link'),
      ...main.getAllByRole('button'),
    ]) {
      expect(control.className).toMatch(/(^|\s)(min-h-11|size-11)(\s|$)/);
      control.focus();
      expect(control).toHaveFocus();
    }
  });

  it('DLW-14 [đề xuất]: màn hẹp (390 px) ⇒ danh sách thẻ thay bảng, đủ thao tác của cả bốn trạng thái ngay trên thẻ', async () => {
    fakeMatchMedia(390);
    await signIn();
    answer();
    renderAt('/le-tan');
    await ready();
    expect(await within(board()).findByText(/Trần Thị B/)).toBeInTheDocument();
    expect(within(board()).queryByRole('table')).toBeNull();
    expect(within(board()).getAllByRole('listitem')).toHaveLength(4);
    expect(button(COLLECT_A)).toBeInTheDocument();
    expect(button(CHECK_IN_B)).toBeInTheDocument();
    expect(within(board()).getByText('Tiếp đón từ 09:30')).toBeInTheDocument();
    expect(within(board()).getByText('Quá giờ tiếp đón')).toBeInTheDocument();
  });
});

// Góp ý khảo sát 18/12/2026 (mục 4): liên kết "Chi tiết" từ Tổng quan tới chi tiết lịch hẹn mang `state` để trang chi tiết có nút "Quay lại" về Tổng quan (bảng đích ở
// `booking/appointments/reception/detail/reception-detail-back.test.tsx`, SBK-3x). Mã SBK-6x là [đề xuất]. Router thật: bấm liên kết rồi đọc `location.state` sau khi điều hướng xong.
describe('SBK-61 liên kết tới chi tiết lịch hẹn mang state "quay lại về Tổng quan"', () => {
  it('SBK-61 bảng (màn rộng): bấm "Chi tiết" ⇒ tới chi tiết đúng mã với state `{ backFrom: TongQuan, backSearch: "" }`', async () => {
    const router = await openPage();
    fireEvent.click(
      within(rowOf('Nguyễn Văn A')).getByRole('link', {
        name: 'Chi tiết lịch 08:00 của Nguyễn Văn A',
      }),
    );
    await waitFor(() =>
      expect(router.state.location.pathname).toBe(
        receptionAppointmentDetailPath('LH-1'),
      ),
    );
    expect(router.state.location.state).toEqual({
      backFrom: 'TongQuan',
      backSearch: '',
    });
  });

  it('SBK-61 thẻ (màn hẹp 390 px): bấm "Chi tiết" ⇒ cùng state', async () => {
    fakeMatchMedia(390);
    await signIn();
    answer();
    const router = renderAt('/le-tan');
    await ready();
    expect(await within(board()).findByText(/Trần Thị B/)).toBeInTheDocument();
    fireEvent.click(
      within(board()).getByRole('link', {
        name: 'Chi tiết lịch 08:00 của Nguyễn Văn A',
      }),
    );
    await waitFor(() =>
      expect(router.state.location.pathname).toBe(
        receptionAppointmentDetailPath('LH-1'),
      ),
    );
    expect(router.state.location.state).toEqual({
      backFrom: 'TongQuan',
      backSearch: '',
    });
  });
});

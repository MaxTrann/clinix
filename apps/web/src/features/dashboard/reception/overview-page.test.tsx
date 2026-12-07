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
import { resetAuthForTest, restoreSession } from '../../auth/auth-session';
import type { VaiTro } from '../../auth';
import type { ReceptionDashboard } from '../api/reception-overview-api';
import { RECEPTION_SCHEDULE_PATH } from '../common/overview-paths';
import { RECEPTION_EMPTY_TEXT, RECEPTION_NOTE_TEXT } from './overview-page';

// dashboard F3 — trang Tổng quan Lễ tân qua ROUTER THẬT (khung Lễ tân, `RequireAuth`, `lazy`) với API giả: DLW-01…DLW-04, DNV-01, DNV-04, DNV-06…DNV-08
// (PLAN dashboard 7.8, 7.10, mức GỌN); bố cục theo Figma 477:2 (01/12/2026): DLW-05, DLW-06 là `[đề xuất]`. `/reception/dashboard` và `/reception/appointments`
// trả qua `failNext` (mặc định của bộ giả là "hôm nay chưa có lịch"). Dữ liệu giả.
// DNV-05 (đăng nhập không `from` về `/le-tan`, có `from` về `from`) chạy ở `features/auth` (LP-78, return-flow); ca này không lặp lại.

const SAMPLE: ReceptionDashboard = {
  ngay: '2026-12-04',
  chiNhanh: { id: '7', ten: 'Chi nhánh Trung tâm' },
  lichKham: 3,
  choTiepDon: 1,
  daTiepDon: 1,
  hoanThanh: 1,
  vangMat: 0,
  yeuCauDoiLichChoDuyet: 2,
};
const ZERO: ReceptionDashboard = {
  ...SAMPLE,
  lichKham: 0,
  choTiepDon: 0,
  daTiepDon: 0,
  hoanThanh: 0,
  vangMat: 0,
  yeuCauDoiLichChoDuyet: 0,
};
const row = (over: Record<string, unknown>) => ({
  maLichHen: 'LH-1',
  trangThai: 'DaXacNhan',
  thoiGian: new Date('2026-12-04T08:00:00+07:00').toISOString(),
  bacSi: 'BS Nguyễn An',
  chuyenKhoa: 'Tim mạch',
  chiNhanh: 'Chi nhánh Trung tâm',
  dichVu: 'Khám tim',
  nguoiKham: { hoTen: 'Nguyễn Văn A', laBanThan: true },
  giaSnapshot: '300000.00',
  tienCoc: '0.00',
  nguoiDat: { hoTen: 'Nguyễn Văn A', soDienThoai: '0901234567' },
  ...over,
});
const LIST = {
  items: [
    row({}),
    row({
      maLichHen: 'LH-2',
      trangThai: 'DaTiepDon',
      thoiGian: new Date('2026-12-04T08:30:00+07:00').toISOString(),
      nguoiKham: { hoTen: 'Trần Thị B', laBanThan: false },
    }),
  ],
  total: 2,
  page: 1,
  pageSize: 100,
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

let api: ReturnType<typeof createFakeAuthApi>;
let urls: string[];

/** Đăng nhập (phiên thật qua API giả) với vai trò cho trước; ghi lại MỌI URL được gọi. */
async function signIn(vaiTro: VaiTro = 'LeTan') {
  resetAuthForTest();
  api = createFakeAuthApi({
    vaiTro,
    hoTen: 'Lễ tân thử',
    daXacMinhEmail: true,
  });
  urls = [];
  // Giữ bộ giả và mảng URL CỦA CA NÀY: lời gọi muộn của ca trước không được ăn phản hồi đã xếp cho ca sau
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

function renderAt(path: string) {
  const router = createMemoryRouter(createAppRoutes(), {
    initialEntries: ['/', path],
    initialIndex: 1,
  });
  render(<RouterProvider router={router} />);
  return router;
}

const callsTo = (path: string) =>
  urls.filter((url) => url.split('?')[0]?.endsWith(path));
const dashboardCalls = () => callsTo('/reception/dashboard');
const listParams = () =>
  callsTo('/reception/appointments').map((url) =>
    Object.fromEntries(new URL(url, 'http://web.invalid').searchParams),
  );

const answer = (body: unknown, status = 200, list: unknown = LIST) => {
  api.failNext('/reception/dashboard', () => json(body, status));
  api.failNext('/reception/appointments', () => json(list));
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
  'Lịch khám hôm nay',
  'Chờ tiếp đón',
  'Chờ khám',
  'Đã hoàn thành',
];
const region = (name: string) => screen.getByRole('region', { name });
const ready = () =>
  screen.findByRole('heading', { level: 3, name: 'Chờ khám' });

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('dashboard F3 — trang mở đầu và điều hướng', () => {
  it('DLW-01, DNV-01: Lễ tân vào /le-tan ⇒ ở lại (không replace), "Tổng quan" sáng, menu tám mục (DMT-02); số không tham số, bảng theo NGÀY của máy chủ', async () => {
    await signIn();
    answer(SAMPLE);
    const router = renderAt('/le-tan');
    expect(
      await screen.findByRole('heading', { level: 1, name: /^Xin chào, / }),
    ).toBeInTheDocument();
    await ready();
    expect(router.state.location.pathname).toBe('/le-tan');
    expect(router.state.historyAction).toBe('POP');
    const nav = await menu();
    expect(
      within(nav).getByRole('link', { name: 'Tổng quan' }),
    ).toHaveAttribute('aria-current', 'page');
    expect(within(nav).getAllByRole('listitem')).toHaveLength(8);
    expect(dashboardCalls()).toHaveLength(1);
    expect(dashboardCalls()[0]).not.toContain('?');
    // Ngày và tên chi nhánh lấy từ máy chủ; bảng dùng đúng ngày đó, bốn trạng thái, không gửi chi nhánh (W5)
    expect(
      screen.getByText('Thứ 6, 04/12/2026 — Chi nhánh Trung tâm'),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(listParams()).toEqual([
        {
          tuNgay: '2026-12-04',
          denNgay: '2026-12-04',
          trangThai: 'DaXacNhan,DaTiepDon,HoanThanh,VangMat',
          pageSize: '100',
        },
      ]),
    );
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

describe('dashboard F3 — số liệu, việc cần xử lý, liên kết', () => {
  it('DLW-02 (W1): bốn thẻ hiện ĐÚNG số máy chủ trả, kể cả tổng (web không tự cộng lại); ghi chú MH8; "Việc cần xử lý" đủ bốn mục khác 0, đúng đích', async () => {
    await signIn();
    // Tổng cố ý khác tổng các số: web phải hiện 9 của máy chủ
    answer({ ...SAMPLE, lichKham: 9, choTiepDon: 2, vangMat: 1 });
    renderAt('/le-tan');
    await ready();
    expect(CARD_LABELS.map(cardValue)).toEqual(['9', '2', '1', '1']);
    expect(screen.getByText(RECEPTION_NOTE_TEXT)).toBeInTheDocument();
    const tasks = within(region('Việc cần xử lý'))
      .getAllByRole('link')
      .map((link) => [
        link.textContent?.replace(/(Bấm|Bệnh|Xem|Đã).*$/, ''),
        link.getAttribute('href'),
      ]);
    expect(tasks).toEqual([
      ['2 lịch chờ tiếp đón', RECEPTION_APPOINTMENTS_PATH],
      ['1 lịch đang chờ khám', RECEPTION_APPOINTMENTS_PATH],
      ['2 yêu cầu đổi lịch đang chờ', RECEPTION_RESCHEDULE_REQUESTS_PATH],
      ['1 lịch vắng mặt hôm nay', RECEPTION_APPOINTMENTS_PATH],
    ]);
    const quick = region('Thao tác nhanh');
    expect(
      within(quick).getByRole('link', { name: 'Quản lý lịch hẹn' }),
    ).toHaveAttribute('href', RECEPTION_APPOINTMENTS_PATH);
    expect(
      within(quick).getByRole('link', { name: 'Lịch làm việc bác sĩ' }),
    ).toHaveAttribute('href', RECEPTION_SCHEDULE_PATH);
  });

  it('DLW-05 [đề xuất]: bảng "Lịch hẹn hôm nay": đủ năm cột; mỗi dòng giờ Việt Nam, người khám kèm SĐT người đặt, bác sĩ và chuyên khoa, nhãn trạng thái, "Chi tiết" tới chi tiết', async () => {
    await signIn();
    answer(SAMPLE);
    renderAt('/le-tan');
    const table = await within(
      await screen.findByRole('region', { name: 'Lịch hẹn hôm nay' }),
    ).findByRole('table');
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((cell) => cell.textContent),
    ).toEqual([
      'Giờ',
      'Bệnh nhân',
      'Bác sĩ / Chuyên khoa',
      'Trạng thái',
      'Thao tác',
    ]);
    const [, first, second] = within(table).getAllByRole('row');
    expect(first).toHaveTextContent(
      '08:00Nguyễn Văn A0901234567BS Nguyễn AnTim mạchĐã xác nhậnChi tiết',
    );
    expect(second).toHaveTextContent('08:30Trần Thị B');
    expect(second).toHaveTextContent('Đã tiếp đón');
    expect(within(first).getByRole('link')).toHaveAttribute(
      'href',
      receptionAppointmentDetailPath('LH-1'),
    );
    expect(
      within(region('Lịch hẹn hôm nay')).getByRole('link', {
        name: 'Xem tất cả',
      }),
    ).toHaveAttribute('href', RECEPTION_APPOINTMENTS_PATH);
  });

  it('DNV-08: khoá đường dẫn các liên kết (hằng viết bằng chữ)', () => {
    expect(RECEPTION_APPOINTMENTS_PATH).toBe('/le-tan/quan-ly-lich-hen');
    expect(RECEPTION_RESCHEDULE_REQUESTS_PATH).toBe('/le-tan/yeu-cau-doi-lich');
    expect(RECEPTION_SCHEDULE_PATH).toBe('/le-tan/lich-lam-viec-bac-si');
  });

  it('DLW-03: toàn 0 ⇒ bốn thẻ "0", bảng rỗng "Hôm nay chưa có lịch hẹn.", "Không có việc cần xử lý."', async () => {
    await signIn();
    answer(ZERO, 200, { ...LIST, items: [], total: 0 });
    renderAt('/le-tan');
    expect(await screen.findByText(RECEPTION_EMPTY_TEXT)).toBeInTheDocument();
    expect(CARD_LABELS.map(cardValue)).toEqual(['0', '0', '0', '0']);
    expect(screen.getByText('Không có việc cần xử lý.')).toBeInTheDocument();
  });
});

describe('dashboard F3 — tải, lỗi, hình dạng phản hồi', () => {
  it('DLW-03: đang tải ⇒ câu chờ; 500 ⇒ các khối báo lỗi, tiêu đề và "Tải lại" vẫn còn, KHÔNG số nào; "Thử lại" gọi lại; mất mạng ở "Tải lại" ⇒ câu mất mạng', async () => {
    await signIn();
    const release = api.hold('/reception/dashboard');
    renderAt('/le-tan');
    expect(
      (await screen.findAllByText('Đang tải số liệu…')).length,
    ).toBeGreaterThan(0);
    await waitFor(() => expect(dashboardCalls()).toHaveLength(1));
    release(500, { maLoi: 'LOI_HE_THONG', thongBao: 'Lỗi' });
    const [alert] = await screen.findAllByRole('alert');
    expect(
      screen.getByRole('heading', { level: 1, name: /^Xin chào, / }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tải lại' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Chờ khám' })).toBeNull();
    answer(SAMPLE);
    fireEvent.click(within(alert).getByRole('button', { name: 'Thử lại' }));
    await ready();
    expect(dashboardCalls()).toHaveLength(2);
    api.failNext('/reception/dashboard', () =>
      Promise.reject(new TypeError('Failed to fetch')),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Tải lại' }));
    expect(
      (await screen.findAllByText(NETWORK_ERROR_MESSAGE)).length,
    ).toBeGreaterThan(0);
  });

  it('DLW-06 [đề xuất]: bảng lỗi 500 ⇒ CHỈ bảng báo lỗi, bốn thẻ vẫn có số; "Thử lại" CHỈ gọi lại bảng', async () => {
    await signIn();
    api.failNext('/reception/dashboard', () => json(SAMPLE));
    api.failNext('/reception/appointments', () =>
      json({ maLoi: 'LOI_HE_THONG', thongBao: 'Lỗi' }, 500),
    );
    renderAt('/le-tan');
    const alert = await within(
      await screen.findByRole('region', { name: 'Lịch hẹn hôm nay' }),
    ).findByRole('alert');
    expect(screen.getAllByRole('alert')).toHaveLength(1);
    expect(cardValue('Lịch khám hôm nay')).toBe('3');
    api.failNext('/reception/appointments', () => json(LIST));
    fireEvent.click(within(alert).getByRole('button', { name: 'Thử lại' }));
    expect(await screen.findAllByText('0901234567')).toHaveLength(2);
    expect(dashboardCalls()).toHaveLength(1);
    expect(listParams()).toHaveLength(2);
  });

  it('DLW-03 (5.20): 403 KHONG_DU_QUYEN (không còn chi nhánh hiệu lực) ⇒ lỗi cục bộ, khung còn, KHÔNG lộ số, không gọi bảng', async () => {
    await signIn();
    answer({ maLoi: 'KHONG_DU_QUYEN', thongBao: 'Không đủ quyền.' }, 403);
    renderAt('/le-tan');
    expect((await screen.findAllByRole('alert')).length).toBeGreaterThan(0);
    expect(await menu()).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Chờ khám' })).toBeNull();
    expect(screen.queryByText(/Chi nhánh Trung tâm/)).toBeNull();
    expect(listParams()).toHaveLength(0);
  });

  it.each([
    ['thiếu `vangMat`', { ...SAMPLE, vangMat: undefined }],
    ['`lichKham` là chuỗi', { ...SAMPLE, lichKham: '3' }],
    ['thiếu `chiNhanh.ten`', { ...SAMPLE, chiNhanh: { id: '7' } }],
    ['`ngay` sai dạng', { ...SAMPLE, ngay: '04/12/2026' }],
  ])('DLW-03 (T15): %s ⇒ khối lỗi, không vẽ số sai', async (_case, body) => {
    await signIn();
    answer(body);
    renderAt('/le-tan');
    expect((await screen.findAllByRole('alert')).length).toBeGreaterThan(0);
    expect(screen.queryByRole('heading', { name: 'Chờ khám' })).toBeNull();
  });

  it('DLW-03 (T15): dòng bảng thiếu `nguoiDat.soDienThoai` ⇒ CHỈ bảng báo lỗi', async () => {
    await signIn();
    answer(SAMPLE, 200, {
      ...LIST,
      items: [row({ nguoiDat: { hoTen: 'A' } })],
    });
    renderAt('/le-tan');
    expect(
      await within(
        await screen.findByRole('region', { name: 'Lịch hẹn hôm nay' }),
      ).findByRole('alert'),
    ).toBeInTheDocument();
    expect(cardValue('Chờ khám')).toBe('1');
  });

  it('DLW-03 (T15): khoá thừa không làm vỡ trang', async () => {
    await signIn();
    answer(
      { ...SAMPLE, khoaMoi: 5, chiNhanh: { ...SAMPLE.chiNhanh, x: 1 } },
      200,
      { ...LIST, them: 1, items: [row({ y: 2 })] },
    );
    renderAt('/le-tan');
    await ready();
    expect(await screen.findByText('0901234567')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('DLW-03 (W6): bấm "Tải lại" khi lần trước còn bay, phản hồi CŨ về sau ⇒ không đè số mới', async () => {
    await signIn();
    answer(SAMPLE);
    renderAt('/le-tan');
    await ready();
    const releaseOld = api.hold('/reception/dashboard');
    fireEvent.click(screen.getByRole('button', { name: 'Tải lại' }));
    await waitFor(() => expect(dashboardCalls()).toHaveLength(2));
    answer({ ...SAMPLE, lichKham: 8, choTiepDon: 6 });
    fireEvent.click(screen.getByRole('button', { name: 'Tải lại' }));
    await waitFor(() => expect(cardValue('Lịch khám hôm nay')).toBe('8'));
    releaseOld(200, { ...SAMPLE, lichKham: 5 });
    // Chờ một nhịp cho phản hồi cũ (đã bị huỷ) có cơ hội đè lên nếu mã sai
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(cardValue('Lịch khám hôm nay')).toBe('8');
  });
});

describe('dashboard F3 — trợ năng và màn hẹp', () => {
  it('DLW-04: một h1; các khối có tiêu đề; thẻ là danh sách 2 cột ở màn hẹp; mọi liên kết và nút của trang nhận focus, vùng bấm tối thiểu 44 px', async () => {
    await signIn();
    answer(SAMPLE);
    renderAt('/le-tan');
    await ready();
    await screen.findAllByText('0901234567');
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
    const controls = [
      ...within(screen.getByRole('main')).getAllByRole('link'),
      screen.getByRole('button', { name: 'Tải lại' }),
    ];
    for (const control of controls) {
      expect(control.className).toMatch(/(^|\s)min-h-11(\s|$)/);
      control.focus();
      expect(control).toHaveFocus();
    }
  });
});

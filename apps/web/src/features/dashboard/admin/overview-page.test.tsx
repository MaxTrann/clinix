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
import { EMPTY_ADMIN_DASHBOARD } from '../../../test/empty-admin-dashboard';
import { createFakeAuthApi } from '../../../test/fake-auth-api';
import { resetAuthForTest, restoreSession } from '../../auth/auth-session';
import type { AdminDashboard } from '../api/dashboard-api';
import { SLOT_USAGE_EMPTY_TEXT } from '../chart/slot-usage-chart';
import {
  BRANCH_NOT_FOUND_TEXT,
  CHART_WINDOW_FAILED_TEXT,
} from './overview-page';
import {
  SERVICES_EMPTY_FEES,
  SERVICES_EMPTY_VISITS,
} from './top-services-card';
import { VISIT_RESULT_EMPTY_TEXT } from './visit-result-card';
import { findPageError } from '../../../test/page-error';
import {
  UnexpectedResponseError,
  NetworkError,
} from '../../../shared/api/errors';

// dashboard F1 — trang Tổng quan Quản trị viên qua ROUTER THẬT (khung `AdminLayout`, `AdminScopeGuard`, `RequireAuth`, `lazy`) với API giả: DWB-01…DWB-11
// (PLAN dashboard 7.6, mức GỌN); F6 (đề xuất mở L10, 02/12/2026): DWB-18, DWB-19 `[đề xuất]`; chốt 16/12/2026 (mặc định hôm nay, bảy thẻ, 30 ngày cho biểu
// đồ): DWB-21 đến DWB-27. Bộ giả trả `/admin/me` theo phạm vi của ca; `/admin/dashboard` trả qua `failNext` (mặc định của bộ giả là số liệu rỗng).
// Đồng hồ giả chỉ thay `Date`: "hôm nay" của trang là 04/12/2026 giờ Việt Nam. Dữ liệu giả.

const NOW = new Date('2026-12-04T10:00:00+07:00');

const SAMPLE: AdminDashboard = {
  boLoc: { tuNgay: '2026-11-05', denNgay: '2026-12-04', chiNhanhId: null },
  capNhatLuc: NOW.toISOString(),
  homNay: { ngay: '2026-12-04', lichKham: 3, hoanThanh: 1 },
  // Năm nhóm khác nhau để không khớp nhầm: hoàn thành 8, đã tiếp đón 3, chờ tiếp đón 4, đã hủy 5, vắng mặt 2 (tổng 22)
  trongKhoang: {
    lichKham: 17,
    hoanThanh: 8,
    daHuy: 5,
    choTiepDon: 4,
    daTiepDon: 3,
  },
  vangMat: { tuSo: 2, mauSo: 13, phanTram: 15.4 },
  khungGio: { tuSo: 7, mauSo: 12, phanTram: 58.3 },
  tienCoc: { soKhoan: 9, tongTien: '710000.00' },
  hoanTien: { soKhoan: 3, tongTien: '230000.00', soKhoanDangLoi: 1 },
  tienKham: {
    soKhoan: 7,
    tongTien: '30000709999.97',
    tienMat: { soKhoan: 1, tongTien: '80000.00' },
  },
  xuHuong: { donVi: 'Ngay', diem: [] },
  dichVuNhieu: {
    theoLuotKham: [
      { dichVuKhamId: '11', ten: 'Khám nội tổng quát', soLuong: 2 },
      { dichVuKhamId: '12', ten: 'Khám nhi', soLuong: 1 },
    ],
    theoTienKham: [
      { dichVuKhamId: '11', ten: 'Khám nội tổng quát', tongTien: '700000.00' },
      { dichVuKhamId: '12', ten: 'Khám nhi', tongTien: '90000.00' },
    ],
  },
  khungGioTheoNgay: {
    donVi: 'Ngay',
    diem: [
      {
        tuNgay: '2026-12-02',
        denNgay: '2026-12-02',
        tuSo: 4,
        mauSo: 8,
        phanTram: 50,
      },
      {
        tuNgay: '2026-12-03',
        denNgay: '2026-12-03',
        tuSo: 0,
        mauSo: 0,
        phanTram: null,
      },
      {
        tuNgay: '2026-12-04',
        denNgay: '2026-12-04',
        tuSo: 3,
        mauSo: 4,
        phanTram: 75,
      },
    ],
  },
  choDuyet: { nghiPhep: 2, doiLich: 3, thayDoiChiNhanh: 1, rutTien: 2 },
  coDuLieu: true,
};
/** Phản hồi cho lần gọi phụ (30 ngày của hai biểu đồ): khác `SAMPLE` ở hai chuỗi theo ngày và ở số hoàn thành (không được lên thẻ). */
const WINDOW_SAMPLE: AdminDashboard = {
  ...SAMPLE,
  trongKhoang: { ...SAMPLE.trongKhoang, hoanThanh: 99 },
  xuHuong: {
    donVi: 'Ngay',
    diem: ['2026-12-03', '2026-12-04'].map((ngay) => ({
      tuNgay: ngay,
      denNgay: ngay,
      soLuong: 1,
      hoanThanh: 1,
      tienKham: '100000.00',
    })),
  },
};
/** 30 ngày: khoảng không "ngắn" nên trang chỉ gọi MỘT lần; dùng cho các ca không xét biểu đồ 30 ngày */
const MONTH = { tuNgay: '2026-11-05', denNgay: '2026-12-04' };
const MONTH_URL = `/admin?tuNgay=${MONTH.tuNgay}&denNgay=${MONTH.denNgay}`;
const TODAY = { tuNgay: '2026-12-04', denNgay: '2026-12-04' };
const BRANCH_ADMIN = {
  phamVi: 'ChiNhanh',
  chiNhanh: { id: '7', ten: 'Phòng khám A' },
} as const;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

let api: ReturnType<typeof createFakeAuthApi>;
let urls: string[];

/** Đăng nhập Quản trị viên với phạm vi cho trước; ghi lại MỌI URL được gọi (bộ giả bỏ phần query nên ghi riêng). */
async function signIn(scope: unknown = { phamVi: 'ToanHeThong' }) {
  // `shouldAdvanceTime`: `Date` giả vẫn chạy theo thời gian thật, nếu không thì hàm chờ của Testing Library (đo bằng `Date`) không bao giờ hết giờ
  vi.useFakeTimers({ toFake: ['Date'], shouldAdvanceTime: true });
  vi.setSystemTime(NOW);
  resetAuthForTest();
  api = createFakeAuthApi({
    vaiTro: 'QuanTriVien',
    hoTen: 'Quản trị thử',
    daXacMinhEmail: true,
  });
  urls = [];
  // Giữ bộ giả và mảng URL CỦA CA NÀY: lời gọi muộn của ca trước (yêu cầu bị huỷ, thăm dò) không được ăn phản hồi đã xếp cho ca sau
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
  for (let i = 0; i < 3; i += 1) api.failNext('/admin/me', () => json(scope));
  api.startSession();
  await restoreSession();
}

function renderAt(path: string) {
  const router = createMemoryRouter(createAppRoutes(), {
    initialEntries: [path],
  });
  render(<RouterProvider router={router} />);
  return router;
}

/** Tham số của từng lần gọi `/admin/dashboard`, theo thứ tự. */
const dashboardCalls = () =>
  urls
    .filter((url) => url.split('?')[0]?.endsWith('/admin/dashboard'))
    .map((url) =>
      Object.fromEntries(new URL(url, 'http://web.invalid').searchParams),
    );

const answer = (body: unknown, status = 200) =>
  api.failNext('/admin/dashboard', () => json(body, status));

/** Đợi số liệu của trang hiện ra. */
const ready = () =>
  screen.findByRole('heading', { level: 3, name: /^Tổng tiền đã thu/ });

/** Thẻ số (nhãn, số, dòng phụ) theo nhãn. */
const card = (name: string) =>
  screen.getByRole('heading', { level: 3, name }).parentElement as HTMLElement;

const region = (name: string) => screen.getByRole('region', { name });

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('dashboard F1 — mở trang và trạng thái', () => {
  it('DWB-01, DWB-21: mở /admin ⇒ "Tổng quan", mặc định HÔM NAY (gửi đủ hai ngày), nút "Hôm nay" sáng, không còn "Năm nay", mục thanh bên sáng', async () => {
    await signIn();
    answer({ ...SAMPLE, boLoc: { ...TODAY, chiNhanhId: null } });
    renderAt('/admin');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Tổng quan' }),
    ).toBeInTheDocument();
    await ready();
    // Lần thứ hai là 30 ngày cho hai biểu đồ, vì khoảng đang chọn chỉ một ngày (DWB-24)
    expect(dashboardCalls()).toEqual([TODAY, MONTH]);
    expect(card('Lịch hẹn hôm nay')).toBeInTheDocument();
    expect(card('Tổng tiền đã thu hôm nay')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Năm nay' })).toBeNull();
    expect(screen.getByText('Thứ Sáu, 4 tháng 12, 2026')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Tổng quan' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.getByRole('button', { name: 'Hôm nay' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    // Nút khoảng ngày (Figma 507:2) ghi khoảng đang áp dụng; hàng ô ngày đóng sẵn nhưng đã điền đúng
    expect(
      screen.getByRole('button', {
        name: 'Khoảng ngày 04/12/2026 – 04/12/2026',
      }),
    ).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByLabelText('Từ ngày')).toHaveValue('04/12/2026');
    expect(screen.getByLabelText('Đến ngày')).toHaveValue('04/12/2026');
  });

  it('DWB-02: đang tải ⇒ "Đang tải số liệu…"; 500 ⇒ khối lỗi và "Thử lại" gọi lại; mất mạng ⇒ câu mất mạng', async () => {
    await signIn();
    const release = api.hold('/admin/dashboard');
    renderAt(MONTH_URL);
    // Chữ chờ có cả lúc route còn nạp lười (phần tử đó bị gỡ khi trang hiện ra): đợi trang gọi API thật rồi mới kiểm chữ chờ CỦA TRANG
    await waitFor(() => expect(dashboardCalls()).toHaveLength(1));
    expect(screen.getByText('Đang tải số liệu…')).toBeInTheDocument();
    release(500, { maLoi: 'LOI_HE_THONG', thongBao: 'Lỗi' });
    await findPageError(new UnexpectedResponseError(500));
    answer(SAMPLE);
    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    expect(await ready()).toBeInTheDocument();
    expect(dashboardCalls()).toHaveLength(2);
    // Mất mạng ở lần "Tải lại"
    api.failNext('/admin/dashboard', () =>
      Promise.reject(new TypeError('Failed to fetch')),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Tải lại' }));
    await findPageError(new NetworkError());
  });

  it('DWB-02: quá giờ (15 giây) ⇒ khối lỗi quá giờ', async () => {
    await signIn();
    vi.useFakeTimers({
      toFake: ['Date', 'setTimeout', 'clearTimeout'],
      shouldAdvanceTime: true,
    });
    vi.setSystemTime(NOW);
    // `/admin/dashboard` treo như mạng chậm, và bị từ chối khi client huỷ lúc hết giờ (như fetch thật)
    vi.stubGlobal(
      'fetch',
      vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
        urls.push(String(input));
        return String(input).includes('/admin/dashboard')
          ? api.hang(init)
          : api.fetch(input, init);
      }),
    );
    renderAt(MONTH_URL);
    await waitFor(() => expect(dashboardCalls()).toHaveLength(1));
    expect(screen.getByText('Đang tải số liệu…')).toBeInTheDocument();
    await vi.advanceTimersByTimeAsync(15_100);
    expect(
      await screen.findByText(/mất quá nhiều thời gian/i),
    ).toBeInTheDocument();
  });

  it('DWB-03, GY-07: `coDuLieu` false ⇒ số 0 và "—", khối chờ duyệt vẫn hiện; KHÔNG có dải "Không có dữ liệu" ở đầu trang (17/12/2026)', async () => {
    await signIn();
    answer(EMPTY_ADMIN_DASHBOARD);
    renderAt('/admin');
    expect(
      await screen.findByRole('heading', { name: 'Việc cần xử lý' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByText('Không có dữ liệu trong khoảng thời gian đã chọn.'),
    ).toBeNull();
    const noShow = card('Vắng mặt');
    expect(within(noShow).getByText('0')).toBeInTheDocument();
    expect(within(noShow).getByText('Chưa đủ dữ liệu')).toBeInTheDocument();
    // Tổng tiền, thu tại quầy, đã hoàn
    expect(screen.getAllByText('0đ')).toHaveLength(3);
    // DWB-14 [đề xuất]: "Tình trạng lịch hẹn" tổng 0 ⇒ một câu thay vòng tròn (như Make), không vẽ "Tổng cộng 0"
    const status = region('Tình trạng lịch hẹn');
    expect(
      within(status).getByText(VISIT_RESULT_EMPTY_TEXT),
    ).toBeInTheDocument();
    expect(within(status).queryByText('Tổng cộng')).toBeNull();
  });
});

describe('dashboard F2 — biểu đồ xu hướng trên trang', () => {
  it('DBD-01: trang vẽ đúng `xuHuong` máy chủ trả (chuỗi D0, 7 cột) cạnh "Việc cần xử lý"; rỗng A1 vẫn có khối biểu đồ', async () => {
    await signIn();
    const fees = [
      '440000.00',
      '220000.00',
      '0.00',
      '80000.00',
      '0.00',
      '0.00',
      '50000.00',
    ];
    const d0 = [3, 2, 1, 2, 0, 0, 1].map((soLuong, i) => ({
      tuNgay: `2026-12-0${i + 1}`,
      denNgay: `2026-12-0${i + 1}`,
      soLuong,
      hoanThanh: 0,
      tienKham: fees[i] ?? '0.00',
    }));
    answer({ ...SAMPLE, xuHuong: { donVi: 'Ngay', diem: d0 } });
    renderAt(MONTH_URL);
    // F6: biểu đồ đường, mặc định "Tiền khám đã thu" như Figma; không còn nút "Lịch đặt mới"
    expect(
      await screen.findByRole('img', {
        name: 'Tiền khám đã thu theo ngày: tổng 790.000đ; cao nhất 440.000đ, ngày 01/12/2026.',
      }),
    ).toBeInTheDocument();
    expect(screen.getAllByTestId('trend-point')).toHaveLength(7);
    expect(screen.queryByRole('button', { name: 'Lịch đặt mới' })).toBeNull();
    // Cùng một lưới với "Việc cần xử lý" (Figma 507:460): biểu đồ đứng trước
    const chart = screen.getByRole('region', { name: 'Tiền khám đã thu' });
    const pending = screen.getByRole('heading', { name: 'Việc cần xử lý' });
    expect(chart.parentElement).toContainElement(pending);
    expect(
      chart.compareDocumentPosition(pending) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    cleanup();

    await signIn();
    answer(EMPTY_ADMIN_DASHBOARD);
    renderAt(MONTH_URL);
    expect(
      await screen.findByRole('region', { name: 'Tiền khám đã thu' }),
    ).toBeInTheDocument();
  });

  it('DBD-01 (biên): phản hồi thiếu `xuHuong.diem` ⇒ khối lỗi, trang không vỡ', async () => {
    await signIn();
    answer({ ...SAMPLE, xuHuong: { donVi: 'Ngay' } });
    renderAt('/admin');
    // Khối lỗi CỦA TRANG (có "Thử lại", tiêu đề và bộ lọc vẫn còn), không phải màn lỗi của router khi component vỡ
    await findPageError(new UnexpectedResponseError(200));
    expect(screen.getByRole('button', { name: 'Thử lại' })).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Tổng quan' }),
    ).toBeInTheDocument();
    expect(screen.queryByTestId('trend-point')).toBeNull();
  });
});

describe('dashboard F1 — bộ lọc', () => {
  it('DWB-04: đổi ngày rồi "Áp dụng" ⇒ gọi đúng tham số; thiếu, đảo ngược, quá 366 ngày ⇒ lỗi tại chỗ, KHÔNG gọi', async () => {
    await signIn();
    answer(SAMPLE);
    const router = renderAt(MONTH_URL);
    await ready();
    // Hàng ô ngày mở bằng nút khoảng ngày (Figma 518:2)
    fireEvent.click(screen.getByRole('button', { name: /^Khoảng ngày / }));
    const from = screen.getByLabelText('Từ ngày');
    const to = screen.getByLabelText('Đến ngày');
    const apply = screen.getByRole('button', { name: 'Áp dụng' });

    fireEvent.change(from, { target: { value: '' } });
    fireEvent.click(apply);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Chọn đủ hai ngày',
    );
    fireEvent.change(from, { target: { value: '2026-12-07' } });
    fireEvent.change(to, { target: { value: '2026-12-01' } });
    fireEvent.click(apply);
    expect(screen.getByRole('alert')).toHaveTextContent('không được trước');
    fireEvent.change(from, { target: { value: '2025-01-01' } });
    fireEvent.change(to, { target: { value: '2026-12-04' } });
    fireEvent.click(apply);
    expect(screen.getByRole('alert')).toHaveTextContent('tối đa 366 ngày');
    expect(dashboardCalls()).toHaveLength(1);

    answer(SAMPLE);
    fireEvent.change(from, { target: { value: '2026-12-01' } });
    fireEvent.change(to, { target: { value: '2026-12-07' } });
    fireEvent.click(apply);
    await waitFor(() => expect(dashboardCalls()).toHaveLength(2));
    expect(dashboardCalls()[1]).toEqual({
      tuNgay: '2026-12-01',
      denNgay: '2026-12-07',
    });
    expect(router.state.location.search).toBe(
      '?tuNgay=2026-12-01&denNgay=2026-12-07',
    );
    expect(screen.queryByRole('alert')).toBeNull();
    // Áp dụng xong: nút ghi khoảng mới, hàng ô ngày đóng lại
    expect(
      await screen.findByRole('button', {
        name: 'Khoảng ngày 01/12/2026 – 07/12/2026',
        expanded: false,
      }),
    ).toBeInTheDocument();
  });

  it('DWB-12 [đề xuất]: bộ lọc MỘT hàng như Figma 507:2 (ô chi nhánh, nút kỳ, nút khoảng ngày, "Tải lại"); nút khoảng ngày mở, đóng hàng ô ngày (518:2)', async () => {
    await signIn();
    answer(SAMPLE);
    renderAt(MONTH_URL);
    await ready();
    const rangeButton = screen.getByRole('button', { name: /^Khoảng ngày / });
    // Cùng một hàng điều khiển với ô chi nhánh, nút kỳ và "Tải lại"
    const row = screen.getByRole('group', { name: 'Chọn nhanh kỳ' })
      .parentElement as HTMLElement;
    expect(row).toContainElement(rangeButton);
    expect(row).toContainElement(
      screen.getByRole('combobox', { name: 'Chi nhánh' }),
    );
    expect(row).toContainElement(
      screen.getByRole('button', { name: 'Tải lại' }),
    );
    // Hàng ô ngày ẩn cho tới khi bấm; `aria-controls` trỏ đúng phần tử có thật
    expect(screen.queryByRole('button', { name: 'Áp dụng' })).toBeNull();
    const panel = document.getElementById(
      rangeButton.getAttribute('aria-controls') ?? '',
    ) as HTMLElement;
    expect(panel).not.toBeNull();
    expect(panel).not.toBeVisible();
    fireEvent.click(rangeButton);
    expect(rangeButton).toHaveAttribute('aria-expanded', 'true');
    expect(panel).toBeVisible();
    expect(
      within(panel).getByRole('button', { name: 'Áp dụng' }),
    ).toBeInTheDocument();
    fireEvent.click(rangeButton);
    expect(rangeButton).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('button', { name: 'Áp dụng' })).toBeNull();
    // Đang mở mà bấm nút kỳ: một lời gọi, nút ghi khoảng mới và hàng ô ngày đóng
    fireEvent.click(rangeButton);
    answer(SAMPLE);
    fireEvent.click(screen.getByRole('button', { name: '7 ngày' }));
    expect(
      await screen.findByRole('button', {
        name: 'Khoảng ngày 28/11/2026 – 04/12/2026',
        expanded: false,
      }),
    ).toBeInTheDocument();
    expect(dashboardCalls()).toHaveLength(2);
  });

  it('DWB-24: nút "7 ngày", "Hôm nay", "Tháng này" gửi đúng khoảng; chỉ khoảng DƯỚI 7 ngày mới gọi thêm 30 ngày', async () => {
    await signIn();
    answer(SAMPLE);
    renderAt(MONTH_URL);
    await ready();
    expect(dashboardCalls()).toEqual([MONTH]);
    const choose = (name: string) =>
      fireEvent.click(screen.getByRole('button', { name }));
    // Đúng 7 ngày: không gọi thêm
    choose('7 ngày');
    await waitFor(() => expect(dashboardCalls()).toHaveLength(2));
    await ready();
    expect(dashboardCalls()[1]).toEqual({
      tuNgay: '2026-11-28',
      denNgay: '2026-12-04',
    });
    // Một ngày: thêm lần gọi 30 ngày
    choose('Hôm nay');
    await waitFor(() => expect(dashboardCalls()).toHaveLength(4));
    expect(dashboardCalls().slice(2)).toEqual([TODAY, MONTH]);
    expect(
      await screen.findByRole('button', { name: 'Hôm nay', pressed: true }),
    ).toBeInTheDocument();
    // Cũng ngắn và cùng ngày cuối: 30 ngày đã có, chỉ gọi lại số của trang
    choose('Tháng này');
    await waitFor(() => expect(dashboardCalls()).toHaveLength(5));
    await ready();
    expect(dashboardCalls()[4]).toEqual({
      tuNgay: '2026-12-01',
      denNgay: '2026-12-04',
    });
  });

  it('DWB-24 (biên): khoảng 6 ngày ⇒ gọi thêm 30 ngày và gắn nhãn; khoảng 7 ngày ⇒ một lời gọi, không nhãn', async () => {
    await signIn();
    answer(SAMPLE);
    answer(WINDOW_SAMPLE);
    renderAt('/admin?tuNgay=2026-11-29&denNgay=2026-12-04');
    expect(await screen.findAllByText(/30 ngày gần nhất ·/)).toHaveLength(2);
    expect(dashboardCalls()).toEqual([
      { tuNgay: '2026-11-29', denNgay: '2026-12-04' },
      MONTH,
    ]);
    cleanup();

    await signIn();
    answer(SAMPLE);
    renderAt('/admin?tuNgay=2026-11-28&denNgay=2026-12-04');
    await ready();
    expect(dashboardCalls()).toHaveLength(1);
    expect(screen.queryByText(/30 ngày gần nhất/)).toBeNull();
  });

  it('DWB-05, GY-09: Toàn hệ thống có ô chi nhánh (KHÔNG có nhãn "Toàn hệ thống", kể cả khi đang lọc) và gửi `chiNhanhId`; Chi nhánh KHÔNG có ô và không gửi kể cả khi URL có', async () => {
    await signIn();
    api.failNext('/admin/branches', () =>
      json({
        items: [
          { chiNhanhId: '7', ten: 'Phòng khám A' },
          { chiNhanhId: '8', ten: 'Phòng khám B' },
        ],
        total: 2,
        page: 1,
        pageSize: 100,
      }),
    );
    answer(SAMPLE);
    renderAt(MONTH_URL);
    await ready();
    expect(screen.queryByText('Toàn hệ thống')).toBeNull();
    const select = await screen.findByRole('combobox', { name: 'Chi nhánh' });
    await screen.findByRole('option', { name: 'Phòng khám B' });
    answer({ ...SAMPLE, boLoc: { ...SAMPLE.boLoc, chiNhanhId: '8' } });
    fireEvent.change(select, { target: { value: '8' } });
    await waitFor(() => expect(dashboardCalls()).toHaveLength(2));
    expect(dashboardCalls()[1]).toEqual({ ...MONTH, chiNhanhId: '8' });
    await ready();
    expect(screen.queryByText('Toàn hệ thống')).toBeNull();
    expect(screen.queryByText(/^Chi nhánh: /)).toBeNull();
  });

  it('DWB-05, GY-09: Quản trị viên Chi nhánh: nhãn chi nhánh, không ô chọn, không gửi `chiNhanhId` của URL', async () => {
    await signIn(BRANCH_ADMIN);
    answer({ ...SAMPLE, choDuyet: { ...SAMPLE.choDuyet, rutTien: null } });
    renderAt('/admin?chiNhanhId=8');
    await ready();
    expect(screen.getByText('Chi nhánh: Phòng khám A')).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Chi nhánh' })).toBeNull();
    // Cả lần gọi của trang lẫn lần gọi 30 ngày đều không mang `chiNhanhId`
    expect(dashboardCalls()).toEqual([TODAY, MONTH]);
    expect(urls.some((url) => url.includes('/admin/branches'))).toBe(false);
  });

  it('DWB-08: đổi bộ lọc liên tiếp, phản hồi CŨ về sau ⇒ không đè kết quả mới', async () => {
    await signIn();
    const releaseFirst = api.hold('/admin/dashboard');
    renderAt('/admin');
    await screen.findByText('Đang tải số liệu…');
    // Lần đầu (hôm nay, bị giữ) và lần 30 ngày của biểu đồ
    await waitFor(() => expect(dashboardCalls()).toHaveLength(2));
    const completed = () => card('Đã hoàn thành');
    const counts = SAMPLE.trongKhoang;
    answer({ ...SAMPLE, trongKhoang: { ...counts, hoanThanh: 99 } });
    fireEvent.click(screen.getByRole('button', { name: '7 ngày' }));
    await waitFor(() =>
      expect(within(completed()).getByText('99')).toBeInTheDocument(),
    );
    releaseFirst(200, {
      ...SAMPLE,
      trongKhoang: { ...counts, hoanThanh: 11 },
    });
    // Chờ trong `act`: phản hồi muộn (nếu có) được xử lý trước khi khẳng định, không để lại cảnh báo ngoài `act`
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
    expect(within(completed()).getByText('99')).toBeInTheDocument();
    expect(within(completed()).queryByText('11')).toBeNull();
  });

  it('DWB-10: mở URL có tham số ⇒ khôi phục bộ lọc và gọi đúng; tham số hỏng ⇒ dùng mặc định', async () => {
    await signIn();
    answer(SAMPLE);
    renderAt('/admin?tuNgay=2026-12-01&denNgay=2026-12-07&chiNhanhId=7');
    await ready();
    expect(dashboardCalls()).toEqual([
      { tuNgay: '2026-12-01', denNgay: '2026-12-07', chiNhanhId: '7' },
    ]);
    expect(
      screen.getByRole('button', {
        name: 'Khoảng ngày 01/12/2026 – 07/12/2026',
      }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Từ ngày')).toHaveValue('01/12/2026');
    expect(screen.getByLabelText('Đến ngày')).toHaveValue('07/12/2026');
  });

  it('DWB-10: tham số hỏng (một ngày, ngày sai, id sai dạng) ⇒ gọi với mặc định', async () => {
    await signIn();
    answer(SAMPLE);
    renderAt('/admin?tuNgay=2026-02-30&chiNhanhId=abc');
    await ready();
    expect(dashboardCalls()).toEqual([TODAY, MONTH]);
  });
});

describe('dashboard 16/12/2026 — hai biểu đồ khi khoảng chọn dưới 7 ngày', () => {
  const CHARTS = ['Tiền khám đã thu', 'Tỷ lệ sử dụng khung giờ'];

  it('DWB-25: khoảng ngắn đã qua ⇒ gọi thêm 30 ngày kết thúc ở ngày cuối, cùng chi nhánh; biểu đồ ghi rõ đến ngày nào; thẻ vẫn theo khoảng chọn', async () => {
    await signIn();
    answer(SAMPLE);
    answer(WINDOW_SAMPLE);
    renderAt('/admin?tuNgay=2026-11-01&denNgay=2026-11-03&chiNhanhId=7');
    expect(
      await screen.findAllByText(/30 ngày gần nhất tính đến 03\/11\/2026 ·/),
    ).toHaveLength(2);
    expect(dashboardCalls()).toEqual([
      { tuNgay: '2026-11-01', denNgay: '2026-11-03', chiNhanhId: '7' },
      { tuNgay: '2026-10-05', denNgay: '2026-11-03', chiNhanhId: '7' },
    ]);
    // Biểu đồ xu hướng vẽ hai điểm của lần gọi phụ (`SAMPLE` không có điểm nào); thẻ giữ số của khoảng chọn (8, không phải 99)
    expect(screen.getAllByTestId('trend-point')).toHaveLength(2);
    for (const name of CHARTS)
      expect(
        within(region(name)).getByText(/30 ngày gần nhất/),
      ).toBeInTheDocument();
    expect(within(card('Đã hoàn thành')).getByText('8')).toBeInTheDocument();
  });

  it('DWB-26: lần gọi 30 ngày lỗi ⇒ phần còn lại nguyên vẹn, biểu đồ vẽ theo khoảng chọn kèm câu báo; "Thử lại" chỉ gọi lại lần đó; "Tải lại" gọi cả hai', async () => {
    await signIn();
    answer(SAMPLE);
    answer({ maLoi: 'LOI_HE_THONG', thongBao: 'Lỗi' }, 500);
    renderAt('/admin');
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(CHART_WINDOW_FAILED_TEXT);
    expect(within(card('Đã hủy')).getByText('5')).toBeInTheDocument();
    for (const name of CHARTS)
      expect(within(region(name)).queryByText(/30 ngày gần nhất/)).toBeNull();

    answer(WINDOW_SAMPLE);
    fireEvent.click(within(alert).getByRole('button', { name: 'Thử lại' }));
    expect(await screen.findAllByText(/30 ngày gần nhất ·/)).toHaveLength(2);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(dashboardCalls()).toEqual([TODAY, MONTH, MONTH]);

    answer(SAMPLE);
    answer(WINDOW_SAMPLE);
    fireEvent.click(screen.getByRole('button', { name: 'Tải lại' }));
    await waitFor(() => expect(dashboardCalls()).toHaveLength(5));
    expect(dashboardCalls().slice(3)).toEqual([TODAY, MONTH]);
    await ready();
  });

  it('DWB-27: đang chờ 30 ngày ⇒ chưa vẽ hai biểu đồ, phần còn lại đã hiện; đổi sang khoảng dài rồi phản hồi muộn mới về ⇒ không đè', async () => {
    await signIn();
    answer(SAMPLE);
    const release = api.hold('/admin/dashboard');
    renderAt('/admin');
    await ready();
    for (const name of CHARTS)
      expect(screen.queryByRole('region', { name })).toBeNull();
    expect(screen.getByText('Đang tải số liệu…')).toBeInTheDocument();
    expect(region('Tình trạng lịch hẹn')).toBeInTheDocument();
    expect(region('Việc cần xử lý')).toBeInTheDocument();

    answer(SAMPLE);
    fireEvent.click(screen.getByRole('button', { name: '30 ngày' }));
    await ready();
    release(200, WINDOW_SAMPLE);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByText(/30 ngày gần nhất/)).toBeNull();
    expect(screen.queryByTestId('trend-point')).toBeNull();
    expect(screen.queryByText('Đang tải số liệu…')).toBeNull();
  });
});

describe('dashboard F1 — số liệu, việc cần xử lý, lỗi', () => {
  it('DWB-06, DWB-22: số đi từ phản hồi tới thẻ: bốn thẻ lịch, tỷ lệ kèm tử và mẫu, tiền lớn định dạng VND, khoản hoàn đang lỗi vẫn hiện', async () => {
    await signIn();
    answer(SAMPLE);
    renderAt(MONTH_URL);
    await ready();
    const expectCard = (name: string, texts: string[]) => {
      for (const text of texts)
        expect(within(card(name)).getByText(text)).toBeInTheDocument();
    };
    expectCard('Lịch hẹn trong kỳ', ['22', 'Chờ tiếp đón 4 · Đã tiếp đón 3']);
    expectCard('Đã hoàn thành', ['8', 'trên 22 lịch']);
    expectCard('Đã hủy', ['5', 'lịch có ngày khám trong khoảng chọn']);
    expectCard('Vắng mặt', ['2', 'Tỷ lệ 15,4% (2/13 lịch đã có kết quả)']);
    expectCard('Tổng tiền đã thu trong kỳ', [
      '30.000.709.999,97đ',
      'Trong đó cọc qua ví 710.000đ · chưa trừ hoàn',
    ]);
    expectCard('Thu tại quầy', [
      '80.000đ',
      '1 lượt lễ tân thu (đã nằm trong tổng)',
    ]);
    expectCard('Đã hoàn vào ví', [
      '230.000đ',
      '3 khoản hoàn',
      '1 khoản hoàn đang lỗi, chưa vào ví',
    ]);
  });

  it('DWB-23: "Tình trạng lịch hẹn" năm nhóm ghi SỐ CA, cộng đúng bằng thẻ "Lịch hẹn"; không có chữ "Chờ khám"', async () => {
    await signIn();
    answer(SAMPLE);
    renderAt(MONTH_URL);
    await ready();
    const status = region('Tình trạng lịch hẹn');
    expect(
      within(status)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual([
      '8Hoàn thành',
      '3Đã tiếp đón',
      '4Chờ tiếp đón',
      '5Đã hủy',
      '2Vắng mặt (no-show)tỷ lệ 15,4%',
    ]);
    // 8 + 3 + 4 + 5 + 2
    expect(within(status).getByText('22')).toBeInTheDocument();
    expect(
      within(card('Lịch hẹn trong kỳ')).getByText('22'),
    ).toBeInTheDocument();
    // Vòng nền và đủ năm cung
    expect(status.querySelectorAll('circle')).toHaveLength(6);
    expect(screen.queryByText(/Chờ khám/)).toBeNull();
  });

  it('DWB-06 (T5): phần trăm là ĐÚNG số máy chủ trả, web không tự tính lại từ tử và mẫu', async () => {
    await signIn();
    // Giá trị CỐ Ý khác tử/mẫu (2/13 = 15,4) để bắt việc web tự chia lại
    answer({ ...SAMPLE, vangMat: { tuSo: 2, mauSo: 13, phanTram: 40.1 } });
    renderAt(MONTH_URL);
    await ready();
    expect(
      screen.getByText('Tỷ lệ 40,1% (2/13 lịch đã có kết quả)'),
    ).toBeInTheDocument();
    expect(screen.getByText('tỷ lệ 40,1%')).toBeInTheDocument();
    expect(screen.queryByText(/15,4%/)).toBeNull();
  });

  it('DWB-13, DWB-22: đúng bảy thẻ số (16/12/2026): bốn thẻ lịch rồi ba thẻ tiền; không còn thẻ tỷ lệ sử dụng khung giờ và thẻ cọc riêng', async () => {
    await signIn();
    answer(SAMPLE);
    renderAt(MONTH_URL);
    await ready();
    expect(
      screen
        .getAllByRole('heading', { level: 3 })
        .map((heading) => heading.textContent),
    ).toEqual([
      'Lịch hẹn trong kỳ',
      'Đã hoàn thành',
      'Đã hủy',
      'Vắng mặt',
      'Tổng tiền đã thu trong kỳ',
      'Thu tại quầy',
      'Đã hoàn vào ví',
    ]);
    // Khối thẻ vẫn có tiêu đề cho trình đọc màn hình (PLAN 5.11); khối "Hôm nay" đã bỏ
    const period = screen.getByRole('region', { name: 'Trong khoảng đã chọn' });
    expect(within(period).getAllByRole('listitem')).toHaveLength(7);
    expect(screen.queryByRole('region', { name: 'Hôm nay' })).toBeNull();
    expect(screen.queryByText('Lịch khám hôm nay')).toBeNull();
  });

  it('DWB-18 [đề xuất]: "Dịch vụ được sử dụng nhiều" hai nút; "Tỷ lệ sử dụng khung giờ" theo ngày cả bề ngang', async () => {
    await signIn();
    answer(SAMPLE);
    renderAt(MONTH_URL);
    await ready();

    // Dịch vụ: mặc định theo lượt khám, thứ tự máy chủ trả; nút "Theo tiền thu" đổi sang tiền
    const services = screen.getByRole('region', {
      name: 'Dịch vụ được sử dụng nhiều',
    });
    const rows = () =>
      within(services)
        .getAllByTestId('service-row')
        .map((row) => row.textContent);
    expect(rows()).toEqual(['Khám nội tổng quát: 2 lượt', 'Khám nhi: 1 lượt']);
    const bars = () =>
      within(services)
        .getAllByTestId('service-bar')
        .map((bar) => bar.style.width);
    expect(bars()).toEqual(['100%', '50%']);
    const byFees = within(services).getByRole('button', {
      name: 'Theo tiền thu',
    });
    expect(byFees).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(byFees);
    expect(byFees).toHaveAttribute('aria-pressed', 'true');
    expect(rows()).toEqual([
      'Khám nội tổng quát: 700.000đ',
      'Khám nhi: 90.000đ',
    ]);

    // "Tình trạng lịch hẹn" và "Dịch vụ được sử dụng nhiều" cùng một hàng; khung giờ theo ngày là khối cuối, ngoài hai lưới trên
    const visits = region('Tình trạng lịch hẹn');
    expect(visits.parentElement).toBe(services.parentElement);
    const slots = screen.getByRole('region', {
      name: 'Tỷ lệ sử dụng khung giờ',
    });
    expect(slots.parentElement).not.toBe(services.parentElement);
    expect(
      services.compareDocumentPosition(slots) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    // Điểm có ca có cột; 03/12 mẫu 0 không có cột và bảng ghi "Chưa có ca"
    expect(within(slots).getAllByTestId('slot-bar')).toHaveLength(2);
    expect(within(slots).getByRole('img')).toHaveAccessibleName(
      'Tỷ lệ sử dụng khung giờ theo ngày: 2 ngày có ca; cao nhất 75,0%, 04/12/2026.',
    );
    // Như Make: không có nút "Xem bảng số"; bảng số chỉ cho trình đọc màn hình
    expect(
      within(slots).queryByRole('button', { name: 'Xem bảng số' }),
    ).toBeNull();
    expect(within(slots).getByRole('table').parentElement).toHaveClass(
      'sr-only',
    );
    expect(
      within(within(slots).getByRole('table'))
        .getAllByRole('row')
        .slice(1)
        .map((row) => row.textContent),
    ).toEqual([
      '02/12/20264/850,0%',
      '03/12/20260/0Chưa có ca',
      '04/12/20263/475,0%',
    ]);
  });

  it('DWB-19 [đề xuất]: không có dữ liệu ⇒ khối dịch vụ (cả hai nút) và khối khung giờ có câu rỗng riêng, không vẽ thanh hay cột', async () => {
    await signIn();
    answer(EMPTY_ADMIN_DASHBOARD);
    renderAt('/admin');
    const services = await screen.findByRole('region', {
      name: 'Dịch vụ được sử dụng nhiều',
    });
    expect(
      within(services).getByText(SERVICES_EMPTY_VISITS),
    ).toBeInTheDocument();
    fireEvent.click(
      within(services).getByRole('button', { name: 'Theo tiền thu' }),
    );
    expect(within(services).getByText(SERVICES_EMPTY_FEES)).toBeInTheDocument();
    expect(within(services).queryByTestId('service-row')).toBeNull();
    const slots = screen.getByRole('region', {
      name: 'Tỷ lệ sử dụng khung giờ',
    });
    expect(within(slots).getByText(SLOT_USAGE_EMPTY_TEXT)).toBeInTheDocument();
    expect(within(slots).queryByTestId('slot-bar')).toBeNull();
  });

  it('DWB-19 [đề xuất]: phản hồi thiếu mảng của khối mới (`dichVuNhieu`, `khungGioTheoNgay`) ⇒ khối lỗi của trang, không vỡ', async () => {
    for (const broken of [
      { ...SAMPLE, dichVuNhieu: { theoLuotKham: [] } },
      { ...SAMPLE, khungGioTheoNgay: { donVi: 'Ngay' } },
      { ...SAMPLE, tienKham: undefined },
    ]) {
      await signIn();
      answer(broken);
      renderAt('/admin');
      await findPageError(new UnexpectedResponseError(200));
      expect(
        screen.getByRole('button', { name: 'Thử lại' }),
      ).toBeInTheDocument();
      cleanup();
    }
  });

  it('DWB-07: đủ bốn dòng việc cần xử lý, liên kết đúng đích; số 0 vẫn hiện', async () => {
    await signIn();
    answer({ ...SAMPLE, choDuyet: { ...SAMPLE.choDuyet, nghiPhep: 0 } });
    renderAt('/admin');
    await ready();
    const link = (name: RegExp) => screen.getByRole('link', { name });
    expect(link(/^Mở Nghỉ phép bác sĩ: 0/)).toHaveAttribute(
      'href',
      '/admin/duyet-yeu-cau/nghi-phep',
    );
    expect(link(/^Mở Đổi lịch hẹn: 3/)).toHaveAttribute(
      'href',
      '/admin/duyet-yeu-cau/doi-lich',
    );
    expect(link(/^Mở Thay đổi chi nhánh: 1/)).toHaveAttribute(
      'href',
      '/admin/thong-tin-phong-kham?tab=chi-nhanh',
    );
    expect(link(/^Mở Yêu cầu rút tiền: 2/)).toHaveAttribute(
      'href',
      '/admin/yeu-cau-rut-tien',
    );
    expect(link(/^Xem tất cả/)).toHaveAttribute('href', '/admin/duyet-yeu-cau');
    // Thứ tự như Make: rút tiền đứng thứ ba, "Thay đổi chi nhánh" ở chỗ dòng "Danh sách chờ" của Figma
    const pending = screen.getByRole('region', { name: 'Việc cần xử lý' });
    expect(
      within(pending)
        .getAllByRole('link', { name: /^Mở / })
        .map((item) => item.getAttribute('href')),
    ).toEqual([
      '/admin/duyet-yeu-cau/nghi-phep',
      '/admin/duyet-yeu-cau/doi-lich',
      '/admin/yeu-cau-rut-tien',
      '/admin/thong-tin-phong-kham?tab=chi-nhanh',
    ]);
  });

  it('DWB-07: Quản trị viên Chi nhánh (rutTien null) ⇒ KHÔNG có dòng rút tiền; thay đổi chi nhánh ghi "Chờ Quản trị viên Toàn hệ thống duyệt"', async () => {
    await signIn(BRANCH_ADMIN);
    answer({ ...SAMPLE, choDuyet: { ...SAMPLE.choDuyet, rutTien: null } });
    renderAt('/admin');
    await ready();
    expect(screen.queryByRole('link', { name: /Yêu cầu rút tiền/ })).toBeNull();
    expect(
      screen.getByText('Chờ Quản trị viên Toàn hệ thống duyệt'),
    ).toBeInTheDocument();
  });

  it('DWB-09: 404 chi nhánh ⇒ thông báo và "Xem phạm vi của tôi" bỏ bộ lọc chi nhánh; 403 ⇒ trang không đủ quyền', async () => {
    await signIn();
    answer({ maLoi: 'KHONG_TIM_THAY', thongBao: 'x' }, 404);
    const router = renderAt(`${MONTH_URL}&chiNhanhId=999`);
    expect(await screen.findByText(BRANCH_NOT_FOUND_TEXT)).toBeInTheDocument();
    answer(SAMPLE);
    fireEvent.click(
      screen.getByRole('button', { name: 'Xem phạm vi của tôi' }),
    );
    expect(await ready()).toBeInTheDocument();
    expect(router.state.location.search).toBe(
      '?tuNgay=2026-11-05&denNgay=2026-12-04',
    );
    expect(dashboardCalls()).toEqual([{ ...MONTH, chiNhanhId: '999' }, MONTH]);
  });

  it('DWB-09: 403 ⇒ trang "Không đủ quyền truy cập" của khu Admin', async () => {
    await signIn();
    answer({ maLoi: 'KHONG_DU_QUYEN', thongBao: 'x' }, 403);
    renderAt('/admin');
    expect(
      await screen.findByText('Không đủ quyền truy cập'),
    ).toBeInTheDocument();
  });

  it('DWB-11: bấm "Thay đổi chi nhánh" ⇒ trang Thông tin phòng khám mở tab Chi nhánh; mở không tham số vẫn ở tab chung', async () => {
    await signIn();
    answer(SAMPLE);
    // Tab Chi nhánh mở ngay nên tải danh sách chi nhánh và yêu cầu thay đổi: trả trang rỗng đúng hình dạng
    // `/admin/branches` hai lần: ô lọc chi nhánh của trang Tổng quan dùng lần đầu, tab Chi nhánh dùng lần sau
    const emptyPage = { items: [], total: 0, page: 1, pageSize: 20 };
    for (const path of [
      '/admin/branches',
      '/admin/branches',
      '/admin/branch-change-requests',
    ])
      api.failNext(path, () => json(emptyPage));
    const router = renderAt(MONTH_URL);
    await ready();
    fireEvent.click(
      screen.getByRole('link', { name: /^Mở Thay đổi chi nhánh/ }),
    );
    expect(
      await screen.findByRole('tab', { name: /Chi nhánh/, selected: true }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/admin/thong-tin-phong-kham');
    expect(router.state.location.search).toBe('?tab=chi-nhanh');
    // MỞ MỚI trang không tham số (tham số chỉ là giá trị khởi tạo nên phải dựng lại trang, không điều hướng trong cùng trang)
    cleanup();
    for (const path of ['/admin/branches', '/admin/branch-change-requests'])
      api.failNext(path, () => json(emptyPage));
    renderAt('/admin/thong-tin-phong-kham');
    expect(
      await screen.findByRole('tab', {
        name: /Thông tin chung/,
        selected: true,
      }),
    ).toBeInTheDocument();
  });
});

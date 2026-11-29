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
} from '../../../shared/routes/booking-paths';
import { createFakeAuthApi } from '../../../test/fake-auth-api';
import { resetAuthForTest, restoreSession } from '../../auth/auth-session';
import type { VaiTro } from '../../auth';
import type { ReceptionDashboard } from '../api/reception-overview-api';
import { RECEPTION_EMPTY_TEXT, RECEPTION_NOTE_TEXT } from './overview-page';

// dashboard F3 — trang Tổng quan Lễ tân qua ROUTER THẬT (khung Lễ tân, `RequireAuth`, `lazy`) với API giả: DLW-01…DLW-04, DNV-01, DNV-04, DNV-06…DNV-08
// (PLAN dashboard 7.8, 7.10, mức GỌN). `/reception/dashboard` trả qua `failNext` (mặc định của bộ giả là "hôm nay chưa có lịch"). Dữ liệu giả.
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

/** Các lần gọi `/reception/dashboard` (cả phần query, để kiểm web không gửi tham số nào). */
const dashboardCalls = () =>
  urls.filter((url) => url.split('?')[0]?.endsWith('/reception/dashboard'));

const answer = (body: unknown, status = 200) =>
  api.failNext('/reception/dashboard', () => json(body, status));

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
  'Đã tiếp đón',
  'Hoàn thành',
  'Vắng mặt',
];

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('dashboard F3 — trang mở đầu và điều hướng', () => {
  it('DLW-01, DNV-01: Lễ tân vào /le-tan ⇒ ở lại (không replace), "Tổng quan" sáng, menu chín mục, MỘT lời gọi không tham số', async () => {
    await signIn();
    answer(SAMPLE);
    const router = renderAt('/le-tan');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Tổng quan' }),
    ).toBeInTheDocument();
    expect(await screen.findByText('Chờ tiếp đón')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/le-tan');
    expect(router.state.historyAction).toBe('POP');
    const nav = await menu();
    expect(
      within(nav).getByRole('link', { name: 'Tổng quan' }),
    ).toHaveAttribute('aria-current', 'page');
    expect(within(nav).getAllByRole('listitem')).toHaveLength(9);
    // Không chuyển tới Tra cứu bệnh nhân; web không gửi chi nhánh hay ngày (T14, W5)
    expect(
      within(nav).getByRole('link', { name: 'Tra cứu bệnh nhân' }),
    ).not.toHaveAttribute('aria-current');
    expect(dashboardCalls()).toHaveLength(1);
    expect(dashboardCalls()[0]).not.toContain('?');
    // Ngày và tên chi nhánh lấy từ máy chủ
    expect(
      screen.getByText('Hôm nay, Thứ 6, 04/12/2026 · Chi nhánh Trung tâm'),
    ).toBeInTheDocument();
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
    await screen.findByRole('heading', { level: 1, name: 'Tổng quan' });
    expect(router.state.location.pathname).toBe('/le-tan');
  });

  it.each(['BacSi', 'BenhNhan', 'QuanTriVien'] as const)(
    'DNV-06: %s mở /le-tan ⇒ cổng chặn như cũ, không dựng trang Tổng quan Lễ tân, KHÔNG gọi /reception/dashboard',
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
    },
  );
});

describe('dashboard F3 — số liệu và liên kết', () => {
  it('DLW-02 (W1): năm thẻ hiện ĐÚNG số máy chủ trả, kể cả tổng (web không tự cộng lại); ghi chú MH8; dòng đổi lịch; hai liên kết đúng đích', async () => {
    await signIn();
    // Tổng cố ý khác tổng bốn số: web phải hiện 9 của máy chủ, không phải 4
    answer({ ...SAMPLE, lichKham: 9, choTiepDon: 2, vangMat: 1 });
    renderAt('/le-tan');
    await screen.findByText('Chờ tiếp đón');
    expect(CARD_LABELS.map(cardValue)).toEqual(['9', '2', '1', '1', '1']);
    expect(screen.getByText(RECEPTION_NOTE_TEXT)).toBeInTheDocument();
    expect(screen.getByText(/Yêu cầu đổi lịch đang chờ:/).textContent).toBe(
      'Yêu cầu đổi lịch đang chờ: 2',
    );
    const main = screen.getByRole('main');
    expect(
      within(main).getByRole('link', { name: 'Xem yêu cầu' }),
    ).toHaveAttribute('href', RECEPTION_RESCHEDULE_REQUESTS_PATH);
    expect(
      within(main).getByRole('link', { name: 'Quản lý lịch hẹn' }),
    ).toHaveAttribute('href', RECEPTION_APPOINTMENTS_PATH);
    expect(screen.queryByText(RECEPTION_EMPTY_TEXT)).toBeNull();
  });

  it('DNV-08: khoá đường dẫn hai liên kết (hằng của `shared/routes` viết bằng chữ)', () => {
    expect(RECEPTION_APPOINTMENTS_PATH).toBe('/le-tan/quan-ly-lich-hen');
    expect(RECEPTION_RESCHEDULE_REQUESTS_PATH).toBe('/le-tan/yeu-cau-doi-lich');
  });

  it('DLW-03: toàn 0 ⇒ năm thẻ "0", câu "Hôm nay chưa có lịch khám…", dòng đổi lịch vẫn hiện "0"', async () => {
    await signIn();
    answer(ZERO);
    renderAt('/le-tan');
    expect(await screen.findByText(RECEPTION_EMPTY_TEXT)).toBeInTheDocument();
    expect(CARD_LABELS.map(cardValue)).toEqual(['0', '0', '0', '0', '0']);
    expect(screen.getByText(/Yêu cầu đổi lịch đang chờ:/).textContent).toBe(
      'Yêu cầu đổi lịch đang chờ: 0',
    );
  });
});

describe('dashboard F3 — tải, lỗi, hình dạng phản hồi', () => {
  it('DLW-03: đang tải ⇒ câu chờ; 500 ⇒ khối lỗi, tiêu đề và "Tải lại" vẫn còn, KHÔNG số nào; "Thử lại" gọi lại; mất mạng ở "Tải lại" ⇒ câu mất mạng', async () => {
    await signIn();
    const release = api.hold('/reception/dashboard');
    renderAt('/le-tan');
    expect(await screen.findByText('Đang tải số liệu…')).toBeInTheDocument();
    await waitFor(() => expect(dashboardCalls()).toHaveLength(1));
    release(500, { maLoi: 'LOI_HE_THONG', thongBao: 'Lỗi' });
    const alert = await screen.findByRole('alert');
    expect(
      screen.getByRole('heading', { level: 1, name: 'Tổng quan' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tải lại' })).toBeInTheDocument();
    expect(screen.queryByText('Chờ tiếp đón')).toBeNull();
    answer(SAMPLE);
    fireEvent.click(within(alert).getByRole('button', { name: 'Thử lại' }));
    expect(await screen.findByText('Chờ tiếp đón')).toBeInTheDocument();
    expect(dashboardCalls()).toHaveLength(2);
    api.failNext('/reception/dashboard', () =>
      Promise.reject(new TypeError('Failed to fetch')),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Tải lại' }));
    expect(await screen.findByText(NETWORK_ERROR_MESSAGE)).toBeInTheDocument();
  });

  it('DLW-03 (5.20): 403 KHONG_DU_QUYEN (không còn chi nhánh hiệu lực) ⇒ lỗi cục bộ, khung còn, KHÔNG lộ số', async () => {
    await signIn();
    answer({ maLoi: 'KHONG_DU_QUYEN', thongBao: 'Không đủ quyền.' }, 403);
    renderAt('/le-tan');
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(await menu()).toBeInTheDocument();
    expect(screen.queryByText('Chờ tiếp đón')).toBeNull();
    expect(screen.queryByText(/Hôm nay,/)).toBeNull();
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
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.queryByText('Chờ tiếp đón')).toBeNull();
  });

  it('DLW-03 (T15): khoá thừa không làm vỡ trang', async () => {
    await signIn();
    answer({ ...SAMPLE, khoaMoi: 5, chiNhanh: { ...SAMPLE.chiNhanh, x: 1 } });
    renderAt('/le-tan');
    expect(await screen.findByText('Chờ tiếp đón')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('DLW-03 (W6): bấm "Tải lại" khi lần trước còn bay, phản hồi CŨ về sau ⇒ không đè số mới', async () => {
    await signIn();
    answer(SAMPLE);
    renderAt('/le-tan');
    await screen.findByText('Chờ tiếp đón');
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
  it('DLW-04: một h1; khối số có tiêu đề; thẻ là danh sách; mọi liên kết và nút của trang nhận focus bằng bàn phím; lưới một cột ở màn hẹp', async () => {
    await signIn();
    answer(SAMPLE);
    renderAt('/le-tan');
    await screen.findByText('Chờ tiếp đón');
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    const region = screen.getByRole('region', { name: 'Lịch khám hôm nay' });
    const list = within(region).getByRole('list');
    expect(within(list).getAllByRole('listitem')).toHaveLength(5);
    // Lưới mặc định (dưới 640 px) là một cột: chỉ chia cột từ `sm:` trở lên (đo thật 375 px ở X3, DKT)
    expect(list.className).toMatch(/^grid /);
    expect(list.className).not.toMatch(/(^|\s)grid-cols-/);
    for (const name of ['Xem yêu cầu', 'Quản lý lịch hẹn']) {
      const link = within(screen.getByRole('main')).getByRole('link', { name });
      link.focus();
      expect(link).toHaveFocus();
    }
    const reload = screen.getByRole('button', { name: 'Tải lại' });
    reload.focus();
    expect(reload).toHaveFocus();
  });
});

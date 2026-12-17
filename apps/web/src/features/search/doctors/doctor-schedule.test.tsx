import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { createMemoryRouter, MemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createAppRoutes } from '../../../router/routes';
import { resetSelectedBranchForTest } from '../../../shared/branch-selection';
import {
  createFakeAuthApi,
  createFakeLocks,
} from '../../../test/fake-auth-api';
import { resetAuthForTest } from '../../auth/auth-session';
import { setAuthState } from '../../auth/auth-store';
import { LOGIN_PATH } from '../../auth/roles';
import type { DoctorDetail } from '../api/search-types';
import type { SlotStatus } from '../api/slot-types';
import { DoctorSlotGrid } from '../slots/doctor-slot-grid';
import {
  LISTING_SLOT_NOTE,
  NO_SCHEDULE_TITLE,
  SLOTS_LOAD_ERROR,
  SLOTS_RETRY,
  SLOT_LEGEND_LABEL,
} from '../slots/slot-text';
import { day, rawResponse, slot } from '../slots/testing/slot-fixtures';
import { DOCTOR_NOT_FOUND_MESSAGE } from './doctor-detail-page';
import { NO_DESCRIPTION_MESSAGE } from './doctor-detail-panels';

// search BS-01: tab "Lịch khám" của chi tiết bác sĩ (Đại chốt 03/12 và 04/12/2026). Mã UIS-24 đến UIS-30 là [đề xuất].
// Đồng hồ giả CHỈ `Date`: 01:30 ngày 17/11 theo giờ Việt Nam, theo UTC vẫn là ngày 16 (bắt lỗi lấy ngày theo múi giờ máy).
const NOW = '2026-11-16T18:30:00Z';
const TODAY = '2026-11-17';
const TOMORROW = '2026-11-18';
const TODAY_TILE = 'Hôm nay, Thứ Ba 17/11';
const TOMORROW_TILE = 'Thứ Tư 18/11';
const NEXT = 'Tiếp tục đặt lịch';
const BANNER = /Bạn có thể xem dịch vụ và lịch trống trước/;

const DETAIL: DoctorDetail = {
  bacSiId: '100',
  hoTen: 'Nguyễn Minh Anh',
  chucDanh: 'ThS_BS',
  soNamKinhNghiem: 8,
  moTaChuyenMon: 'Chuyên sâu điều trị tăng huyết áp.',
  chuyenKhoa: { chuyenKhoaId: '10', ten: 'Tim mạch' },
  chiNhanh: {
    chiNhanhId: '1',
    ten: 'Chi nhánh Sài Gòn',
    diaChi: '1 Đường Mẫu',
    lichHoatDong: [],
  },
  dichVu: { dichVuKhamId: '20', ten: 'Tim mạch', thoiLuong: 30 },
  gia: {
    giaMacDinh: '300000.00',
    phuPhi: '0.00',
    giaKham: '300000.00',
    mucDatCoc: '100000.00',
  },
  danhGia: { diemTrungBinh: null, soDanhGia: 0 },
  anhDaiDien: null,
};

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

// Hôm nay: ô 901 (08:00) và 903 (13:30) còn trống; ngày khác dùng id 911, 913. `first` là trạng thái của ô 08:00
function slotsResponse(url: URL, first: SlotStatus = 'ConTrong'): Response {
  const ngay = url.searchParams.get('ngay') ?? '';
  const p = ngay === TODAY ? '90' : '91';
  return json(
    200,
    rawResponse(ngay, [
      day('100', [
        slot(`${p}1`, '08:00', first, 'CaSang', ngay),
        slot(`${p}2`, '08:30', 'DaDat', 'CaSang', ngay),
        slot(`${p}4`, '09:00', 'DangGiuCho', 'CaSang', ngay),
        slot(`${p}5`, '09:30', 'HetHan', 'CaSang', ngay),
        slot(`${p}3`, '13:30', 'ConTrong', 'CaChieu', ngay),
      ]),
    ]),
  );
}

let api: ReturnType<typeof createFakeAuthApi>;
let slotCalls: URL[];
let slotsHandler: (url: URL) => Response;
let doctorMissing: boolean;
let doctorDetail: DoctorDetail;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(NOW));
  resetAuthForTest();
  resetSelectedBranchForTest();
  window.localStorage.clear();
  window.localStorage.setItem(
    'clinix.chiNhanhDangChon',
    JSON.stringify({ chiNhanhId: '1', nguon: 'NguoiDung' }),
  );
  api = createFakeAuthApi();
  slotCalls = [];
  slotsHandler = (url) => slotsResponse(url);
  doctorMissing = false;
  doctorDetail = DETAIL;
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(String(input), 'http://localhost');
      const path = url.pathname;
      // Cổng điều kiện của Bước 4 để treo: API giả không giữ phiên đặt tay, trả 401 sẽ đẩy tiếp sang trang đăng nhập
      if (path.endsWith('/booking/eligibility'))
        return new Promise<Response>(() => {});
      if (!path.includes('/public/')) return api.fetch(input, init);
      if (path.endsWith('/public/doctor-slots')) {
        slotCalls.push(url);
        return slotsHandler(url);
      }
      if (path.endsWith('/public/clinic-info'))
        return json(200, {
          tenThuongHieu: 'CLINIX',
          diaChiTruSo: null,
          duongDayNong: null,
          email: null,
        });
      if (path.endsWith('/public/branches'))
        return json(200, { items: [], total: 0, page: 1, pageSize: 100 });
      if (/\/public\/doctors\/[^/]+$/.test(path) && !doctorMissing)
        return json(200, doctorDetail);
      return json(404, { maLoi: 'KHONG_TIM_THAY', thongBao: 'x' });
    }),
  );
  Object.defineProperty(navigator, 'locks', {
    configurable: true,
    value: createFakeLocks(),
  });
  setAuthState({ status: 'unauthenticated' });
});

afterEach(() => {
  vi.useRealTimers();
  resetAuthForTest();
  resetSelectedBranchForTest();
  window.localStorage.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const signInAsPatient = () =>
  setAuthState({
    status: 'authenticated',
    user: {
      vaiTro: 'BenhNhan',
      hoTen: 'Lê Thị B',
      taiKhoanId: '101',
      daXacMinhEmail: true,
    },
  });

function openPage() {
  const router = createMemoryRouter(createAppRoutes(), {
    initialEntries: ['/bac-si/100'],
  });
  render(<RouterProvider router={router} />);
  return router;
}

// Truy vấn theo vai trò trên cả khung công khai rất chậm: thu vào trong tab
const panel = () => screen.getByRole('tabpanel');
const inPanel = () => within(panel());
const loadedPanel = async () => within(await screen.findByRole('tabpanel'));
const cell = async (name: string) =>
  (await loadedPanel()).findByRole('button', { name });
const strip = async () =>
  (await loadedPanel()).findByRole('group', { name: 'Ngày khám' });
const pickDay = async (name: string) =>
  fireEvent.click(within(await strip()).getByRole('button', { name }));
const openTab = (name: string) =>
  fireEvent.click(
    within(screen.getByRole('tablist')).getByRole('tab', { name }),
  );
const nextLink = () => inPanel().queryByRole('link', { name: NEXT });
const chosenText = () => inPanel().getByRole('status').textContent;
const askedDays = () => slotCalls.map((url) => url.searchParams.get('ngay'));
const shiftList = (name: string, root: HTMLElement = panel()) =>
  within(within(root).getByRole('region', { name })).getByRole('list');

describe('tab "Lịch khám" của chi tiết bác sĩ (BS-01)', () => {
  it('UIS-24 mở trang: MỘT lời gọi khung giờ cho đúng bác sĩ và hôm nay theo giờ Việt Nam; dải 7 ngày, số ô trống, hai buổi, chú giải, câu chưa giữ chỗ', async () => {
    openPage();
    await cell('08:00, còn trống');
    expect(slotCalls).toHaveLength(1);
    expect(slotCalls[0].searchParams.get('bacSiIds')).toBe('100');
    expect(askedDays()).toEqual([TODAY]);
    const days = within(await strip()).getAllByRole('button');
    expect(days).toHaveLength(7);
    expect(days[0]).toHaveAccessibleName(TODAY_TILE);
    expect(days[0]).toHaveAttribute('aria-pressed', 'true');
    const tab = within(panel());
    expect(
      tab.getByRole('heading', { name: 'Chọn ngày khám' }),
    ).toBeInTheDocument();
    expect(panel()).toHaveTextContent('2 khung giờ còn trống');
    expect(tab.getByRole('region', { name: 'Buổi sáng' })).toBeInTheDocument();
    expect(tab.getByRole('region', { name: 'Buổi chiều' })).toBeInTheDocument();
    expect(
      tab.getByRole('list', { name: SLOT_LEGEND_LABEL }),
    ).toBeInTheDocument();
    expect(tab.getByText(LISTING_SLOT_NOTE)).toBeInTheDocument();
    expect(
      screen.queryByText('Lịch khám sẽ hiển thị ở bước đặt lịch'),
    ).not.toBeInTheDocument();
    expect(nextLink()).toBeNull();
  });

  it('UIS-24 ca âm: bác sĩ không tồn tại thì KHÔNG gọi khung giờ', async () => {
    doctorMissing = true;
    openPage();
    expect(
      await screen.findByText(DOCTOR_NOT_FOUND_MESSAGE),
    ).toBeInTheDocument();
    expect(slotCalls).toEqual([]);
  });

  it('UIS-25 bấm ô trống chỉ CHỌN: không đổi trang, tiêu điểm ở lại ô; thanh báo ngày giờ và có "Tiếp tục đặt lịch"; chọn ô khác thì ô cũ nhả', async () => {
    const router = openPage();
    const first = await cell('08:00, còn trống');
    expect(first).toHaveAttribute('type', 'button');
    expect(first).toHaveAttribute('aria-pressed', 'false');
    // Vùng thông báo có sẵn TRƯỚC khi chọn (trình đọc màn hình mới đọc được thay đổi)
    const status = within(panel()).getByRole('status');
    expect(status.textContent).toBe('');

    first.focus();
    fireEvent.click(first);
    expect(router.state.location.pathname).toBe('/bac-si/100');
    expect(first).toHaveAttribute('aria-pressed', 'true');
    expect(first).toHaveAccessibleName('08:00, đã chọn');
    expect(first).toHaveTextContent('Đã chọn');
    expect(first).toHaveClass('bg-brand-strong', 'text-white');
    expect(document.activeElement).toBe(first);
    expect(within(panel()).getByRole('status')).toBe(status);
    expect(status.textContent).toBe('Hôm nay 17/11 lúc 08:00');
    const next = inPanel().getByRole('link', { name: NEXT });
    expect(next).toHaveAttribute('href', '/dat-lich/thong-tin?khungGioId=901');
    expect(next).toHaveClass('bg-cta', 'text-gray-900');
    expect(next.parentElement).toHaveClass('sticky', 'bottom-3');

    const other = inPanel().getByRole('button', { name: '13:30, còn trống' });
    fireEvent.click(other);
    expect(other).toHaveAttribute('aria-pressed', 'true');
    expect(first).toHaveAttribute('aria-pressed', 'false');
    expect(first).toHaveAccessibleName('08:00, còn trống');
    expect(status.textContent).toBe('Hôm nay 17/11 lúc 13:30');
    expect(inPanel().getByRole('link', { name: NEXT })).toHaveAttribute(
      'href',
      '/dat-lich/thong-tin?khungGioId=903',
    );
  });

  it('UIS-25 ca âm: ô đã đặt, đang giữ chỗ, hết hạn không bấm được', async () => {
    openPage();
    await cell('08:00, còn trống');
    for (const name of [
      '08:30, đã đặt',
      '09:00, đang giữ chỗ',
      '09:30, hết hạn',
    ]) {
      expect(inPanel().queryByRole('button', { name })).toBeNull();
      expect(inPanel().getByRole('img', { name })).toBeInTheDocument();
    }
  });

  it('UIS-25 khách bấm "Tiếp tục đặt lịch" thì qua cổng đăng nhập, `from` còn `khungGioId`', async () => {
    const router = openPage();
    fireEvent.click(await cell('08:00, còn trống'));
    fireEvent.click(inPanel().getByRole('link', { name: NEXT }));
    await waitFor(() =>
      expect(router.state.location.pathname).toBe(LOGIN_PATH),
    );
    expect(router.state.location.state).toEqual({
      from: '/dat-lich/thong-tin?khungGioId=901',
    });
  });

  it('UIS-25 Bệnh nhân bấm "Tiếp tục đặt lịch" thì sang Bước 4 đúng khung giờ', async () => {
    signInAsPatient();
    const router = openPage();
    fireEvent.click(await cell('13:30, còn trống'));
    fireEvent.click(inPanel().getByRole('link', { name: NEXT }));
    await waitFor(() => {
      const { pathname, search } = router.state.location;
      expect(pathname + search).toBe('/dat-lich/thong-tin?khungGioId=903');
    });
  });

  // K5 (đo Chromium 640x844: nút nổi "Tin nhắn" che gần nửa nút cam). happy-dom không dựng bố cục nên chỉ khoá lớp
  it('UIS-32 thanh chừa chỗ cho cột nút nổi ở 640 đến 1023 px, chỉ ở dải đó', async () => {
    openPage();
    fireEvent.click(await cell('08:00, còn trống'));
    const bar = inPanel().getByRole('link', { name: NEXT }).parentElement;
    expect(bar).toHaveClass('sm:max-lg:pr-16');
    expect(bar).not.toHaveClass('pr-16', 'sm:pr-16', 'lg:pr-16');
  });

  // AI-BUG-216 (đo Chromium: thanh dính che HẾT ô đang có tiêu điểm khi Tab, WCAG 2.4.11). Lề cuộn dưới để trình duyệt đưa ô lên trên
  // thanh; happy-dom không dựng bố cục nên chỉ khoá lớp
  it('UIS-33 ô giờ của tab này có lề cuộn dưới tránh thanh dính, cả ô đã chọn lẫn ô chưa chọn', async () => {
    openPage();
    const first = await cell('08:00, còn trống');
    expect(first).toHaveClass('scroll-mb-36');
    fireEvent.click(first);
    expect(first).toHaveAccessibleName('08:00, đã chọn');
    expect(first).toHaveClass('scroll-mb-36');
    expect(await cell('13:30, còn trống')).toHaveClass('scroll-mb-36');
  });

  it('UIS-26 đổi ngày: gọi lại đúng ngày và BỎ chọn; về lại hôm nay không tự chọn lại', async () => {
    openPage();
    fireEvent.click(await cell('08:00, còn trống'));
    expect(nextLink()).not.toBeNull();

    await pickDay(TOMORROW_TILE);
    expect(nextLink()).toBeNull();
    await waitFor(() => expect(askedDays()).toEqual([TODAY, TOMORROW]));
    expect(await cell('08:00, còn trống')).toHaveAttribute(
      'aria-pressed',
      'false',
    );

    await pickDay(TODAY_TILE);
    await waitFor(() => expect(askedDays()).toHaveLength(3));
    expect(await cell('08:00, còn trống')).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    expect(nextLink()).toBeNull();
  });

  it('UIS-26 đổi tab rồi quay lại: giữ ngày và ô đã chọn', async () => {
    openPage();
    await cell('08:00, còn trống');
    await pickDay(TOMORROW_TILE);
    await waitFor(() => expect(askedDays()).toHaveLength(2));
    fireEvent.click(await cell('08:00, còn trống'));

    openTab('Giới thiệu');
    openTab('Lịch khám');
    expect(
      within(await strip()).getByRole('button', { name: TOMORROW_TILE }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(await cell('08:00, đã chọn')).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(chosenText()).toBe('Ngày mai 18/11 lúc 08:00');
    expect(askedDays().at(-1)).toBe(TOMORROW);
  });

  it('UIS-26 ô đã chọn bị người khác lấy (tải lại thấy "Đã đặt") thì mất thanh', async () => {
    openPage();
    fireEvent.click(await cell('08:00, còn trống'));
    openTab('Giới thiệu');
    slotsHandler = (url) => slotsResponse(url, 'DaDat');
    openTab('Lịch khám');
    await inPanel().findByRole('img', { name: '08:00, đã đặt' });
    expect(nextLink()).toBeNull();
    expect(chosenText()).toBe('');
  });

  it('UIS-27 ngày bác sĩ không có lịch: khối báo, không có thanh', async () => {
    slotsHandler = (url) =>
      json(
        200,
        rawResponse(url.searchParams.get('ngay') ?? '', [
          day('100', [], 'KhongCoLich'),
        ]),
      );
    openPage();
    expect(await screen.findByText(NO_SCHEDULE_TITLE)).toBeInTheDocument();
    expect(nextLink()).toBeNull();
  });

  it('UIS-27 lỗi tải khung giờ: hồ sơ bác sĩ vẫn hiện, "Thử lại" gọi lại đúng ngày', async () => {
    slotsHandler = () => json(500, { maLoi: 'LOI_HE_THONG', thongBao: 'x' });
    openPage();
    expect(await screen.findByText(SLOTS_LOAD_ERROR)).toBeInTheDocument();
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'ThS.BS. Nguyễn Minh Anh',
      }),
    ).toBeInTheDocument();
    slotsHandler = (url) => slotsResponse(url);
    fireEvent.click(within(panel()).getByRole('button', { name: SLOTS_RETRY }));
    expect(await cell('08:00, còn trống')).toBeInTheDocument();
    expect(askedDays()).toEqual([TODAY, TODAY]);
  });

  it('UIS-28 khách thấy MỘT dải nhắc đăng nhập trong tab Lịch khám', async () => {
    openPage();
    await cell('08:00, còn trống');
    expect(within(panel()).getAllByText(BANNER)).toHaveLength(1);
    expect(screen.getAllByText(BANNER)).toHaveLength(1);
  });

  it.each(['authenticated', 'checking'] as const)(
    'UIS-28 ca âm: phiên `%s` không thấy dải nhắc đăng nhập',
    async (state) => {
      if (state === 'authenticated') signInAsPatient();
      else setAuthState({ status: 'checking' });
      openPage();
      await cell('08:00, còn trống');
      expect(screen.queryByText(BANNER)).toBeNull();
    },
  );

  it('UIS-29 từ tab "Giới thiệu" bấm "Chọn ngày khám": về tab Lịch khám, tiêu điểm ở tab, dải ngày hiện', async () => {
    openPage();
    await cell('08:00, còn trống');
    openTab('Giới thiệu');
    expect(inPanel().queryByRole('group', { name: 'Ngày khám' })).toBeNull();
    fireEvent.click(
      within(screen.getByRole('complementary')).getByRole('button', {
        name: 'Chọn ngày khám',
      }),
    );
    const tab = within(screen.getByRole('tablist')).getByRole('tab', {
      name: 'Lịch khám',
    });
    expect(tab).toHaveAttribute('aria-selected', 'true');
    expect(document.activeElement).toBe(tab);
    expect(await strip()).toBeInTheDocument();
  });

  it('UIS-30 lưới giờ của tab này 4 cột từ 640 px, hẹp hơn 3 cột', async () => {
    openPage();
    await cell('08:00, còn trống');
    for (const shift of ['Buổi sáng', 'Buổi chiều']) {
      expect(shiftList(shift)).toHaveClass('grid-cols-3', 'sm:grid-cols-4');
    }
  });

  it('UIS-30 ca âm: vắng tuỳ chọn thì lưới 3 cột; ô trống là liên kết (thẻ danh sách) hoặc nút KHÔNG `aria-pressed` (đổi lịch)', () => {
    const oneSlot = day('100', [slot('901', '08:00')]);
    const listing = render(
      <MemoryRouter>
        <DoctorSlotGrid day={oneSlot} />
      </MemoryRouter>,
    );
    const link = screen.getByRole('link', { name: '08:00, còn trống' });
    expect(link).not.toHaveAttribute('aria-pressed');
    expect(link).not.toHaveClass('scroll-mb-36');
    expect(shiftList('Buổi sáng', document.body)).toHaveClass('grid-cols-3');
    expect(shiftList('Buổi sáng', document.body)).not.toHaveClass(
      'sm:grid-cols-4',
    );
    listing.unmount();

    render(
      <MemoryRouter>
        <DoctorSlotGrid day={oneSlot} onSelect={vi.fn()} />
      </MemoryRouter>,
    );
    const button = screen.getByRole('button', { name: '08:00, còn trống' });
    expect(button).not.toHaveAttribute('aria-pressed');
    expect(button).not.toHaveClass('scroll-mb-36');
    expect(shiftList('Buổi sáng', document.body)).not.toHaveClass(
      'sm:grid-cols-4',
    );
  });
});

// search BS-09 (Đại chốt 04/12/2026 khi xem staging): bỏ hai ghi chú dữ liệu minh họa ở trang chi tiết bác sĩ (đảo Make ở chỗ này)
describe('chi tiết bác sĩ không còn ghi chú dữ liệu minh họa (BS-09)', () => {
  const NOTE_WORDS = /minh họa|minh hoạ|xác thực/;

  it.each([
    ['có', DETAIL.moTaChuyenMon, 'Chuyên sâu điều trị tăng huyết áp.'],
    ['không có', null, NO_DESCRIPTION_MESSAGE],
  ])(
    'UIS-31 ca âm: bác sĩ %s mô tả thì thẻ đầu trang và tab "Giới thiệu" không còn hai câu đó',
    async (_, moTaChuyenMon, shown) => {
      doctorDetail = { ...DETAIL, moTaChuyenMon };
      openPage();
      await cell('08:00, còn trống');
      expect(document.body.textContent).not.toMatch(NOTE_WORDS);
      openTab('Giới thiệu');
      expect(inPanel().getByText(shown)).toBeInTheDocument();
      expect(document.body.textContent).not.toMatch(NOTE_WORDS);
    },
  );
});

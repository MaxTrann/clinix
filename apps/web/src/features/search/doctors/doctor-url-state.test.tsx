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
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createAppRoutes } from '../../../router/routes';
import { resetSelectedBranchForTest } from '../../../shared/branch-selection';
import { setSelectedBranch } from '../../../shared/branch-selection/selected-branch-store';
import {
  createFakeAuthApi,
  createFakeLocks,
} from '../../../test/fake-auth-api';
import { resetAuthForTest } from '../../auth/auth-session';
import { setAuthState } from '../../auth/auth-store';
import type {
  DoctorDetail,
  DoctorItem,
  SpecialtySummary,
} from '../api/search-types';
import { FOOTER_SPECIALTY_COUNT } from '../shell/public-footer';
import { day, rawResponse, slot } from '../slots/testing/slot-fixtures';

// Đợt "giữ bộ lọc và ngày khám trên URL" (14/12/2026; Đại chốt theo góp ý của người dùng thử: chọn chi nhánh Thủ Đức + "Giá tăng dần" + ngày T5, bấm "Xem hồ sơ", bấm Back thì
// về "Tất cả chi nhánh / Nhiều kinh nghiệm / Hôm nay"). Đảo quyết định "ngày chỉ nằm trong state" (17/11/2026) và Q7d ở phần "bộ lọc mất khi rời trang". Mã ca TBS-28 đến TBS-45 là [đề xuất]
// (PLAN search mục 7.4 mới có TBS-01 đến TBS-22). Router thật + fetch giả; đồng hồ giả CHỈ `Date`: 17/11/2026 03:00Z là Thứ Ba 17/11 giờ Việt Nam. Bộ lọc là của ba trang dùng chung
// `useDoctorSearch`: Đội ngũ bác sĩ, chi tiết chuyên khoa, Bước 3 đặt lịch.
const NOW = '2026-11-17T03:00:00Z';
const TODAY = '2026-11-17';
const STORAGE_KEY = 'clinix.chiNhanhDangChon';
const BRANCHES = [
  {
    chiNhanhId: '1',
    ten: 'Chi nhánh Sài Gòn',
    diaChi: '1 Đường Mẫu',
    toaDoLat: null,
    toaDoLng: null,
  },
  {
    chiNhanhId: '2',
    ten: 'Chi nhánh Thủ Đức',
    diaChi: '2 Đường Mẫu',
    toaDoLat: null,
    toaDoLng: null,
  },
];
const TIM_MACH: SpecialtySummary = {
  chuyenKhoaId: '10',
  ten: 'Tim mạch',
  moTa: null,
  anhDaiDien: null,
  soBacSi: 1,
};
const NHI: SpecialtySummary = {
  chuyenKhoaId: '11',
  ten: 'Nhi khoa',
  moTa: null,
  anhDaiDien: null,
  soBacSi: 0,
};
const DOCTOR: DoctorItem = {
  bacSiId: '100',
  hoTen: 'Nguyễn Minh Anh',
  chucDanh: 'ThS_BS',
  soNamKinhNghiem: 8,
  chuyenKhoa: { chuyenKhoaId: '10', ten: 'Tim mạch' },
  chiNhanh: {
    chiNhanhId: '2',
    ten: 'Chi nhánh Thủ Đức',
    diaChi: '2 Đường Mẫu',
  },
  dichVu: { dichVuKhamId: '20', ten: 'Tim mạch', thoiLuong: 30 },
  gia: {
    giaMacDinh: '300000.00',
    phuPhi: '0.00',
    giaKham: '300000.00',
    mucDatCoc: '100000.00',
  },
  danhGia: { diemTrungBinh: '4.30', soDanhGia: 7 },
  anhDaiDien: null,
};
const DETAIL: DoctorDetail = {
  ...DOCTOR,
  moTaChuyenMon: 'Chuyên sâu điều trị tăng huyết áp.',
  chiNhanh: { ...DOCTOR.chiNhanh, lichHoatDong: [] },
};
const SERVICE = {
  dichVuKhamId: '20',
  ten: 'Tim mạch',
  nhomDichVu: { id: '5', ten: 'Khám theo chuyên khoa' },
  thoiLuong: 30,
  giaMacDinh: '300000.00',
  mucDatCoc: '100000.00',
  soBacSi: 1,
};

const PAGES = [
  { name: 'Đội ngũ bác sĩ', path: '/bac-si' },
  { name: 'chi tiết chuyên khoa', path: '/chuyen-khoa/10' },
  { name: 'Bước 3 đặt lịch', path: '/dat-lich/nhom/5/dich-vu/20' },
];

let api: ReturnType<typeof createFakeAuthApi>;
let doctorCalls: URL[];
let slotCalls: URL[];
let doctorTotal: number;
let doctorItems: DoctorItem[];

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(NOW));
  resetAuthForTest();
  resetSelectedBranchForTest();
  window.localStorage.clear();
  window.sessionStorage.clear();
  window.localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({ chiNhanhId: '1', nguon: 'NguoiDung' }),
  );
  api = createFakeAuthApi();
  doctorCalls = [];
  slotCalls = [];
  doctorTotal = 40;
  doctorItems = [DOCTOR];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(String(input), 'http://localhost');
      const path = url.pathname;
      if (!path.includes('/public/')) return api.fetch(input, init);
      if (path.endsWith('/public/doctor-slots')) {
        slotCalls.push(url);
        const ngay = url.searchParams.get('ngay') ?? '';
        const ids = (url.searchParams.get('bacSiIds') ?? '').split(',');
        return json(
          200,
          rawResponse(
            ngay,
            ids.map((id) =>
              day(id, [slot('901', '08:00', 'ConTrong', 'CaSang', ngay)]),
            ),
          ),
        );
      }
      if (
        path.endsWith('/public/specialties') &&
        url.searchParams.get('pageSize') === String(FOOTER_SPECIALTY_COUNT)
      )
        return json(200, {
          items: [],
          total: 0,
          page: 1,
          pageSize: 8,
          soCoBacSi: 0,
        });
      if (path.endsWith('/public/clinic-info'))
        return json(200, {
          tenThuongHieu: 'CLINIX',
          diaChiTruSo: null,
          duongDayNong: null,
          email: null,
        });
      if (path.endsWith('/public/branches'))
        return json(200, { items: BRANCHES, total: 2, page: 1, pageSize: 100 });
      if (/\/public\/branches\/1$/.test(path))
        return json(200, {
          ...BRANCHES[0],
          lichHoatDong: [],
          dichVuKham: [],
          soBacSi: 1,
        });
      if (path.endsWith('/public/services'))
        return json(200, { items: [SERVICE] });
      if (path.endsWith('/public/specialties'))
        return json(200, {
          items: [TIM_MACH, NHI],
          total: 2,
          page: 1,
          pageSize: 100,
          soCoBacSi: 1,
        });
      if (/\/public\/specialties\/10$/.test(path))
        return json(200, { ...TIM_MACH });
      if (/\/public\/doctors\/[^/]+$/.test(path)) return json(200, DETAIL);
      if (path.endsWith('/public/doctors')) {
        doctorCalls.push(url);
        return json(200, {
          items: doctorItems,
          total: doctorTotal,
          page: Number(url.searchParams.get('page') ?? 1),
          pageSize: 20,
        });
      }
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
  // Gỡ cây React TRƯỚC khi đặt lại kho chi nhánh và fetch giả: kho đổi lúc cây còn gắn sẽ làm trang tải lại ngay bằng `fetch` thật (nhiễu `AbortError` của happy-dom)
  cleanup();
  vi.useRealTimers();
  resetAuthForTest();
  resetSelectedBranchForTest();
  window.localStorage.clear();
  window.sessionStorage.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function renderAt(initialEntries: string[], initialIndex?: number) {
  const router = createMemoryRouter(createAppRoutes(), {
    initialEntries,
    initialIndex,
  });
  render(<RouterProvider router={router} />);
  const params = () => new URLSearchParams(router.state.location.search);
  const here = () =>
    router.state.location.pathname + router.state.location.search;
  return { router, params, here };
}

const lastDoctors = () => doctorCalls[doctorCalls.length - 1].searchParams;
const lastSlots = () => slotCalls[slotCalls.length - 1].searchParams;
const strip = () => screen.findByRole('group', { name: 'Ngày khám' });
const pickDay = async (name: string) =>
  fireEvent.click(within(await strip()).getByRole('button', { name }));
const branchSelect = () => screen.getByLabelText('Chi nhánh');
const sortSelect = () => screen.getByLabelText('Sắp xếp');
const keywordInput = () => screen.getByLabelText('Tìm bác sĩ');
const waitOptions = () =>
  screen.findByRole('option', { name: 'Chi nhánh Thủ Đức' });

// Kịch bản của người dùng thử: chi nhánh Thủ Đức + Giá tăng dần + ngày T6 20/11 + trang 2
async function chooseFilters(page: ReturnType<typeof renderAt>) {
  await screen.findByText(/Nguyễn Minh Anh/);
  await waitOptions();
  fireEvent.change(branchSelect(), { target: { value: '2' } });
  fireEvent.change(sortSelect(), { target: { value: 'giaTangDan' } });
  await pickDay('Thứ Sáu 20/11');
  await waitFor(() => {
    expect(lastDoctors().get('chiNhanhId')).toBe('2');
    expect(lastDoctors().get('sapXep')).toBe('giaTangDan');
    expect(page.params().get('chiNhanhId')).toBe('2');
    expect(page.params().get('ngay')).toBe('2026-11-20');
  });
  fireEvent.click(await screen.findByRole('button', { name: 'Trang sau' }));
  await waitFor(() => expect(page.params().get('trang')).toBe('2'));
  await screen.findByText('Trang 2/2');
}

// Sau khi quay lại: ô lọc, dải ngày, trang và lời gọi API đều đúng như lúc rời đi
async function expectRestored(
  page: ReturnType<typeof renderAt>,
  listUrl: string,
) {
  await waitFor(() => expect(page.here()).toBe(listUrl));
  await screen.findByText('Trang 2/2');
  await waitOptions();
  expect(branchSelect()).toHaveValue('2');
  expect(sortSelect()).toHaveValue('giaTangDan');
  expect(
    within(await strip()).getByRole('button', { name: 'Thứ Sáu 20/11' }),
  ).toHaveAttribute('aria-pressed', 'true');
  await waitFor(() => {
    expect(lastDoctors().get('chiNhanhId')).toBe('2');
    expect(lastDoctors().get('sapXep')).toBe('giaTangDan');
    expect(lastDoctors().get('page')).toBe('2');
    expect(lastSlots().get('ngay')).toBe('2026-11-20');
  });
}

async function openFirstDoctor(page: ReturnType<typeof renderAt>) {
  fireEvent.click(screen.getAllByRole('link', { name: /Xem hồ sơ/ })[0]);
  await waitFor(() =>
    expect(page.router.state.location.pathname).toBe('/bac-si/100'),
  );
  await screen.findByRole('heading', {
    level: 1,
    name: 'ThS.BS. Nguyễn Minh Anh',
  });
}

describe.each(PAGES)('$name: bộ lọc và ngày khám trên URL', ({ path }) => {
  it('TBS-28 đổi chi nhánh + sắp xếp + ngày + trang rồi sang trang bác sĩ: nút "Quay lại" về đúng URL và đúng danh sách', async () => {
    const page = renderAt([path]);
    await chooseFilters(page);
    const listUrl = page.here();
    await openFirstDoctor(page);
    fireEvent.click(screen.getByRole('link', { name: 'Quay lại' }));
    await expectRestored(page, listUrl);
  });

  it('TBS-28 Back của trình duyệt cũng về đúng URL và đúng danh sách (không về "Tất cả chi nhánh / Nhiều kinh nghiệm / Hôm nay")', async () => {
    const page = renderAt([path]);
    await chooseFilters(page);
    const listUrl = page.here();
    await openFirstDoctor(page);
    await act(async () => {
      await page.router.navigate(-1);
    });
    await expectRestored(page, listUrl);
  });

  it('TBS-29 mở thẳng URL có tham số (như dán liên kết hay tải lại trang): ô lọc, dải ngày, trang và lời gọi API đúng; chuyên khoa chỉ ở trang có ô chuyên khoa', async () => {
    const page = renderAt([
      `${path}?chiNhanhId=2&sapXep=giaTangDan&giaTu=100000&giaDen=500000&diemTu=4&chuyenKhoaId=11&q=tim&ngay=2026-11-20&trang=2`,
    ]);
    await screen.findByText('Trang 2/2');
    await waitOptions();
    expect(branchSelect()).toHaveValue('2');
    expect(sortSelect()).toHaveValue('giaTangDan');
    expect(screen.getByLabelText('Giá từ (đ)')).toHaveValue('100.000');
    expect(screen.getByLabelText('Giá đến (đ)')).toHaveValue('500.000');
    expect(screen.getByLabelText('Đánh giá')).toHaveValue('4');
    expect(keywordInput()).toHaveValue('tim');
    expect(
      within(await strip()).getByRole('button', { name: 'Thứ Sáu 20/11' }),
    ).toHaveAttribute('aria-pressed', 'true');
    const call = doctorCalls[0].searchParams;
    expect(call.get('chiNhanhId')).toBe('2');
    expect(call.get('sapXep')).toBe('giaTangDan');
    expect(call.get('giaTu')).toBe('100000');
    expect(call.get('giaDen')).toBe('500000');
    expect(call.get('diemTu')).toBe('4');
    expect(call.get('q')).toBe('tim');
    expect(call.get('page')).toBe('2');
    expect(slotCalls[0].searchParams.get('ngay')).toBe('2026-11-20');
    if (path === '/bac-si') {
      expect(screen.getByLabelText('Chuyên khoa')).toHaveValue('11');
      expect(call.get('chuyenKhoaId')).toBe('11');
    } else if (path === '/chuyen-khoa/10') {
      // Chuyên khoa cố định theo đường dẫn: URL không đổi được
      expect(call.get('chuyenKhoaId')).toBe('10');
    } else {
      expect(call.has('chuyenKhoaId')).toBe(false);
    }
    // Chỉ MỘT lời gọi danh sách lúc mở: không có lời gọi "mặc định" rồi mới tới lời gọi theo URL
    expect(doctorCalls).toHaveLength(1);
    expect(page.params().get('trang')).toBe('2');
  });

  it('TBS-30 giá trị bậy trên URL bị bỏ như không có: không gọi API với giá trị lạ, trang không lỗi', async () => {
    const page = renderAt([
      `${path}?chiNhanhId=abc&chuyenKhoaId=zzz&sapXep=xoa-het&giaTu=-5&giaDen=1.5&diemTu=9&ngay=2020-01-01&trang=99999999999`,
    ]);
    await screen.findByText(/Nguyễn Minh Anh/);
    expect(screen.queryByRole('alert')).toBeNull();
    const call = doctorCalls[0].searchParams;
    expect(call.get('chiNhanhId')).toBe('1');
    expect(call.get('sapXep')).toBe('kinhNghiem');
    expect(call.get('page')).toBe('1');
    for (const key of ['giaTu', 'giaDen', 'diemTu']) {
      expect(call.has(key)).toBe(false);
    }
    expect(call.get('chuyenKhoaId')).toBe(
      path === '/chuyen-khoa/10' ? '10' : null,
    );
    await waitFor(() => expect(slotCalls.length).toBeGreaterThan(0));
    for (const url of [...doctorCalls, ...slotCalls]) {
      expect(url.search).not.toMatch(/abc|zzz|xoa-het|99999999999|2020-01-01/);
    }
    expect(slotCalls[0].searchParams.get('ngay')).toBe(TODAY);
    expect(
      within(await strip()).getByRole('button', {
        name: 'Hôm nay, Thứ Ba 17/11',
      }),
    ).toHaveAttribute('aria-pressed', 'true');
    // Mở trang không tự ghi lại URL bậy: nó nằm yên cho tới khi người dùng đổi một bộ lọc
    expect(page.params().get('chiNhanhId')).toBe('abc');
  });

  it('TBS-31 đổi bộ lọc ở trang 2 thì về trang 1 và URL dùng replace: không thêm mục lịch sử, Back đi về trang trước đó', async () => {
    const page = renderAt(['/', `${path}?chiNhanhId=1&trang=2`], 1);
    await screen.findByText('Trang 2/2');
    fireEvent.change(sortSelect(), { target: { value: 'giaTangDan' } });
    await waitFor(() => expect(page.params().get('sapXep')).toBe('giaTangDan'));
    expect(page.params().has('trang')).toBe(false);
    await waitFor(() => expect(lastDoctors().get('page')).toBe('1'));
    expect(page.router.state.historyAction).toBe('REPLACE');
    await pickDay('Thứ Sáu 20/11');
    fireEvent.click(await screen.findByRole('button', { name: 'Trang sau' }));
    await waitFor(() => expect(page.params().get('trang')).toBe('2'));
    expect(page.router.state.historyAction).toBe('REPLACE');
    // Sau ba lần đổi (sắp xếp, ngày, trang) Back vẫn về thẳng mục trước đó
    await act(async () => {
      await page.router.navigate(-1);
    });
    expect(page.router.state.location.pathname).toBe('/');
  });

  it('TBS-48 "Xoá bộ lọc" khi danh sách rỗng chạy ở cả ba trang: chi nhánh về "Tất cả chi nhánh" (`tat-ca`), URL không còn khoá lọc khác, ngày giữ nguyên, ô về mặc định', async () => {
    const page = renderAt([
      `${path}?chiNhanhId=2&sapXep=giaTangDan&giaTu=100&q=tim&ngay=2026-11-20&trang=2`,
    ]);
    await screen.findByText(/Nguyễn Minh Anh/);
    // Từ khoá mới không khớp bác sĩ nào: danh sách rỗng, hiện nút "Xoá bộ lọc"
    doctorItems = [];
    doctorTotal = 0;
    fireEvent.change(keywordInput(), { target: { value: 'khong-co' } });
    fireEvent.click(await screen.findByRole('button', { name: 'Xoá bộ lọc' }));
    await waitFor(() => expect(page.params().get('chiNhanhId')).toBe('tat-ca'));
    expect(page.params().get('ngay')).toBe('2026-11-20');
    for (const key of ['sapXep', 'giaTu', 'q', 'trang']) {
      expect(page.params().has(key), key).toBe(false);
    }
    expect(keywordInput()).toHaveValue('');
    expect(sortSelect()).toHaveValue('kinhNghiem');
  });
});

describe('Bộ lọc trên URL: chi nhánh theo kho chung (Q7d giữ nguyên phần "chỉ khởi tạo")', () => {
  it('TBS-32 khoá vắng ⇒ theo kho chung và URL sạch; chọn "Tất cả chi nhánh" ghi `chiNhanhId=tat-ca` và gọi API không lọc chi nhánh', async () => {
    const page = renderAt(['/bac-si']);
    await screen.findByText(/Nguyễn Minh Anh/);
    await waitOptions();
    expect(branchSelect()).toHaveValue('1');
    expect(doctorCalls[0].searchParams.get('chiNhanhId')).toBe('1');
    expect(page.here()).toBe('/bac-si');
    fireEvent.change(branchSelect(), { target: { value: '' } });
    await waitFor(() => expect(page.params().get('chiNhanhId')).toBe('tat-ca'));
    await waitFor(() => expect(lastDoctors().has('chiNhanhId')).toBe(false));
    expect(branchSelect()).toHaveValue('');
  });

  it('TBS-32 mở thẳng `chiNhanhId=tat-ca` khi kho đang có chi nhánh: ô hiện "Tất cả chi nhánh", API không lọc; khoá vắng thì vẫn là chi nhánh của kho', async () => {
    renderAt(['/bac-si?chiNhanhId=tat-ca']);
    await screen.findByText(/Nguyễn Minh Anh/);
    await waitOptions();
    expect(branchSelect()).toHaveValue('');
    expect(doctorCalls[0].searchParams.has('chiNhanhId')).toBe(false);
  });

  it('TBS-32 đổi chi nhánh ở trang này ghi lên URL nhưng KHÔNG ghi ngược kho chung (CNC-09)', async () => {
    const page = renderAt(['/bac-si']);
    await screen.findByText(/Nguyễn Minh Anh/);
    await waitOptions();
    fireEvent.change(branchSelect(), { target: { value: '2' } });
    await waitFor(() => expect(page.params().get('chiNhanhId')).toBe('2'));
    expect(
      JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? '{}'),
    ).toEqual({
      chiNhanhId: '1',
      nguon: 'NguoiDung',
    });
  });
});

describe('Bộ lọc trên URL: ô cố định theo trang không bị URL ghi đè', () => {
  it('TBS-33 chi tiết chuyên khoa: `chuyenKhoaId` trên URL bị bỏ qua, API luôn nhận chuyên khoa của đường dẫn, đổi bộ lọc cũng không ghi khoá đó', async () => {
    const page = renderAt(['/chuyen-khoa/10?chuyenKhoaId=11']);
    await screen.findByText(/Nguyễn Minh Anh/);
    fireEvent.change(sortSelect(), { target: { value: 'giaTangDan' } });
    await waitFor(() => expect(lastDoctors().get('sapXep')).toBe('giaTangDan'));
    for (const url of doctorCalls) {
      expect(url.searchParams.get('chuyenKhoaId')).toBe('10');
    }
    expect(page.params().get('chuyenKhoaId')).toBe('11');
    // Không đổi sang `chuyenKhoaId=10` hay xoá khoá lạ: không đụng
    expect(page.params().get('sapXep')).toBe('giaTangDan');
  });

  it('TBS-33 Bước 3 đặt lịch: dịch vụ lấy từ đường dẫn, `dichVuKhamId` và `chuyenKhoaId` trên URL bị bỏ qua (không có ô chuyên khoa để người dùng thấy và gỡ)', async () => {
    renderAt(['/dat-lich/nhom/5/dich-vu/20?dichVuKhamId=99&chuyenKhoaId=11']);
    await screen.findByText(/Nguyễn Minh Anh/);
    fireEvent.change(sortSelect(), { target: { value: 'giaTangDan' } });
    await waitFor(() => expect(lastDoctors().get('sapXep')).toBe('giaTangDan'));
    for (const url of doctorCalls) {
      expect(url.searchParams.get('dichVuKhamId')).toBe('20');
      expect(url.searchParams.has('chuyenKhoaId')).toBe(false);
    }
  });

  it('TBS-33 liên kết đi tiếp vào luồng đặt lịch không mang theo tham số lọc: ô khung giờ chỉ có `khungGioId`', async () => {
    renderAt(['/bac-si?chiNhanhId=2&sapXep=giaTangDan&ngay=2026-11-20&q=tim']);
    const cell = await screen.findByRole('link', { name: '08:00, còn trống' });
    const target = new URL(cell.getAttribute('href') ?? '', 'http://localhost');
    expect([...target.searchParams.keys()]).toEqual(['khungGioId']);
  });
});

describe('Bộ lọc trên URL: kho trình duyệt, từ khoá, giá', () => {
  it('TBS-34 cả luồng (lọc, sang trang bác sĩ, Back) không ghi thêm localStorage, sessionStorage hay cookie', async () => {
    const before = JSON.stringify({ ...window.localStorage });
    const page = renderAt(['/bac-si']);
    await chooseFilters(page);
    const listUrl = page.here();
    await openFirstDoctor(page);
    await act(async () => {
      await page.router.navigate(-1);
    });
    await expectRestored(page, listUrl);
    expect(JSON.stringify({ ...window.localStorage })).toBe(before);
    expect(window.sessionStorage.length).toBe(0);
    expect(document.cookie).toBe('');
  });

  it('TBS-35 từ khoá chỉ lên URL khi ĐÃ chờ 300 ms: gõ nhanh nhiều lần chỉ ghi giá trị cuối, một lần, bằng replace', async () => {
    const page = renderAt(['/bac-si']);
    await screen.findByText(/Nguyễn Minh Anh/);
    const seen: string[] = [];
    page.router.subscribe((state) => seen.push(state.location.search));
    for (const text of ['t', 'ti', 'tim']) {
      fireEvent.change(keywordInput(), { target: { value: text } });
      expect(page.here()).toBe('/bac-si');
    }
    await waitFor(() => expect(page.params().get('q')).toBe('tim'));
    await waitFor(() => expect(lastDoctors().get('q')).toBe('tim'));
    // Mọi lần ghi lên URL của từ khoá: chỉ có giá trị cuối (ghi từng phím sẽ có thêm `?q=t`, `?q=ti`)
    expect([...new Set(seen.filter((search) => search !== ''))]).toEqual([
      '?q=tim',
    ]);
    expect(page.router.state.historyAction).toBe('REPLACE');
  });

  it('TBS-35 chữ gõ dở như "tim " (có dấu cách cuối) không bị URL ghi đè làm mất dấu cách khi người dùng ngừng gõ', async () => {
    const page = renderAt(['/bac-si']);
    await screen.findByText(/Nguyễn Minh Anh/);
    fireEvent.change(keywordInput(), { target: { value: 'tim ' } });
    await waitFor(() => expect(page.params().get('q')).toBe('tim'));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(keywordInput()).toHaveValue('tim ');
  });

  it('TBS-36 giá từ > giá đến (TBS-17): báo lỗi dưới ô, URL và API giữ kết quả hợp lệ gần nhất; sửa xong mới lên URL', async () => {
    const page = renderAt(['/bac-si']);
    await screen.findByText(/Nguyễn Minh Anh/);
    const before = doctorCalls.length;
    fireEvent.change(screen.getByLabelText('Giá từ (đ)'), {
      target: { value: '500' },
    });
    fireEvent.change(screen.getByLabelText('Giá đến (đ)'), {
      target: { value: '100' },
    });
    expect(
      await screen.findByText('Giá từ phải nhỏ hơn hoặc bằng giá đến'),
    ).toBeVisible();
    await new Promise((resolve) => setTimeout(resolve, 450));
    expect(doctorCalls.length).toBe(before);
    expect(page.here()).toBe('/bac-si');
    fireEvent.change(screen.getByLabelText('Giá đến (đ)'), {
      target: { value: '900' },
    });
    await waitFor(() => expect(page.params().get('giaDen')).toBe('900'));
    expect(page.params().get('giaTu')).toBe('500');
    expect(
      screen.queryByText('Giá từ phải nhỏ hơn hoặc bằng giá đến'),
    ).toBeNull();
  });

  it('TBS-36 URL có giá từ > giá đến thì bỏ cả hai như không có (không báo lỗi, không gọi API với giá sai)', async () => {
    renderAt(['/bac-si?giaTu=900&giaDen=100']);
    await screen.findByText(/Nguyễn Minh Anh/);
    expect(doctorCalls[0].searchParams.has('giaTu')).toBe(false);
    expect(doctorCalls[0].searchParams.has('giaDen')).toBe(false);
    expect(
      screen.queryByText('Giá từ phải nhỏ hơn hoặc bằng giá đến'),
    ).toBeNull();
  });
});

describe('Bộ lọc trên URL: trang và liên kết từ nơi khác', () => {
  it('TBS-37 chi nhánh ở đầu trang đổi khi đang ở trang 2 (URL không có `chiNhanhId`): về trang 1, URL bỏ `trang`, KHÔNG có lời gọi "chi nhánh mới + trang cũ" (TBS-17)', async () => {
    const page = renderAt(['/bac-si?trang=2']);
    await screen.findByText('Trang 2/2');
    expect(lastDoctors().get('page')).toBe('2');
    act(() => setSelectedBranch({ chiNhanhId: '2', nguon: 'NguoiDung' }));
    await waitFor(() => expect(lastDoctors().get('chiNhanhId')).toBe('2'));
    expect(lastDoctors().get('page')).toBe('1');
    expect(
      doctorCalls.filter(
        (url) =>
          url.searchParams.get('chiNhanhId') === '2' &&
          url.searchParams.get('page') !== '1',
      ),
    ).toHaveLength(0);
    await waitFor(() => expect(page.params().has('trang')).toBe(false));
  });

  it('TBS-37 URL ghi rõ `chiNhanhId` thì chi nhánh ở đầu trang đổi (sang "Toàn quốc") không làm mất trang 2 (không theo kho nữa)', async () => {
    const page = renderAt(['/bac-si?chiNhanhId=2&trang=2']);
    await screen.findByText('Trang 2/2');
    act(() => setSelectedBranch({ chiNhanhId: null, nguon: 'NguoiDung' }));
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(lastDoctors().get('page')).toBe('2');
    expect(lastDoctors().get('chiNhanhId')).toBe('2');
    expect(page.params().get('trang')).toBe('2');
  });

  it('TBS-38 điều hướng sang cùng trang với từ khoá hay dịch vụ khác (ô tìm trang chủ) thì ô lọc theo URL mới, bộ lọc cũ không giữ lại', async () => {
    const page = renderAt(['/bac-si?chiNhanhId=2&sapXep=giaTangDan&giaTu=100']);
    await screen.findByText(/Nguyễn Minh Anh/);
    await waitOptions();
    expect(sortSelect()).toHaveValue('giaTangDan');
    await act(async () => {
      await page.router.navigate('/bac-si?q=tim');
    });
    await waitFor(() => expect(lastDoctors().get('q')).toBe('tim'));
    expect(lastDoctors().has('giaTu')).toBe(false);
    expect(lastDoctors().get('sapXep')).toBe('kinhNghiem');
    expect(sortSelect()).toHaveValue('kinhNghiem');
    expect(keywordInput()).toHaveValue('tim');
  });

  it('TBS-39 "Bỏ lọc dịch vụ" giữ các khoá lọc khác trên URL và về trang 1', async () => {
    const page = renderAt([
      '/bac-si?dichVuKhamId=20&sapXep=giaTangDan&trang=2',
    ]);
    await screen.findByText('Trang 2/2');
    fireEvent.click(
      await screen.findByRole('button', { name: 'Bỏ lọc dịch vụ' }),
    );
    await waitFor(() => expect(page.params().has('dichVuKhamId')).toBe(false));
    expect(page.params().get('sapXep')).toBe('giaTangDan');
    await waitFor(() => expect(page.params().has('trang')).toBe(false));
    expect(lastDoctors().get('page')).toBe('1');
    expect(lastDoctors().has('dichVuKhamId')).toBe(false);
  });
});

describe('Nút quay lại ở trang chi tiết', () => {
  // Nhãn theo lịch sử (phiên kiểm 14/12/2026): có lịch sử thì "Quay lại", mở thẳng thì "Xem danh sách …"
  const link = (name: string) => screen.getByRole('link', { name });
  const CASES = [
    {
      name: 'bác sĩ',
      detail: '/bac-si/100',
      list: '/bac-si',
      listLabel: 'Xem danh sách bác sĩ',
      listWithFilters:
        '/bac-si?chiNhanhId=2&sapXep=giaTangDan&ngay=2026-11-20&trang=2',
    },
    {
      name: 'chuyên khoa',
      detail: '/chuyen-khoa/10',
      list: '/chuyen-khoa',
      listLabel: 'Xem danh sách chuyên khoa',
      listWithFilters: '/chuyen-khoa?x=1',
    },
    {
      name: 'chi nhánh',
      detail: '/chi-nhanh/1',
      list: '/chi-nhanh',
      listLabel: 'Xem danh sách chi nhánh',
      listWithFilters: '/chi-nhanh?x=1',
    },
  ];

  it.each(CASES)(
    'TBS-40 $name: có lịch sử trong ứng dụng thì lùi một bước, về đúng URL trước đó (kể cả bộ lọc trên URL)',
    async ({ detail, listWithFilters }) => {
      const page = renderAt([listWithFilters, detail], 1);
      await screen.findByRole('link', { name: 'Quay lại' });
      expect(screen.queryByRole('link', { name: /^Xem danh sách/ })).toBeNull();
      fireEvent.click(link('Quay lại'));
      await waitFor(() => expect(page.here()).toBe(listWithFilters));
    },
  );

  it.each(CASES)(
    'TBS-41 $name: mở thẳng trang chi tiết (không có lịch sử) thì nhãn là "Xem danh sách …" và đi tới danh sách trần (không có chữ "Quay lại")',
    async ({ detail, list, listLabel }) => {
      const page = renderAt([detail]);
      await screen.findByRole('link', { name: listLabel });
      expect(screen.queryByRole('link', { name: 'Quay lại' })).toBeNull();
      expect(link(listLabel)).toHaveAttribute('href', list);
      fireEvent.click(link(listLabel));
      await waitFor(() => expect(page.here()).toBe(list));
    },
  );

  it('TBS-42 giữ phím Ctrl hay Cmd khi bấm thì không lùi trong tab này (để trình duyệt mở liên kết ở tab mới)', async () => {
    const page = renderAt(['/bac-si?sapXep=giaTangDan', '/bac-si/100'], 1);
    await screen.findByRole('link', { name: 'Quay lại' });
    // Mặc định của trình duyệt (mở tab mới) chạy sau React: chặn ở `document` để happy-dom không điều hướng thật tới `http://localhost/...`
    const stopDefault = (event: Event) => event.preventDefault();
    document.addEventListener('click', stopDefault);
    try {
      fireEvent.click(link('Quay lại'), { ctrlKey: true });
      fireEvent.click(link('Quay lại'), { metaKey: true });
      await new Promise((resolve) => setTimeout(resolve, 50));
    } finally {
      document.removeEventListener('click', stopDefault);
    }
    expect(page.here()).toBe('/bac-si/100');
  });

  it.each([
    {
      history: ['/bac-si?sapXep=giaTangDan', '/bac-si/100'],
      at: 1,
      label: 'Quay lại',
    },
    { history: ['/bac-si/100'], at: 0, label: 'Xem danh sách bác sĩ' },
  ])(
    'TBS-43 nút nằm ngay sau đường dẫn, vùng bấm cao ≥ 40 px (min-h-11 của gốc 15 px là 41,25 px), ở cả hai nhãn: "$label"',
    async ({ history, at, label }) => {
      renderAt(history, at);
      const nav = await screen.findByRole('navigation', { name: 'Đường dẫn' });
      expect(nav.nextElementSibling).toBe(link(label));
      expect(link(label)).toHaveClass(
        'min-h-11',
        'inline-flex',
        'items-center',
      );
      expect(link(label)).toHaveTextContent(label);
    },
  );

  it('TBS-44 mục "Bác sĩ" của đường dẫn vẫn đi tới danh sách trần (không mang bộ lọc), kể cả khi có lịch sử', async () => {
    const page = renderAt(
      ['/bac-si?chiNhanhId=2&sapXep=giaTangDan', '/bac-si/100'],
      1,
    );
    const nav = await screen.findByRole('navigation', { name: 'Đường dẫn' });
    fireEvent.click(within(nav).getByRole('link', { name: 'Bác sĩ' }));
    await waitFor(() => expect(page.here()).toBe('/bac-si'));
  });

  it('TBS-45 trang chi tiết không tìm thấy bác sĩ vẫn có nút quay lại (đường lui không phụ thuộc dữ liệu)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = new URL(String(input), 'http://localhost');
        if (/\/public\/doctors\/[^/]+$/.test(url.pathname))
          return json(404, { maLoi: 'KHONG_TIM_THAY', thongBao: 'x' });
        if (!url.pathname.includes('/public/')) return api.fetch(input, init);
        return json(200, { items: [], total: 0, page: 1, pageSize: 100 });
      }),
    );
    renderAt(['/bac-si/999']);
    expect(await screen.findByText('Không tìm thấy bác sĩ này.')).toBeVisible();
    expect(link('Xem danh sách bác sĩ')).toHaveAttribute('href', '/bac-si');
  });
});

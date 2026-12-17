import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { createAppRoutes } from '../../../router/routes';
import { resetSelectedBranchForTest } from '../../../shared/branch-selection';
import {
  createFakeAuthApi,
  createFakeLocks,
} from '../../../test/fake-auth-api';
import { fakeMatchMedia } from '../../../test/fake-match-media';
import { resetAuthForTest } from '../../auth/auth-session';
import { setAuthState } from '../../auth/auth-store';
import type { SpecialtyDetail, SpecialtySummary } from '../api/search-types';
import { DOCTOR_EMPTY_MESSAGE } from '../doctors/doctor-results';
import { SPECIALTY_EMPTY_MESSAGE } from './specialty-list-page';
import { FOOTER_SPECIALTY_COUNT } from '../shell/public-footer';
import { SPECIALTY_NOT_FOUND_MESSAGE } from './specialty-detail-page';
import { findPageError } from '../../../test/page-error';
import { UnexpectedResponseError } from '../../../shared/api/errors';

// search F4. Mã ca TCK-09 (danh sách), TCK-10 (chi tiết) lấy từ PLAN search mục 7.2.
const STORAGE_KEY = 'clinix.chiNhanhDangChon';
const BRANCH = {
  chiNhanhId: '1',
  ten: 'Chi nhánh Sài Gòn',
  diaChi: '1 Đường Mẫu',
  toaDoLat: null,
  toaDoLng: null,
};

const TIM_MACH: SpecialtySummary = {
  chuyenKhoaId: '10',
  ten: 'Tim mạch',
  moTa: 'Khám và điều trị bệnh tim.',
  anhDaiDien: 'https://example.com/tim.jpg',
  soBacSi: 2,
};
const NHI: SpecialtySummary = {
  chuyenKhoaId: '11',
  ten: 'Nhi khoa',
  moTa: null,
  anhDaiDien: null,
  soBacSi: 0,
};

let api: ReturnType<typeof createFakeAuthApi>;
let items: SpecialtySummary[];
let detail: SpecialtyDetail | 'NOT_FOUND' | 'ERROR';
let listFails: boolean;
let calls: { url: string; headers: Headers }[];

const jsonResponse = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

beforeEach(() => {
  // Điều hướng đầy đủ chỉ dựng từ 1280 px (search F14, M5); happy-dom mặc định rộng 1024 nên giả bề ngang
  fakeMatchMedia(1280);
  resetAuthForTest();
  resetSelectedBranchForTest();
  window.localStorage.clear();
  // Đã có lựa chọn ⇒ khung công khai không xin vị trí (CNC-05)
  window.localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({ chiNhanhId: '1', nguon: 'NguoiDung' }),
  );
  api = createFakeAuthApi();
  items = [TIM_MACH, NHI];
  detail = { ...TIM_MACH };
  listFails = false;
  calls = [];
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (!url.includes('/public/')) return api.fetch(input, init);
      // Chân trang (search F14, G4) tự tải 8 chuyên khoa đầu; ca của trang này không xét cột đó nên trả rỗng và không đếm
      const footerUrl = new URL(url, 'http://localhost');
      if (
        footerUrl.pathname.endsWith('/public/specialties') &&
        footerUrl.searchParams.get('pageSize') ===
          String(FOOTER_SPECIALTY_COUNT)
      )
        return Promise.resolve(
          jsonResponse(200, {
            items: [],
            total: 0,
            page: 1,
            pageSize: FOOTER_SPECIALTY_COUNT,
            soCoBacSi: 0,
          }),
        );
      calls.push({ url, headers: new Headers(init?.headers) });
      if (url.includes('/public/clinic-info')) {
        return Promise.resolve(
          jsonResponse(200, {
            tenThuongHieu: 'CLINIX',
            diaChiTruSo: null,
            duongDayNong: null,
            email: null,
          }),
        );
      }
      if (url.includes('/public/branches')) {
        return Promise.resolve(
          jsonResponse(200, {
            items: [BRANCH],
            total: 1,
            page: 1,
            pageSize: 100,
          }),
        );
      }
      // Phần bác sĩ của chi nhánh chi tiết (F6) có test riêng; ở đây chỉ cần trả rỗng
      if (url.includes('/public/doctors')) {
        return Promise.resolve(
          jsonResponse(200, { items: [], total: 0, page: 1, pageSize: 20 }),
        );
      }
      if (/\/public\/specialties\/[^?]+/.test(url)) {
        if (detail === 'NOT_FOUND') {
          return Promise.resolve(
            jsonResponse(404, { maLoi: 'KHONG_TIM_THAY', thongBao: 'x' }),
          );
        }
        if (detail === 'ERROR') {
          return Promise.resolve(
            jsonResponse(500, { maLoi: 'LOI_HE_THONG', thongBao: 'x' }),
          );
        }
        return Promise.resolve(jsonResponse(200, detail));
      }
      if (listFails) {
        return Promise.resolve(
          jsonResponse(500, { maLoi: 'LOI_HE_THONG', thongBao: 'x' }),
        );
      }
      const q = new URL(url, 'http://localhost').searchParams.get('q');
      const shown = q
        ? items.filter((item) =>
            item.ten.toLowerCase().includes(q.toLowerCase()),
          )
        : items;
      return Promise.resolve(
        jsonResponse(200, {
          items: shown,
          total: shown.length,
          page: 1,
          pageSize: 100,
          soCoBacSi: shown.filter((item) => item.soBacSi > 0).length,
        }),
      );
    }),
  );
  Object.defineProperty(navigator, 'locks', {
    configurable: true,
    value: createFakeLocks(),
  });
  setAuthState({ status: 'unauthenticated' });
});

afterEach(() => {
  resetAuthForTest();
  resetSelectedBranchForTest();
  window.localStorage.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function renderAt(path: string) {
  const router = createMemoryRouter(createAppRoutes(), {
    initialEntries: [path],
  });
  render(<RouterProvider router={router} />);
  return router;
}

const listCalls = () =>
  calls.filter((call) => /\/public\/specialties(\?|$)/.test(call.url));

describe('Trang Chuyên khoa', () => {
  it('TCK-09 hiện tiêu đề, số lượng, thẻ có ảnh (alt), "N bác sĩ" / "Sắp có bác sĩ"', async () => {
    renderAt('/chuyen-khoa');
    expect(
      await screen.findByText(
        '2 chuyên khoa, 1 chuyên khoa hiện đã có bác sĩ.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Khám chuyên khoa' }),
    ).toBeInTheDocument();
    expect(screen.getByAltText('Tim mạch')).toHaveAttribute(
      'src',
      'https://example.com/tim.jpg',
    );
    // Chuyên khoa không ảnh: không có thẻ img
    expect(screen.queryByAltText('Nhi khoa')).not.toBeInTheDocument();
    expect(screen.getByText('2 bác sĩ')).toBeInTheDocument();
    expect(screen.getByText('Sắp có bác sĩ')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Tim mạch/ })).toHaveAttribute(
      'href',
      '/chuyen-khoa/10',
    );
  });

  it('TCK-09 mặc định lọc theo chi nhánh đang chọn và không gắn token (CC-08)', async () => {
    renderAt('/chuyen-khoa');
    await screen.findByText('Tim mạch');
    const first = listCalls()[0];
    expect(new URL(first.url, 'http://x').searchParams.get('chiNhanhId')).toBe(
      '1',
    );
    expect(first.headers.get('Authorization')).toBeNull();
  });

  it('TCK-09 gõ vào ô tìm: gửi q sau khi ngừng gõ, một lần cho một cụm gõ', async () => {
    renderAt('/chuyen-khoa');
    await screen.findByText('Nhi khoa');
    const before = listCalls().length;
    const box = screen.getByRole('searchbox', { name: 'Tìm chuyên khoa' });
    fireEvent.change(box, { target: { value: 't' } });
    fireEvent.change(box, { target: { value: 'tim' } });
    // Đang tải thì danh sách tạm ẩn: chờ đến khi kết quả cuối (chỉ còn Tim mạch) hiện ra. Dùng `waitFor` của Testing Library (không phải `vi.waitFor`) để các cập nhật rơi vào lúc chờ (hẹn giờ 300 ms, ghi URL, tải xong) nằm trong khoảng chờ của nó, không báo thiếu `act`
    await waitFor(() => {
      expect(screen.getByText('Tim mạch')).toBeInTheDocument();
      expect(screen.queryByText('Nhi khoa')).not.toBeInTheDocument();
    });
    const added = listCalls().slice(before);
    expect(
      added.filter(
        (call) => new URL(call.url, 'http://x').searchParams.get('q') === 'tim',
      ),
    ).toHaveLength(1);
    expect(
      added.some(
        (call) => new URL(call.url, 'http://x').searchParams.get('q') === 't',
      ),
    ).toBe(false);
  });

  it('TCK-09 / A1: không có kết quả ⇒ thông báo; "Xoá bộ lọc" xoá từ khoá và về Toàn quốc', async () => {
    renderAt('/chuyen-khoa');
    await screen.findByText('Tim mạch');
    fireEvent.change(screen.getByRole('searchbox'), {
      target: { value: 'zzz' },
    });
    expect(
      await screen.findByText(SPECIALTY_EMPTY_MESSAGE),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Xoá bộ lọc' }));
    expect(await screen.findByText('Tim mạch')).toBeInTheDocument();
    expect(screen.getByRole('searchbox')).toHaveValue('');
    expect(
      JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? 'null'),
    ).toEqual({ chiNhanhId: null, nguon: 'NguoiDung' });
    const last = listCalls().at(-1)!;
    expect(new URL(last.url, 'http://x').searchParams.has('chiNhanhId')).toBe(
      false,
    );
  });

  it('TCK-09 lỗi máy chủ ⇒ thông báo + "Thử lại" tải lại được', async () => {
    listFails = true;
    renderAt('/chuyen-khoa');
    await findPageError(new UnexpectedResponseError(500));
    listFails = false;
    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    expect(await screen.findByText('Tim mạch')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('TCK-09 đang tải ⇒ hiện trạng thái đang tải', () => {
    renderAt('/chuyen-khoa');
    expect(screen.getByRole('status')).toHaveTextContent('Đang tải');
  });

  it('menu "Chuyên khoa" trên header là liên kết tới /chuyen-khoa', async () => {
    renderAt('/');
    const nav = screen.getByRole('navigation', { name: 'Điều hướng chính' });
    expect(
      within(nav).getByRole('link', { name: 'Chuyên khoa' }),
    ).toHaveAttribute('href', '/chuyen-khoa');
  });
});

describe('Trang Chi tiết chuyên khoa', () => {
  it('TCK-10 hiện ảnh, tên, mô tả, số bác sĩ; chưa có giaKhamTu ⇒ ẩn dòng giá', async () => {
    renderAt('/chuyen-khoa/10');
    expect(
      await screen.findByRole('heading', { name: 'Tim mạch' }),
    ).toBeInTheDocument();
    expect(screen.getByAltText('Tim mạch')).toBeInTheDocument();
    expect(screen.getByText('Khám và điều trị bệnh tim.')).toBeInTheDocument();
    expect(screen.getByText('2 bác sĩ')).toBeInTheDocument();
    expect(screen.queryByText(/Giá khám từ/)).not.toBeInTheDocument();
    const url = new URL(
      calls.find((c) => /specialties\/10/.test(c.url))!.url,
      'http://x',
    );
    expect(url.searchParams.get('chiNhanhId')).toBe('1');
  });

  it('TCK-10 có giaKhamTu ⇒ "Giá khám từ 350.000đ · cọc 100.000đ"', async () => {
    detail = { ...TIM_MACH, giaKhamTu: { giaKham: 350000, mucDatCoc: 100000 } };
    renderAt('/chuyen-khoa/10');
    expect(
      await screen.findByText(/Giá khám từ 350\.000đ · cọc 100\.000đ/),
    ).toBeInTheDocument();
  });

  it('TCK-10 không ảnh, không mô tả ⇒ ẩn mô tả, không ảnh vỡ; không bác sĩ ⇒ "Sắp có bác sĩ"', async () => {
    detail = { ...NHI, giaKhamTu: null };
    renderAt('/chuyen-khoa/11');
    expect(
      await screen.findByRole('heading', { name: 'Nhi khoa' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(screen.getByText('Sắp có bác sĩ')).toBeInTheDocument();
    expect(screen.queryByText(/Giá khám từ/)).not.toBeInTheDocument();
  });

  it('TCK-10 404 ⇒ "Không tìm thấy chuyên khoa này." kèm đường về danh sách', async () => {
    detail = 'NOT_FOUND';
    renderAt('/chuyen-khoa/999');
    expect(
      await screen.findByText(SPECIALTY_NOT_FOUND_MESSAGE),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Xem tất cả chuyên khoa' }),
    ).toHaveAttribute('href', '/chuyen-khoa');
  });

  it('TCK-10 lỗi máy chủ (không phải 404) ⇒ thông báo lỗi chung, không nói "không tìm thấy"', async () => {
    detail = 'ERROR';
    renderAt('/chuyen-khoa/10');
    await findPageError(new UnexpectedResponseError(500));
    expect(screen.queryByText(SPECIALTY_NOT_FOUND_MESSAGE)).toBeNull();
  });
});

// Chữ tìm nằm trên URL (Đại chốt 14/12/2026, góp ý của người dùng thử: bấm Back từ trang chi tiết phải về đúng chữ đã tìm). Mã TCK-11 là [đề xuất]. Từ khoá không phải dữ liệu cá nhân.
// Hook dùng chung `use-url-keyword.ts`: chữ đã chuẩn hoá (cắt hai đầu, tối đa 100 ký tự như API) ghi bằng `replace` sau 300 ms, không ghi từng phím.
const specialtyQueries = () =>
  calls
    .filter((call) => /\/public\/specialties(\?|$)/.test(call.url))
    .map((call) => new URL(call.url, 'http://x').searchParams.get('q'));

// Chờ URL đã ghi chữ tìm VÀ danh sách đã tải xong theo chữ đó, trong MỘT lần chờ: kết thúc ca ngay khi URL đổi thì lần tải theo chữ mới rơi ngoài `act` và React báo thiếu `act` (chập chờn theo tốc độ máy)
async function settledAt(
  router: ReturnType<typeof renderAt>,
  search: string,
  q: string | null,
) {
  await waitFor(() => {
    expect(router.state.location.search).toBe(search);
    expect(specialtyQueries().at(-1)).toBe(q);
    expect(screen.queryAllByRole('status')).toHaveLength(0);
  });
}

describe('Trang Chuyên khoa: chữ tìm trên URL', () => {
  it('TCK-11 mở thẳng `?q=` ⇒ ô hiện đúng chữ, MỘT lần tải đầu đã mang `q` (không có lần tải `q` rỗng trước), danh sách đúng', async () => {
    renderAt('/chuyen-khoa?q=tim');
    expect(await screen.findByText('Tim mạch')).toBeInTheDocument();
    expect(screen.getByRole('searchbox')).toHaveValue('tim');
    expect(specialtyQueries()).toEqual(['tim']);
  });

  it('TCK-11 gõ ⇒ KHÔNG ghi từng phím: ba lần gõ liên tiếp chỉ ghi URL MỘT lần, bằng replace, sau khi ngừng gõ; xoá chữ thì khoá `q` biến mất', async () => {
    const router = renderAt('/chuyen-khoa');
    await screen.findByText('Nhi khoa');
    let changes = 0;
    let lastKey = router.state.location.key;
    router.subscribe((state) => {
      if (state.location.key !== lastKey) {
        lastKey = state.location.key;
        changes += 1;
      }
    });
    const box = screen.getByRole('searchbox');
    fireEvent.change(box, { target: { value: 't' } });
    fireEvent.change(box, { target: { value: 'ti' } });
    fireEvent.change(box, { target: { value: 'tim' } });
    // Chưa ngừng gõ đủ lâu: URL chưa đổi
    expect(router.state.location.search).toBe('');
    await settledAt(router, '?q=tim', 'tim');
    expect(changes).toBe(1);
    expect(router.state.historyAction).toBe('REPLACE');

    fireEvent.change(box, { target: { value: '' } });
    await settledAt(router, '', null);
    expect(router.state.historyAction).toBe('REPLACE');
    expect(changes).toBe(2);
  });

  it('TCK-11 chữ được chuẩn hoá: khoảng trắng hai đầu bị cắt; quá 100 ký tự bị cắt còn 100 (cả URL lẫn truy vấn); chữ chỉ toàn khoảng trắng coi như không có', async () => {
    const router = renderAt('/chuyen-khoa');
    await screen.findByText('Nhi khoa');
    const box = screen.getByRole('searchbox');

    fireEvent.change(box, { target: { value: '  tim  ' } });
    await settledAt(router, '?q=tim', 'tim');
    expect(specialtyQueries().at(-1)).toBe('tim');

    fireEvent.change(box, { target: { value: 'a'.repeat(150) } });
    await settledAt(router, `?q=${'a'.repeat(100)}`, 'a'.repeat(100));
    expect(specialtyQueries().at(-1)).toBe('a'.repeat(100));

    fireEvent.change(box, { target: { value: '   ' } });
    await settledAt(router, '', null);
  });

  it('TCK-11 `?q=` chỉ toàn khoảng trắng ⇒ coi như không có: ô trống và không có truy vấn mang `q`', async () => {
    renderAt('/chuyen-khoa?q=%20%20');
    await screen.findByText('Nhi khoa');
    expect(screen.getByRole('searchbox')).toHaveValue('');
    expect(specialtyQueries().filter((q) => q !== null)).toEqual([]);
  });

  it('TCK-11 `?q=` dài 150 ký tự ⇒ ô và truy vấn chỉ giữ 100 ký tự đầu (API từ chối chữ dài hơn)', async () => {
    renderAt(`/chuyen-khoa?q=${'b'.repeat(150)}`);
    await screen.findByRole('searchbox');
    expect(screen.getByRole('searchbox')).toHaveValue('b'.repeat(100));
    expect(specialtyQueries().filter((q) => q !== null)).toEqual([
      'b'.repeat(100),
    ]);
  });

  it('TCK-11 các khoá khác trên URL giữ nguyên khi đổi chữ tìm', async () => {
    const router = renderAt('/chuyen-khoa?tuNguon=zalo');
    await screen.findByText('Nhi khoa');
    fireEvent.change(screen.getByRole('searchbox'), {
      target: { value: 'tim' },
    });
    await settledAt(router, '?tuNguon=zalo&q=tim', 'tim');
  });

  it('TCK-11 chữ tìm chỉ ở URL: không ghi `sessionStorage` và cookie; `localStorage` chỉ có khoá chi nhánh đang chọn', async () => {
    const router = renderAt('/chuyen-khoa');
    await screen.findByText('Nhi khoa');
    fireEvent.change(screen.getByRole('searchbox'), {
      target: { value: 'tim' },
    });
    await settledAt(router, '?q=tim', 'tim');
    expect(Object.keys(window.localStorage)).toEqual([STORAGE_KEY]);
    expect(window.sessionStorage.length).toBe(0);
    expect(document.cookie).toBe('');
  });

  it.each([
    ['nút "Quay lại" ở trang chi tiết', 'button'],
    ['nút Back của trình duyệt', 'navigate'],
  ])(
    'TCK-11 tìm, vào chi tiết rồi quay lại bằng %s ⇒ ô còn chữ đã tìm, URL còn `?q=`, danh sách theo chữ đó',
    async (_name, how) => {
      const router = renderAt('/chuyen-khoa');
      await screen.findByText('Nhi khoa');
      fireEvent.change(screen.getByRole('searchbox'), {
        target: { value: 'tim' },
      });
      await settledAt(router, '?q=tim', 'tim');
      fireEvent.click(await screen.findByRole('link', { name: /Tim mạch/ }));
      // Chờ trang chi tiết hiện đủ trong MỘT lần chờ: nút "Quay lại", danh sách bác sĩ (API giả trả rỗng) và danh sách chi nhánh của ô lọc, hai lần tải song song của phần bác sĩ. Chờ từng thứ riêng thì lần cập nhật cuối rơi vào lượt xả thêm của `findBy` (test/setup.ts) và React báo thiếu `act`
      await waitFor(() => {
        expect(screen.getByRole('link', { name: 'Quay lại' })).toBeVisible();
        expect(screen.getByText(DOCTOR_EMPTY_MESSAGE)).toBeVisible();
        expect(
          screen.getAllByRole('option', { name: BRANCH.ten }).length,
        ).toBeGreaterThan(0);
      });
      expect(router.state.location.pathname).toMatch(/^\/chuyen-khoa\/\d+$/);

      if (how === 'button') {
        fireEvent.click(screen.getByRole('link', { name: 'Quay lại' }));
      } else {
        await act(async () => {
          await router.navigate(-1);
        });
      }
      expect(await screen.findByText('Tim mạch')).toBeInTheDocument();
      expect(router.state.location.pathname).toBe('/chuyen-khoa');
      expect(router.state.location.search).toBe('?q=tim');
      expect(screen.getByRole('searchbox')).toHaveValue('tim');
      expect(specialtyQueries().at(-1)).toBe('tim');
    },
  );

  it('TCK-11 "Xoá bộ lọc" làm sạch URL, xoá ô tìm; chỉ MỘT lần tải thêm và không mang `q`', async () => {
    const router = renderAt('/chuyen-khoa?q=zzz');
    expect(
      await screen.findByText(SPECIALTY_EMPTY_MESSAGE),
    ).toBeInTheDocument();
    const before = specialtyQueries().length;

    fireEvent.click(screen.getByRole('button', { name: 'Xoá bộ lọc' }));
    expect(await screen.findByText('Nhi khoa')).toBeInTheDocument();
    await settledAt(router, '', null);
    expect(screen.getByRole('searchbox')).toHaveValue('');
    expect(specialtyQueries().slice(before)).toEqual([null]);
  });
});

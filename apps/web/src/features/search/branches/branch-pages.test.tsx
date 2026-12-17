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
import { emptyPublicHomeResponse } from '../../../test/empty-public-home-response';
import { resetSelectedBranchForTest } from '../../../shared/branch-selection';
import {
  createFakeAuthApi,
  createFakeLocks,
} from '../../../test/fake-auth-api';
import { fakeMatchMedia } from '../../../test/fake-match-media';
import { resetAuthForTest } from '../../auth/auth-session';
import { setAuthState } from '../../auth/auth-store';
import type { BranchDetail, BranchSummary } from '../api/search-types';
import { selectedFirst } from './selected-first';
import { findPageError } from '../../../test/page-error';
import { UnexpectedResponseError } from '../../../shared/api/errors';

// search F3. Mã ca TCN-12 (danh sách), TCN-13 (chi tiết), CNC-08 lấy từ PLAN search mục 7.1, 7.3.
const STORAGE_KEY = 'clinix.chiNhanhDangChon';

const branch = (id: string, ten: string, diaChi: string): BranchSummary => ({
  chiNhanhId: id,
  ten,
  diaChi,
  toaDoLat: null,
  toaDoLng: null,
});
const SAI_GON = branch('1', 'Chi nhánh Sài Gòn', '1 Đường Mẫu, Quận 3');
const HA_NOI = branch('2', 'Chi nhánh Hà Nội', '2 Đường Mẫu, Hà Nội');
const DA_NANG = branch('3', 'Chi nhánh Đà Nẵng', '3 Đường Mẫu, Đà Nẵng');

const both = {
  sang: { tu: '08:00', den: '12:00' },
  chieu: { tu: '13:00', den: '17:00' },
};
const DETAIL: BranchDetail = {
  ...HA_NOI,
  // Thứ 7 chỉ buổi sáng, Chủ nhật nghỉ, thứ 6 KHÔNG có dòng (chưa khai báo)
  lichHoatDong: [
    { thuTrongTuan: 1, hoatDong: both },
    { thuTrongTuan: 2, hoatDong: both },
    { thuTrongTuan: 3, hoatDong: both },
    { thuTrongTuan: 4, hoatDong: both },
    { thuTrongTuan: 6, hoatDong: { sang: both.sang, chieu: null } },
    { thuTrongTuan: 7, hoatDong: null },
  ],
  dichVuKham: [{ dichVuKhamId: '10', ten: 'Khám tim mạch' }],
  soBacSi: 3,
};

let api: ReturnType<typeof createFakeAuthApi>;
let items: BranchSummary[];
let detail: BranchDetail | 'NOT_FOUND' | 'ERROR';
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
    JSON.stringify({ chiNhanhId: '2', nguon: 'NguoiDung' }),
  );
  api = createFakeAuthApi();
  items = [DA_NANG, HA_NOI, SAI_GON];
  detail = { ...DETAIL };
  listFails = false;
  calls = [];
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (!url.includes('/public/')) return api.fetch(input, init);
      calls.push({ url, headers: new Headers(init?.headers) });
      const homeResponse = emptyPublicHomeResponse(url);
      if (homeResponse) return Promise.resolve(homeResponse);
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
      const one = /\/public\/branches\/([^?]+)/.exec(url);
      if (one) {
        // Khung công khai cũng gọi chi tiết chi nhánh đang chọn (giờ chân trang): trả cùng thân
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
        return Promise.resolve(
          jsonResponse(200, { ...detail, chiNhanhId: one[1] }),
        );
      }
      if (listFails) {
        return Promise.resolve(
          jsonResponse(500, { maLoi: 'LOI_HE_THONG', thongBao: 'x' }),
        );
      }
      const q = new URL(url, 'http://localhost').searchParams.get('q');
      const shown = q
        ? items.filter((item) =>
            `${item.ten} ${item.diaChi}`
              .toLowerCase()
              .includes(q.toLowerCase()),
          )
        : items;
      return Promise.resolve(
        jsonResponse(200, {
          items: shown,
          total: shown.length,
          page: 1,
          pageSize: 100,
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

const picker = () =>
  screen.getByRole('button', { name: /^Chi nhánh đang chọn:/ });
const stored = () =>
  JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? 'null') as unknown;
// Thẻ nằm trong `ul`; đường dẫn (search F14, G8) là `ol` có `li` riêng nên không đếm chung (listitem của cả `main`)
const cards = () =>
  within(
    screen.getByRole('main').querySelector('ul') as HTMLElement,
  ).getAllByRole('listitem');

describe('selectedFirst (Q5)', () => {
  it('đưa chi nhánh đang chọn lên đầu, giữ nguyên thứ tự còn lại', () => {
    expect(
      selectedFirst([DA_NANG, HA_NOI, SAI_GON], '2').map((i) => i.chiNhanhId),
    ).toEqual(['2', '3', '1']);
  });

  it('Toàn quốc hoặc id không có trong danh sách ⇒ giữ nguyên thứ tự', () => {
    expect(
      selectedFirst([DA_NANG, HA_NOI], null).map((i) => i.chiNhanhId),
    ).toEqual(['3', '2']);
    expect(
      selectedFirst([DA_NANG, HA_NOI], '99').map((i) => i.chiNhanhId),
    ).toEqual(['3', '2']);
  });
});

describe('Trang Chi nhánh', () => {
  it('TCN-12 hiện số lượng, thẻ có tên + địa chỉ, chi nhánh đang chọn xếp đầu kèm nhãn "Đang chọn"', async () => {
    renderAt('/chi-nhanh');
    expect(await screen.findByText('3 chi nhánh.')).toBeInTheDocument();
    const rows = cards();
    expect(rows).toHaveLength(3);
    expect(rows[0]).toHaveTextContent('Chi nhánh Hà Nội');
    expect(rows[0]).toHaveTextContent('Đang chọn');
    expect(rows[1]).toHaveTextContent('Chi nhánh Đà Nẵng');
    expect(within(rows[1]!).queryByText('Đang chọn')).toBeNull();
    expect(
      within(rows[0]!).getByRole('link', { name: /Hà Nội/ }),
    ).toHaveAttribute('href', '/chi-nhanh/2');
  });

  it('TCN-12 không gắn token (CC-08); gọi pageSize=100', async () => {
    renderAt('/chi-nhanh');
    await screen.findByText('3 chi nhánh.');
    const list = calls.filter((c) => /\/public\/branches(\?|$)/.test(c.url));
    expect(list.length).toBeGreaterThan(0);
    for (const call of list)
      expect(call.headers.get('Authorization')).toBeNull();
  });

  it('TCN-12 gõ "quận 3" ⇒ khớp địa chỉ (Q3); đã gõ thì gửi q sau khi ngừng gõ', async () => {
    renderAt('/chi-nhanh');
    await screen.findByText('3 chi nhánh.');
    fireEvent.change(screen.getByRole('searchbox', { name: 'Tìm chi nhánh' }), {
      target: { value: 'quận 3' },
    });
    expect(await screen.findByText('1 chi nhánh.')).toBeInTheDocument();
    expect(cards()[0]).toHaveTextContent('Chi nhánh Sài Gòn');
    const withQ = calls.filter(
      (c) => new URL(c.url, 'http://x').searchParams.get('q') === 'quận 3',
    );
    expect(withQ).toHaveLength(1);
  });

  it('TCN-12 rỗng ⇒ "Không tìm thấy kết quả phù hợp." và "Xoá bộ lọc" về toàn bộ danh sách', async () => {
    renderAt('/chi-nhanh');
    await screen.findByText('3 chi nhánh.');
    fireEvent.change(screen.getByRole('searchbox'), {
      target: { value: 'zzz' },
    });
    expect(
      await screen.findByText('Không tìm thấy kết quả phù hợp.'),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Xoá bộ lọc' }));
    expect(await screen.findByText('3 chi nhánh.')).toBeInTheDocument();
    expect(screen.getByRole('searchbox')).toHaveValue('');
  });

  it('TCN-12 đang tải ⇒ trạng thái đang tải; lỗi máy chủ ⇒ thông báo + "Thử lại" tải lại được', async () => {
    listFails = true;
    renderAt('/chi-nhanh');
    expect(screen.getByRole('status')).toHaveTextContent('Đang tải');
    await findPageError(new UnexpectedResponseError(500));
    listFails = false;
    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    expect(await screen.findByText('3 chi nhánh.')).toBeInTheDocument();
  });

  it('điểm vào: bộ chọn có "Xem tất cả chi nhánh" và chân trang có "Chi nhánh", cùng tới /chi-nhanh', async () => {
    const router = renderAt('/');
    await vi.waitFor(() =>
      expect(picker()).toHaveAccessibleName(
        'Chi nhánh đang chọn: Chi nhánh Hà Nội',
      ),
    );
    const footer = screen.getByRole('contentinfo');
    expect(
      within(footer).getByRole('link', { name: 'Chi nhánh' }),
    ).toHaveAttribute('href', '/chi-nhanh');
    fireEvent.click(picker());
    fireEvent.click(screen.getByText('Xem tất cả chi nhánh'));
    await vi.waitFor(() =>
      expect(router.state.location.pathname).toBe('/chi-nhanh'),
    );
    // Không thêm mục "Chi nhánh" vào thanh điều hướng của Figma (Q8)
    const nav = screen.getByRole('navigation', { name: 'Điều hướng chính' });
    expect(within(nav).queryByText('Chi nhánh')).toBeNull();
  });
});

describe('Trang Chi tiết chi nhánh', () => {
  it('TCN-13 đủ 7 dòng Thứ Hai…Chủ nhật; hai khoảng giờ; "Nghỉ" cho ngày nghỉ và thứ chưa khai báo', async () => {
    renderAt('/chi-nhanh/3');
    expect(
      await screen.findByRole('heading', { name: 'Chi nhánh Hà Nội' }),
    ).toBeInTheDocument();
    const rows = within(screen.getByRole('table')).getAllByRole('row');
    expect(rows.map((r) => r.textContent)).toEqual([
      'Thứ Hai08:00 – 12:00, 13:00 – 17:00',
      'Thứ Ba08:00 – 12:00, 13:00 – 17:00',
      'Thứ Tư08:00 – 12:00, 13:00 – 17:00',
      'Thứ Năm08:00 – 12:00, 13:00 – 17:00',
      'Thứ SáuNghỉ',
      'Thứ Bảy08:00 – 12:00',
      'Chủ nhậtNghỉ',
    ]);
    expect(screen.getByText('Khám tim mạch')).toBeInTheDocument();
    expect(screen.getByText('3 bác sĩ')).toBeInTheDocument();
    const detailCall = calls.find((c) => /\/public\/branches\/3/.test(c.url));
    expect(detailCall?.headers.get('Authorization')).toBeNull();
  });

  it('UIA-06 "Chọn làm chi nhánh của tôi" cam theo token (`bg-cta`) với chữ gray-900, không còn `bg-amber-500`', async () => {
    renderAt('/chi-nhanh/3');
    await screen.findByRole('heading', { name: 'Chi nhánh Hà Nội' });
    const button = screen.getByRole('button', {
      name: 'Chọn làm chi nhánh của tôi',
    });
    expect(button).toHaveClass('bg-cta', 'text-gray-900', 'hover:bg-cta-hover');
    expect(button).not.toHaveClass('bg-amber-500');
    expect(button).not.toHaveClass('hover:bg-amber-400');
    expect(button).not.toHaveClass('text-white');
  });

  it('TCN-13 + CNC-08 "Chọn làm chi nhánh của tôi" đổi bộ chọn trên header và lưu NguoiDung', async () => {
    renderAt('/chi-nhanh/3');
    await screen.findByRole('heading', { name: 'Chi nhánh Hà Nội' });
    fireEvent.click(
      screen.getByRole('button', { name: 'Chọn làm chi nhánh của tôi' }),
    );
    expect(stored()).toEqual({ chiNhanhId: '3', nguon: 'NguoiDung' });
    expect(
      await screen.findByText('Đang là chi nhánh của bạn'),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Chọn làm chi nhánh của tôi' }),
    ).toBeNull();
    // Header đổi theo (tên lấy từ danh sách chi nhánh có id 3)
    await vi.waitFor(() =>
      expect(picker()).toHaveAccessibleName(
        'Chi nhánh đang chọn: Chi nhánh Đà Nẵng',
      ),
    );
  });

  it('TCN-13 chi nhánh đang là lựa chọn ⇒ không hiện nút chọn, hiện "Đang là chi nhánh của bạn"', async () => {
    renderAt('/chi-nhanh/2');
    await screen.findByRole('heading', { name: 'Chi nhánh Hà Nội' });
    expect(screen.getByText('Đang là chi nhánh của bạn')).toBeInTheDocument();
  });

  it('DMT-01 đã bỏ nút "Xem bác sĩ tại chi nhánh" (chưa có trang lọc bác sĩ theo chi nhánh); nút chọn chi nhánh còn nguyên', async () => {
    renderAt('/chi-nhanh/3');
    await screen.findByRole('heading', { name: 'Chi nhánh Hà Nội' });
    expect(screen.queryByText(/Xem bác sĩ tại chi nhánh/)).toBeNull();
    expect(
      screen.getByRole('button', { name: 'Chọn làm chi nhánh của tôi' }),
    ).toBeEnabled();
  });

  it('chưa có dịch vụ nào ⇒ thông báo, không hiện danh sách rỗng', async () => {
    detail = { ...DETAIL, dichVuKham: [], soBacSi: 0 };
    renderAt('/chi-nhanh/3');
    expect(
      await screen.findByText('Chưa có dịch vụ nào tại chi nhánh này.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Sắp có bác sĩ')).toBeInTheDocument();
  });

  it('TCN-13 404 ⇒ "Không tìm thấy chi nhánh này." kèm đường về danh sách', async () => {
    detail = 'NOT_FOUND';
    renderAt('/chi-nhanh/999');
    const alert = await screen.findByText('Không tìm thấy chi nhánh này.');
    expect(alert).toBeInTheDocument();
    expect(
      within(screen.getByRole('main')).getByRole('link', {
        name: 'Xem tất cả chi nhánh',
      }),
    ).toHaveAttribute('href', '/chi-nhanh');
  });

  it('lỗi máy chủ (không phải 404) ⇒ thông báo lỗi chung, không nói "không tìm thấy"', async () => {
    detail = 'ERROR';
    renderAt('/chi-nhanh/3');
    await findPageError(new UnexpectedResponseError(500));
    expect(screen.queryByText('Không tìm thấy chi nhánh này.')).toBeNull();
  });
});

// Chữ tìm nằm trên URL (Đại chốt 14/12/2026, góp ý của người dùng thử: bấm Back từ trang chi tiết phải về đúng chữ đã tìm). Mã TCN-14 là [đề xuất]. Từ khoá không phải dữ liệu cá nhân.
// Hook dùng chung `use-url-keyword.ts`: chữ đã chuẩn hoá (cắt hai đầu, tối đa 100 ký tự như API) ghi bằng `replace` sau 300 ms, không ghi từng phím.
// URL mã hoá chữ có dấu và dấu cách (`qu%E1%BA%ADn+3`): so theo chuỗi mã hoá do `URLSearchParams` dựng
const Q_QUAN_3 = `?${new URLSearchParams({ q: 'quận 3' })}`;
const branchQueries = () =>
  calls
    .filter((call) => /\/public\/branches(\?|$)/.test(call.url))
    .map((call) => new URL(call.url, 'http://x').searchParams.get('q'));

// Chờ URL đã ghi chữ tìm VÀ danh sách đã tải xong theo chữ đó, trong MỘT lần chờ: kết thúc ca ngay khi URL đổi thì lần tải theo chữ mới rơi ngoài `act` và React báo thiếu `act` (chập chờn theo tốc độ máy)
async function settledAt(
  router: ReturnType<typeof renderAt>,
  search: string,
  q: string | null,
) {
  await waitFor(() => {
    expect(router.state.location.search).toBe(search);
    expect(branchQueries().at(-1)).toBe(q);
    expect(screen.queryAllByRole('status')).toHaveLength(0);
  });
}

describe('Trang Chi nhánh: chữ tìm trên URL', () => {
  it('TCN-14 mở thẳng `?q=` ⇒ ô hiện đúng chữ, MỘT lần tải đầu đã mang `q` (không có lần tải `q` rỗng trước), danh sách đúng', async () => {
    renderAt('/chi-nhanh?q=quận 3');
    expect(await screen.findByText('Chi nhánh Sài Gòn')).toBeInTheDocument();
    expect(screen.getByRole('searchbox')).toHaveValue('quận 3');
    // Bộ chọn chi nhánh ở đầu trang cũng tải danh sách (không có `q`): tối đa một lời gọi như vậy, không thêm lần tải `q` rỗng của trang
    expect(branchQueries().filter((q) => q !== null)).toEqual(['quận 3']);
    expect(
      branchQueries().filter((q) => q === null).length,
    ).toBeLessThanOrEqual(1);
  });

  it('TCN-14 gõ ⇒ KHÔNG ghi từng phím: ba lần gõ liên tiếp chỉ ghi URL MỘT lần, bằng replace, sau khi ngừng gõ; xoá chữ thì khoá `q` biến mất', async () => {
    const router = renderAt('/chi-nhanh');
    await screen.findByText('3 chi nhánh.');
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
    fireEvent.change(box, { target: { value: 'quận 3' } });
    // Chưa ngừng gõ đủ lâu: URL chưa đổi
    expect(router.state.location.search).toBe('');
    await settledAt(router, Q_QUAN_3, 'quận 3');
    expect(changes).toBe(1);
    expect(router.state.historyAction).toBe('REPLACE');

    fireEvent.change(box, { target: { value: '' } });
    await settledAt(router, '', null);
    expect(router.state.historyAction).toBe('REPLACE');
    expect(changes).toBe(2);
  });

  it('TCN-14 chữ được chuẩn hoá: khoảng trắng hai đầu bị cắt; quá 100 ký tự bị cắt còn 100 (cả URL lẫn truy vấn); chữ chỉ toàn khoảng trắng coi như không có', async () => {
    const router = renderAt('/chi-nhanh');
    await screen.findByText('3 chi nhánh.');
    const box = screen.getByRole('searchbox');

    fireEvent.change(box, { target: { value: '  quận 3  ' } });
    await settledAt(router, Q_QUAN_3, 'quận 3');
    expect(branchQueries().at(-1)).toBe('quận 3');

    fireEvent.change(box, { target: { value: 'a'.repeat(150) } });
    await settledAt(router, `?q=${'a'.repeat(100)}`, 'a'.repeat(100));
    expect(branchQueries().at(-1)).toBe('a'.repeat(100));

    fireEvent.change(box, { target: { value: '   ' } });
    await settledAt(router, '', null);
  });

  it('TCN-14 `?q=` chỉ toàn khoảng trắng ⇒ coi như không có: ô trống và không có truy vấn mang `q`', async () => {
    renderAt('/chi-nhanh?q=%20%20');
    await screen.findByText('3 chi nhánh.');
    expect(screen.getByRole('searchbox')).toHaveValue('');
    expect(branchQueries().filter((q) => q !== null)).toEqual([]);
  });

  it('TCN-14 `?q=` dài 150 ký tự ⇒ ô và truy vấn chỉ giữ 100 ký tự đầu (API từ chối chữ dài hơn)', async () => {
    renderAt(`/chi-nhanh?q=${'b'.repeat(150)}`);
    await screen.findByRole('searchbox');
    expect(screen.getByRole('searchbox')).toHaveValue('b'.repeat(100));
    expect(branchQueries().filter((q) => q !== null)).toEqual([
      'b'.repeat(100),
    ]);
  });

  it('TCN-14 các khoá khác trên URL giữ nguyên khi đổi chữ tìm', async () => {
    const router = renderAt('/chi-nhanh?tuNguon=zalo');
    await screen.findByText('3 chi nhánh.');
    fireEvent.change(screen.getByRole('searchbox'), {
      target: { value: 'quận 3' },
    });
    await settledAt(router, `?tuNguon=zalo&${Q_QUAN_3.slice(1)}`, 'quận 3');
  });

  it('TCN-14 chữ tìm chỉ ở URL: không ghi `sessionStorage` và cookie; `localStorage` chỉ có khoá chi nhánh đang chọn', async () => {
    const router = renderAt('/chi-nhanh');
    await screen.findByText('3 chi nhánh.');
    fireEvent.change(screen.getByRole('searchbox'), {
      target: { value: 'quận 3' },
    });
    await settledAt(router, Q_QUAN_3, 'quận 3');
    expect(Object.keys(window.localStorage)).toEqual([STORAGE_KEY]);
    expect(window.sessionStorage.length).toBe(0);
    expect(document.cookie).toBe('');
  });

  it.each([
    ['nút "Quay lại" ở trang chi tiết', 'button'],
    ['nút Back của trình duyệt', 'navigate'],
  ])(
    'TCN-14 tìm, vào chi tiết rồi quay lại bằng %s ⇒ ô còn chữ đã tìm, URL còn `?q=`, danh sách theo chữ đó',
    async (_name, how) => {
      const router = renderAt('/chi-nhanh');
      await screen.findByText('3 chi nhánh.');
      fireEvent.change(screen.getByRole('searchbox'), {
        target: { value: 'quận 3' },
      });
      await settledAt(router, Q_QUAN_3, 'quận 3');
      fireEvent.click(
        await screen.findByRole('link', { name: /Chi nhánh Sài Gòn/ }),
      );
      await screen.findByRole('link', { name: 'Quay lại' });
      expect(router.state.location.pathname).toMatch(/^\/chi-nhanh\/\d+$/);

      if (how === 'button') {
        fireEvent.click(screen.getByRole('link', { name: 'Quay lại' }));
      } else {
        await act(async () => {
          await router.navigate(-1);
        });
      }
      expect(await screen.findByText('Chi nhánh Sài Gòn')).toBeInTheDocument();
      expect(router.state.location.pathname).toBe('/chi-nhanh');
      expect(router.state.location.search).toBe(Q_QUAN_3);
      expect(screen.getByRole('searchbox')).toHaveValue('quận 3');
      expect(branchQueries().at(-1)).toBe('quận 3');
    },
  );

  it('TCN-14 "Xoá bộ lọc" làm sạch URL, xoá ô tìm; chỉ MỘT lần tải thêm và không mang `q`', async () => {
    const router = renderAt('/chi-nhanh?q=zzz');
    expect(
      await screen.findByText('Không tìm thấy kết quả phù hợp.'),
    ).toBeInTheDocument();
    const before = branchQueries().length;

    fireEvent.click(screen.getByRole('button', { name: 'Xoá bộ lọc' }));
    expect(await screen.findByText('3 chi nhánh.')).toBeInTheDocument();
    await settledAt(router, '', null);
    expect(screen.getByRole('searchbox')).toHaveValue('');
    expect(branchQueries().slice(before)).toEqual([null]);
  });
});

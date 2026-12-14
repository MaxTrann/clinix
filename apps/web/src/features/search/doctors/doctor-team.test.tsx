import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { createAppRoutes } from '../../../router/routes';
import { resetSelectedBranchForTest } from '../../../shared/branch-selection';
import { setSelectedBranch } from '../../../shared/branch-selection/selected-branch-store';
import {
  createFakeAuthApi,
  createFakeLocks,
} from '../../../test/fake-auth-api';
import { resetAuthForTest } from '../../auth/auth-session';
import { setAuthState } from '../../auth/auth-store';
import type { DoctorItem, SpecialtySummary } from '../api/search-types';
import { FOOTER_SPECIALTY_COUNT } from '../shell/public-footer';
import { DOCTOR_EMPTY_MESSAGE } from './doctor-results';

// search F6. Mã ca TBS-21 (PLAN search mục 7.4): "Đội ngũ bác sĩ" và danh sách trong chi tiết chuyên khoa
// dùng cùng thẻ/bộ lọc, không bắt chọn dịch vụ.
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
    chiNhanhId: '1',
    ten: 'Chi nhánh Sài Gòn',
    diaChi: '1 Đường Mẫu',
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

let api: ReturnType<typeof createFakeAuthApi>;
let doctors: DoctorItem[];
let doctorTotal: number | null;
let serviceList: { dichVuKhamId: string; ten: string }[] | null;
let doctorCalls: URL[];
let specialtiesFail: boolean;

const jsonResponse = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

beforeEach(() => {
  resetAuthForTest();
  resetSelectedBranchForTest();
  window.localStorage.clear();
  window.localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({ chiNhanhId: '1', nguon: 'NguoiDung' }),
  );
  api = createFakeAuthApi();
  doctors = [DOCTOR];
  doctorTotal = null;
  serviceList = [{ dichVuKhamId: '20', ten: 'Khám tim mạch' }];
  doctorCalls = [];
  specialtiesFail = false;
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(String(input), 'http://localhost');
      const path = url.pathname;
      if (!path.includes('/public/')) return api.fetch(input, init);
      // Chân trang (search F14, G4) tự tải 8 chuyên khoa đầu; ca của trang này không xét cột đó nên trả rỗng
      if (
        path.endsWith('/public/specialties') &&
        url.searchParams.get('pageSize') === String(FOOTER_SPECIALTY_COUNT)
      )
        return jsonResponse(200, {
          items: [],
          total: 0,
          page: 1,
          pageSize: FOOTER_SPECIALTY_COUNT,
          soCoBacSi: 0,
        });
      if (path.endsWith('/public/clinic-info')) {
        return jsonResponse(200, {
          tenThuongHieu: 'CLINIX',
          diaChiTruSo: null,
          duongDayNong: null,
          email: null,
        });
      }
      if (path.endsWith('/public/branches')) {
        return jsonResponse(200, {
          items: [BRANCH],
          total: 1,
          page: 1,
          pageSize: 100,
        });
      }
      if (path.endsWith('/public/doctors')) {
        doctorCalls.push(url);
        return jsonResponse(200, {
          items: doctors,
          total: doctorTotal ?? doctors.length,
          page: Number(url.searchParams.get('page') ?? '1'),
          pageSize: 20,
        });
      }
      if (path.endsWith('/public/services')) {
        return serviceList === null
          ? jsonResponse(500, { maLoi: 'LOI_HE_THONG', thongBao: 'x' })
          : jsonResponse(200, { items: serviceList });
      }
      if (path.endsWith('/public/specialties')) {
        if (specialtiesFail) {
          return jsonResponse(500, { maLoi: 'LOI_HE_THONG', thongBao: 'x' });
        }
        return jsonResponse(200, {
          items: [TIM_MACH, NHI],
          total: 2,
          page: 1,
          pageSize: 100,
          soCoBacSi: 1,
        });
      }
      if (/\/public\/specialties\/10$/.test(path)) {
        return jsonResponse(200, { ...TIM_MACH });
      }
      return jsonResponse(404, { maLoi: 'KHONG_TIM_THAY', thongBao: 'x' });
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

describe('Trang Đội ngũ bác sĩ', () => {
  it('TCH-05 / Q20: gợi ý dịch vụ lọc bác sĩ bằng id từ URL; đổi dịch vụ trên cùng trang không giữ bộ lọc cũ', async () => {
    const router = renderAt('/bac-si?dichVuKhamId=20');
    await screen.findByText(/Nguyễn Minh Anh/);
    expect(doctorCalls[0].searchParams.get('dichVuKhamId')).toBe('20');
    await act(async () => {
      await router.navigate('/bac-si?dichVuKhamId=21');
    });
    await waitFor(() =>
      expect(doctorCalls.at(-1)?.searchParams.get('dichVuKhamId')).toBe('21'),
    );
    await act(async () => {
      await router.navigate('/bac-si?q=tim');
    });
    await waitFor(() =>
      expect(doctorCalls.at(-1)?.searchParams.get('q')).toBe('tim'),
    );
    expect(doctorCalls.at(-1)?.searchParams.has('dichVuKhamId')).toBe(false);
  });

  it('TBS-21 hiện bác sĩ ngay, không bắt chọn dịch vụ; cùng thẻ với F5', async () => {
    renderAt('/bac-si');
    expect(
      await screen.findByRole('heading', { name: 'Đội ngũ bác sĩ' }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole('heading', { name: 'ThS.BS. Nguyễn Minh Anh' }),
    ).toBeInTheDocument();
    expect(screen.getByText('4.3 (7 đánh giá)')).toBeInTheDocument();
    const first = doctorCalls[0];
    expect(first.searchParams.has('dichVuKhamId')).toBe(false);
    expect(first.searchParams.get('chiNhanhId')).toBe('1');
    expect(first.searchParams.has('chuyenKhoaId')).toBe(false);
  });

  it('TBS-21 có ô tìm theo tên hoặc chuyên khoa, ô chuyên khoa, chi nhánh, giá, đánh giá, sắp xếp', async () => {
    renderAt('/bac-si');
    await screen.findByText(/Nguyễn Minh Anh/);
    expect(
      screen.getByPlaceholderText('Tìm theo tên bác sĩ hoặc chuyên khoa'),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole('option', { name: 'Nhi khoa' }),
    ).toBeInTheDocument();
    for (const label of [
      'Chuyên khoa',
      'Chi nhánh',
      'Giá từ (đ)',
      'Giá đến (đ)',
      'Đánh giá',
      'Sắp xếp',
    ]) {
      expect(screen.getByLabelText(label)).toBeInTheDocument();
    }
  });

  it('TBS-21 chọn chuyên khoa hoặc gõ từ khoá ⇒ gọi lại API với đúng tham số', async () => {
    renderAt('/bac-si');
    await screen.findByText(/Nguyễn Minh Anh/);
    await screen.findByRole('option', { name: 'Nhi khoa' });
    fireEvent.change(screen.getByLabelText('Chuyên khoa'), {
      target: { value: '11' },
    });
    await waitFor(() =>
      expect(
        doctorCalls[doctorCalls.length - 1].searchParams.get('chuyenKhoaId'),
      ).toBe('11'),
    );
    fireEvent.change(
      screen.getByPlaceholderText('Tìm theo tên bác sĩ hoặc chuyên khoa'),
      { target: { value: 'tim' } },
    );
    await waitFor(() =>
      expect(doctorCalls[doctorCalls.length - 1].searchParams.get('q')).toBe(
        'tim',
      ),
    );
  });

  it('UIA-05 Đội ngũ bác sĩ: gõ "500000" ở "Giá từ (đ)" hiện "500.000" và API nhận giaTu=500000; dán "2.000.000" ở "Giá đến (đ)" gửi giaDen=2000000', async () => {
    renderAt('/bac-si');
    await screen.findByText(/Nguyễn Minh Anh/);
    fireEvent.change(screen.getByLabelText('Giá từ (đ)'), {
      target: { value: '500000' },
    });
    const to = screen.getByLabelText('Giá đến (đ)');
    to.focus();
    fireEvent.paste(to, { clipboardData: { getData: () => '2.000.000' } });
    expect(screen.getByLabelText('Giá từ (đ)')).toHaveValue('500.000');
    expect(to).toHaveValue('2.000.000');
    await waitFor(() => {
      const last = doctorCalls[doctorCalls.length - 1];
      expect(last.searchParams.get('giaTu')).toBe('500000');
      expect(last.searchParams.get('giaDen')).toBe('2000000');
    });
  });

  it('TBS-21 rỗng: thông báo + "Xoá bộ lọc", không gợi ý chọn dịch vụ', async () => {
    doctors = [];
    renderAt('/bac-si');
    expect(await screen.findByText(DOCTOR_EMPTY_MESSAGE)).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Xoá bộ lọc' }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/chọn dịch vụ khác/)).not.toBeInTheDocument();
  });

  it('TBS-22 không tải được danh sách chuyên khoa: danh sách bác sĩ vẫn dùng được', async () => {
    specialtiesFail = true;
    renderAt('/bac-si');
    expect(await screen.findByText(/Nguyễn Minh Anh/)).toBeInTheDocument();
    expect(
      screen.getByRole('option', { name: 'Tất cả chuyên khoa' }),
    ).toBeInTheDocument();
  });
});

describe('Đội ngũ bác sĩ: lọc theo dịch vụ từ trang chủ (rà soát mục 6)', () => {
  const lastCall = () => doctorCalls[doctorCalls.length - 1].searchParams;
  const dropButton = () =>
    screen.queryByRole('button', { name: 'Bỏ lọc dịch vụ' });

  it('TCH-05 ghi tên dịch vụ đang lọc; "Bỏ lọc dịch vụ" gọi lại không còn `dichVuKhamId` và giữ bộ lọc khác', async () => {
    const router = renderAt('/bac-si?dichVuKhamId=20');
    expect(
      await screen.findByText('Dịch vụ: Khám tim mạch'),
    ).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Giá từ (đ)'), {
      target: { value: '500000' },
    });
    await waitFor(() => expect(lastCall().get('giaTu')).toBe('500000'));
    fireEvent.click(dropButton()!);
    await waitFor(() => expect(lastCall().has('dichVuKhamId')).toBe(false));
    expect(lastCall().get('giaTu')).toBe('500000');
    expect(screen.getByLabelText('Giá từ (đ)')).toHaveValue('500.000');
    expect(screen.queryByText(/Dịch vụ:/)).toBeNull();
    expect(dropButton()).toBeNull();
    // Đổi 14/12/2026: bộ lọc giá đã lên URL (`giaTu`), chỉ khoá `dichVuKhamId` bị bỏ; trước đây URL trống vì bộ lọc chỉ nằm trong state
    expect(router.state.location.search).toBe('?giaTu=500000');
  });

  it.each([
    ['không có tên dịch vụ trong danh sách', [] as typeof serviceList],
    ['tải danh sách dịch vụ lỗi', null],
  ])('TCH-05 %s: nhãn chung vẫn hiện kèm nút bỏ lọc', async (_name, list) => {
    serviceList = list;
    renderAt('/bac-si?dichVuKhamId=20');
    expect(
      await screen.findByText('Đang lọc theo dịch vụ đã chọn'),
    ).toBeInTheDocument();
    expect(dropButton()).toBeInTheDocument();
  });

  it('TBS-21 rỗng khi đang lọc dịch vụ: "Xoá bộ lọc" bỏ luôn dịch vụ, chi nhánh về "Tất cả chi nhánh"', async () => {
    doctors = [];
    renderAt('/bac-si?dichVuKhamId=20');
    await screen.findByText(DOCTOR_EMPTY_MESSAGE);
    fireEvent.click(screen.getByRole('button', { name: 'Xoá bộ lọc' }));
    await waitFor(() => {
      expect(lastCall().has('dichVuKhamId')).toBe(false);
      expect(lastCall().has('chiNhanhId')).toBe(false);
    });
    expect(dropButton()).toBeNull();
    expect(screen.getByLabelText('Chi nhánh')).toHaveValue('');
  });

  it('TCH-05 không lọc dịch vụ thì không có nhãn lọc', async () => {
    renderAt('/bac-si');
    await screen.findByText(/Nguyễn Minh Anh/);
    expect(dropButton()).toBeNull();
    expect(screen.queryByText(/Đang lọc theo dịch vụ/)).toBeNull();
  });

  it('TBS-17 đổi chi nhánh ở đầu trang khi đang ở trang 2 ⇒ về trang 1, không gọi chi nhánh mới với trang 2 (rà soát mục 9)', async () => {
    doctorTotal = 25;
    renderAt('/bac-si');
    fireEvent.click(await screen.findByRole('button', { name: 'Trang sau' }));
    await waitFor(() => expect(lastCall().get('page')).toBe('2'));
    act(() => setSelectedBranch({ chiNhanhId: '2', nguon: 'NguoiDung' }));
    await waitFor(() => expect(lastCall().get('chiNhanhId')).toBe('2'));
    expect(lastCall().get('page')).toBe('1');
    expect(
      doctorCalls.filter(
        (url) =>
          url.searchParams.get('chiNhanhId') === '2' &&
          url.searchParams.get('page') !== '1',
      ),
    ).toHaveLength(0);
    expect(await screen.findByText('Trang 1/2')).toBeInTheDocument();
  });
});

describe('Chi tiết chuyên khoa: bác sĩ của chuyên khoa', () => {
  it('TBS-21 danh sách chỉ của chuyên khoa đó, cố định chuyên khoa, không có ô chọn chuyên khoa', async () => {
    renderAt('/chuyen-khoa/10');
    expect(
      await screen.findByRole('heading', {
        name: 'Bác sĩ chuyên khoa Tim mạch',
      }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole('heading', { name: 'ThS.BS. Nguyễn Minh Anh' }),
    ).toBeInTheDocument();
    const first = doctorCalls[0];
    expect(first.searchParams.get('chuyenKhoaId')).toBe('10');
    expect(first.searchParams.has('dichVuKhamId')).toBe(false);
    expect(screen.queryByLabelText('Chuyên khoa')).not.toBeInTheDocument();
  });

  it('UIA-05 Chi tiết chuyên khoa: ô giá hiện "500.000", API nhận giaTu=500000 và vẫn giữ chuyên khoa', async () => {
    renderAt('/chuyen-khoa/10');
    await screen.findByText(/Nguyễn Minh Anh/);
    fireEvent.change(screen.getByLabelText('Giá từ (đ)'), {
      target: { value: '500000' },
    });
    expect(screen.getByLabelText('Giá từ (đ)')).toHaveValue('500.000');
    await waitFor(() => {
      const last = doctorCalls[doctorCalls.length - 1];
      expect(last.searchParams.get('giaTu')).toBe('500000');
      expect(last.searchParams.get('chuyenKhoaId')).toBe('10');
    });
  });

  it('TBS-21 đổi bộ lọc vẫn giữ chuyên khoa', async () => {
    renderAt('/chuyen-khoa/10');
    await screen.findByText(/Nguyễn Minh Anh/);
    fireEvent.change(screen.getByLabelText('Sắp xếp'), {
      target: { value: 'giaTangDan' },
    });
    await waitFor(() => {
      const last = doctorCalls[doctorCalls.length - 1];
      expect(last.searchParams.get('sapXep')).toBe('giaTangDan');
      expect(last.searchParams.get('chuyenKhoaId')).toBe('10');
    });
  });
});

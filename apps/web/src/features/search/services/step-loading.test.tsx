import { act, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import * as api from '../api/search-service';
import type { ServiceGroupItem, ServiceItem } from '../api/search-types';
import { resetSelectedBranchForTest } from '../../../shared/branch-selection';
import { resetAuthForTest } from '../../auth/auth-session';
import { setAuthState } from '../../auth/auth-store';
import { DoctorListPage } from '../doctors/doctor-list-page';
import { STEP_LOADING_MIN_HEIGHT } from '../layout';
import { ServiceGroupPage } from './service-group-page';
import { ServiceListPage } from './service-list-page';

vi.mock('../api/search-service');

// Góp ý của Trung (18/12/2026): chân trang không nổi lên giữa màn hình lúc bước 1–3 đang tải. Mã UIS-34 là [đề xuất] (chưa có trong PLAN search F14).
// Mức W (`css: false`): khoá LỚP giữ chỗ và lúc nào có; số đo thật của chân trang (Chrome) ghi ở docs/features/search/TRACKING.md.
const GROUPS: ServiceGroupItem[] = [
  {
    nhomDichVuId: '1',
    ten: 'Khám chuyên khoa',
    soDichVu: 8,
    giaTu: '200000.00',
    sapTrienKhai: false,
    moTa: null,
  },
];
const SERVICES: ServiceItem[] = [
  {
    dichVuKhamId: '10',
    ten: 'Tim mạch',
    nhomDichVu: { id: '1', ten: 'Khám chuyên khoa' },
    thoiLuong: 30,
    giaMacDinh: '300000.00',
    mucDatCoc: '100000.00',
    soBacSi: 2,
    moTa: null,
    anhChuyenKhoa: null,
  },
];
const NO_DOCTORS = { items: [], total: 0, page: 1, pageSize: 20 };

// Giữ một lời gọi cho tới khi test cho chạy tiếp
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((ok, fail) => {
    resolve = ok;
    reject = fail;
  });
  return { promise, resolve, reject };
}

beforeEach(() => {
  vi.resetAllMocks();
  resetAuthForTest();
  setAuthState({ status: 'unauthenticated' });
  window.localStorage.clear();
  resetSelectedBranchForTest();
  vi.mocked(api.getServiceGroups).mockResolvedValue({ items: GROUPS });
  vi.mocked(api.getServices).mockResolvedValue({ items: SERVICES });
  vi.mocked(api.getDoctors).mockResolvedValue(NO_DOCTORS);
  vi.mocked(api.getBranches).mockResolvedValue({
    items: [],
    total: 0,
    page: 1,
    pageSize: 100,
  });
});

// Mọi phần tử trong trang đang mang lớp giữ chỗ
const held = () =>
  Array.from(
    document.querySelectorAll(`[class~="${STEP_LOADING_MIN_HEIGHT}"]`),
  ) as HTMLElement[];

function openAt(path: string, route: string, element: React.ReactNode) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path={route} element={element} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('vùng giữ chỗ khi bước 1–3 đang tải (UIS-34)', () => {
  it('UIS-34 hằng giữ chỗ là cao tối thiểu 70% chiều cao màn hình nhỏ (`svh`), không phải số điểm ảnh cố định', () => {
    expect(STEP_LOADING_MIN_HEIGHT).toBe('min-h-[70svh]');
  });

  it('UIS-34 bước 1: đang tải ⇒ vùng danh sách giữ chỗ, chứa dòng "Đang tải..."; xong ⇒ hết giữ chỗ', async () => {
    const groups = deferred<{ items: ServiceGroupItem[] }>();
    vi.mocked(api.getServiceGroups).mockReturnValue(groups.promise);
    openAt('/dat-lich', '/dat-lich', <ServiceGroupPage />);

    const loading = await screen.findByRole('status');
    expect(loading).toHaveTextContent('Đang tải...');
    expect(held()).toHaveLength(1);
    expect(held()[0]).toContainElement(loading);
    expect(held()[0]).toHaveClass('mt-6');

    await act(async () => groups.resolve({ items: GROUPS }));
    await screen.findByText('Khám chuyên khoa');
    expect(held()).toHaveLength(0);
  });

  it('UIS-34 bước 1: lỗi tải ⇒ không giữ chỗ (hộp lỗi nằm sát nội dung, không đẩy chân trang đi)', async () => {
    const groups = deferred<{ items: ServiceGroupItem[] }>();
    vi.mocked(api.getServiceGroups).mockReturnValue(groups.promise);
    openAt('/dat-lich', '/dat-lich', <ServiceGroupPage />);
    await screen.findByRole('status');
    expect(held()).toHaveLength(1);

    await act(async () => groups.reject(new Error('Lỗi giả')));
    await screen.findByRole('alert');
    expect(held()).toHaveLength(0);
  });

  it('UIS-34 bước 2: đang tải dịch vụ ⇒ vùng danh sách giữ chỗ; xong ⇒ hết giữ chỗ', async () => {
    const services = deferred<{ items: ServiceItem[] }>();
    vi.mocked(api.getServices).mockReturnValue(services.promise);
    openAt('/dat-lich/nhom/1', '/dat-lich/nhom/:groupId', <ServiceListPage />);

    const loading = await screen.findByRole('status');
    expect(held()).toHaveLength(1);
    expect(held()[0]).toContainElement(loading);

    await act(async () => services.resolve({ items: SERVICES }));
    await screen.findByText('Tim mạch');
    expect(held()).toHaveLength(0);
  });

  it('UIS-34 bước 3: đang tải DANH SÁCH BÁC SĨ ⇒ vùng kết quả giữ chỗ; xong ⇒ hết giữ chỗ', async () => {
    const doctors = deferred<typeof NO_DOCTORS>();
    vi.mocked(api.getDoctors).mockReturnValue(doctors.promise);
    openAt(
      '/dat-lich/nhom/1/dich-vu/10',
      '/dat-lich/nhom/:groupId/dich-vu/:serviceId',
      <DoctorListPage />,
    );

    await screen.findByRole('heading', { name: 'Chọn bác sĩ và khung giờ' });
    await screen.findByText('Đang tải...');
    expect(held()).toHaveLength(1);
    expect(held()[0]).toHaveTextContent('Đang tải...');

    await act(async () => doctors.resolve(NO_DOCTORS));
    expect(held()).toHaveLength(0);
  });

  it('UIS-34 bước 3: chỉ DỊCH VỤ còn tải (danh sách bác sĩ đã có) ⇒ KHÔNG giữ chỗ: dòng tải ở đầu trang không được chèn khoảng trống giữa tiêu đề và bộ lọc', async () => {
    const services = deferred<{ items: ServiceItem[] }>();
    vi.mocked(api.getServices).mockReturnValue(services.promise);
    openAt(
      '/dat-lich/nhom/1/dich-vu/10',
      '/dat-lich/nhom/:groupId/dich-vu/:serviceId',
      <DoctorListPage />,
    );

    await screen.findByRole('heading', { name: 'Chọn bác sĩ và khung giờ' });
    await screen.findByText('Đang tải...');
    // Chờ danh sách bác sĩ (rỗng) xong rồi mới khẳng định: lúc đó chỉ còn dòng tải của dịch vụ
    await screen.findByText(
      /Không tìm thấy bác sĩ|không có bác sĩ|Chưa có bác sĩ/i,
    );
    expect(screen.getByText('Đang tải...')).toBeInTheDocument();
    expect(held()).toHaveLength(0);
  });
});

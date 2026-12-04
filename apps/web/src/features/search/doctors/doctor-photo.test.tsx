import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { resetSelectedBranchForTest } from '../../../shared/branch-selection';
import { resetAuthForTest } from '../../auth/auth-session';
import { setAuthState } from '../../auth/auth-store';
import * as api from '../api/search-service';
import type { DoctorDetail, DoctorItem } from '../api/search-types';
import { HomeDoctorCard } from '../home/home-cards';
import { DoctorCard } from './doctor-card';
import { DoctorDetailPage } from './doctor-detail-page';

vi.mock('../api/search-service');

// Ảnh Bác sĩ ở trang công khai (ảnh đại diện PR3). Mã UIS-13 đến UIS-16 là [đề xuất]. Link giả, không gọi Cloudinary.
const PHOTO = 'https://anh.test/bs.webp';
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
  dichVu: { dichVuKhamId: '20', ten: 'Khám tim', thoiLuong: 30 },
  gia: {
    giaMacDinh: '300000.00',
    phuPhi: '0.00',
    giaKham: '300000.00',
    mucDatCoc: '100000.00',
  },
  danhGia: { diemTrungBinh: '4.30', soDanhGia: 7 },
  anhDaiDien: PHOTO,
};
const detailOf = (anhDaiDien: string | null): DoctorDetail => ({
  ...DOCTOR,
  anhDaiDien,
  moTaChuyenMon: null,
  chiNhanh: { ...DOCTOR.chiNhanh, lichHoatDong: [] },
});

const image = () => document.querySelector(`img[src="${PHOTO}"]`);
const inRouter = (node: ReactElement) =>
  render(<MemoryRouter>{node}</MemoryRouter>);

beforeEach(() => {
  vi.resetAllMocks();
  resetAuthForTest();
  resetSelectedBranchForTest();
  window.localStorage.clear();
  setAuthState({ status: 'unauthenticated' });
});

const CARDS: [string, (doctor: DoctorItem) => ReactElement, string[]][] = [
  [
    'UIS-13 thẻ bác sĩ ngang',
    (doctor) => <DoctorCard doctor={doctor} />,
    // Make `DoctorAvatar`: cắt vuông canh đỉnh (giữ khuôn mặt ở ảnh dọc), nền gray-50 khi đang tải
    [
      'size-[72px]',
      'rounded-[15px]',
      'object-cover',
      'object-top',
      'bg-gray-50',
    ],
  ],
  [
    'UIS-16 thẻ bác sĩ ở trang chủ',
    (doctor) => <HomeDoctorCard doctor={doctor} />,
    ['h-[192px]', 'w-full', 'object-cover', 'object-top'],
  ],
];

describe.each(CARDS)('%s', (_name, card, classes) => {
  const renderCard = (anhDaiDien: string | null) =>
    inRouter(<ul>{card({ ...DOCTOR, anhDaiDien })}</ul>);

  it('có ảnh: ảnh trang trí tải lười, đúng khung; không còn chữ viết tắt', () => {
    renderCard(PHOTO);
    expect(image()).toHaveAttribute('alt', '');
    expect(image()).toHaveAttribute('loading', 'lazy');
    expect(image()).toHaveClass(...classes);
    expect(screen.queryByText('MA')).toBeNull();
  });

  it('chưa có ảnh: chữ viết tắt như cũ', () => {
    renderCard(null);
    expect(screen.getByText('MA')).toHaveAttribute('aria-hidden', 'true');
    expect(document.querySelector('img')).toBeNull();
  });

  it('UIS-14 ảnh tải hỏng: rơi về chữ viết tắt', () => {
    renderCard(PHOTO);
    fireEvent.error(image() as Element);
    expect(screen.getByText('MA')).toBeInTheDocument();
    expect(image()).toBeNull();
  });
});

describe('UIS-15 đầu trang chi tiết bác sĩ', () => {
  async function openDetail(anhDaiDien: string | null) {
    vi.mocked(api.getDoctorDetail).mockResolvedValue(detailOf(anhDaiDien));
    vi.mocked(api.getClinicInfo).mockResolvedValue({
      tenThuongHieu: 'CLINIX',
      diaChiTruSo: null,
      duongDayNong: null,
      email: null,
    });
    // Tab "Lịch khám" gọi khung giờ (BS-01): hàm giả chưa đặt giá trị thì trang vỡ
    vi.mocked(api.getDoctorSlots).mockResolvedValue(
      new Map([
        ['100', { bacSiId: '100', trangThaiNgay: 'KhongCoLich', khungGio: [] }],
      ]),
    );
    render(
      <MemoryRouter initialEntries={['/bac-si/100']}>
        <Routes>
          <Route path="/bac-si/:id" element={<DoctorDetailPage />} />
        </Routes>
      </MemoryRouter>,
    );
    await screen.findByRole('heading', { level: 1 });
  }

  it('có ảnh: ảnh 90 px bo 15 trong thẻ đầu, cắt canh đỉnh', async () => {
    await openDetail(PHOTO);
    expect(image()).toHaveAttribute('alt', '');
    expect(image()).toHaveClass(
      'size-24',
      'rounded-[15px]',
      'object-cover',
      'object-top',
      'bg-gray-50',
    );
    expect(screen.queryByText('MA')).toBeNull();
  });

  it('chưa có ảnh: chữ viết tắt như cũ', async () => {
    await openDetail(null);
    expect(screen.getByText('MA')).toHaveClass('size-24');
    expect(document.querySelector(`img[src="${PHOTO}"]`)).toBeNull();
  });

  it('UIS-14 ảnh tải hỏng: rơi về chữ viết tắt', async () => {
    await openDetail(PHOTO);
    fireEvent.error(image() as Element);
    expect(screen.getByText('MA')).toHaveClass('size-24');
    expect(image()).toBeNull();
  });
});

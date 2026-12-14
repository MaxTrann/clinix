import {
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
import { createFakeAuthApi } from '../../../test/fake-auth-api';
import { resetAuthForTest } from '../../auth/auth-session';
import { setAuthState } from '../../auth/auth-store';
import { LOGIN_PATH } from '../../auth/roles';
import { createFakeBookingApi } from '../testing/fake-booking-api';
import { readBookingChoice } from './booking-choice';

// Sửa giao diện đặt lịch bước 3 đến 5, B4-01 và B5-01 (Đại chốt 01/12/2026): quay lại và "Sửa" về đúng bước. Mã UI35-02, UI35-04 đến UI35-07 là [đề xuất] (TRACKING booking). Đi qua ứng dụng thật
// (`createAppRoutes()`) với API giả. Hôm nay (giờ Việt Nam) là Thứ Ba 01/12/2026, đồng hồ giả CHỈ `Date`.
const NOW = '2026-12-01T03:00:00Z';
const STEP2 = '/dat-lich/nhom/1';
const STEP3 = '/dat-lich/nhom/1/dich-vu/20';
const INFO = '/dat-lich/thong-tin?khungGioId=5&nhomId=1&dichVuId=20';
const CONFIRM = '/dat-lich/xac-nhan?khungGioId=5&nhomId=1&dichVuId=20';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

// Chỉ ba đường dẫn công khai mà Bước 3 cần; còn lại (chân trang, thông tin phòng khám) trả 500, khung công khai tự chịu được.
// Dữ liệu để JSON thô (không gắn kiểu của `search`): thêm trường ở API dịch vụ không làm test này lỗi kiểu.
function publicFake(url: URL): Response {
  if (url.pathname.endsWith('/public/services'))
    return json({
      items: [
        {
          dichVuKhamId: '20',
          ten: 'Tim mạch',
          nhomDichVu: { id: '1', ten: 'Khám theo chuyên khoa' },
          thoiLuong: 30,
          giaMacDinh: '300000.00',
          mucDatCoc: '100000.00',
          soBacSi: 1,
        },
      ],
    });
  if (url.pathname.endsWith('/public/doctors'))
    return json({
      items: [
        {
          bacSiId: '100',
          hoTen: 'Nguyễn Minh Anh',
          chucDanh: 'BS_CKII',
          soNamKinhNghiem: 12,
          chuyenKhoa: { chuyenKhoaId: '10', ten: 'Tim mạch' },
          chiNhanh: { chiNhanhId: '1', ten: 'Chi nhánh Mẫu', diaChi: '1 Mẫu' },
          dichVu: { dichVuKhamId: '20', ten: 'Tim mạch', thoiLuong: 30 },
          gia: {
            giaMacDinh: '300000.00',
            phuPhi: '0.00',
            giaKham: '300000.00',
            mucDatCoc: '100000.00',
          },
          danhGia: { diemTrungBinh: null, soDanhGia: 0 },
        },
      ],
      total: 1,
      page: 1,
      pageSize: 20,
    });
  if (url.pathname.endsWith('/public/doctor-slots')) {
    const ngay = url.searchParams.get('ngay') ?? '';
    const at = (gio: string) => new Date(`${ngay}T${gio}:00+07:00`);
    return json({
      ngay,
      items: [
        {
          bacSiId: '100',
          trangThaiNgay: 'CoLich',
          khungGio: [
            {
              khungGioId: '5',
              batDau: at('14:00').toISOString(),
              ketThuc: at('14:30').toISOString(),
              ca: 'CaChieu',
              trangThai: 'ConTrong',
            },
          ],
        },
      ],
    });
  }
  return json({}, 500);
}

let booking: ReturnType<typeof createFakeBookingApi>;

function renderApp(path: string) {
  const router = createMemoryRouter(createAppRoutes(), {
    initialEntries: [path],
  });
  render(<RouterProvider router={router} />);
  return router;
}
const here = (router: ReturnType<typeof renderApp>) => {
  const { pathname, search } = router.state.location;
  return pathname + search;
};
// Tên và đích của mọi liên kết trên thanh bước
const stepperLinks = () =>
  Object.fromEntries(
    within(screen.getByRole('navigation', { name: 'Các bước đặt lịch' }))
      .queryAllByRole('link')
      .map((link) => [
        link.getAttribute('aria-label'),
        link.getAttribute('href'),
      ]),
  );
const hrefOf = (name: string) =>
  screen.getByRole('link', { name }).getAttribute('href');
const continueButton = () => screen.getByRole('button', { name: 'Tiếp tục' });

async function openStep4(path: string) {
  const router = renderApp(path);
  await screen.findByTestId('booking-step-4-body');
  return router;
}
async function goToStep5(path: string) {
  const router = await openStep4(path);
  await waitFor(() => expect(continueButton()).toBeEnabled());
  fireEvent.click(continueButton());
  await screen.findByRole('region', { name: 'Chi tiết lịch hẹn' });
  return router;
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(NOW));
  resetAuthForTest();
  resetSelectedBranchForTest();
  window.localStorage.clear();
  window.sessionStorage.clear();
  setAuthState({
    status: 'authenticated',
    user: {
      vaiTro: 'BenhNhan',
      hoTen: 'Người mẫu',
      taiKhoanId: '101',
      daXacMinhEmail: true,
    },
  });
  booking = createFakeBookingApi(createFakeAuthApi().fetch);
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(String(input), 'http://localhost');
      return url.pathname.includes('/public/')
        ? Promise.resolve(publicFake(url))
        : booking.fetch(input, init);
    }),
  );
});

afterEach(() => {
  vi.useRealTimers();
  resetAuthForTest();
  resetSelectedBranchForTest();
  vi.unstubAllGlobals();
});

describe('đọc nhóm và dịch vụ từ đường dẫn', () => {
  const read = (query: string) => readBookingChoice(new URLSearchParams(query));

  it('UI35-02 đủ hai id hợp lệ ⇒ giữ nguyên chuỗi, kể cả id lớn hơn 2^53', () => {
    expect(read('khungGioId=5&nhomId=1&dichVuId=20')).toEqual({
      groupId: '1',
      serviceId: '20',
    });
    expect(
      read('nhomId=9007199254740993&dichVuId=9223372036854775807'),
    ).toEqual({
      groupId: '9007199254740993',
      serviceId: '9223372036854775807',
    });
  });

  it('UI35-02 thiếu một, rỗng, lặp khoá, sai dạng hay vượt BIGINT ⇒ `null`, không dùng nửa vời', () => {
    for (const query of [
      '',
      'nhomId=1',
      'dichVuId=20',
      'nhomId=1&dichVuId=',
      'nhomId=0&dichVuId=20',
      'nhomId=1&dichVuId=07',
      'nhomId=1.5&dichVuId=20',
      'nhomId=1&dichVuId=abc',
      'nhomId=-1&dichVuId=20',
      'nhomId=1&dichVuId=9223372036854775808',
      'nhomId=1&nhomId=2&dichVuId=20',
      'nhomId=1&dichVuId=20&dichVuId=20',
      'groupId=1&serviceId=20',
    ]) {
      expect(read(query), query).toBeNull();
    }
  });
});

describe('Bước 4: quay lại', () => {
  it('UI35-04 có nhóm và dịch vụ ⇒ "Chọn lại bác sĩ & giờ" và "Quay lại" về Bước 3; thanh bước bấm được 1 đến 3; "Tiếp tục" giữ hai tham số', async () => {
    const router = await openStep4(INFO);
    expect(hrefOf('Chọn lại bác sĩ & giờ')).toBe(STEP3);
    expect(hrefOf('Quay lại')).toBe(STEP3);
    expect(screen.queryByRole('link', { name: 'Chọn lại dịch vụ' })).toBeNull();
    expect(stepperLinks()).toEqual({
      'Quay lại bước 1: Nhóm dịch vụ': '/dat-lich',
      'Quay lại bước 2: Dịch vụ khám': STEP2,
      'Quay lại bước 3: Bác sĩ & giờ': STEP3,
    });

    await waitFor(() => expect(continueButton()).toBeEnabled());
    fireEvent.click(continueButton());
    await waitFor(() => expect(here(router)).toBe(CONFIRM));
  });

  it.each([
    ['chỉ có khung giờ', '/dat-lich/thong-tin?khungGioId=5'],
    ['thiếu dịch vụ', '/dat-lich/thong-tin?khungGioId=5&nhomId=1'],
    [
      'id nhóm sai dạng',
      '/dat-lich/thong-tin?khungGioId=5&nhomId=x&dichVuId=20',
    ],
  ])(
    'UI35-04 %s ⇒ như trước: "Chọn lại dịch vụ" và "Quay lại" về Bước 1, thanh bước chỉ bấm được bước 1, "Tiếp tục" không thêm tham số',
    async (_name, path) => {
      const router = await openStep4(path);
      expect(hrefOf('Chọn lại dịch vụ')).toBe('/dat-lich');
      expect(hrefOf('Quay lại')).toBe('/dat-lich');
      expect(
        screen.queryByRole('link', { name: 'Chọn lại bác sĩ & giờ' }),
      ).toBeNull();
      expect(stepperLinks()).toEqual({
        'Quay lại bước 1: Nhóm dịch vụ': '/dat-lich',
      });

      await waitFor(() => expect(continueButton()).toBeEnabled());
      fireEvent.click(continueButton());
      await waitFor(() =>
        expect(here(router)).toBe('/dat-lich/xac-nhan?khungGioId=5'),
      );
    },
  );
});

describe('Bước 5: sửa từng mục', () => {
  it('UI35-05 "Sửa" dịch vụ về Bước 2; "Sửa" bác sĩ, ngày giờ về Bước 3; sửa người khám, lý do và "Quay lại" về Bước 4 còn nguyên tham số; thanh bước 1 đến 4', async () => {
    await goToStep5(INFO);
    expect(hrefOf('Sửa dịch vụ')).toBe(STEP2);
    expect(hrefOf('Sửa bác sĩ')).toBe(STEP3);
    expect(hrefOf('Sửa ngày và giờ khám')).toBe(STEP3);
    for (const name of [
      'Sửa người khám',
      'Sửa lý do khám',
      'Sửa thông tin người khám',
      'Quay lại',
    ]) {
      expect(hrefOf(name), name).toBe(INFO);
    }
    expect(stepperLinks()).toEqual({
      'Quay lại bước 1: Nhóm dịch vụ': '/dat-lich',
      'Quay lại bước 2: Dịch vụ khám': STEP2,
      'Quay lại bước 3: Bác sĩ & giờ': STEP3,
      'Quay lại bước 4: Người khám': INFO,
    });
  });

  it('UI35-05 bấm "Sửa" ngày và giờ khám thì tới đúng trang Bước 3', async () => {
    const router = await goToStep5(INFO);
    fireEvent.click(screen.getByRole('link', { name: 'Sửa ngày và giờ khám' }));
    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Chọn bác sĩ và khung giờ',
      }),
    ).toBeInTheDocument();
    expect(here(router)).toBe(STEP3);
  });
});

describe('tải lại, mở thẳng, đăng nhập giữa chừng', () => {
  it('UI35-06 mở thẳng (hay tải lại) Bước 5: bản nháp không còn ⇒ về Bước 4 GIỮ hai tham số, vẫn quay về được Bước 3', async () => {
    const router = renderApp(CONFIRM);
    await screen.findByTestId('booking-step-4-body');
    await waitFor(() => expect(here(router)).toBe(INFO));
    expect(hrefOf('Quay lại')).toBe(STEP3);
  });

  it('UI35-06 khách chưa đăng nhập mở Bước 4 ⇒ trang đăng nhập nhớ nguyên đường dẫn có hai tham số', async () => {
    setAuthState({ status: 'unauthenticated', user: null });
    const router = renderApp(INFO);
    await waitFor(() =>
      expect(router.state.location.pathname).toBe(LOGIN_PATH),
    );
    expect(router.state.location.state).toEqual({ from: INFO });
  });
});

describe('đi thật từ Bước 3', () => {
  it('UI35-07 Bước 3 bấm một giờ còn trống ⇒ Bước 4 mang nhóm và dịch vụ; "Quay lại" về đúng trang Bước 3 vừa rời', async () => {
    const router = renderApp(STEP3);
    const free = await screen.findByRole('link', { name: '14:00, còn trống' });
    expect(free).toHaveAttribute('href', INFO);
    fireEvent.click(free);

    await screen.findByTestId('booking-step-4-body');
    expect(here(router)).toBe(INFO);
    fireEvent.click(screen.getByRole('link', { name: 'Quay lại' }));

    expect(
      await screen.findByRole('link', { name: '14:00, còn trống' }),
    ).toBeInTheDocument();
    expect(here(router)).toBe(STEP3);
    expect(booking.bookingWrites()).toEqual([]);
  });
});

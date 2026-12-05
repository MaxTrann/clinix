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
import {
  NETWORK_ERROR_MESSAGE,
  TIMEOUT_ERROR_MESSAGE,
} from '../../../shared/api/error-message';
import { ApiError } from '../../../shared/api/errors';
import { BRAND_ICON_SRC } from '../../../shared/ui/brand-icon';
import { apiError, createFakeAuthApi } from '../../../test/fake-auth-api';
import { resetAuthForTest, restoreSession } from '../../auth/auth-session';
import { SAVED_MESSAGE } from '../../patient/profile/profile-errors';
import {
  imageFile,
  pickFile,
  trackObjectUrls,
} from '../../patient/testing/avatar-harness';
import {
  createFakeProfileApi,
  hang,
  json,
  type FakeProfileData,
} from '../../patient/testing/fake-profile-api';
import {
  FORM_NAME,
  nameInput,
  openEditForm,
  saveButton,
  typeInto,
} from '../../patient/testing/profile-page-harness';
import { ProfessionalCards } from './professional-cards';

// Trang "Thông tin cá nhân" của Bác sĩ (ảnh đại diện PR2b; Make `DoctorPortalPages.tsx:2035-2383`), chạy trên route THẬT của ứng dụng.
// Mã ca PW-nn là [đề xuất]. Dữ liệu giả đuôi `.invalid`.
const PATH = '/bac-si-portal/thong-tin-ca-nhan';
const SHELL = 'Điều hướng Bác sĩ';

const DOCTOR: Partial<FakeProfileData> = {
  hoTen: 'Nguyễn Minh Anh',
  email: 'bacsi@example.invalid',
  soDienThoai: '0912345678',
  gioiTinh: 'Nu',
  ngaySinh: '1980-04-02',
  diaChi: null,
  vaiTro: 'BacSi',
  chiNhanh: { chiNhanhId: '2', ten: 'CLINIX Chi nhánh Quận 1' },
};

const PROFESSIONAL = {
  chucDanh: 'ThS_BS',
  hocVi: 'ThS',
  soNamKinhNghiem: 12,
  chuyenKhoa: { ten: 'Tim mạch' },
  giaKham: '350000.00',
  moTaChuyenMon: 'Đoạn một.\nĐoạn hai.' as string | null,
};

type Override = (init?: RequestInit) => Response | Promise<Response>;

function createProfessionalApi() {
  const api = {
    data: { ...PROFESSIONAL },
    calls: 0,
    overrides: [] as Override[],
    handle(init?: RequestInit) {
      api.calls += 1;
      const override = api.overrides.shift();
      return Promise.resolve(override ? override(init) : json(200, api.data));
    },
  };
  return api;
}

interface World {
  account: { hoTen: string };
  profile: ReturnType<typeof createFakeProfileApi>;
  professional: ReturnType<typeof createProfessionalApi>;
}

async function renderPage(
  options: {
    before?: (world: World) => void;
    vaiTro?: 'BacSi' | 'BenhNhan' | 'LeTan' | 'QuanTriVien';
  } = {},
) {
  resetAuthForTest();
  const account = {
    vaiTro: options.vaiTro ?? 'BacSi',
    hoTen: 'Nguyễn Minh Anh',
    daXacMinhEmail: true,
  };
  const auth = createFakeAuthApi(account);
  const profile = createFakeProfileApi(auth.fetch, DOCTOR);
  const professional = createProfessionalApi();
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL, init?: RequestInit) =>
      String(input).split('?')[0] === '/api/doctor/profile'
        ? professional.handle(init)
        : profile.fetch(input, init),
    ),
  );
  Object.defineProperty(navigator, 'locks', {
    configurable: true,
    value: undefined,
  });
  auth.startSession();
  await restoreSession();
  options.before?.({ account, profile, professional });
  const router = createMemoryRouter(createAppRoutes(), {
    initialEntries: [PATH],
  });
  const view = render(<RouterProvider router={router} />);
  return { account, profile, professional, router, ...view };
}

// Thẻ đầu: thẻ chứa nút đổi ảnh
async function summaryCard() {
  const button = await screen.findByRole('button', {
    name: 'Đổi ảnh đại diện',
  });
  return button.closest<HTMLElement>('.rounded-2xl')!;
}
const region = (name: string) => screen.findByRole('region', { name });
const rowsOf = (element: HTMLElement) =>
  Array.from(element.querySelectorAll('dt')).map((term) => [
    term.textContent,
    term.nextElementSibling?.textContent,
  ]);
const titledName = async (name = 'ThS.BS Nguyễn Minh Anh') =>
  within(await summaryCard()).findByText(name);

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('trang Thông tin cá nhân của Bác sĩ', () => {
  it('PW-91 h1, lời dẫn, thẻ đầu: chức danh không chấm + họ tên, chuyên khoa, "Đang hoạt động", chữ viết tắt từ họ tên', async () => {
    const { professional } = await renderPage();
    await titledName();

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Thông tin cá nhân',
    );
    expect(
      screen.getByText('Quản lý thông tin hiển thị và liên hệ của bác sĩ'),
    ).toBeInTheDocument();
    const card = await summaryCard();
    expect(within(card).getByText('Tim mạch')).toBeInTheDocument();
    expect(within(card).getByText('Đang hoạt động')).toBeInTheDocument();
    expect(
      within(card).getByRole('button', { name: 'Đổi ảnh đại diện' }),
    ).toHaveTextContent(/^NM$/);
    expect(professional.calls).toBe(1);
  });

  it('PW-92 thẻ thông tin cá nhân đúng sáu hàng theo thứ tự; ô trống ⇒ "Chưa cập nhật"', async () => {
    await renderPage();
    await titledName();

    expect(rowsOf(await region('Thông tin cá nhân'))).toEqual([
      ['Họ và tên', 'ThS.BS Nguyễn Minh Anh'],
      ['Email', 'bacsi@example.invalid'],
      ['Số điện thoại', '0912345678'],
      ['Giới tính', 'Nữ'],
      ['Ngày sinh', '02/04/1980'],
      ['Địa chỉ', 'Chưa cập nhật'],
    ]);
  });

  it('PW-93 thẻ chuyên môn: năm hàng chỉ đọc và chú thích của Make', async () => {
    await renderPage();
    const section = await region('Thông tin chuyên môn');

    expect(
      screen.getByText('Thông tin do quản trị viên cập nhật'),
    ).toBeInTheDocument();
    expect(rowsOf(section)).toEqual([
      ['Chuyên khoa', 'Tim mạch'],
      ['Chi nhánh công tác', 'CLINIX Chi nhánh Quận 1'],
      ['Học vị', 'Thạc sĩ'],
      ['Kinh nghiệm', '12 năm'],
      ['Giá khám', '350.000đ'],
    ]);
    expect(section.querySelector('input, select, textarea, button')).toBeNull();
  });

  it('PW-94 mô tả chuyên môn giữ xuống dòng, gập được chữ viết liền, có chú thích', async () => {
    await renderPage();
    const bio = await region('Mô tả chuyên môn');

    const text = within(bio).getByText(/Đoạn một/);
    expect(text.textContent).toBe('Đoạn một.\nĐoạn hai.');
    expect(text).toHaveClass('whitespace-pre-wrap', 'break-words');
    expect(within(bio).getByText('Quản trị viên cập nhật')).toBeInTheDocument();
  });

  it.each([null, '', '   '])(
    'PW-94 mô tả %j ⇒ "Chưa có mô tả chuyên môn."',
    async (moTaChuyenMon) => {
      await renderPage({
        before: ({ professional }) => {
          professional.data.moTaChuyenMon = moTaChuyenMon;
        },
      });

      expect(
        within(await region('Mô tả chuyên môn')).getByText(
          'Chưa có mô tả chuyên môn.',
        ),
      ).toBeInTheDocument();
    },
  );

  it('PW-95 đang tải phần chuyên môn: thẻ đầu tạm chỉ có họ tên và "Bác sĩ", thông tin cá nhân dùng được', async () => {
    let release!: (response: Response) => void;
    await renderPage({
      before: ({ professional }) => {
        professional.overrides.push(
          () =>
            new Promise<Response>((resolve) => {
              release = resolve;
            }),
        );
      },
    });

    await screen.findByRole('button', { name: 'Chỉnh sửa' });
    const card = await summaryCard();
    expect(within(card).getByText('Nguyễn Minh Anh')).toBeInTheDocument();
    expect(within(card).getByText('Bác sĩ')).toBeInTheDocument();
    expect(screen.getByText('Đang tải...')).toBeInTheDocument();
    expect(
      screen.queryByRole('region', { name: 'Thông tin chuyên môn' }),
    ).toBeNull();

    await act(async () => release(json(200, PROFESSIONAL)));

    await titledName();
    expect(await region('Thông tin chuyên môn')).toBeInTheDocument();
  });

  it.each<[string, Override, string | null]>([
    ['lỗi 500', () => apiError(500, 'LOI_HE_THONG'), null],
    [
      'mất mạng',
      () => {
        throw new TypeError('Failed to fetch');
      },
      NETWORK_ERROR_MESSAGE,
    ],
  ])(
    'PW-96 %s ở phần chuyên môn: chỉ cột phải báo lỗi, vẫn sửa được; "Thử lại" tải lại',
    async (_, override, message) => {
      const { professional } = await renderPage({
        before: (world) => {
          world.professional.overrides.push(override);
        },
      });

      const alert = await screen.findByRole('alert');
      if (message) expect(alert).toHaveTextContent(message);
      expect(
        screen.getByRole('button', { name: 'Chỉnh sửa' }),
      ).toBeInTheDocument();
      expect(
        within(await summaryCard()).getByText('Nguyễn Minh Anh'),
      ).toBeInTheDocument();

      fireEvent.click(within(alert).getByRole('button', { name: 'Thử lại' }));

      await titledName();
      expect(await region('Thông tin chuyên môn')).toBeInTheDocument();
      expect(professional.calls).toBe(2);
    },
  );

  it('PW-96 quá hạn ở phần chuyên môn: hiện câu hết thời gian chờ', async () => {
    const { professional } = await renderPage({
      before: (world) => {
        world.professional.overrides.push(() => apiError(500, 'LOI_HE_THONG'));
      },
    });
    const alert = await screen.findByRole('alert');
    // Bật đồng hồ giả sau khi trang (route `lazy`) đã dựng xong, rồi cho lần "Thử lại" treo
    vi.useFakeTimers();
    professional.overrides.push(hang);
    fireEvent.click(within(alert).getByRole('button', { name: 'Thử lại' }));

    await act(async () => {
      await vi.advanceTimersByTimeAsync(15_000);
    });

    expect(screen.getByRole('alert')).toHaveTextContent(TIMEOUT_ERROR_MESSAGE);
  });

  it('PW-97 không tải được hồ sơ cá nhân: khối lỗi của trang, không có thẻ nào, vẫn đổi được mật khẩu', async () => {
    await renderPage({
      before: ({ profile }) => {
        profile.failNext('GET', () => apiError(500, 'LOI_HE_THONG'));
      },
    });

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Đổi mật khẩu' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('region', { name: 'Thông tin cá nhân' }),
    ).toBeNull();
    expect(
      screen.queryByRole('region', { name: 'Thông tin chuyên môn' }),
    ).toBeNull();
  });

  it('PW-98 phiên hết hiệu lực (401) không hiện khối lỗi ở cột phải; lỗi khác thì có (đối chứng)', () => {
    const state = (status: number) => ({
      status: 'error' as const,
      error: new ApiError(status, { maLoi: 'MA', thongBao: 'câu' }),
    });
    const ended = render(
      <ProfessionalCards state={state(401)} onRetry={() => {}} />,
    );
    expect(ended.container).toBeEmptyDOMElement();
    ended.unmount();

    render(<ProfessionalCards state={state(500)} onRetry={() => {}} />);
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });

  it('PW-99 sửa thông tin cá nhân: chỉ ô của năm trường; PUT đúng năm khoá; tên mới ở thẻ đầu và thanh bên; không tải lại phần chuyên môn', async () => {
    const { account, profile, professional } = await renderPage();
    await titledName();
    await openEditForm();

    const form = screen.getByRole('form', { name: FORM_NAME });
    for (const label of [
      /Chuyên khoa/,
      /Học vị/,
      /Kinh nghiệm/,
      /Giá khám/,
      /Mô tả/,
      /Chi nhánh/,
    ]) {
      expect(within(form).queryByLabelText(label)).toBeNull();
    }
    expect(within(form).queryByRole('textbox', { name: /Email/ })).toBeNull();
    expect(
      screen.getByText('Email dùng để đăng nhập, không thể chỉnh sửa.'),
    ).toBeInTheDocument();

    account.hoTen = 'Trần Thị Mai';
    typeInto(nameInput(), 'Trần Thị Mai');
    fireEvent.click(saveButton());

    await screen.findByText(SAVED_MESSAGE);
    const put = profile.requests.find((request) => request.method === 'PUT');
    expect(Object.keys(put?.body as object).sort()).toEqual([
      'diaChi',
      'gioiTinh',
      'hoTen',
      'ngaySinh',
      'soDienThoai',
    ]);
    await titledName('ThS.BS Trần Thị Mai');
    const aside = screen.getByRole('complementary', { name: SHELL });
    expect(await within(aside).findByText('Trần Thị Mai')).toBeInTheDocument();
    expect(professional.calls).toBe(1);
  });

  it('PW-100 Bác sĩ đổi ảnh: xem trước chưa gửi; "Lưu ảnh" gửi một lần và thanh bên đổi theo', async () => {
    trackObjectUrls();
    const { profile } = await renderPage();
    await titledName();
    const aside = screen.getByRole('complementary', { name: SHELL });
    // Ảnh đại diện; logo CLINIX (từ 04/12/2026 cũng là `<img>`) không tính
    const AVATAR = `img:not([src="${BRAND_ICON_SRC}"])`;
    expect(aside.querySelector(AVATAR)).toBeNull();

    await pickFile(imageFile());
    expect(screen.getByText('Ảnh xem trước — chưa lưu')).toBeInTheDocument();
    expect(profile.avatar.count('PUT')).toBe(0);
    fireEvent.click(screen.getByRole('button', { name: 'Lưu ảnh' }));

    await screen.findByText('Đã cập nhật ảnh đại diện.');
    expect(profile.avatar.count('PUT')).toBe(1);
    await waitFor(() => expect(aside.querySelector(AVATAR)).not.toBeNull());
  });

  it('PW-101 mã chức danh, học vị lạ hiện nguyên mã, trang không vỡ', async () => {
    await renderPage({
      before: ({ professional }) => {
        professional.data.chucDanh = 'XYZ';
        professional.data.hocVi = 'ABC';
      },
    });

    await titledName('XYZ Nguyễn Minh Anh');
    expect(rowsOf(await region('Thông tin chuyên môn'))).toContainEqual([
      'Học vị',
      'ABC',
    ]);
  });

  it.each<[string, unknown]>([
    ['không phải đối tượng hồ sơ', { ok: true }],
    ['giá khám không phải số tiền', { ...PROFESSIONAL, giaKham: 'x' }],
    ['thiếu chuyên khoa', { ...PROFESSIONAL, chuyenKhoa: null }],
  ])(
    'PW-105 phản hồi chuyên môn sai hình dạng (%s) ⇒ khối lỗi ở cột phải, trang không vỡ',
    async (_, body) => {
      await renderPage({
        before: ({ professional }) => {
          professional.overrides.push(() => json(200, body));
        },
      });

      expect(await screen.findByRole('alert')).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: 'Chỉnh sửa' }),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole('region', { name: 'Thông tin chuyên môn' }),
      ).toBeNull();
    },
  );

  it('PW-103 menu Bác sĩ: "Thông tin cá nhân" là liên kết tới trang này và đang được chọn', async () => {
    await renderPage();

    const aside = await screen.findByRole('complementary', { name: SHELL });
    const link = within(aside).getByRole('link', { name: 'Thông tin cá nhân' });
    expect(link).toHaveAttribute('href', PATH);
    expect(link).toHaveAttribute('aria-current', 'page');
  });

  it.each(['BenhNhan', 'LeTan', 'QuanTriVien'] as const)(
    'PW-103 %s mở trang của Bác sĩ ⇒ không tìm thấy trang, không gọi API chuyên môn',
    async (vaiTro) => {
      const { professional } = await renderPage({ vaiTro });

      expect(
        await screen.findByRole('heading', { name: 'Không tìm thấy trang' }),
      ).toBeInTheDocument();
      expect(professional.calls).toBe(0);
    },
  );
});

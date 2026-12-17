import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PATIENT_TOPUP_RESULT_PATH } from '../../../shared/routes/wallet-paths';
import { resetAuthForTest } from '../../auth/auth-session';
import { setAuthState } from '../../auth/auth-store';
import {
  BOOKING_RETURN_KEY,
  rememberBookingReturn,
} from '../return/booking-return';
import {
  apiError,
  cleanUpFakeTopupApi,
  heldItem,
  installFakeTopupApi,
  statusBody,
} from '../testing/fake-topup-api';
import { POLL_DELAYS_MS } from './topup-form';
import { TopupResultPage } from './topup-result-page';
import { findPageError } from '../../../test/page-error';
import { NetworkError } from '../../../shared/api/errors';

// payment F2: trang kết quả nạp (WNT-05, WNT-07). Chưa có frame Figma (PLAN 4.5, L14). Dữ liệu giả.
afterEach(cleanUpFakeTopupApi);

function renderAt(search: string) {
  return render(
    <MemoryRouter initialEntries={[`${PATIENT_TOPUP_RESULT_PATH}${search}`]}>
      <TopupResultPage />
    </MemoryRouter>,
  );
}

// Chỉ các lời gọi hỏi trạng thái nạp: trang còn gọi `GET /patient/appointments` cho liên kết "Tiếp tục thanh toán lịch đang giữ chỗ" (TT-07, UITT-13; đổi có chủ ý, trước đây đếm mọi GET)
const statusCalls = (api: ReturnType<typeof installFakeTopupApi>) =>
  api.calls
    .filter(
      (call) =>
        call.method === 'GET' &&
        call.path.startsWith('/patient/wallet/topups/'),
    )
    .map((call) => call.path);

describe('TopupResultPage (payment F2)', () => {
  it('WNT-05 ★ ThanhCong ⇒ "Nạp tiền thành công" kèm số tiền của MÁY CHỦ; chỉ hỏi đúng mã vnp_TxnRef, bỏ qua mã phản hồi của cổng', async () => {
    const api = installFakeTopupApi();
    api.handlers.status = (id) => ({
      body: statusBody({
        maGiaoDich: id,
        trangThai: 'ThanhCong',
        daCongVi: true,
      }),
    });
    // Chuỗi truy vấn nói "thất bại" (24) nhưng máy chủ nói thành công: tin máy chủ
    renderAt(
      '?vnp_TxnRef=42&vnp_ResponseCode=24&vnp_Amount=1&vnp_SecureHash=abc',
    );
    expect(
      await screen.findByRole('heading', { name: 'Nạp tiền thành công' }),
    ).toBeVisible();
    expect(screen.getByText('200.000đ')).toBeVisible();
    expect(statusCalls(api)).toEqual(['/patient/wallet/topups/42']);
    expect(screen.getByRole('link', { name: 'Về Ví của tôi' })).toHaveAttribute(
      'href',
      '/benh-nhan/vi-cua-toi',
    );
  });

  it('WNT-05 ThatBai ⇒ "Nạp tiền không thành công", ví không đổi; chuỗi truy vấn nói "00" cũng không đổi kết quả', async () => {
    const api = installFakeTopupApi();
    api.handlers.status = (id) => ({
      body: statusBody({ maGiaoDich: id, trangThai: 'ThatBai' }),
    });
    renderAt('?vnp_TxnRef=42&vnp_ResponseCode=00&vnp_TransactionStatus=00');
    expect(
      await screen.findByRole('heading', { name: 'Nạp tiền không thành công' }),
    ).toBeVisible();
    expect(
      screen.getByText('Ví của bạn không thay đổi. Bạn có thể thử nạp lại.'),
    ).toBeVisible();
  });

  it('WNT-05 ★ DangXuLy ⇒ hỏi lại theo đúng các khoảng giãn dần rồi DỪNG; thấy ThanhCong giữa chừng thì dừng sớm', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const api = installFakeTopupApi();
    renderAt('?vnp_TxnRef=42');
    expect(
      await screen.findByRole('heading', { name: 'Giao dịch đang được xử lý' }),
    ).toBeVisible();
    for (const delay of POLL_DELAYS_MS) {
      await act(() => vi.advanceTimersByTimeAsync(delay));
      await screen.findByRole('heading', { name: 'Giao dịch đang được xử lý' });
    }
    expect(statusCalls(api)).toHaveLength(POLL_DELAYS_MS.length + 1);
    expect(await screen.findByText(/Vẫn chưa có kết quả/)).toBeVisible();
    // Đã dừng: thêm thời gian không gọi thêm
    await act(() => vi.advanceTimersByTimeAsync(60_000));
    expect(statusCalls(api)).toHaveLength(POLL_DELAYS_MS.length + 1);

    // "Kiểm tra lại" hỏi lại; máy chủ giờ đã ThanhCong
    api.handlers.status = (id) => ({
      body: statusBody({ maGiaoDich: id, trangThai: 'ThanhCong' }),
    });
    fireEvent.click(screen.getByRole('button', { name: 'Kiểm tra lại' }));
    expect(
      await screen.findByRole('heading', { name: 'Nạp tiền thành công' }),
    ).toBeVisible();
    const calls = statusCalls(api).length;
    await act(() => vi.advanceTimersByTimeAsync(60_000));
    expect(statusCalls(api)).toHaveLength(calls);
  });

  it('WNT-07 giao dịch của người khác hay không tồn tại (404), thiếu mã, mã sai dạng ⇒ "Không tìm thấy"', async () => {
    const api = installFakeTopupApi();
    api.handlers.status = () => apiError(404, 'KHONG_TIM_THAY');
    const { unmount } = renderAt('?vnp_TxnRef=42');
    expect(
      await screen.findByRole('heading', {
        name: 'Không tìm thấy giao dịch nạp tiền.',
      }),
    ).toBeVisible();
    unmount();
    for (const search of [
      '',
      '?vnp_TxnRef=abc',
      '?vnp_TxnRef=0',
      '?vnp_TxnRef=1%2F2',
    ]) {
      const view = renderAt(search);
      expect(
        screen.getByRole('heading', {
          name: 'Không tìm thấy giao dịch nạp tiền.',
        }),
      ).toBeVisible();
      view.unmount();
    }
    expect(statusCalls(api)).toEqual(['/patient/wallet/topups/42']);
  });

  it('lỗi máy chủ hay mất mạng ⇒ câu lỗi chung kèm "Thử lại"', async () => {
    const api = installFakeTopupApi();
    api.handlers.status = () => ({ network: true });
    renderAt('?vnp_TxnRef=42');
    await findPageError(new NetworkError());
    api.handlers.status = (id) => ({
      body: statusBody({ maGiaoDich: id, trangThai: 'ThanhCong' }),
    });
    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    expect(
      await screen.findByRole('heading', { name: 'Nạp tiền thành công' }),
    ).toBeVisible();
  });
});

// TT-07 (Đại chốt 02/12/2026): liên kết quay lại lịch đang giữ chỗ ở trang kết quả nạp, MỌI trạng thái kết quả. UITT-13 là [đề xuất].
describe('TopupResultPage — liên kết lịch đang giữ chỗ (UITT-13)', () => {
  const LINK = { name: 'Tiếp tục thanh toán lịch đang giữ chỗ' };
  const withHeld = () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.parse('2026-12-02T03:00:00.000Z'));
    const api = installFakeTopupApi();
    api.handlers.held = () => ({
      body: { items: [heldItem('CX-XA', '2026-12-02T03:09:00.000Z')] },
    });
    return api;
  };

  it.each([
    ['ThanhCong', 'Nạp tiền thành công'],
    ['ThatBai', 'Nạp tiền không thành công'],
    ['DangXuLy', 'Giao dịch đang được xử lý'],
  ])(
    'UITT-13 kết quả %s ⇒ có liên kết tới trang thanh toán của lịch đang giữ chỗ, cạnh nút "Về Ví của tôi"',
    async (trangThai, title) => {
      const api = withHeld();
      api.handlers.status = (id) => ({
        body: statusBody({ maGiaoDich: id, trangThai }),
      });
      renderAt('?vnp_TxnRef=42');
      expect(await screen.findByRole('heading', { name: title })).toBeVisible();
      expect(await screen.findByRole('link', LINK)).toHaveAttribute(
        'href',
        '/dat-lich/thanh-toan/CX-XA',
      );
      expect(
        screen.getByRole('link', { name: 'Về Ví của tôi' }),
      ).toBeInTheDocument();
    },
  );

  it('UITT-13 không có mã giao dịch (kết quả "Không tìm thấy") vẫn có liên kết quay lại lịch đang giữ chỗ', async () => {
    withHeld();
    renderAt('');
    expect(await screen.findByRole('link', LINK)).toHaveAttribute(
      'href',
      '/dat-lich/thanh-toan/CX-XA',
    );
  });

  it('UITT-13 không có lịch đang giữ chỗ ⇒ không có liên kết; kết quả nạp vẫn hiện', async () => {
    const api = installFakeTopupApi();
    api.handlers.status = (id) => ({
      body: statusBody({ maGiaoDich: id, trangThai: 'ThanhCong' }),
    });
    renderAt('?vnp_TxnRef=42');
    expect(
      await screen.findByRole('heading', { name: 'Nạp tiền thành công' }),
    ).toBeVisible();
    await waitFor(() =>
      expect(
        api.calls.filter((call) => call.path === '/patient/appointments'),
      ).toHaveLength(1),
    );
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.queryByRole('link', LINK)).toBeNull();
  });
});

// Đường quay lại đặt lịch sau khi nạp ví (13/12/2026; Đại chọn "cách Figma, chỉnh cho app thật"). Mã ca QLN-3x là [đề xuất]. Khối nút cuối thẻ: lịch giữ chỗ (TT-07) ưu tiên hơn, rồi "Quay lại đặt lịch"
// (CHỈ khi nạp `ThanhCong` và có nơi quay lại đang nhớ), còn lại "Về Ví của tôi" là nút chính.
describe('TopupResultPage — đường quay lại đặt lịch (QLN-3x)', () => {
  const HELD = 'Tiếp tục thanh toán lịch đang giữ chỗ';
  const BACK = 'Quay lại đặt lịch';
  const WALLET = 'Về Ví của tôi';
  // "Quay lại đặt lịch" tới BƯỚC 5 (Đại duyệt 14/12/2026), không còn Bước 4
  const STEP5 = '/dat-lich/xac-nhan?khungGioId=5&nhomId=3&dichVuId=17';
  const HO_TEN = 'Nguyễn Thị Bệnh Nhân Mẫu';
  // Chủ sở hữu kho là `taiKhoanId` (14/12/2026): id GIẢ của người đang đăng nhập và của một tài khoản khác (có thể CÙNG họ tên)
  const TK = '101';
  const TK_KHAC = '202';
  const login = (hoTen: string = HO_TEN, taiKhoanId: string = TK) =>
    setAuthState({
      status: 'authenticated',
      user: { vaiTro: 'BenhNhan', hoTen, taiKhoanId, daXacMinhEmail: true },
    });
  const NOW = Date.parse('2026-12-13T03:00:00.000Z');

  function Where() {
    const { pathname, search } = useLocation();
    return <output data-testid="where">{pathname + search}</output>;
  }
  function renderRoutes(search: string) {
    return render(
      <MemoryRouter initialEntries={[`${PATIENT_TOPUP_RESULT_PATH}${search}`]}>
        <Routes>
          <Route
            path={PATIENT_TOPUP_RESULT_PATH}
            element={<TopupResultPage />}
          />
          <Route path="/dat-lich/xac-nhan" element={<Where />} />
          <Route path="*" element={<Where />} />
        </Routes>
      </MemoryRouter>,
    );
  }
  const memory = (on: boolean) => {
    window.sessionStorage.clear();
    if (on)
      rememberBookingReturn(
        {
          khungGioId: '5',
          choice: { groupId: '3', serviceId: '17' },
          hoSoNguoiThanId: '101',
          lyDoKham: 'đau ngực dữ dội, khó thở về đêm',
          taiKhoanId: TK,
        },
        NOW,
      );
  };
  beforeEach(() => {
    resetAuthForTest();
    login();
  });
  // Cả kho và đồng hồ về trạng thái sạch sau mỗi ca
  afterEach(() => {
    window.sessionStorage.clear();
    resetAuthForTest();
  });
  function arrange({ held, trangThai }: { held: boolean; trangThai?: string }) {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
    const api = installFakeTopupApi();
    if (held)
      api.handlers.held = () => ({
        body: {
          items: [heldItem('CX-XA', new Date(NOW + 9 * 60_000).toISOString())],
        },
      });
    if (trangThai !== undefined)
      api.handlers.status = (id) => ({
        body: statusBody({ maGiaoDich: id, trangThai }),
      });
    return api;
  }
  // Đợi lời gọi hỏi lịch giữ chỗ xong và React cập nhật hết rồi mới đọc các liên kết (để "không có" là thật)
  async function settledLinks(api: ReturnType<typeof installFakeTopupApi>) {
    await waitFor(() =>
      expect(
        api.calls.filter((c) => c.path === '/patient/appointments'),
      ).toHaveLength(1),
    );
    await new Promise((resolve) => setTimeout(resolve, 30));
    return screen.getAllByRole('link').map((link) => link.textContent);
  }

  const CASES: [string, string | undefined, string][] = [
    ['ThanhCong', '?vnp_TxnRef=42', 'Nạp tiền thành công'],
    ['ThatBai', '?vnp_TxnRef=42', 'Nạp tiền không thành công'],
    ['DangXuLy', '?vnp_TxnRef=42', 'Giao dịch đang được xử lý'],
    ['không tìm thấy', undefined, 'Không tìm thấy giao dịch nạp tiền.'],
  ];

  it.each(
    CASES.flatMap(([name, search, title]) =>
      [false, true].flatMap((held) =>
        [false, true].map(
          (remembered) => [name, held, remembered, search, title] as const,
        ),
      ),
    ),
  )(
    'QLN-31 ★ kết quả: %s | có lịch giữ chỗ: %s | có nơi quay lại đang nhớ: %s ⇒ đúng nút chính (lịch giữ chỗ > quay lại đặt lịch > chỉ Về Ví) và đúng thứ tự trái-phải ("Về Ví của tôi" trước, nút chính sau)',
    async (name, held, remembered, search, title) => {
      const api = arrange({
        held,
        trangThai: name === 'không tìm thấy' ? undefined : name,
      });
      memory(remembered);
      renderRoutes(search ?? '');
      expect(await screen.findByRole('heading', { name: title })).toBeVisible();
      const links = await settledLinks(api);
      // Thứ tự DOM = thứ tự hiển thị từ TRÁI sang PHẢI (14/12/2026): "Về Ví của tôi" bên trái, nút chính bên phải
      const expected = held
        ? [WALLET, HELD]
        : name === 'ThanhCong' && remembered
          ? [WALLET, BACK]
          : [WALLET];
      expect(links).toEqual(expected);
    },
  );

  it('QLN-32 ThanhCong + nơi quay lại + không lịch giữ chỗ: "Quay lại đặt lịch" trỏ đúng BƯỚC 5 (có khung giờ, nhóm, dịch vụ), cùng tab; "Về Ví của tôi" trỏ trang ví', async () => {
    const api = arrange({ held: false, trangThai: 'ThanhCong' });
    memory(true);
    renderRoutes('?vnp_TxnRef=42');
    await screen.findByRole('heading', { name: 'Nạp tiền thành công' });
    await settledLinks(api);
    const back = screen.getByRole('link', { name: BACK });
    expect(back).toHaveAttribute('href', STEP5);
    expect(back).not.toHaveAttribute('target');
    expect(screen.getByRole('link', { name: WALLET })).toHaveAttribute(
      'href',
      '/benh-nhan/vi-cua-toi',
    );
  });

  it('QLN-33 ★ bấm "Quay lại đặt lịch" ⇒ tới Bước 5 của đúng khung giờ và KHÔNG xoá thông tin nhớ (Bước 5 đọc nó để khôi phục hồ sơ, lý do khám rồi tự xoá; xoá ở đây thì Bước 5 không còn gì để khôi phục)', async () => {
    const api = arrange({ held: false, trangThai: 'ThanhCong' });
    memory(true);
    renderRoutes('?vnp_TxnRef=42');
    await screen.findByRole('heading', { name: 'Nạp tiền thành công' });
    await settledLinks(api);
    fireEvent.click(screen.getByRole('link', { name: BACK }));
    expect(await screen.findByTestId('where')).toHaveTextContent(STEP5);
    expect(window.sessionStorage.getItem(BOOKING_RETURN_KEY)).not.toBeNull();
    expect(window.sessionStorage.length).toBe(1);
  });

  it('QLN-33 các trạng thái khác KHÔNG xoá thông tin nhớ (nạp lại rồi vẫn quay lại được); "Về Ví của tôi" cũng không xoá', async () => {
    const api = arrange({ held: false, trangThai: 'ThatBai' });
    memory(true);
    renderRoutes('?vnp_TxnRef=42');
    await screen.findByRole('heading', { name: 'Nạp tiền không thành công' });
    await settledLinks(api);
    expect(window.sessionStorage.getItem(BOOKING_RETURN_KEY)).not.toBeNull();
    fireEvent.click(screen.getByRole('link', { name: WALLET }));
    expect(await screen.findByTestId('where')).toHaveTextContent(
      '/benh-nhan/vi-cua-toi',
    );
    expect(window.sessionStorage.getItem(BOOKING_RETURN_KEY)).not.toBeNull();
  });

  it('QLN-34 nơi nhớ hết hạn hay bị sửa tay ⇒ không có "Quay lại đặt lịch" ngay cả khi ThanhCong', async () => {
    const api = arrange({ held: false, trangThai: 'ThanhCong' });
    memory(true);
    window.sessionStorage.setItem(
      BOOKING_RETURN_KEY,
      JSON.stringify({
        ...JSON.parse(window.sessionStorage.getItem(BOOKING_RETURN_KEY) ?? ''),
        khungGioId: '//evil.com',
      }),
    );
    renderRoutes('?vnp_TxnRef=42');
    await screen.findByRole('heading', { name: 'Nạp tiền thành công' });
    expect(await settledLinks(api)).toEqual([WALLET]);
    expect(window.sessionStorage.getItem(BOOKING_RETURN_KEY)).toBeNull();
  });

  it('QLN-34 ★ nơi nhớ của tài khoản KHÁC (CÙNG họ tên, KHÁC taiKhoanId) ⇒ không có "Quay lại đặt lịch" dù ThanhCong, kho bị xoá (QLN-51)', async () => {
    const api = arrange({ held: false, trangThai: 'ThanhCong' });
    memory(true);
    login(HO_TEN, TK_KHAC);
    renderRoutes('?vnp_TxnRef=42');
    await screen.findByRole('heading', { name: 'Nạp tiền thành công' });
    expect(await settledLinks(api)).toEqual([WALLET]);
    expect(window.sessionStorage.getItem(BOOKING_RETURN_KEY)).toBeNull();
    expect(window.sessionStorage.length).toBe(0);
  });

  it('QLN-34 ĐỔI HỌ TÊN giữa lúc đi nạp (cùng taiKhoanId) vẫn có "Quay lại đặt lịch" tới Bước 5, kho còn nguyên (QLN-59)', async () => {
    const api = arrange({ held: false, trangThai: 'ThanhCong' });
    memory(true);
    login('Tên Đã Đổi Giữa Chừng', TK);
    renderRoutes('?vnp_TxnRef=42');
    await screen.findByRole('heading', { name: 'Nạp tiền thành công' });
    expect(await settledLinks(api)).toEqual([WALLET, BACK]);
    expect(screen.getByRole('link', { name: BACK })).toHaveAttribute(
      'href',
      STEP5,
    );
    expect(window.sessionStorage.getItem(BOOKING_RETURN_KEY)).not.toBeNull();
  });

  it('QLN-35 hai nút trên MỘT hàng ngang: "Về Ví của tôi" bên TRÁI (đứng trước trong DOM, không đảo bằng CSS), nút chính bên PHẢI; cùng bề rộng (`flex-1`) và cùng chiều cao (`items-stretch`), cách nhau 12 px, cao tối thiểu 48 px; nút chính nền đậm chữ trắng, nút phụ nền trắng viền xám', async () => {
    const api = arrange({ held: false, trangThai: 'ThanhCong' });
    memory(true);
    renderRoutes('?vnp_TxnRef=42');
    await screen.findByRole('heading', { name: 'Nạp tiền thành công' });
    await settledLinks(api);
    const primary = screen.getByRole('link', { name: BACK });
    const secondary = screen.getByRole('link', { name: WALLET });
    const box = primary.parentElement as HTMLElement;
    expect(secondary.parentElement).toBe(box);
    // Trái trước, phải sau: thứ tự DOM là thứ tự nhìn thấy và thứ tự phím Tab
    expect(Array.from(box.children)).toEqual([secondary, primary]);
    expect(
      secondary.compareDocumentPosition(primary) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(box).toHaveClass(
      'flex',
      'items-stretch',
      'gap-[12px]',
      'w-full',
      '*:flex-1',
      '*:min-w-0',
    );
    // Một hàng thật sự: không xếp dọc, không đảo chiều bằng CSS, không giới hạn bề rộng như trường hợp một nút
    for (const forbidden of [
      'flex-col',
      'flex-col-reverse',
      'flex-row-reverse',
      'max-w-[280px]',
      'sm:max-w-[280px]',
      'mx-auto',
    ])
      expect(box).not.toHaveClass(forbidden);
    for (const button of [primary, secondary]) {
      expect(button).toHaveClass(
        'min-h-[48px]',
        'justify-center',
        'items-center',
        'font-bold',
      );
      // Cho phép xuống dòng: không ép một dòng, không cắt chữ
      expect(button).not.toHaveClass('whitespace-nowrap');
      expect(button).not.toHaveClass('truncate');
      expect(button).not.toHaveClass('overflow-hidden');
    }
    expect(primary).toHaveClass('bg-brand-strong', 'text-white');
    expect(secondary).toHaveClass(
      'bg-white',
      'border',
      'border-gray-500',
      'text-gray-800',
    );
  });

  it('QLN-35 có lịch giữ chỗ: "Tiếp tục thanh toán lịch đang giữ chỗ" cũng là nút chính bên PHẢI, "Về Ví của tôi" bên TRÁI, cùng một hàng', async () => {
    const api = arrange({ held: true, trangThai: 'ThanhCong' });
    memory(true);
    renderRoutes('?vnp_TxnRef=42');
    await screen.findByRole('heading', { name: 'Nạp tiền thành công' });
    await settledLinks(api);
    const primary = screen.getByRole('link', { name: HELD });
    const secondary = screen.getByRole('link', { name: WALLET });
    const box = primary.parentElement as HTMLElement;
    expect(Array.from(box.children)).toEqual([secondary, primary]);
    expect(box).toHaveClass('flex', 'items-stretch', '*:flex-1');
    expect(box).not.toHaveClass('flex-col');
    expect(primary).toHaveClass('bg-brand-strong', 'text-white');
  });

  it('QLN-35 chỉ có MỘT nút: đứng giữa thẻ, rộng tối đa 280 px (không kéo dãn hết thẻ), không chia đôi hàng', async () => {
    const api = arrange({ held: false, trangThai: 'ThatBai' });
    memory(false);
    renderRoutes('?vnp_TxnRef=42');
    await screen.findByRole('heading', { name: 'Nạp tiền không thành công' });
    await settledLinks(api);
    const only = screen.getByRole('link', { name: WALLET });
    const box = only.parentElement as HTMLElement;
    expect(box.children).toHaveLength(1);
    expect(box).toHaveClass('mx-auto', 'w-full', 'max-w-[280px]');
    expect(box).not.toHaveClass('*:flex-1');
  });

  it('QLN-35 nút chính của "Về Ví của tôi" khi đứng một mình (không có nút nào khác) vẫn là nút lớn nền đậm', async () => {
    const api = arrange({ held: false, trangThai: 'ThatBai' });
    memory(false);
    renderRoutes('?vnp_TxnRef=42');
    await screen.findByRole('heading', { name: 'Nạp tiền không thành công' });
    await settledLinks(api);
    expect(screen.getByRole('link', { name: WALLET })).toHaveClass(
      'bg-brand-strong',
      'text-white',
      'w-full',
      'min-h-[48px]',
    );
  });

  it('QLN-36 lịch giữ chỗ thắng: nút "Tiếp tục thanh toán…" có cùng kiểu nút chính lớn, "Quay lại đặt lịch" KHÔNG hiện, nơi nhớ KHÔNG bị xoá', async () => {
    const api = arrange({ held: true, trangThai: 'ThanhCong' });
    memory(true);
    renderRoutes('?vnp_TxnRef=42');
    await screen.findByRole('heading', { name: 'Nạp tiền thành công' });
    await settledLinks(api);
    expect(screen.getByRole('link', { name: HELD })).toHaveClass(
      'bg-brand-strong',
      'text-white',
      'w-full',
      'min-h-[48px]',
    );
    expect(screen.queryByRole('link', { name: BACK })).toBeNull();
    expect(screen.getByRole('link', { name: WALLET })).toHaveClass('bg-white');
    expect(window.sessionStorage.getItem(BOOKING_RETURN_KEY)).not.toBeNull();
  });

  it('QLN-37 đang hỏi lịch giữ chỗ ⇒ chỉ có "Về Ví của tôi" (nút chính), chưa hiện "Quay lại đặt lịch" để khỏi hiện rồi bị thay; hỏi xong có lịch ⇒ nút giữ chỗ thắng', async () => {
    const api = arrange({ held: true, trangThai: 'ThanhCong' });
    let release: (value: { body: unknown }) => void = () => {};
    api.handlers.held = () => ({
      hold: new Promise((resolve) => (release = resolve)),
    });
    memory(true);
    renderRoutes('?vnp_TxnRef=42');
    await screen.findByRole('heading', { name: 'Nạp tiền thành công' });
    expect(screen.getAllByRole('link').map((l) => l.textContent)).toEqual([
      WALLET,
    ]);
    release({
      body: {
        items: [heldItem('CX-XA', new Date(NOW + 9 * 60_000).toISOString())],
      },
    });
    expect(await screen.findByRole('link', { name: HELD })).toBeVisible();
    expect(screen.queryByRole('link', { name: BACK })).toBeNull();
  });

  it('QLN-38 đang tải kết quả hay lỗi (chưa có thẻ): KHÔNG có "Về Ví của tôi" và "Quay lại đặt lịch", nhưng liên kết lịch giữ chỗ (TT-07) vẫn hiện như trước', async () => {
    const api = arrange({ held: true });
    api.handlers.status = () => ({ network: true });
    memory(true);
    renderRoutes('?vnp_TxnRef=42');
    await findPageError(new NetworkError());
    expect(await screen.findByRole('link', { name: HELD })).toHaveClass(
      'w-full',
      'min-h-[48px]',
    );
    expect(screen.queryByRole('link', { name: WALLET })).toBeNull();
    expect(screen.queryByRole('link', { name: BACK })).toBeNull();
  });

  it('QLN-38 lỗi mạng không có lịch giữ chỗ (kể cả khi đang nhớ nơi quay lại) ⇒ chỉ có lối về trang chủ của màn lỗi', async () => {
    const api = arrange({ held: false });
    api.handlers.status = () => ({ network: true });
    memory(true);
    renderRoutes('?vnp_TxnRef=42');
    await findPageError(new NetworkError());
    await waitFor(() =>
      expect(
        api.calls.filter((c) => c.path === '/patient/appointments'),
      ).toHaveLength(1),
    );
    await new Promise((resolve) => setTimeout(resolve, 30));
    // Màn lỗi lớn có đúng một lối về trang chủ; không có liên kết ví, quay lại đặt lịch hay lịch giữ chỗ
    expect(screen.getAllByRole('link').map((link) => link.textContent)).toEqual(
      ['Về trang chủ'],
    );
  });
});

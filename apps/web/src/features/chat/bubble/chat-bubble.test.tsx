import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeMatchMedia } from '../../../test/fake-match-media';
import {
  resetSelectedBranchForTest,
  setSelectedBranch,
} from '../../../shared/branch-selection/selected-branch-store';
import {
  CHAT_BUBBLE_OPEN_HASH,
  PATIENT_CHAT_PATH,
} from '../../../shared/routes/chat-paths';
import { resetFloatingPanelsForTest } from '../../../shared/ui/floating-panels';
import { LOGIN_PATH, REGISTER_PATH, type VaiTro } from '../../auth';
import { resetAuthForTest } from '../../auth/auth-session';
import { setAuthState } from '../../auth/auth-store';
import {
  apiError,
  cleanUpFakeChatApi,
  installFakeChatApi,
  message,
} from '../testing/fake-chat-api';
import { bubbleLabel } from './bubble-text';
import { isBubbleVisible } from './bubble-visibility';
import { ChatBubble } from './chat-bubble';

// Bong bóng Tin nhắn và khung chat thu nhỏ ở trang công khai `[đề xuất]` (ngoài F1 đến F6; Trung chốt 29/11/2026): bong bóng cùng kiểu nút "Trợ lý AI", đặt ngay trên;
// khách được mời đăng nhập (MH7); Bệnh nhân: bảng mặc định mở hội thoại lễ tân của chi nhánh đang chọn ("Toàn quốc" thì chọn chi nhánh trong bảng), dải chip chỉ gồm
// hội thoại đã có. API giả theo hợp đồng PLAN chat 5.6, đồng hồ giả. Mặc định màn rộng (happy-dom 1024 px); màn hẹp giả `matchMedia`. Mã ca CBB-nn là [đề xuất].
let api: ReturnType<typeof installFakeChatApi>;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-11-29T03:00:00.000Z'));
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    get: () => 'visible',
  });
  Object.defineProperty(navigator, 'onLine', {
    configurable: true,
    get: () => true,
  });
  localStorage.clear();
  resetSelectedBranchForTest();
  resetFloatingPanelsForTest();
  api = installFakeChatApi();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  cleanUpFakeChatApi();
  resetAuthForTest();
  resetFloatingPanelsForTest();
  resetSelectedBranchForTest();
  Reflect.deleteProperty(document, 'visibilityState');
  Reflect.deleteProperty(navigator, 'onLine');
});

async function flush(ms = 0) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

function setRole(role: 'guest' | VaiTro) {
  if (role === 'guest') setAuthState({ status: 'unauthenticated', user: null });
  else
    setAuthState({
      status: 'authenticated',
      user: {
        vaiTro: role,
        hoTen: 'Người dùng thử',
        taiKhoanId: '101',
        daXacMinhEmail: true,
      },
    });
}

async function renderAt(path = '/', role: 'guest' | VaiTro = 'BenhNhan') {
  setRole(role);
  const router = createMemoryRouter(
    [
      {
        path: '/',
        element: (
          <>
            <p>Trang công khai</p>
            <ChatBubble />
          </>
        ),
        children: [{ path: '*', element: null }],
      },
    ],
    { initialEntries: [path] },
  );
  render(<RouterProvider router={router} />);
  await flush();
  return router;
}

// Tên bong bóng là "Tin nhắn" hay "Tin nhắn, N hội thoại chưa đọc" (không khớp dòng "Tin nhắn mới" trong bảng)
const bubble = () => screen.getByRole('button', { name: /^Tin nhắn(,|$)/ });
const panel = () => screen.getByRole('dialog', { name: 'Tin nhắn' });
const strip = () =>
  within(panel()).getByRole('navigation', { name: 'Hội thoại của bạn' });
const chip = (name: string | RegExp) =>
  within(strip()).getByRole('button', { name });
// Tin đầu gửi tới lễ tân chi nhánh (tìm-hoặc-tạo hội thoại ở máy chủ)
const branchSends = () =>
  api.requests.filter(
    (r) => r.method === 'POST' && r.path.startsWith('/chat/branches/'),
  );

function seedReceptionConversation(id: string, chiNhanhId: string) {
  const partner = { vaiTro: 'LeTan', tenHienThi: 'Lễ tân · Thủ Đức' };
  api.seed(id, {
    row: { loai: 'BenhNhan_LeTan', doiTac: partner, quanHe: null },
    head: {
      loai: 'BenhNhan_LeTan',
      doiTac: partner,
      quanHe: null,
      banner: false,
    },
    messages: [message({ noiDung: 'Chi nhánh mở cửa từ 7 giờ.' })],
  });
  api.pairStart(`branch:${chiNhanhId}`, id);
}

describe('bong bóng Tin nhắn — ai thấy (2.4.20, 2.4.21 TĐK; T12)', () => {
  it('CBB-01 hàm thuần: khách và Bệnh nhân thấy; Bác sĩ, Lễ tân, Quản trị viên, lúc chưa biết vai thì không; ẩn ở trang tài khoản và cổng của mọi vai', () => {
    const at = (
      pathname: string,
      status = 'unauthenticated',
      vaiTro?: VaiTro,
    ) =>
      isBubbleVisible({
        status: status as 'unauthenticated',
        vaiTro,
        pathname,
      });
    expect(at('/')).toBe(true);
    expect(at('/dat-lich/nhom/1')).toBe(true);
    expect(at('/bac-si', 'authenticated', 'BenhNhan')).toBe(true);
    for (const role of ['BacSi', 'LeTan', 'QuanTriVien'] as VaiTro[])
      expect(at('/', 'authenticated', role), role).toBe(false);
    expect(at('/', 'checking')).toBe(false);
    expect(at('/', 'error')).toBe(false);
    // Ca biên: đúng tiền tố, đường con, chữ hoa; tiền tố giống mà khác đoạn (`/benh-nhan-x`) vẫn hiện
    expect(at(LOGIN_PATH)).toBe(false);
    expect(at('/dang-ky/xac-minh')).toBe(false);
    expect(at('/kich-hoat')).toBe(false);
    expect(at('/benh-nhan', 'authenticated', 'BenhNhan')).toBe(false);
    expect(at('/BENH-NHAN/tin-nhan', 'authenticated', 'BenhNhan')).toBe(false);
    expect(at('/benh-nhan-x', 'authenticated', 'BenhNhan')).toBe(true);
    // Cổng nhân sự: Bệnh nhân gõ nhầm đường thì thấy 404, không có bong bóng (WCH-02, CSR-05); trang công khai `/bac-si` vẫn hiện (đã kiểm ở trên)
    for (const path of [
      '/le-tan/tin-nhan',
      '/bac-si-portal/tin-nhan',
      '/admin',
    ])
      expect(at(path, 'authenticated', 'BenhNhan'), path).toBe(false);
  });

  it('CBB-02 Bác sĩ không thấy bong bóng và không gọi API chat nào', async () => {
    await renderAt('/', 'BacSi');
    expect(screen.queryByRole('button', { name: /^Tin nhắn/ })).toBeNull();
    expect(api.requests).toHaveLength(0);
  });
});

describe('bong bóng Tin nhắn — khách (MH7)', () => {
  it('CBB-03 khách bấm bong bóng ⇒ bảng mời đăng nhập; không gọi API chat (không số chưa đọc); "Đăng nhập", "Đăng ký" mang `from` = trang đang xem (cả query) + dấu mở bong bóng', async () => {
    const router = await renderAt('/bac-si?chuyenKhoa=3', 'guest');
    expect(bubble()).toHaveAccessibleName('Tin nhắn');
    fireEvent.click(bubble());
    await flush();
    expect(bubble()).toHaveAttribute('aria-expanded', 'true');
    expect(
      within(panel()).getByText(/Đăng nhập bằng tài khoản Bệnh nhân/),
    ).toBeInTheDocument();
    expect(api.requests).toHaveLength(0);
    expect(
      within(panel()).getByRole('link', { name: 'Đăng ký' }),
    ).toHaveAttribute('href', REGISTER_PATH);
    fireEvent.click(within(panel()).getByRole('link', { name: 'Đăng nhập' }));
    await flush();
    expect(router.state.location.pathname).toBe(LOGIN_PATH);
    expect(router.state.location.state).toEqual({
      from: `/bac-si?chuyenKhoa=3${CHAT_BUBBLE_OPEN_HASH}`,
    });
  });
});

// Trung yêu cầu 30/11/2026: khách đăng nhập từ bong bóng ⇒ quay lại trang đang xem và khung chat tự mở (không vào trang Tin nhắn)
describe('bong bóng Tin nhắn — mở lại sau khi đăng nhập', () => {
  it.each([
    ['màn rộng', 1024],
    ['màn hẹp', 375],
  ])(
    'CBB-12 %s: địa chỉ có dấu mở ⇒ bảng tự mở, dấu bị xoá bằng replace (query giữ nguyên)',
    async (_name, width) => {
      fakeMatchMedia(width);
      // Có chi nhánh đang chọn để bảng vào thẳng khung lễ tân (mọi lời gọi đều do API giả trả lời)
      setSelectedBranch({ chiNhanhId: '2', nguon: 'NguoiDung' });
      api.seedBranchStart('2', 'Thủ Đức');
      const router = await renderAt(
        `/bac-si?chuyenKhoa=3${CHAT_BUBBLE_OPEN_HASH}`,
      );
      await flush();
      expect(
        within(panel()).getByRole('heading', { name: 'Lễ tân · Thủ Đức' }),
      ).toBeInTheDocument();
      expect(bubble()).toHaveAttribute('aria-expanded', 'true');
      expect(router.state.location.hash).toBe('');
      expect(router.state.location.pathname).toBe('/bac-si');
      expect(router.state.location.search).toBe('?chuyenKhoa=3');
      expect(router.state.historyAction).toBe('REPLACE');
      // Gỡ trang khi đồng hồ giả và fetch giả còn gắn: bảng còn mở ở màn hẹp sẽ gọi API sau `afterEach` (ra mạng thật)
      cleanup();
    },
  );

  it('CBB-13 ca âm: không có dấu (hay dấu khác) ⇒ bảng không tự mở, địa chỉ không đổi; khách có dấu cũng không tự mở bảng mời', async () => {
    const router = await renderAt('/bac-si#khac');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(router.state.location.hash).toBe('#khac');
    cleanup();
    resetFloatingPanelsForTest();
    const guest = await renderAt(`/${CHAT_BUBBLE_OPEN_HASH}`, 'guest');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(guest.state.location.hash).toBe(CHAT_BUBBLE_OPEN_HASH);
  });
});

describe('bong bóng Tin nhắn — Bệnh nhân', () => {
  it('CBB-04 số chưa đọc trên bong bóng (nhãn đọc to có số; quá 9 ⇒ "9+"); chưa đọc được lần nào ⇒ không hiện số', async () => {
    api.replyNext('GET /chat/unread-count', { status: 500, body: {} });
    await renderAt('/');
    expect(bubble()).toHaveAccessibleName('Tin nhắn');
    api.replyNext('GET /chat/unread-count', {
      body: { soHoiThoaiChuaDoc: 12 },
    });
    await flush(30_000);
    expect(bubble()).toHaveAccessibleName(bubbleLabel(12));
    expect(within(bubble()).getByText('9+')).toBeInTheDocument();
  });

  it('CBB-05 chi nhánh đang chọn ⇒ mở bảng là vào thẳng khung lễ tân chi nhánh đó (chưa có hội thoại: khung trước tin đầu, không tạo); không bộ lọc, không ô tìm, không "Nhắn bác sĩ"', async () => {
    setSelectedBranch({ chiNhanhId: '2', nguon: 'NguoiDung' });
    api.seedBranchStart('2', 'Thủ Đức');
    await renderAt('/');
    fireEvent.click(bubble());
    await flush();
    expect(
      within(panel()).getByRole('heading', { name: 'Lễ tân · Thủ Đức' }),
    ).toBeInTheDocument();
    expect(chip('Tin nhắn mới')).toHaveAttribute('aria-pressed', 'true');
    expect(api.callsTo('GET', '/chat/branches/2')).toHaveLength(1);
    expect(branchSends()).toHaveLength(0);
    // Khung thu nhỏ không có dòng gợi ý phím (01/12/2026); trang Tin nhắn vẫn có (CIB-07)
    expect(within(panel()).queryByText(/Enter để gửi/)).toBeNull();
    expect(within(panel()).queryByRole('search')).toBeNull();
    expect(
      within(panel()).queryByRole('button', { name: 'Chưa đọc' }),
    ).toBeNull();
    expect(
      within(panel()).queryByRole('link', { name: 'Nhắn bác sĩ' }),
    ).toBeNull();
  });

  it('CBB-06 đã có hội thoại với lễ tân chi nhánh đang chọn ⇒ mở thẳng hội thoại đó; dòng của nó sáng, KHÔNG còn dòng "Tin nhắn mới" trùng (01/12/2026), "Mở trang Tin nhắn" trỏ đúng `?hoiThoai=`', async () => {
    setSelectedBranch({ chiNhanhId: '2', nguon: 'NguoiDung' });
    api.seedBranchStart('2', 'Thủ Đức');
    seedReceptionConversation('55', '2');
    await renderAt('/');
    fireEvent.click(bubble());
    await flush();
    expect(
      within(panel()).getByText('Chi nhánh mở cửa từ 7 giờ.'),
    ).toBeInTheDocument();
    expect(chip('Lễ tân · Thủ Đức')).toHaveAttribute('aria-pressed', 'true');
    expect(
      within(strip()).queryByRole('button', { name: 'Tin nhắn mới' }),
    ).toBeNull();
    expect(
      within(panel()).getByRole('link', { name: 'Mở trang Tin nhắn' }),
    ).toHaveAttribute('href', `${PATIENT_CHAT_PATH}?hoiThoai=55`);
    expect(branchSends()).toHaveLength(0);
  });

  it('CBB-07 "Toàn quốc" (ca biên) ⇒ chọn chi nhánh ngay trong bảng; chưa chọn thì không gọi đầu khung, nút khoá; chọn xong vào khung lễ tân, tin đầu đi đúng chi nhánh', async () => {
    setSelectedBranch({ chiNhanhId: null, nguon: 'NguoiDung' });
    api.startState.branchOptions = [
      { chiNhanhId: '1', ten: 'Quận 1', diaChi: '12 Lê Lợi' },
      { chiNhanhId: '3', ten: 'Bình Thạnh', diaChi: '9 Điện Biên Phủ' },
    ];
    api.seedBranchStart('3', 'Bình Thạnh');
    await renderAt('/');
    fireEvent.click(bubble());
    await flush();
    expect(api.requests.some((r) => r.path.startsWith('/chat/branches/'))).toBe(
      false,
    );
    const confirm = within(panel()).getByRole('button', {
      name: 'Nhắn lễ tân',
    });
    expect(confirm).toBeDisabled();
    expect(within(panel()).queryByRole('button', { name: 'Huỷ' })).toBeNull();
    fireEvent.click(within(panel()).getByRole('radio', { name: /Bình Thạnh/ }));
    fireEvent.click(confirm);
    await flush();
    expect(
      within(panel()).getByRole('heading', { name: 'Lễ tân · Bình Thạnh' }),
    ).toBeInTheDocument();
    fireEvent.change(within(panel()).getByLabelText('Nội dung tin nhắn'), {
      target: { value: 'Cho tôi hỏi giờ khám' },
    });
    fireEvent.click(within(panel()).getByRole('button', { name: 'Gửi' }));
    await flush();
    expect(api.callsTo('POST', '/chat/branches/3/messages')).toHaveLength(1);
    expect(
      within(panel()).getByText('Cho tôi hỏi giờ khám'),
    ).toBeInTheDocument();
    expect(
      within(panel()).getByRole('link', { name: 'Mở trang Tin nhắn' }),
    ).toHaveAttribute('href', expect.stringContaining('?hoiThoai='));
  });

  it('CBB-08 cột chỉ gồm "Tin nhắn mới" (chưa có hội thoại lễ tân) và hội thoại ĐÃ CÓ (kèm số chưa đọc); bấm dòng mở hội thoại đó, tiêu điểm về tiêu đề; bấm "Tin nhắn mới" quay về khung lễ tân mặc định', async () => {
    setSelectedBranch({ chiNhanhId: '2', nguon: 'NguoiDung' });
    api.seedBranchStart('2', 'Thủ Đức');
    api.seed('7', {
      row: { soTinChuaDoc: 2 },
      messages: [message({ noiDung: 'Chào bạn, bạn cần tư vấn gì?' })],
    });
    await renderAt('/');
    fireEvent.click(bubble());
    await flush();
    expect(within(strip()).getAllByRole('button')).toHaveLength(2);
    expect(chip(/BS\. Trần Bình/)).toHaveTextContent('2');
    fireEvent.click(chip(/BS\. Trần Bình/));
    await flush();
    expect(chip(/BS\. Trần Bình/)).toHaveAttribute('aria-pressed', 'true');
    expect(
      within(panel()).getByText('Chào bạn, bạn cần tư vấn gì?'),
    ).toBeInTheDocument();
    expect(
      within(panel()).getByRole('heading', { name: /BS\. Trần Bình/ }),
    ).toHaveFocus();
    fireEvent.click(chip('Tin nhắn mới'));
    await flush();
    expect(
      within(panel()).getByRole('heading', { name: 'Lễ tân · Thủ Đức' }),
    ).toBeInTheDocument();
  });

  it('WCH-21 CBB-14 số trên bong bóng cũng làm mới NGAY sau khi mở hội thoại chưa đọc (`POST …/read` xong ⇒ một lời gọi `/chat/unread-count`, đồng hồ không tiến 30 giây); đánh dấu đọc lỗi thì không làm mới', async () => {
    setSelectedBranch({ chiNhanhId: '2', nguon: 'NguoiDung' });
    api.seedBranchStart('2', 'Thủ Đức');
    api.seed('7', {
      row: { soTinChuaDoc: 1 },
      messages: [message({ id: '100', noiDung: 'Chào bạn' })],
    });
    api.seed('8', {
      row: {
        soTinChuaDoc: 1,
        doiTac: { vaiTro: 'BacSi', tenHienThi: 'BS. Lê Minh' },
      },
      head: { doiTac: { vaiTro: 'BacSi', tenHienThi: 'BS. Lê Minh' } },
      messages: [message({ id: '200', noiDung: 'Mời bạn tái khám' })],
    });
    const unreadCalls = () => api.callsTo('GET', '/chat/unread-count');
    const readCalls = (id: string) =>
      api.callsTo('POST', `/chat/conversations/${id}/read`);
    api.replyNext('GET /chat/unread-count', {
      body: { soHoiThoaiChuaDoc: 2 },
    });
    await renderAt('/');
    expect(bubble()).toHaveAccessibleName(bubbleLabel(2));
    fireEvent.click(bubble());
    await flush();
    expect(unreadCalls()).toHaveLength(1);

    // Hội thoại 7: đọc xong ⇒ làm mới ngay, số trên bong bóng đổi 2 ⇒ 1
    api.replyNext('GET /chat/unread-count', { body: { soHoiThoaiChuaDoc: 1 } });
    fireEvent.click(chip(/BS\. Trần Bình/));
    await flush();
    expect(readCalls('7')).toHaveLength(1);
    expect(unreadCalls()).toHaveLength(2);
    expect(bubble()).toHaveAccessibleName(bubbleLabel(1));
    expect(Date.now()).toBe(new Date('2026-11-29T03:00:00.000Z').getTime());

    // Hội thoại 8: đánh dấu đọc lỗi ⇒ không làm mới, số giữ nguyên
    api.replyNext(
      'POST /chat/conversations/8/read',
      apiError(500, 'LOI_HE_THONG'),
    );
    fireEvent.click(chip(/BS\. Lê Minh/));
    await flush();
    expect(readCalls('8')).toHaveLength(1);
    expect(unreadCalls()).toHaveLength(2);
    expect(bubble()).toHaveAccessibleName(bubbleLabel(1));

    // Đóng bảng trước khi hết ca: `afterEach` đặt lại kho bảng nổi khi cây còn gắn và bảng còn mở thì React in cảnh báo act (như CBB-05 đến CBB-08)
    fireEvent.keyDown(panel(), { key: 'Escape' });
    await flush();
    expect(screen.queryByRole('dialog', { name: 'Tin nhắn' })).toBeNull();
  });

  it('CBB-09 Esc đóng bảng, trả tiêu điểm về bong bóng', async () => {
    await renderAt('/');
    fireEvent.click(bubble());
    await flush();
    fireEvent.keyDown(
      within(panel()).getByRole('heading', { name: 'Tin nhắn' }),
      { key: 'Escape' },
    );
    await flush();
    expect(screen.queryByRole('dialog', { name: 'Tin nhắn' })).toBeNull();
    expect(bubble()).toHaveFocus();
    expect(bubble()).toHaveAttribute('aria-expanded', 'false');
  });

  it('CBB-10 màn hẹp: bảng là modal toàn màn hình (`aria-modal`), đổi trang thì đóng; màn rộng thì giữ mở (ca đối chứng)', async () => {
    const wide = await renderAt('/');
    fireEvent.click(bubble());
    await flush();
    await act(async () => {
      await wide.navigate('/dat-lich');
    });
    await flush();
    expect(panel()).not.toHaveAttribute('aria-modal');
    cleanup();
    fakeMatchMedia(375);
    const narrow = await renderAt('/');
    fireEvent.click(bubble());
    await flush();
    expect(panel()).toHaveAttribute('aria-modal', 'true');
    await act(async () => {
      await narrow.navigate('/dat-lich');
    });
    await flush();
    expect(screen.queryByRole('dialog', { name: 'Tin nhắn' })).toBeNull();
  });

  it('CBB-11 đăng xuất khi bảng đang mở ⇒ bảng đóng, hội thoại của người trước không còn trên trang', async () => {
    api.seed('7', { messages: [message({ noiDung: 'Tin riêng tư' })] });
    await renderAt('/');
    fireEvent.click(bubble());
    await flush();
    fireEvent.click(chip(/BS\. Trần Bình/));
    await flush();
    expect(screen.getByText('Tin riêng tư')).toBeInTheDocument();
    act(() => setRole('guest'));
    await flush();
    expect(screen.queryByText('Tin riêng tư')).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(bubble()).toHaveAttribute('aria-expanded', 'false');
  });
});

// booking, A-04 (Đại chốt 01/12/2026). Mã ca NUT-nn là [đề xuất]. Vitest chạy `css: false`: ở đây khoá LỚP, ẩn thật dưới 640 px đo bằng Chromium.
describe('bong bóng Tin nhắn — ẩn trên điện thoại từ Bước 4 của đặt lịch', () => {
  const LATE_STEPS = [
    '/dat-lich/thong-tin?khungGioId=5',
    '/dat-lich/xac-nhan?khungGioId=5',
    '/dat-lich/thanh-toan/CP1',
    '/dat-lich/hoan-tat/CP1',
  ];
  const OTHER_PAGES = [
    '/',
    '/dat-lich',
    '/dat-lich/nhom/1',
    '/dat-lich/nhom/1/dich-vu/2',
  ];

  it('NUT-05 khách và Bệnh nhân: Bước 4, 5, Thanh toán, 6 mang lớp ẩn màn hẹp; Bước 1 đến 3 và trang thường thì không', async () => {
    for (const role of ['guest', 'BenhNhan'] as const) {
      for (const path of LATE_STEPS) {
        await renderAt(path, role);
        expect(bubble(), `${role} ${path}`).toHaveClass('max-sm:hidden');
        cleanup();
      }
      for (const path of OTHER_PAGES) {
        await renderAt(path, role);
        expect(bubble(), `${role} ${path}`).not.toHaveClass('max-sm:hidden');
        cleanup();
      }
    }
  });

  it('NUT-05 đổi trang khi bong bóng đang gắn: vào Bước 4 thì thêm lớp, quay về Bước 3 thì bỏ', async () => {
    const router = await renderAt('/dat-lich/nhom/1/dich-vu/2');
    expect(bubble()).not.toHaveClass('max-sm:hidden');
    await act(async () => {
      await router.navigate('/dat-lich/thong-tin?khungGioId=5');
    });
    await flush();
    expect(bubble()).toHaveClass('max-sm:hidden');
    await act(async () => {
      await router.navigate(-1);
    });
    await flush();
    expect(bubble()).not.toHaveClass('max-sm:hidden');
  });
});

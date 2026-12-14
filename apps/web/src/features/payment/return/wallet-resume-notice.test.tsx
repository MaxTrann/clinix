import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetAuthForTest } from '../../auth/auth-session';
import { setAuthState } from '../../auth/auth-store';
import {
  apiError,
  cleanUpFakeTopupApi,
  heldItem,
  installFakeTopupApi,
  type TopupReply,
} from '../testing/fake-topup-api';
import {
  BOOKING_RETURN_KEY,
  BOOKING_RETURN_MAX_AGE_MS,
  rememberBookingReturn,
} from './booking-return';
import { useWalletResume } from './use-wallet-resume';
import { WalletHeldLink, WalletReturnBanner } from './wallet-resume-notice';

// Hai khối ở đầu trang Ví (13/12/2026): dải "quay lại đặt lịch" (trên tiêu đề) và liên kết giữ chỗ (dưới tiêu đề). Mã ca QLN-xx là [đề xuất]. `Page` ghép hai khối giống trang Ví thật.
const NOW = Date.parse('2026-12-13T03:00:00.000Z');
const at = (minutes: number) => new Date(NOW + minutes * 60_000).toISOString();
const BANNER_LINK = { name: 'quay lại đặt lịch →' };
const HELD_LINK = { name: 'Tiếp tục thanh toán lịch đang giữ chỗ' };
// Nơi quay lại là BƯỚC 5 (Đại duyệt 14/12/2026), không còn Bước 4
const RETURN_PATH = '/dat-lich/xac-nhan?khungGioId=5&nhomId=3&dichVuId=17';
const HO_TEN = 'Nguyễn Thị Bệnh Nhân Mẫu';
// Chủ sở hữu kho là `taiKhoanId` (14/12/2026): `TK` là id GIẢ của người đang đăng nhập, `TK_KHAC` của một tài khoản khác (có thể CÙNG họ tên)
const TK = '101';
const TK_KHAC = '202';
const login = (hoTen: string = HO_TEN, taiKhoanId: string = TK) =>
  setAuthState({
    status: 'authenticated',
    user: { vaiTro: 'BenhNhan', hoTen, taiKhoanId, daXacMinhEmail: true },
  });
// Ghi nơi nhớ của tài khoản `TK` (bản thân, không lý do khám)
const remember = (
  choice: { groupId: string; serviceId: string } | null,
  nowMs?: number,
) =>
  rememberBookingReturn(
    {
      khungGioId: '5',
      choice,
      hoSoNguoiThanId: null,
      lyDoKham: null,
      taiKhoanId: TK,
    },
    nowMs,
  );

function Page() {
  const resume = useWalletResume();
  return (
    <>
      <WalletReturnBanner resume={resume} />
      <h1>Ví CLINIX</h1>
      <WalletHeldLink resume={resume} />
    </>
  );
}

function setup(held?: () => TopupReply) {
  const api = installFakeTopupApi();
  if (held) api.handlers.held = held;
  const view = render(
    <MemoryRouter>
      <Page />
    </MemoryRouter>,
  );
  return { api, ...view };
}
const settle = async () => {
  // Cho các cập nhật còn lại của `useRemote` chạy xong rồi mới khẳng định "không có gì"
  await new Promise((resolve) => setTimeout(resolve, 20));
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  window.sessionStorage.clear();
  resetAuthForTest();
  login();
});
afterEach(() => {
  cleanUpFakeTopupApi();
  window.sessionStorage.clear();
  resetAuthForTest();
});

describe('dải "quay lại đặt lịch" ở trang Ví (QLN-20)', () => {
  it('QLN-20 có nơi quay lại đang nhớ, không có lịch giữ chỗ ⇒ dải "Nạp tiền vào ví, sau đó quay lại đặt lịch →" trỏ đúng BƯỚC 5, ĐỨNG TRÊN tiêu đề, cùng tab', async () => {
    remember({ groupId: '3', serviceId: '17' });
    const { api, container } = setup();
    const link = await screen.findByRole('link', BANNER_LINK);
    expect(link).toHaveAttribute('href', RETURN_PATH);
    expect(link).not.toHaveAttribute('target');
    expect(container).toHaveTextContent('Nạp tiền vào ví, sau đó');
    // Vùng bấm của liên kết cao tối thiểu 44 px
    expect(link).toHaveClass('min-h-[44px]');
    const title = screen.getByRole('heading', { level: 1 });
    expect(
      link.compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(screen.queryByRole('link', HELD_LINK)).toBeNull();
    // Một lời gọi đọc, không ghi
    await waitFor(() => expect(api.calls).toHaveLength(1));
    expect(api.calls.every((call) => call.method === 'GET')).toBe(true);
  });

  it('QLN-20 nơi quay lại không có nhóm, dịch vụ (lối vào không qua Bước 3) ⇒ liên kết chỉ có khungGioId', async () => {
    remember(null);
    setup();
    expect(await screen.findByRole('link', BANNER_LINK)).toHaveAttribute(
      'href',
      '/dat-lich/xac-nhan?khungGioId=5',
    );
  });

  it('QLN-20 bấm dải KHÔNG xoá nơi nhớ (người dùng có thể quay lại trang Ví để nạp tiếp)', async () => {
    remember(null);
    setup();
    fireEvent.click(await screen.findByRole('link', BANNER_LINK));
    expect(window.sessionStorage.getItem(BOOKING_RETURN_KEY)).not.toBeNull();
  });
});

describe('dải và liên kết giữ chỗ loại trừ nhau (QLN-21)', () => {
  it('QLN-21 có CẢ lịch giữ chỗ lẫn nơi quay lại ⇒ CHỈ liên kết giữ chỗ (ưu tiên), KHÔNG có dải; liên kết giữ chỗ đứng dưới tiêu đề như trước', async () => {
    remember({ groupId: '3', serviceId: '17' });
    setup(() => ({ body: { items: [heldItem('CX-XA', at(6))] } }));
    const held = await screen.findByRole('link', HELD_LINK);
    expect(held).toHaveAttribute('href', '/dat-lich/thanh-toan/CX-XA');
    expect(screen.queryByRole('link', BANNER_LINK)).toBeNull();
    expect(screen.queryByText(/Nạp tiền vào ví, sau đó/)).toBeNull();
    const title = screen.getByRole('heading', { level: 1 });
    expect(
      title.compareDocumentPosition(held) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('QLN-21 chỉ có lịch giữ chỗ (không nhớ nơi quay lại) ⇒ chỉ liên kết giữ chỗ', async () => {
    setup(() => ({ body: { items: [heldItem('CX-XA', at(6))] } }));
    expect(await screen.findByRole('link', HELD_LINK)).toBeVisible();
    expect(screen.queryByRole('link', BANNER_LINK)).toBeNull();
  });
});

describe('không có gì để hiện (QLN-22)', () => {
  it('QLN-22 không nhớ nơi quay lại, không có lịch giữ chỗ ⇒ chỉ có tiêu đề', async () => {
    const { api } = setup();
    await waitFor(() => expect(api.calls).toHaveLength(1));
    await settle();
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.getAllByRole('heading')).toHaveLength(1);
  });

  it.each<[string, () => void]>([
    [
      'hết hạn (quá 30 phút)',
      () => remember(null, NOW - BOOKING_RETURN_MAX_AGE_MS - 1),
    ],
    [
      'bị sửa tay thành địa chỉ ngoài',
      () =>
        window.sessionStorage.setItem(
          BOOKING_RETURN_KEY,
          JSON.stringify({
            khungGioId: '//evil.com',
            nhomId: null,
            dichVuId: null,
            hoSoNguoiThanId: null,
            lyDoKham: null,
            taiKhoanId: TK,
            luuLuc: NOW,
          }),
        ),
    ],
    [
      'JSON hỏng',
      () => window.sessionStorage.setItem(BOOKING_RETURN_KEY, '{x'),
    ],
    [
      'của tài khoản KHÁC, CÙNG họ tên, khác taiKhoanId (QLN-51)',
      () => {
        remember(null);
        login(HO_TEN, TK_KHAC);
      },
    ],
    [
      'khi chưa biết taiKhoanId của người đang đăng nhập (chưa tải xong; QLN-51)',
      () => {
        remember(null);
        resetAuthForTest();
      },
    ],
    [
      'khi API cũ chưa trả taiKhoanId (giá trị undefined lúc chạy; QLN-51)',
      () => {
        remember(null);
        setAuthState({
          status: 'authenticated',
          user: {
            vaiTro: 'BenhNhan',
            hoTen: HO_TEN,
            taiKhoanId: undefined as unknown as string,
            daXacMinhEmail: true,
          },
        });
      },
    ],
    [
      'do bản trước ghi (nhãn băm họ tên ở khoá chuSoHuu, không có taiKhoanId; QLN-51)',
      () =>
        window.sessionStorage.setItem(
          BOOKING_RETURN_KEY,
          JSON.stringify({
            khungGioId: '5',
            nhomId: '3',
            dichVuId: '17',
            hoSoNguoiThanId: null,
            lyDoKham: null,
            chuSoHuu: 'a1b2c3d4',
            luuLuc: NOW,
          }),
        ),
    ],
  ])(
    'QLN-22 nơi nhớ %s ⇒ không có dải, và kho được dọn',
    async (_name, arrange) => {
      arrange();
      const { api } = setup();
      await waitFor(() => expect(api.calls).toHaveLength(1));
      await settle();
      expect(screen.queryByRole('link')).toBeNull();
      expect(window.sessionStorage.getItem(BOOKING_RETURN_KEY)).toBeNull();
    },
  );
});

describe('chưa biết có lịch giữ chỗ không (QLN-23, QLN-24)', () => {
  it('QLN-23 đang hỏi máy chủ ⇒ CHƯA hiện dải (không nháy lên rồi bị liên kết giữ chỗ thay); trả lời có lịch ⇒ chỉ liên kết giữ chỗ', async () => {
    remember(null);
    let release: (value: { body: unknown }) => void = () => {};
    const { api } = setup(() => ({
      hold: new Promise((resolve) => (release = resolve)),
    }));
    await waitFor(() => expect(api.calls).toHaveLength(1));
    expect(screen.queryByRole('link')).toBeNull();
    release({ body: { items: [heldItem('CX-XA', at(5))] } });
    expect(await screen.findByRole('link', HELD_LINK)).toBeVisible();
    expect(screen.queryByRole('link', BANNER_LINK)).toBeNull();
  });

  it.each<[string, () => TopupReply]>([
    ['máy chủ lỗi 500', () => apiError(500, 'LOI_HE_THONG')],
    ['mất mạng', () => ({ network: true })],
    ['phản hồi sai hình dạng', () => ({ body: { items: 'x' } })],
  ])(
    'QLN-24 hỏi lịch giữ chỗ %s ⇒ coi như không có lịch: dải vẫn hiện, KHÔNG có thông báo lỗi',
    async (_name, held) => {
      remember(null);
      setup(held);
      expect(await screen.findByRole('link', BANNER_LINK)).toBeVisible();
      expect(screen.queryByRole('alert')).toBeNull();
    },
  );
});

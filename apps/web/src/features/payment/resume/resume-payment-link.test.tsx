import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  apiError,
  cleanUpFakeTopupApi,
  heldItem,
  installFakeTopupApi,
  type TopupReply,
} from '../testing/fake-topup-api';
import { ResumePaymentLink } from './resume-payment-link';
import { useHeldAppointment } from './use-held-appointment';

// TT-07 (Đại chốt 02/12/2026): liên kết "Tiếp tục thanh toán lịch đang giữ chỗ". UITT-13 là [đề xuất]. Liên kết chỉ hiện khi máy chủ báo có lịch còn hạn; mọi trường hợp khác im lặng.
// Từ 13/12/2026 `ResumePaymentLink` chỉ VẼ (nhận `held`), còn việc hỏi máy chủ nằm ở `useHeldAppointment()`: `Probe` ghép hai thứ như nơi gọi thật (trang ví, trang kết quả nạp) để các ca cũ giữ nguyên.
function Probe() {
  const { held } = useHeldAppointment();
  return held === null ? null : <ResumePaymentLink held={held} />;
}
const NOW = Date.parse('2026-12-02T03:00:00.000Z');
const at = (minutes: number) => new Date(NOW + minutes * 60_000).toISOString();
const LINK = { name: 'Tiếp tục thanh toán lịch đang giữ chỗ' };

function setup(held: () => TopupReply) {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  const api = installFakeTopupApi();
  api.handlers.held = held;
  const view = render(
    <MemoryRouter>
      <Probe />
    </MemoryRouter>,
  );
  return { api, ...view };
}

afterEach(cleanUpFakeTopupApi);

describe('ResumePaymentLink (UITT-13)', () => {
  it('UITT-13 có lịch đang giữ chỗ còn hạn ⇒ liên kết tới ĐÚNG trang thanh toán của lịch có hạn gần nhất, cùng tab', async () => {
    setup(() => ({
      body: { items: [heldItem('CX-XA', at(20)), heldItem('CX-XB', at(6))] },
    }));
    const link = await screen.findByRole('link', LINK);
    expect(link).toHaveAttribute('href', '/dat-lich/thanh-toan/CX-XB');
    expect(link).not.toHaveAttribute('target');
  });

  it('UITT-13 mã lịch được mã hoá trong đường dẫn (không chèn được ký tự lạ vào URL)', async () => {
    setup(() => ({ body: { items: [heldItem('A B/1', at(6))] } }));
    expect(await screen.findByRole('link', LINK)).toHaveAttribute(
      'href',
      '/dat-lich/thanh-toan/A%20B%2F1',
    );
  });

  it.each<[string, () => TopupReply]>([
    ['không có lịch nào', () => ({ body: { items: [] } })],
    ['lịch không có hạn', () => ({ body: { items: [heldItem('XA', null)] } })],
    [
      'mọi lịch đã quá hạn',
      () => ({ body: { items: [heldItem('XA', at(-1))] } }),
    ],
    ['máy chủ lỗi 500', () => apiError(500, 'LOI_HE_THONG')],
    ['không được phép 403', () => apiError(403, 'KHONG_CO_QUYEN')],
    ['mất mạng', () => ({ network: true })],
    ['phản hồi sai hình dạng', () => ({ body: { items: 'x' } })],
  ])(
    'UITT-13 %s ⇒ KHÔNG hiện liên kết và KHÔNG hiện lỗi (lối đi phụ im lặng)',
    async (_name, held) => {
      const { api, container } = setup(held);
      await waitFor(() => expect(api.calls).toHaveLength(1));
      // Cho các cập nhật còn lại của `useRemote` chạy xong rồi mới khẳng định "không có gì"
      await new Promise((resolve) => setTimeout(resolve, 20));
      expect(screen.queryByRole('link')).toBeNull();
      expect(screen.queryByRole('alert')).toBeNull();
      expect(container).toBeEmptyDOMElement();
    },
  );

  it('UITT-13 đang tải ⇒ chưa hiện gì; chỉ MỘT lời gọi đọc, không ghi, không dùng localStorage hay sessionStorage', async () => {
    let release: (value: { body: unknown }) => void = () => {};
    const { api, container } = setup(() => ({
      hold: new Promise((resolve) => (release = resolve)),
    }));
    await waitFor(() => expect(api.calls).toHaveLength(1));
    expect(container).toBeEmptyDOMElement();
    release({ body: { items: [heldItem('CX-XA', at(5))] } });
    expect(await screen.findByRole('link', LINK)).toBeVisible();
    expect(api.calls).toHaveLength(1);
    expect(api.calls.every((call) => call.method === 'GET')).toBe(true);
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);
  });
});

// QLN-30 (đường quay lại đặt lịch, 13/12/2026; mã [đề xuất]): hai kiểu vẽ cùng chữ và cùng nơi đến
describe('ResumePaymentLink — hai kiểu vẽ (QLN-30)', () => {
  const held = { maLichHen: 'A B/1', hanThanhToan: '2026-12-13T03:09:00.000Z' };
  const renderLink = (variant?: 'inline' | 'button') =>
    render(
      <MemoryRouter>
        <ResumePaymentLink held={held} variant={variant} />
      </MemoryRouter>,
    );

  it('QLN-30 `inline` (trang ví) và `button` (trang kết quả nạp): cùng chữ, cùng nơi đến (mã được mã hoá), cùng tab', () => {
    for (const variant of [undefined, 'inline', 'button'] as const) {
      const { unmount } = renderLink(variant);
      const link = screen.getByRole('link', LINK);
      expect(link).toHaveAttribute('href', '/dat-lich/thanh-toan/A%20B%2F1');
      expect(link).not.toHaveAttribute('target');
      unmount();
    }
  });

  it('QLN-30 `button` là nút chính lớn (rộng theo khung chứa, cao tối thiểu 48 px, nền đậm chữ trắng); `inline` giữ dòng liên kết nhỏ cũ', () => {
    const { unmount } = renderLink('button');
    const big = screen.getByRole('link', LINK);
    expect(big).toHaveClass(
      'w-full',
      'min-h-[48px]',
      'bg-brand-strong',
      'text-white',
    );
    unmount();
    renderLink('inline');
    const small = screen.getByRole('link', LINK);
    expect(small).toHaveClass('min-h-11', 'bg-brand-soft');
    expect(small).not.toHaveClass('w-full');
  });
});

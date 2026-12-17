import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { VaiTro } from '../features/auth';
import { resetAuthForTest } from '../features/auth/auth-session';
import { setAuthState } from '../features/auth/auth-store';
import { STAFF_ACTIVATION_PATH_COPY } from '../features/chat/bubble/bubble-visibility';
import { STAFF_ACTIVATION_PATH } from '../features/staff-activation';
import { PATIENT_CHAT_PATH } from '../shared/routes/chat-paths';
import {
  CHAT_PANEL_WIDE_POSITION,
  FLOATING_PANEL_WIDE_ANCHOR,
  FLOATING_PANEL_WIDE_POSITION,
} from '../shared/ui/floating-panels';
import { resetFloatingPanelsForTest } from '../shared/ui/floating-panels';
import { createAppRoutes } from './routes';

// Bong bóng Tin nhắn `[ĐỤNG router]` `[ĐỤNG chatbot]` `[đề xuất]` qua bảng route THẬT: `RootLayout` gắn bong bóng cạnh khung Trợ lý AI; hiện đúng nhóm, ẩn ở cổng
// Bệnh nhân; mỗi lúc chỉ một bảng nổi mở. Mã ca CBR-nn là [đề xuất]. API trả 500 (trang chủ hiện khung lỗi; số chưa đọc giữ 0).
const BUBBLE = { name: 'Tin nhắn' };
const ASSISTANT = { name: 'Trợ lý AI' };

function stubApi() {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve(new Response('{}', { status: 500 }))),
  );
}

function setAuth(role: 'guest' | VaiTro) {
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

function renderAt(path: string) {
  const router = createMemoryRouter(createAppRoutes(), {
    initialEntries: [path],
  });
  render(<RouterProvider router={router} />);
  return router;
}

afterEach(() => {
  cleanup();
  resetAuthForTest();
  resetFloatingPanelsForTest();
  vi.unstubAllGlobals();
  // Ca NUT-13 giả chiều cao trang: gỡ ở đây để ca đỏ giữa chừng không làm lệch ca sau
  Reflect.deleteProperty(document.documentElement, 'scrollHeight');
});

describe('bong bóng Tin nhắn gắn ở RootLayout', () => {
  it('CBR-01 khách và Bệnh nhân thấy bong bóng ở trang chủ, cạnh nút Trợ lý AI; Bác sĩ, Lễ tân, Quản trị viên không thấy', () => {
    stubApi();
    for (const role of ['guest', 'BenhNhan'] as const) {
      setAuth(role);
      renderAt('/');
      expect(screen.getByRole('button', BUBBLE), role).toBeInTheDocument();
      expect(screen.getByRole('button', ASSISTANT), role).toBeInTheDocument();
      cleanup();
    }
    for (const role of ['BacSi', 'LeTan', 'QuanTriVien'] as const) {
      setAuth(role);
      renderAt('/');
      expect(screen.queryByRole('button', BUBBLE), role).toBeNull();
      cleanup();
    }
  });

  it('CBR-02 Bệnh nhân ở cổng của mình (trang Tin nhắn) không thấy bong bóng: menu đã có "Tin nhắn"', async () => {
    stubApi();
    setAuth('BenhNhan');
    renderAt(PATIENT_CHAT_PATH);
    // Đợi khung Bệnh nhân vẽ xong (nút Trợ lý AI vẫn hiện ở cổng Bệnh nhân) rồi mới khẳng định không có bong bóng
    expect(await screen.findByRole('button', ASSISTANT)).toBeInTheDocument();
    expect(screen.queryByRole('button', BUBBLE)).toBeNull();
  });

  it('CBR-03 mỗi lúc một bảng nổi, hai bảng CÙNG một chỗ bên trái cột nút: mở Trợ lý AI thì bảng Tin nhắn đóng, bong bóng VẪN hiện (không bị che); bấm bong bóng thì Trợ lý AI đóng', async () => {
    stubApi();
    setAuth('guest');
    renderAt('/');
    fireEvent.click(screen.getByRole('button', BUBBLE));
    const chatPanel = await screen.findByRole('dialog', { name: 'Tin nhắn' });
    const chatPosition = chatPanel.className;
    // Cùng neo (mép phải, đáy, chiều cao); bảng Tin nhắn rộng 680 px, Trợ lý AI 520 px (01/12/2026)
    expect(chatPosition).toContain(CHAT_PANEL_WIDE_POSITION);
    expect(chatPosition).toContain(FLOATING_PANEL_WIDE_ANCHOR);
    fireEvent.click(screen.getByRole('button', ASSISTANT));
    expect(
      await screen.findByRole('dialog', { name: 'Trợ lý AI' }),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Tin nhắn' })).toBeNull(),
    );
    expect(
      screen.getByRole('dialog', { name: 'Trợ lý AI' }).className,
    ).toContain(FLOATING_PANEL_WIDE_POSITION);
    // Bong bóng không bị che nên bấm được ngay khi Trợ lý AI đang mở
    fireEvent.click(screen.getByRole('button', BUBBLE));
    expect(
      await screen.findByRole('dialog', { name: 'Tin nhắn' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: 'Trợ lý AI' })).toBeNull();
    fireEvent.click(screen.getByRole('button', ASSISTANT));
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Tin nhắn' })).toBeNull(),
    );
  });

  it('CBR-04 hằng chép `/kich-hoat` khớp `STAFF_ACTIVATION_PATH` thật (chat không import `features/staff-activation`)', () => {
    expect(STAFF_ACTIVATION_PATH_COPY).toBe(STAFF_ACTIVATION_PATH);
  });

  // booking, A-04. Mã ca NUT-07 là [đề xuất]
  it('NUT-07 Bước 5 qua bảng route thật: cả hai nút nổi mang lớp ẩn màn hẹp; trang chủ thì không', async () => {
    stubApi();
    setAuth('BenhNhan');
    const router = renderAt('/dat-lich/xac-nhan?khungGioId=5');
    expect(await screen.findByRole('button', ASSISTANT)).toHaveClass(
      'max-sm:hidden',
    );
    expect(screen.getByRole('button', BUBBLE)).toHaveClass('max-sm:hidden');
    await act(async () => {
      await router.navigate('/');
    });
    expect(screen.getByRole('button', ASSISTANT)).not.toHaveClass(
      'max-sm:hidden',
    );
    expect(screen.getByRole('button', BUBBLE)).not.toHaveClass('max-sm:hidden');
  });

  // Đại chốt 17/12/2026: nút tròn chỉ có biểu tượng, cùng ẩn khi cuộn xuống. Mã ca NUT-13 là [đề xuất]
  it('NUT-13 hai nút nổi: tròn 48 px chỉ có biểu tượng kèm title; cuộn xuống thì CÙNG ẩn, cuộn lên thì cùng hiện; mở một bảng thì cả hai hiện và không ẩn', () => {
    stubApi();
    vi.stubGlobal('innerHeight', 800);
    vi.stubGlobal('scrollY', 0);
    Object.defineProperty(document.documentElement, 'scrollHeight', {
      configurable: true,
      value: 3000,
    });
    setAuth('guest');
    renderAt('/');
    const buttons = () => [
      screen.getByRole('button', BUBBLE),
      screen.getByRole('button', ASSISTANT),
    ];
    const scrollPage = (y: number) => {
      vi.stubGlobal('scrollY', y);
      fireEvent.scroll(window);
    };
    const expectHidden = (hidden: boolean) => {
      for (const button of buttons()) {
        if (hidden)
          expect(button).toHaveClass('opacity-0', 'pointer-events-none');
        else expect(button).not.toHaveClass('opacity-0');
      }
    };
    for (const [index, button] of buttons().entries()) {
      const name = [BUBBLE.name, ASSISTANT.name][index];
      expect(button).toHaveClass('size-[48px]', 'rounded-full');
      expect(button).toHaveAttribute('title', name);
      expect(button.textContent).toBe('');
      expect(button.className).not.toMatch(/sm:(w-|px-)/);
    }

    expectHidden(false);
    scrollPage(500);
    expectHidden(true);
    scrollPage(200);
    expectHidden(false);
    scrollPage(600);
    expectHidden(true);
    fireEvent.click(screen.getByRole('button', BUBBLE));
    expectHidden(false);
    scrollPage(900);
    expectHidden(false);
  });
});

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { useCallback, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CHATBOT_LAUNCHER_BOTTOM,
  FLOATING_LAUNCHER_SIZE,
  FLOATING_PANEL_WIDE_ANCHOR,
  floatingLauncherScrollClass,
  useLauncherHiddenByScroll,
  floatingLauncherNarrowClass,
  PATIENT_PAGE_LAUNCHER_CLEARANCE,
  resetFloatingPanelsForTest,
  useExclusiveFloatingPanel,
} from './floating-panels';

// Kho bảng nổi dùng chung (bong bóng Tin nhắn và Trợ lý AI) `[đề xuất]`. Mã ca FLP-nn là [đề xuất].
const setters = new Map<string, (open: boolean) => void>();

function Panel({ owner }: { owner: string }) {
  const [open, setOpen] = useState(false);
  setters.set(owner, setOpen);
  const closeSilently = useCallback(() => setOpen(false), []);
  const active = useExclusiveFloatingPanel(owner, open, closeSilently);
  return (
    <p data-testid={owner}>
      {open ? 'mở' : 'đóng'} · {active ?? 'không'}
    </p>
  );
}

afterEach(() => {
  resetFloatingPanelsForTest();
  setters.clear();
});

describe('useExclusiveFloatingPanel', () => {
  it('FLP-01 mở bảng B khi A đang mở ⇒ A tự đóng, kho ghi B; mở lại A ⇒ B đóng (không tự đóng chính bảng vừa mở)', () => {
    render(
      <>
        <Panel owner="a" />
        <Panel owner="b" />
      </>,
    );
    act(() => setters.get('a')!(true));
    expect(screen.getByTestId('a')).toHaveTextContent('mở · a');
    act(() => setters.get('b')!(true));
    expect(screen.getByTestId('a')).toHaveTextContent('đóng · b');
    expect(screen.getByTestId('b')).toHaveTextContent('mở · b');
    act(() => setters.get('a')!(true));
    expect(screen.getByTestId('a')).toHaveTextContent('mở · a');
    expect(screen.getByTestId('b')).toHaveTextContent('đóng · a');
  });

  it('FLP-02 đóng bảng đang mở ⇒ kho về rỗng; bảng đã đóng không xoá tên của bảng khác (ca biên)', () => {
    render(
      <>
        <Panel owner="a" />
        <Panel owner="b" />
      </>,
    );
    act(() => setters.get('a')!(true));
    act(() => setters.get('b')!(false));
    expect(screen.getByTestId('a')).toHaveTextContent('mở · a');
    act(() => setters.get('a')!(false));
    expect(screen.getByTestId('b')).toHaveTextContent('đóng · không');
  });
});

// booking, A-04 và HC-01. Mã ca NUT-nn là [đề xuất]. Vitest chạy `css: false` nên chỉ khoá được LỚP; ẩn thật và số điểm ảnh đo bằng Chromium.
describe('hình học nút nổi', () => {
  it('NUT-03 lớp ẩn màn hẹp: có ở Bước 4 trở đi, rỗng ở nơi khác', () => {
    expect(floatingLauncherNarrowClass('/dat-lich/thong-tin')).toBe(
      'max-sm:hidden',
    );
    expect(floatingLauncherNarrowClass('/dat-lich/nhom/1')).toBe('');
    expect(floatingLauncherNarrowClass('/')).toBe('');
  });

  it('NUT-04 khoảng trống đáy cổng Bệnh nhân = đáy nút Trợ lý AI + cỡ nút (đổi một bên mà quên bên kia thì đỏ)', () => {
    const bottom = /^bottom-(\d+)$/.exec(CHATBOT_LAUNCHER_BOTTOM);
    const size = /^size-\[(\d+)px\]$/.exec(FLOATING_LAUNCHER_SIZE);
    expect(bottom).not.toBeNull();
    expect(size).not.toBeNull();
    // Thang cách của Tailwind: 1 đơn vị = 0,25 rem
    expect(PATIENT_PAGE_LAUNCHER_CLEARANCE).toBe(
      `pb-[calc(${Number(bottom?.[1]) / 4}rem+${size?.[1]}px)]`,
    );
  });
});

// Nút nổi tự ẩn khi cuộn (Đại chốt 17/12/2026). Mã ca NUT-10 đến NUT-12 là [đề xuất].
describe('nút nổi tự ẩn khi cuộn', () => {
  const VIEW = 800;

  function Launcher({
    path = '/',
    panel = null,
  }: {
    path?: string;
    panel?: string | null;
  }) {
    const hidden = useLauncherHiddenByScroll(path, panel);
    return <p>{hidden ? 'ẩn' : 'hiện'}</p>;
  }

  function pageHeight(height: number) {
    Object.defineProperty(document.documentElement, 'scrollHeight', {
      configurable: true,
      value: height,
    });
  }

  function scrollPage(y: number) {
    vi.stubGlobal('scrollY', y);
    fireEvent.scroll(window);
  }

  const expectHidden = (hidden: boolean, at: string) =>
    expect(screen.getByText(/^(ẩn|hiện)$/), at).toHaveTextContent(
      hidden ? 'ẩn' : 'hiện',
    );

  beforeEach(() => {
    vi.stubGlobal('innerHeight', VIEW);
    vi.stubGlobal('scrollY', 0);
    pageHeight(3000);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    Reflect.deleteProperty(document.documentElement, 'scrollHeight');
  });

  it('NUT-10 cuộn xuống giữa trang thì ẩn; cuộn lên, về đầu trang hay tới cuối trang thì hiện', () => {
    render(<Launcher />);
    expectHidden(false, 'mới vào');
    scrollPage(400);
    expectHidden(true, 'cuộn xuống');
    scrollPage(300);
    expectHidden(false, 'cuộn lên');
    scrollPage(900);
    scrollPage(5);
    expectHidden(false, 'đầu trang');
    scrollPage(900);
    expectHidden(true, 'lại cuộn xuống');
    scrollPage(3000 - VIEW - 3);
    expectHidden(false, 'cuối trang');
  });

  it('NUT-10 rung không quá 4 px thì không đổi; cuộn chậm cộng dồn quá ngưỡng thì vẫn ẩn', () => {
    render(<Launcher />);
    scrollPage(400);
    scrollPage(397);
    expectHidden(true, 'rung ngược 3 px');
    scrollPage(300);
    expectHidden(false, 'cuộn lên hẳn');
    scrollPage(303);
    expectHidden(false, 'mới xuống 3 px');
    scrollPage(306);
    expectHidden(true, 'cộng dồn 6 px');
  });

  it('NUT-10 trang không cuộn được thì luôn hiện', () => {
    pageHeight(VIEW);
    render(<Launcher />);
    scrollPage(0);
    expectHidden(false, 'trang ngắn');
  });

  it('NUT-11 đang mở bảng chat thì không ẩn; mở hay đóng bảng và đổi trang thì hiện lại', () => {
    const view = render(<Launcher />);
    scrollPage(400);
    expectHidden(true, 'trước khi mở bảng');
    view.rerender(<Launcher panel="chatbot" />);
    expectHidden(false, 'vừa mở bảng');
    scrollPage(900);
    expectHidden(false, 'cuộn xuống khi bảng đang mở');
    view.rerender(<Launcher />);
    expectHidden(false, 'vừa đóng bảng');
    scrollPage(1200);
    expectHidden(true, 'cuộn tiếp');
    view.rerender(<Launcher path="/dich-vu" />);
    expectHidden(false, 'sang trang khác');
  });

  it('NUT-11 lớp lúc ẩn: không bắt chuột, có tiêu điểm bàn phím thì hiện; chuyển động chỉ khi người dùng cho phép', () => {
    const hidden = floatingLauncherScrollClass(true).split(' ');
    expect(hidden).toEqual(
      expect.arrayContaining([
        'pointer-events-none',
        'opacity-0',
        'translate-y-24',
        'focus-visible:pointer-events-auto',
        'focus-visible:opacity-100',
        'focus-visible:translate-y-0',
      ]),
    );
    const shown = floatingLauncherScrollClass(false).split(' ');
    for (const name of shown) expect(name).toMatch(/^motion-safe:/);
    expect(shown).not.toContain('opacity-0');
  });

  it('NUT-12 bảng nổi đứng bên trái cột nút tròn: mép phải = 1 rem + cỡ nút + khe 0,75 rem', () => {
    const size = /^size-\[(\d+)px\]$/.exec(FLOATING_LAUNCHER_SIZE);
    expect(FLOATING_PANEL_WIDE_ANCHOR.split(' ')).toContain(
      `right-[calc(1.75rem+${size?.[1]}px)]`,
    );
  });
});

import { act, render, screen } from '@testing-library/react';
import { useCallback, useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import {
  CHATBOT_LAUNCHER_BOTTOM,
  FLOATING_LAUNCHER_SIZE,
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

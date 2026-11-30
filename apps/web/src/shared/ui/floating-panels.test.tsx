import { act, render, screen } from '@testing-library/react';
import { useCallback, useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import {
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

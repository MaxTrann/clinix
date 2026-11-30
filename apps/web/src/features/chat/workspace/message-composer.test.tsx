import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { MessageComposer } from './message-composer';

// Ô nhập tự giãn như Zalo, Messenger (Trung yêu cầu 30/11/2026; mã ca MCG-nn là [đề xuất]). happy-dom không tính bố cục nên giả lập chiều cao
// nội dung (`scrollHeight`) và viền (`offsetHeight - clientHeight` = 2 px) trên chính ô nhập.
function renderComposer() {
  render(
    <MessageComposer
      disabled={false}
      disabledReason={null}
      initialDraft=""
      onDraftChange={vi.fn()}
      onSend={vi.fn()}
    />,
  );
  const input = screen.getByLabelText<HTMLTextAreaElement>('Nội dung tin nhắn');
  let contentHeight = 42;
  Object.defineProperty(input, 'scrollHeight', {
    configurable: true,
    get: () => contentHeight,
  });
  Object.defineProperty(input, 'offsetHeight', {
    configurable: true,
    get: () => 2,
  });
  Object.defineProperty(input, 'clientHeight', {
    configurable: true,
    get: () => 0,
  });
  const type = (value: string, height: number) => {
    contentHeight = height;
    fireEvent.change(input, { target: { value } });
  };
  return { input, type };
}

describe('ô soạn tin tự giãn', () => {
  it('MCG-01 bắt đầu một dòng; chữ ngắn thì cao 44 px, KHÔNG thanh cuộn', () => {
    const { input, type } = renderComposer();
    expect(input).toHaveAttribute('rows', '1');
    type('chào', 42);
    expect(input.style.height).toBe('44px');
    expect(input.style.overflowY).toBe('hidden');
  });

  it('MCG-02 chữ dài thì ô cao theo nội dung, vẫn không cuộn; ca biên đúng 128 px chưa cuộn', () => {
    const { input, type } = renderComposer();
    type('dòng 1\ndòng 2\ndòng 3', 82);
    expect(input.style.height).toBe('84px');
    expect(input.style.overflowY).toBe('hidden');
    type('đúng ngưỡng', 126);
    expect(input.style.height).toBe('128px');
    expect(input.style.overflowY).toBe('hidden');
  });

  it('MCG-03 quá 128 px thì dừng ở 128 px và hiện thanh cuộn trong ô; xoá bớt thì co lại, hết cuộn', () => {
    const { input, type } = renderComposer();
    type('rất dài', 300);
    expect(input.style.height).toBe('128px');
    expect(input.style.overflowY).toBe('auto');
    type('ngắn', 42);
    expect(input.style.height).toBe('44px');
    expect(input.style.overflowY).toBe('hidden');
  });

  it('MCG-04 gửi xong ô trống thì co về một dòng', () => {
    const { input, type } = renderComposer();
    type('rất dài', 300);
    Object.defineProperty(input, 'scrollHeight', {
      configurable: true,
      get: () => 42,
    });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(input).toHaveValue('');
    expect(input.style.height).toBe('44px');
  });
});

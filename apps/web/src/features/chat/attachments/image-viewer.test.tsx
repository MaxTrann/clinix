import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BANNER_TEXT, ThreadBanner } from '../workspace/thread-parts';
import { MessageAttachment } from './message-attachment';

// Trung yêu cầu 30/11/2026 (mã ca CIV-nn, CBN-nn là [đề xuất]): banner cảnh báo đóng được trong lần xem; bấm ảnh đính kèm để xem phóng to.
const download = vi.hoisted(() => vi.fn());
vi.mock('../api/chat-api', () => ({ downloadAttachment: download }));

const IMAGE = {
  ten: 'anh-chup.png',
  loai: 'image/png',
  dungLuong: 2048,
} as const;

beforeEach(() => {
  download.mockResolvedValue({
    blob: new Blob(['x'], { type: 'image/png' }),
  });
  vi.stubGlobal('URL', {
    ...URL,
    createObjectURL: vi.fn(() => 'blob:anh'),
    revokeObjectURL: vi.fn(),
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  download.mockReset();
});

async function renderImage() {
  const view = render(
    <main>
      <MessageAttachment tinNhanId="7" tep={{ ...IMAGE }} />
    </main>,
  );
  const thumb = await screen.findByRole('button', {
    name: 'Phóng to ảnh anh-chup.png',
  });
  return { thumb, main: view.container };
}

const viewer = () => screen.queryByRole('dialog', { name: 'Ảnh anh-chup.png' });

describe('banner cảnh báo (2.4.20 b3)', () => {
  it('CBN-01 hiện câu cảnh báo kèm nút "Ẩn cảnh báo"; bấm thì banner biến mất', () => {
    render(<ThreadBanner />);
    expect(screen.getByText(BANNER_TEXT)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Ẩn cảnh báo' }));
    expect(screen.queryByText(BANNER_TEXT)).toBeNull();
  });

  it('CBN-02 gắn lại (mở lại hội thoại, khung có `key` theo hội thoại) thì banner hiện lại', () => {
    const { rerender } = render(<ThreadBanner key="1" />);
    fireEvent.click(screen.getByRole('button', { name: 'Ẩn cảnh báo' }));
    rerender(<ThreadBanner key="2" />);
    expect(screen.getByText(BANNER_TEXT)).toBeInTheDocument();
  });
});

describe('xem ảnh phóng to', () => {
  it('CIV-01 bấm ảnh ⇒ hộp modal có tên, nền `inert`, tiêu điểm vào nút "Đóng ảnh"; KHÔNG tải lại ảnh', async () => {
    const { thumb, main } = await renderImage();
    expect(viewer()).toBeNull();
    fireEvent.click(thumb);
    const dialog = viewer();
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog?.parentElement).toBe(document.body);
    expect(main).toHaveAttribute('inert');
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Đóng ảnh' }),
    );
    expect(download).toHaveBeenCalledTimes(1);
  });

  it('CIV-02 nút X và phím Esc đóng; tiêu điểm trở về ảnh đã bấm, gỡ `inert`', async () => {
    const { thumb, main } = await renderImage();
    fireEvent.click(thumb);
    fireEvent.click(screen.getByRole('button', { name: 'Đóng ảnh' }));
    expect(viewer()).toBeNull();
    expect(document.activeElement).toBe(thumb);
    expect(main).not.toHaveAttribute('inert');

    fireEvent.click(thumb);
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(viewer()).toBeNull();
  });

  it('CIV-03 bấm vùng tối ngoài ảnh thì đóng; bấm vào chính ảnh thì KHÔNG đóng (ca âm)', async () => {
    const { thumb } = await renderImage();
    fireEvent.click(thumb);
    const dialog = viewer()!;
    fireEvent.click(dialog.querySelector('img')!);
    expect(viewer()).not.toBeNull();
    fireEvent.click(dialog);
    expect(viewer()).toBeNull();
  });
});

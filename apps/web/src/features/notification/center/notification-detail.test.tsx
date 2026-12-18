import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import type { NotificationItem } from '../api/notification-types';
import { notice } from '../testing/fake-notification-api';
import { NotificationDetail } from './notification-detail';

// Sửa UI trước demo, mục 1 và 3 (WTB-08, WTB-14; mã ca NCD-nn là [đề xuất]): panel chi tiết theo "cách A" (Đại chốt 17/12/2026, lệch Figma).

const item = (patch: Record<string, unknown> = {}) =>
  notice({
    loai: 'DatLichThanhCong',
    nhom: 'LichHen',
    tieuDe: 'Đặt lịch thành công',
    noiDung:
      'Lịch hẹn CLX-20261217-PCVKR đã được xác nhận lúc 11:00 ngày 18/12/2026.\nHoàn dự kiến 50.000đ.',
    lienKet: { kieu: 'LichHen', maLichHen: 'CLX-20261217-PCVKR' },
    ...patch,
  }) as unknown as NotificationItem;

function show(
  props: Partial<Parameters<typeof NotificationDetail>[0]> = {},
  patch: Record<string, unknown> = {},
) {
  render(
    <MemoryRouter>
      <NotificationDetail
        item={item(patch)}
        vaiTro="BenhNhan"
        linkPath="/dich"
        markFailed={false}
        {...props}
      />
    </MemoryRouter>,
  );
  return screen.getByRole('region', { name: 'Chi tiết thông báo' });
}

const follows = (first: Node, second: Node) =>
  Boolean(
    first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING,
  );

describe('panel chi tiết thông báo, cách A', () => {
  it('WTB-08 NCD-01 đầu panel: ô biểu tượng, tiêu đề, dòng "Nhóm · giờ"; không còn thanh chip nhóm ở trên', () => {
    const detail = show();
    const heading = within(detail).getByRole('heading', {
      name: 'Đặt lịch thành công',
    });
    const time = detail.querySelector('time')!;
    expect(time).toHaveAttribute('datetime', '2026-11-20T01:00:00.000Z');
    expect(time).toHaveAttribute('title');
    // Tiêu đề và dòng phụ cùng một khối, cạnh ô biểu tượng
    expect(time.parentElement!.parentElement).toBe(heading.parentElement);
    expect(time.parentElement).toHaveTextContent(/^Lịch hẹn · /);
    const tile = heading.parentElement!.previousElementSibling!;
    expect(tile).toHaveAttribute('aria-hidden', 'true');
    expect(tile.querySelector('svg')).not.toBeNull();
    expect(tile).toHaveClass('bg-emerald-500/12', 'text-emerald-500');
    // Tên nhóm chỉ còn một chỗ (dòng phụ)
    expect(within(detail).getAllByText(/Lịch hẹn ·/)).toHaveLength(1);
    expect(within(detail).queryByText('Lịch hẹn')).toBeNull();
  });

  it('WTB-08 NCD-02 nút ở bên phải, nền đậm, chữ rồi mũi tên, không lặp biểu tượng nhóm', () => {
    const detail = show();
    const link = within(detail).getByRole('link', { name: 'Xem lịch hẹn' });
    expect(link).toHaveClass('bg-brand-strong');
    expect(link.parentElement).toHaveClass('justify-end');
    const icons = link.querySelectorAll('svg');
    expect(icons).toHaveLength(1);
    expect(icons[0]).toHaveClass('lucide-arrow-right');
    expect(link.lastElementChild).toBe(icons[0]);
  });

  it('WTB-14 NCD-03 màn hẹp: nút "Quay lại" là một hàng riêng phía trên ô biểu tượng', () => {
    const detail = show({ onBack: () => undefined });
    const back = within(detail).getByRole('button', { name: 'Quay lại' });
    const heading = within(detail).getByRole('heading');
    expect(follows(back, heading)).toBe(true);
    expect(back.parentElement).not.toContainElement(heading);
    expect(back.nextElementSibling).toBeNull();
  });

  it('WTB-08 NCD-04 in đậm mã lịch, giờ ngày, số tiền; nội dung còn nguyên văn và giữ xuống dòng', () => {
    const detail = show();
    expect(
      [...detail.querySelectorAll('strong')].map((node) => node.textContent),
    ).toEqual(['CLX-20261217-PCVKR', '11:00 ngày 18/12/2026', '50.000đ']);
    for (const node of detail.querySelectorAll('strong'))
      expect(node).toHaveClass('whitespace-nowrap', 'text-gray-900');
    const content = detail.querySelector('strong')!.parentElement!;
    expect(content.textContent).toBe(item().noiDung);
    expect(content).toHaveClass('whitespace-pre-line');
  });

  it('WTB-12 NCD-05 thẻ HTML trong nội dung vẫn hiện nguyên chữ, không tạo phần tử', () => {
    const detail = show(
      {},
      { noiDung: '<b>50.000đ</b><img src=x onerror=alert(1)>' },
    );
    expect(detail).toHaveTextContent(
      '<b>50.000đ</b><img src=x onerror=alert(1)>',
    );
    expect(detail.querySelector('b, img')).toBeNull();
  });

  it('WTB-11 NCD-06 không có đích thì không nút; nhắc nhỏ khi đánh dấu đã đọc hỏng', () => {
    const detail = show({ linkPath: null, markFailed: true });
    expect(within(detail).queryByRole('link')).toBeNull();
    expect(within(detail).getByRole('status')).toHaveTextContent(
      'Chưa đánh dấu được là đã đọc. Thử lại sau.',
    );
  });
});

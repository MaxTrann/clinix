import { render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { StatusTabs } from './status-tabs';

// Hàng thẻ trạng thái dùng chung của Bệnh nhân và Bác sĩ. HD-05 thêm prop `scrollable` chỉ cho Bệnh nhân: vắng prop thì trang Bác sĩ KHÔNG được đổi
// một lớp CSS nào (điều kiện duyệt 03/12/2026). Chuỗi lớp dưới đây chép nguyên từ mã trước HD-05. Mã UIDS là [đề xuất].
const COUNTS = {
  ChoThanhToan: 1,
  DaXacNhan: 2,
  DaTiepDon: 0,
  HoanThanh: 3,
  DaHuy: 0,
  VangMat: 0,
};
const BUTTON =
  '-mb-px inline-flex min-h-[2.4rem] items-center gap-2 border-b-2 px-3 text-sm font-medium whitespace-nowrap';
const PRESSED = `${BUTTON} border-brand-strong text-brand-strong`;
const IDLE = `${BUTTON} border-transparent text-gray-700 hover:text-gray-900`;

const originalScrollIntoView = HTMLElement.prototype.scrollIntoView;
afterEach(() => {
  HTMLElement.prototype.scrollIntoView = originalScrollIntoView;
});

describe('common StatusTabs', () => {
  it('UIDS-11 vắng `scrollable` (trang Bác sĩ): lớp CSS y như trước, không gọi `scrollIntoView`', () => {
    const scrollIntoView = vi.fn();
    HTMLElement.prototype.scrollIntoView = scrollIntoView;

    render(
      <StatusTabs
        counts={COUNTS}
        selected="DaXacNhan"
        onSelect={() => {}}
        states={['DaXacNhan', 'HoanThanh']}
        groupLabel="Lọc"
        allLabel="Tất cả"
      />,
    );

    const group = screen.getByRole('group', { name: 'Lọc' });
    expect(group.className).toBe('flex flex-wrap border-b border-gray-200');
    expect(
      within(group)
        .getAllByRole('button')
        .map((button) => button.className),
    ).toEqual([IDLE, PRESSED, IDLE]);
    expect(scrollIntoView).not.toHaveBeenCalled();
  });
});

import { describe, expect, it } from 'vitest';
import {
  EMPTY_FILTERS,
  applyFilterChange,
  hasActiveFilters,
  type ListFilters,
} from './list-query-state';

// booking F1, mức hàm của LHL-04 (đổi bộ lọc thì về trang 1) và LHL-09 (bộ lọc nào đang áp dụng); PLAN booking mục 7.31 sau khi duyệt. Từ 14/12/2026 bộ lọc nằm trên URL
// (`list-url-state.ts`, LHL-25): máy trạng thái `queryReducer` cũ thành hàm thuần `applyFilterChange`; phần "ngày sai thứ tự không áp dụng" (LHL-18) ở test trang.
const ON_PAGE_3: ListFilters = { ...EMPTY_FILTERS, page: 3 };

describe('booking F1 — đổi bộ lọc của "Lịch hẹn của tôi"', () => {
  it.each<[string, Partial<ListFilters>]>([
    ['thẻ lọc', { status: 'HoanThanh' }],
    ['người khám', { profile: 'BanThan' }],
    ['bác sĩ', { doctor: '5' }],
    ['chuyên khoa', { specialty: '1' }],
    ['từ ngày', { from: '2026-10-01' }],
    ['đến ngày', { to: '2026-10-31' }],
    ['khoảng ngày', { from: '2026-10-01', to: '2026-10-31' }],
    ['không đổi gì (từ khoá đã áp dụng đổi)', {}],
  ])('LHL-04 đổi %s ở trang 3 ⇒ về trang 1', (_name, patch) => {
    const next = applyFilterChange(ON_PAGE_3, patch);
    expect(next.page).toBe(1);
    expect(next).toMatchObject(patch);
  });

  it('LHL-04 chỉ chuyển trang (có `page`) mới giữ trang mới; các bộ lọc khác giữ nguyên', () => {
    const busy: ListFilters = {
      ...ON_PAGE_3,
      status: 'DaHuy',
      doctor: '5',
      from: '2026-10-01',
    };
    expect(applyFilterChange(busy, { page: 5 })).toEqual({ ...busy, page: 5 });
  });

  it('LHL-04 không sửa đối tượng cũ (hàm thuần)', () => {
    const before = { ...ON_PAGE_3 };
    applyFilterChange(ON_PAGE_3, { status: 'DaHuy' });
    expect(ON_PAGE_3).toEqual(before);
  });

  it('LHL-09 hasActiveFilters: từng bộ lọc và từ khoá đang áp dụng đều tính; trang thì không', () => {
    expect(hasActiveFilters(EMPTY_FILTERS, '')).toBe(false);
    expect(hasActiveFilters({ ...EMPTY_FILTERS, page: 4 }, '')).toBe(false);
    for (const patch of [
      { status: 'DaHuy' },
      { profile: 'BanThan' },
      { doctor: '5' },
      { specialty: '1' },
      { from: '2026-10-01' },
      { to: '2026-10-01' },
    ] as Partial<ListFilters>[]) {
      expect(hasActiveFilters({ ...EMPTY_FILTERS, ...patch }, '')).toBe(true);
    }
    expect(hasActiveFilters(EMPTY_FILTERS, 'ab')).toBe(true);
  });
});

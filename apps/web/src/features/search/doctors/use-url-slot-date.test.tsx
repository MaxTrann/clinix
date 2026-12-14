import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter, useLocation, useNavigationType } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useUrlSlotDate } from './use-url-slot-date';

// Đợt "giữ bộ lọc và ngày khám trên URL" (14/12/2026; Đại chốt, đảo quyết định 17/11/2026 cho ba trang danh sách). Mã ca SLT-88 đến SLT-91 là [đề xuất] (tiếp SLT-87).
// Đồng hồ giả chỉ `Date`. 17/11/2026 là Thứ Ba.
afterEach(() => {
  vi.useRealTimers();
  window.localStorage.clear();
  window.sessionStorage.clear();
});

function at(iso: string) {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(iso));
}

function mount(search = '') {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <MemoryRouter initialEntries={[`/bac-si${search}`]}>
      {children}
    </MemoryRouter>
  );
  return renderHook(
    () => ({
      slot: useUrlSlotDate(),
      location: useLocation(),
      action: useNavigationType(),
    }),
    { wrapper },
  );
}

describe('useUrlSlotDate', () => {
  it('SLT-88 hôm nay là mặc định và KHÔNG ghi lên URL; chọn ngày khác thì ghi `ngay` bằng replace, chọn lại hôm nay thì bỏ khoá', () => {
    at('2026-11-17T03:00:00Z');
    const { result } = mount();
    expect(result.current.slot.date).toBe('2026-11-17');
    expect(result.current.slot.today).toBe('2026-11-17');
    expect(result.current.slot.dates).toHaveLength(7);
    expect(result.current.location.search).toBe('');
    act(() => result.current.slot.setDate('2026-11-20'));
    expect(result.current.slot.date).toBe('2026-11-20');
    expect(result.current.location.search).toBe('?ngay=2026-11-20');
    // Không đẩy mục lịch sử: Back của trình duyệt không đi qua từng ngày đã bấm
    expect(result.current.action).toBe('REPLACE');
    act(() => result.current.slot.setDate('2026-11-17'));
    expect(result.current.slot.date).toBe('2026-11-17');
    expect(result.current.location.search).toBe('');
  });

  it('SLT-88 giữ nguyên các khoá khác của URL khi đổi ngày; chọn đúng ngày đang xem thì không ghi gì (không thêm lần điều hướng nào)', () => {
    at('2026-11-17T03:00:00Z');
    const { result } = mount('?q=tim&chiNhanhId=2&dichVuKhamId=20');
    act(() => result.current.slot.setDate('2026-11-19'));
    expect(new URLSearchParams(result.current.location.search).toString()).toBe(
      'q=tim&chiNhanhId=2&dichVuKhamId=20&ngay=2026-11-19',
    );
    const key = result.current.location.key;
    act(() => result.current.slot.setDate('2026-11-19'));
    expect(result.current.location.key).toBe(key);
  });

  it('SLT-89 mở thẳng URL có `ngay` trong dải 7 ngày (hôm nay đến hôm nay + 6) thì ngày đó được chọn', () => {
    at('2026-11-17T03:00:00Z');
    expect(mount('?ngay=2026-11-17').result.current.slot.date).toBe(
      '2026-11-17',
    );
    expect(mount('?ngay=2026-11-23').result.current.slot.date).toBe(
      '2026-11-23',
    );
    const { result } = mount('?ngay=2026-11-20');
    expect(result.current.slot.date).toBe('2026-11-20');
    expect(result.current.slot.today).toBe('2026-11-17');
  });

  it('SLT-89 `ngay` sai dạng, đã qua, hay ngoài dải thì về hôm nay (không giữ giá trị lạ, không báo lỗi)', () => {
    at('2026-11-17T03:00:00Z');
    for (const bad of [
      '2026-11-16',
      '2026-11-24',
      '2030-01-01',
      '2026-02-30',
      '2026-13-45',
      '20/11/2026',
      'hom-nay',
      '',
    ]) {
      const { result } = mount(`?ngay=${encodeURIComponent(bad)}`);
      expect(result.current.slot.date, bad).toBe('2026-11-17');
    }
  });

  it('SLT-90 liên kết cũ mở vào hôm sau: ngày đã qua theo "hôm nay" mới nên về hôm nay, ngày còn trong dải mới thì giữ', () => {
    at('2026-11-19T03:00:00Z');
    expect(mount('?ngay=2026-11-17').result.current.slot.date).toBe(
      '2026-11-19',
    );
    expect(mount('?ngay=2026-11-21').result.current.slot.date).toBe(
      '2026-11-21',
    );
  });

  it('SLT-91 "Xem lịch hôm nay" (trang mở qua nửa đêm) tính lại hôm nay, dựng lại dải và bỏ `ngay` khỏi URL', () => {
    at('2026-11-17T10:00:00Z');
    const { result } = mount('?ngay=2026-11-19&q=tim');
    expect(result.current.slot.date).toBe('2026-11-19');
    at('2026-11-18T10:00:00Z');
    expect(result.current.slot.today).toBe('2026-11-17');
    act(() => result.current.slot.resetToToday());
    expect(result.current.slot.today).toBe('2026-11-18');
    expect(result.current.slot.date).toBe('2026-11-18');
    expect(result.current.slot.dates[0]).toBe('2026-11-18');
    expect(result.current.slot.dates[6]).toBe('2026-11-24');
    expect(result.current.location.search).toBe('?q=tim');
  });

  it('SLT-78 đổi ngày KHÔNG ghi localStorage hay sessionStorage', () => {
    at('2026-11-17T03:00:00Z');
    const { result } = mount();
    act(() => result.current.slot.setDate('2026-11-21'));
    act(() => result.current.slot.resetToToday());
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);
  });
});

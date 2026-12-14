import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter, useLocation, useNavigationType } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetSelectedBranchForTest } from '../../../shared/branch-selection';
import {
  DOCTOR_FILTER_DEBOUNCE_MS,
  useDoctorSearch,
} from './use-doctor-search';

// Đợt "giữ bộ lọc và ngày khám trên URL" (14/12/2026). Mã ca TBS-46, TBS-47 là [đề xuất]. Hook chạy trong `MemoryRouter` trơn (không có layout công khai), nên kho trình duyệt phải
// TRỐNG suốt luồng: `localStorage.length === 0`, `sessionStorage.length === 0` (ca tích hợp ở `doctor-url-state.test.tsx` có layout, nơi kho chi nhánh có sẵn một khoá).
let calls: URL[];

beforeEach(() => {
  resetSelectedBranchForTest();
  window.localStorage.clear();
  window.sessionStorage.clear();
  calls = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(String(input), 'http://localhost');
      if (url.pathname.endsWith('/public/doctors')) calls.push(url);
      return new Response(
        JSON.stringify(
          url.pathname.endsWith('/public/doctors')
            ? { items: [], total: 60, page: 1, pageSize: 20 }
            : { items: [], total: 0, page: 1, pageSize: 100 },
        ),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }),
  );
});

afterEach(() => {
  resetSelectedBranchForTest();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function mount(search = '', base: Parameters<typeof useDoctorSearch>[0] = {}) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <MemoryRouter initialEntries={[`/bac-si${search}`]}>
      {children}
    </MemoryRouter>
  );
  return renderHook(
    () => ({
      search: useDoctorSearch(base),
      location: useLocation(),
      action: useNavigationType(),
    }),
    { wrapper },
  );
}

describe('useDoctorSearch: bộ lọc trên URL', () => {
  it('TBS-46 đổi bộ lọc, đổi trang, xoá bộ lọc: URL đổi bằng replace, danh sách gọi đúng tham số, kho trình duyệt TRỐNG (localStorage, sessionStorage, cookie)', async () => {
    const { result } = mount('', { withSpecialty: true });
    await waitFor(() => expect(calls).toHaveLength(1));
    act(() =>
      result.current.search.change({
        q: ' tim ',
        sapXep: 'giaTangDan',
        chuyenKhoaId: '10',
      }),
    );
    // Chữ đang gõ hiện ngay trên ô, URL chỉ nhận sau khi chờ
    expect(result.current.search.values.q).toBe(' tim ');
    expect(result.current.location.search).toBe('');
    await waitFor(
      () =>
        expect(result.current.location.search).toBe(
          '?chuyenKhoaId=10&q=tim&sapXep=giaTangDan',
        ),
      { timeout: DOCTOR_FILTER_DEBOUNCE_MS * 5 },
    );
    expect(result.current.action).toBe('REPLACE');
    await waitFor(() =>
      expect(calls.at(-1)?.searchParams.get('q')).toBe('tim'),
    );
    expect(calls.at(-1)?.searchParams.get('chuyenKhoaId')).toBe('10');
    act(() => result.current.search.setPage(3));
    await waitFor(() => expect(result.current.search.page).toBe(3));
    expect(result.current.location.search).toContain('trang=3');
    await waitFor(() =>
      expect(calls.at(-1)?.searchParams.get('page')).toBe('3'),
    );
    act(() => result.current.search.reset());
    await waitFor(() =>
      expect(result.current.location.search).toBe('?chiNhanhId=tat-ca'),
    );
    expect(result.current.search.page).toBe(1);
    expect(result.current.search.values.q).toBe('');
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);
    expect(document.cookie).toBe('');
  });

  it('TBS-47 `reset` dùng thẳng làm `onClick` (nhận sự kiện bấm) không lỗi và không dùng sự kiện đó như hàm sửa URL', async () => {
    const { result } = mount('?sapXep=giaTangDan&trang=2');
    await waitFor(() => expect(calls).toHaveLength(1));
    const onClick = result.current.search.reset as unknown as (
      event: unknown,
    ) => void;
    act(() => onClick({ type: 'click' }));
    await waitFor(() =>
      expect(result.current.location.search).toBe('?chiNhanhId=tat-ca'),
    );
  });

  it('TBS-47 `resetWith` sửa thêm URL trong CÙNG một lần ghi (bỏ `dichVuKhamId`), giữ ngày và khoá lạ', async () => {
    const { result } = mount(
      '?dichVuKhamId=20&sapXep=giaTangDan&ngay=2026-11-20&x=1',
      {
        dichVuKhamId: '20',
      },
    );
    await waitFor(() => expect(calls).toHaveLength(1));
    act(() =>
      result.current.search.resetWith((next) => next.delete('dichVuKhamId')),
    );
    await waitFor(() =>
      expect(result.current.location.search).toBe(
        '?ngay=2026-11-20&x=1&chiNhanhId=tat-ca',
      ),
    );
  });

  it('TBS-47 hook KHÔNG điều hướng khi không có gì đổi: đặt lại trang 1 ở trang 1, xoá bộ lọc khi đã xoá, đổi đi rồi đổi lại đúng giá trị cũ (location.key giữ nguyên)', async () => {
    const { result } = mount('?sapXep=giaTangDan&chiNhanhId=tat-ca');
    await waitFor(() => expect(calls).toHaveLength(1));
    const key = result.current.location.key;
    // Đặt trang 1 khi đang ở trang 1: URL ghi ra giống hệt URL hiện tại
    act(() => result.current.search.setPage(1));
    expect(result.current.location.key).toBe(key);
    // Đổi đi rồi đổi lại đúng giá trị cũ trước khi hết 300 ms: URL khớp lại nên không có lần ghi nào
    act(() => result.current.search.change({ sapXep: 'danhGiaCao' }));
    act(() => result.current.search.change({ sapXep: 'giaTangDan' }));
    await new Promise((resolve) =>
      setTimeout(resolve, DOCTOR_FILTER_DEBOUNCE_MS + 150),
    );
    expect(result.current.location.key).toBe(key);
    expect(calls).toHaveLength(1);
    // Xoá bộ lọc đổi URL một lần; bấm lần nữa khi đã sạch thì không điều hướng thêm
    act(() => result.current.search.reset());
    await waitFor(() =>
      expect(result.current.location.search).toBe('?chiNhanhId=tat-ca'),
    );
    const cleared = result.current.location.key;
    act(() => result.current.search.reset());
    expect(result.current.location.key).toBe(cleared);
  });
});

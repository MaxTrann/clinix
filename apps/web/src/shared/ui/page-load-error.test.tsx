import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  resetAuthForTest,
  restoreSession,
} from '../../features/auth/auth-session';
import type { VaiTro } from '../../features/auth';
import { createFakeAuthApi } from '../../test/fake-auth-api';
import {
  ApiError,
  NetworkError,
  TimeoutError,
  UnexpectedResponseError,
} from '../api/errors';
import { ERROR_VARIANTS, pageMessageFor, retryFailed } from './error-variant';
import { MainLoadError, PageLoadError } from './page-load-error';

// MLB-08 đến 10 [đề xuất] (chốt 16/12/2026): màn lỗi lớn nằm TRONG khung. Chữ theo loại lỗi; không dựng `main` hay `h1` (khung và trang đã có);
// `role="alert"` chỉ bọc chữ; không giật focus; `HomeLink` theo vai trò, ẩn khi đang đứng ở đúng chỗ đó.

const serverError = new ApiError(500, {
  maLoi: 'LOI_HE_THONG',
  thongBao: 'SELECT * FROM tai_khoan',
});

async function signIn(vaiTro: VaiTro) {
  resetAuthForTest();
  const api = createFakeAuthApi({
    vaiTro,
    hoTen: 'Người dùng thử',
    daXacMinhEmail: true,
  });
  vi.stubGlobal('fetch', vi.fn(api.fetch));
  Object.defineProperty(navigator, 'locks', {
    configurable: true,
    value: undefined,
  });
  api.startSession();
  await restoreSession();
}

function renderAt(path: string, error: unknown, onRetry = () => undefined) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <PageLoadError error={error} onRetry={onRetry} />
    </MemoryRouter>,
  );
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  resetAuthForTest();
});

describe('PageLoadError', () => {
  it('MLB-08 tiêu đề h2 và câu theo loại lỗi trong `role="alert"` (không bọc nút); không `main`, không `h1`, không in chi tiết lỗi, không giật focus', () => {
    const { container } = renderAt('/bac-si-portal', serverError);
    const alert = screen.getByRole('alert');
    expect(
      within(alert).getByRole('heading', {
        level: 2,
        name: ERROR_VARIANTS.system.title,
      }),
    ).toBeInTheDocument();
    expect(alert).toHaveTextContent(pageMessageFor(serverError));
    expect(alert).not.toContainElement(
      screen.getByRole('button', { name: 'Thử lại' }),
    );
    expect(container.querySelector('main')).toBeNull();
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull();
    expect(container.textContent).not.toMatch(/SELECT|LOI_HE_THONG/);
    expect(document.activeElement).toBe(document.body);
  });

  it('MLB-09 mất mạng dùng biến thể kết nối; "Thử lại" gọi hàm tải lại', () => {
    const onRetry = vi.fn();
    renderAt('/benh-nhan', new NetworkError(), onRetry);
    expect(
      screen.getByRole('heading', {
        level: 2,
        name: ERROR_VARIANTS.connection.title,
      }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['BacSi', '/bac-si-portal', null],
    ['BacSi', '/bac-si-portal/lich-hen', ['Về Tổng quan', '/bac-si-portal']],
    ['BenhNhan', '/benh-nhan', ['Về trang chủ', '/']],
  ] as const)(
    'MLB-10 %s ở %s: liên kết về nhà theo vai trò, ẩn khi đã ở đó',
    async (vaiTro, path, expected) => {
      await signIn(vaiTro);
      renderAt(path, serverError);
      if (expected === null) {
        expect(screen.queryByRole('link')).toBeNull();
        return;
      }
      expect(screen.getByRole('link', { name: expected[0] })).toHaveAttribute(
        'href',
        expected[1],
      );
    },
  );
});

const apiFailure = (status: number, maLoi: string) =>
  new ApiError(status, { maLoi, thongBao: 'x' });

describe('MainLoadError và retryFailed', () => {
  it.each([
    ['mất mạng', new NetworkError()],
    ['quá thời gian', new TimeoutError()],
    ['phản hồi lạ', new UnexpectedResponseError(502)],
    ['500 LOI_HE_THONG', apiFailure(500, 'LOI_HE_THONG')],
    ['503 mã riêng', apiFailure(503, 'HE_THONG_DANG_BAN')],
    ['mã LOI_HE_THONG với HTTP 400', apiFailure(400, 'LOI_HE_THONG')],
  ])('MLB-11 %s ⇒ màn lỗi lớn (tiêu đề h2)', (_name, error) => {
    render(
      <MemoryRouter>
        <MainLoadError error={error} onRetry={() => undefined} />
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { level: 2 })).toBeInTheDocument();
  });

  it.each([
    ['401', apiFailure(401, 'PHIEN_HET_HIEU_LUC')],
    ['403', apiFailure(403, 'KHONG_DU_QUYEN')],
    ['404', apiFailure(404, 'KHONG_TIM_THAY')],
    ['409', apiFailure(409, 'MA_LA')],
    ['400 dữ liệu sai', apiFailure(400, 'DU_LIEU_KHONG_HOP_LE')],
    ['429', apiFailure(429, 'QUA_NHIEU_YEU_CAU')],
  ])(
    'MLB-11 lỗi nghiệp vụ %s ⇒ hộp nhỏ, "Thử lại" trong vùng cảnh báo, không tiêu đề h2',
    (_name, error) => {
      render(
        <MemoryRouter>
          <MainLoadError error={error} onRetry={() => undefined} />
        </MemoryRouter>,
      );
      expect(screen.queryByRole('heading', { level: 2 })).toBeNull();
      expect(screen.getByRole('alert')).toContainElement(
        screen.getByRole('button', { name: 'Thử lại' }),
      );
    },
  );

  it('MLB-12 retryFailed chỉ gọi lại nguồn đã lỗi, không đụng nguồn đang tải hay đã có dữ liệu', () => {
    const sources = ['error', 'loading', 'ready', 'success', 'error'].map(
      (status) => ({ state: { status }, retry: vi.fn() }),
    );
    retryFailed(...sources);
    expect(sources.map((source) => source.retry.mock.calls.length)).toEqual([
      1, 0, 0, 0, 1,
    ]);
  });
});

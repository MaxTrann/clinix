import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createAppRoutes } from '../../../router/routes';
import {
  ABOUT_PATH,
  FAQ_PATH,
  PRIVACY_PATH,
  TERMS_PATH,
  TERMS_WALLET_PATH,
} from '../../../shared/routes/info-paths';
import { emptyPublicHomeResponse } from '../../../test/empty-public-home-response';
import { fakeMatchMedia } from '../../../test/fake-match-media';
import { resetAuthForTest } from '../../auth/auth-session';
import { setAuthState } from '../../auth/auth-store';

// Bốn trang thông tin tĩnh trong khung công khai (Đại duyệt 07/12/2026). Chữ chép nguyên văn từ bản nội dung đã duyệt; mã TTI-nn là [đề xuất].
const fetchMock = vi.fn<typeof fetch>();
const calledPaths = () =>
  fetchMock.mock.calls.map(
    ([input]) => new URL(String(input), 'http://localhost').pathname,
  );

// happy-dom không bảo đảm có `scrollIntoView`: gắn bản giả để đếm lời gọi, trả lại sau mỗi ca
const originalScrollIntoView = Element.prototype.scrollIntoView;
const scrollIntoView = vi.fn();
const scrollTo = vi.fn();

beforeEach(() => {
  resetAuthForTest();
  setAuthState({ status: 'unauthenticated' });
  window.localStorage.clear();
  // Điều hướng đầy đủ chỉ dựng từ 1280 px (search F14)
  fakeMatchMedia(1280);
  fetchMock.mockReset();
  fetchMock.mockImplementation(async (input) => {
    return (
      emptyPublicHomeResponse(String(input)) ??
      new Response(JSON.stringify({ items: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
  });
  vi.stubGlobal('fetch', fetchMock);
  scrollTo.mockReset();
  scrollIntoView.mockReset();
  vi.stubGlobal('scrollTo', scrollTo);
  Element.prototype.scrollIntoView = scrollIntoView;
});

afterEach(() => {
  Element.prototype.scrollIntoView = originalScrollIntoView;
  resetAuthForTest();
  vi.unstubAllGlobals();
});

function renderAt(path: string) {
  const router = createMemoryRouter(createAppRoutes(), {
    initialEntries: [path],
  });
  render(<RouterProvider router={router} />);
  return router;
}

const main = () => screen.getByRole('main');
const h1 = () => screen.getByRole('heading', { level: 1 });
const h2Names = () =>
  within(main())
    .queryAllByRole('heading', { level: 2 })
    .map((heading) => heading.textContent);

const PAGES = [
  [ABOUT_PATH, 'Về chúng tôi'],
  [FAQ_PATH, 'Câu hỏi thường gặp'],
  [PRIVACY_PATH, 'Chính sách bảo mật'],
  [TERMS_PATH, 'Điều khoản sử dụng'],
] as const;

describe('bốn trang thông tin: đường dẫn và khung', () => {
  it.each(PAGES)(
    'TTI-02 khách mở %s: tiêu đề "%s", nằm trong khung công khai, trang không gọi API riêng',
    async (path, title) => {
      renderAt(path);

      expect(
        await screen.findByRole('heading', { level: 1, name: title }),
      ).toBeVisible();
      expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
      expect(screen.getByRole('banner')).toBeInTheDocument();
      expect(screen.getByRole('contentinfo')).toBeInTheDocument();
      // Chỉ khung công khai được gọi API (chân trang, bộ chọn chi nhánh)
      for (const called of calledPaths()) {
        expect(called).toMatch(
          /^\/api\/public\/(clinic-info|specialties|service-groups|branches)$/,
        );
      }
    },
  );
});

describe('bốn trang thông tin: nội dung', () => {
  it('TTI-03 "Về chúng tôi": ba mục cho người đi khám, câu cuối nói rõ đây là đồ án và dữ liệu minh hoạ', () => {
    renderAt(ABOUT_PATH);

    expect(h2Names()).toEqual([
      'Khám tại CLINIX',
      'Đặt lịch dễ dàng',
      'Đồng hành cùng bạn',
    ]);
    const paragraphs = [...main().querySelectorAll('p')];
    expect(paragraphs).toHaveLength(9);
    expect(paragraphs[0]).toHaveTextContent(
      'CLINIX là phòng khám đa khoa với nhiều chi nhánh.',
    );
    expect(paragraphs[8]).toHaveTextContent(
      'Đây là sản phẩm của một đồ án sinh viên. Chi nhánh, bác sĩ và giá khám trên trang là dữ liệu minh hoạ, không dùng để khám chữa bệnh thật.',
    );
  });

  it('TTI-03 "Câu hỏi thường gặp": sáu câu đóng sẵn, bấm để mở rồi đóng; câu vắng mặt ghi "đủ số lần"', () => {
    renderAt(FAQ_PATH);

    const items = [...main().querySelectorAll('details')];
    expect(
      items.map((item) => item.querySelector('summary')?.textContent),
    ).toEqual([
      'Làm sao để đặt lịch khám?',
      'Tôi đặt lịch cho người thân được không?',
      'Đặt cọc và thanh toán thế nào?',
      'Huỷ lịch có được hoàn cọc không?',
      'Tôi đổi lịch được không?',
      'Nếu tôi không đến khám?',
    ]);
    expect(items.every((item) => !item.open)).toBe(true);

    const first = items[0].querySelector('summary') as HTMLElement;
    fireEvent.click(first);
    expect(items[0].open).toBe(true);
    expect(items[1].open).toBe(false);
    fireEvent.click(first);
    expect(items[0].open).toBe(false);

    expect(items[5]).toHaveTextContent(
      'Vắng mặt đủ số lần quy định thì tài khoản bị tạm khoá đặt lịch trực tuyến, Quản trị viên có thể mở lại.',
    );
    expect(within(main()).queryByRole('textbox')).toBeNull();
    expect(within(main()).queryByRole('button')).toBeNull();
  });

  it('TTI-03 "Chính sách bảo mật": năm mục; hai câu đã chỉnh theo mã', () => {
    renderAt(PRIVACY_PATH);

    expect(h2Names()).toEqual([
      '1. Dữ liệu được lưu',
      '2. Ai xem được',
      '3. Dịch vụ bên ngoài',
      '4. Bảo vệ dữ liệu',
      '5. Quyền của bạn',
    ]);
    expect(main()).toHaveTextContent(
      'Ngoài cookie đăng nhập, trình duyệt chỉ nhớ chi nhánh bạn đã chọn.',
    );
    expect(main()).toHaveTextContent(
      'Bạn sửa thông tin của mình trong "Hồ sơ người khám". Hệ thống chưa có chức năng tự xoá tài khoản.',
    );
    expect(main()).not.toHaveTextContent('Hồ sơ cá nhân');
  });

  it('TTI-03 "Điều khoản sử dụng": năm mục; neo #vi là đúng mục "3. Ví CLINIX"; không lộ chữ ghi chú của bản nội dung', () => {
    renderAt(TERMS_PATH);

    expect(h2Names()).toEqual([
      '1. Tài khoản',
      '2. Đặt lịch',
      '3. Ví CLINIX',
      '4. Trợ lý AI',
      '5. Đánh giá',
    ]);
    const wallet = document.getElementById('vi') as HTMLElement;
    expect(within(wallet).getByRole('heading', { level: 2 })).toHaveTextContent(
      '3. Ví CLINIX',
    );
    expect(wallet).toHaveTextContent(
      'Nạp ví qua VNPay ở môi trường thử nghiệm, không dùng tiền thật.',
    );
    expect(wallet).not.toHaveTextContent('Trợ lý AI');
    expect(main().textContent).not.toMatch(/neo|`|\*\*/);
  });
});

const footer = () => screen.getByRole('contentinfo');

describe('menu "Liên hệ" và liên kết chân trang', () => {
  it('TTI-04 "Liên hệ" ở menu ngang là liên kết tới /chi-nhanh', async () => {
    renderAt(ABOUT_PATH);

    const nav = within(
      screen.getByRole('navigation', { name: 'Điều hướng chính' }),
    );
    expect(nav.getByRole('link', { name: 'Liên hệ' })).toHaveAttribute(
      'href',
      '/chi-nhanh',
    );
    expect(nav.queryByRole('button', { name: /Liên hệ/ })).toBeNull();
  });

  it('TTI-04 "Liên hệ" trong ngăn kéo (màn hẹp) cũng tới /chi-nhanh, bấm thì đóng ngăn kéo', async () => {
    fakeMatchMedia(390);
    const router = renderAt(ABOUT_PATH);

    fireEvent.click(screen.getByRole('button', { name: 'Mở menu' }));
    const dialog = screen.getByRole('dialog');
    await act(async () =>
      fireEvent.click(within(dialog).getByRole('link', { name: 'Liên hệ' })),
    );
    expect(router.state.location.pathname).toBe('/chi-nhanh');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it.each(PAGES)(
    'TTI-04 chân trang: liên kết tới %s tên "%s"; không còn mục vô hiệu',
    (path, title) => {
      renderAt('/chi-nhanh');

      expect(
        within(footer()).getByRole('link', { name: title }),
      ).toHaveAttribute('href', path);
      expect(footer().textContent).not.toMatch(/chưa được triển khai/i);
    },
  );
});

describe('cuộn trang', () => {
  it('TTI-05 bấm liên kết ở chân trang: cuộn lên đầu; trang đích mở đúng', async () => {
    const router = renderAt('/chi-nhanh');
    scrollTo.mockClear();

    await act(async () =>
      fireEvent.click(
        within(footer()).getByRole('link', { name: 'Chính sách bảo mật' }),
      ),
    );

    expect(router.state.location.pathname).toBe(PRIVACY_PATH);
    expect(scrollTo).toHaveBeenCalledWith(0, 0);
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it('TTI-05 liên kết chân trang có sẵn (không thuộc bốn trang mới) cũng cuộn lên đầu', async () => {
    const router = renderAt(ABOUT_PATH);
    scrollTo.mockClear();

    await act(async () =>
      fireEvent.click(
        within(footer()).getByRole('link', { name: 'Chi nhánh' }),
      ),
    );

    expect(router.state.location.pathname).toBe('/chi-nhanh');
    expect(scrollTo).toHaveBeenCalledWith(0, 0);
  });

  it('TTI-05 Ctrl, Cmd, Shift hay nút giữa (mở nơi khác) thì không cuộn trang đang đứng', () => {
    renderAt('/chi-nhanh');
    scrollTo.mockClear();
    const link = within(footer()).getByRole('link', { name: 'Chuyên khoa' });

    for (const modifier of [
      { ctrlKey: true },
      { metaKey: true },
      { shiftKey: true },
      { button: 1 },
    ]) {
      fireEvent.click(link, modifier);
    }

    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('TTI-05 đi tới một trang thông tin bằng liên kết trong ứng dụng (ví dụ từ Ví) thì lên đầu trang', async () => {
    const router = renderAt('/chi-nhanh');
    scrollTo.mockClear();

    await act(() => router.navigate(FAQ_PATH));

    expect(scrollTo).toHaveBeenCalledWith(0, 0);
  });

  it('TTI-05 tới #vi thì cuộn đúng mục "3. Ví CLINIX", không kéo lên đầu', async () => {
    const router = renderAt('/chi-nhanh');
    scrollTo.mockClear();

    await act(() => router.navigate(TERMS_WALLET_PATH));

    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    expect(scrollIntoView.mock.contexts[0]).toBe(document.getElementById('vi'));
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('TTI-05 mở thẳng đường dẫn có #vi cũng cuộn tới mục đó', () => {
    renderAt(TERMS_WALLET_PATH);

    expect(scrollIntoView.mock.contexts[0]).toBe(document.getElementById('vi'));
  });

  it('TTI-05 quay lại (nút Back, không có hash) thì không tự cuộn: để trình duyệt giữ vị trí', async () => {
    const router = renderAt(ABOUT_PATH);
    await act(() => router.navigate(FAQ_PATH));
    scrollTo.mockClear();

    await act(() => router.navigate(-1));

    expect(h1()).toHaveTextContent('Về chúng tôi');
    expect(scrollTo).not.toHaveBeenCalled();
  });
});

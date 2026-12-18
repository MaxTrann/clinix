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

describe('menu đầu trang và liên kết chân trang', () => {
  it('TTI-04 menu ngang không còn mục "Liên hệ"; trang chi nhánh vẫn vào được từ chân trang', () => {
    renderAt(ABOUT_PATH);

    const nav = within(
      screen.getByRole('navigation', { name: 'Điều hướng chính' }),
    );
    expect(nav.getByRole('link', { name: 'Cẩm nang' })).toBeInTheDocument();
    expect(nav.queryByText('Liên hệ')).toBeNull();
    expect(
      within(footer()).getByRole('link', { name: 'Chi nhánh' }),
    ).toHaveAttribute('href', '/chi-nhanh');
  });

  it('TTI-04 ngăn kéo (màn hẹp) cũng không còn mục "Liên hệ"', () => {
    fakeMatchMedia(390);
    renderAt(ABOUT_PATH);

    fireEvent.click(screen.getByRole('button', { name: 'Mở menu' }));
    const dialog = within(screen.getByRole('dialog'));
    expect(dialog.getByRole('link', { name: 'Cẩm nang' })).toBeInTheDocument();
    expect(dialog.queryByText('Liên hệ')).toBeNull();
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

  // Đổi 18/12/2026 (góp ý của Trung): `#vi` mở ở ĐẦU trang và tô nổi bật mục, không cuộn tới mục như trước (07/12/2026)
  it('TTI-05 tới #vi thì lên đầu trang, KHÔNG cuộn tới mục "3. Ví CLINIX"', async () => {
    const router = renderAt('/chi-nhanh');
    scrollTo.mockClear();

    await act(() => router.navigate(TERMS_WALLET_PATH));

    expect(scrollTo).toHaveBeenCalledWith(0, 0);
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it('TTI-05 mở thẳng đường dẫn có #vi cũng không cuộn tới mục (trang mở ở đầu)', () => {
    renderAt(TERMS_WALLET_PATH);

    expect(scrollIntoView).not.toHaveBeenCalled();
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

// Góp ý của Trung (18/12/2026): mục được tô nổi bật theo `#mã` và có nút quay lại ở đầu bài. Mã TTI-07, TTI-08 là [đề xuất].
const highlighted = () =>
  Array.from(main().querySelectorAll('section')).filter(
    (section) => section.getAttribute('aria-current') === 'location',
  );

describe('mục được nhắc tới trên URL (#vi)', () => {
  it('TTI-07 /dieu-khoan-su-dung#vi: đúng MỘT mục được tô nổi bật, là mục "3. Ví CLINIX" (nền nhạt, vạch trái, `aria-current`)', () => {
    renderAt(TERMS_WALLET_PATH);

    const marked = highlighted();
    expect(marked).toHaveLength(1);
    expect(marked[0]).toBe(document.getElementById('vi'));
    expect(
      within(marked[0] as HTMLElement).getByRole('heading', { level: 2 }),
    ).toHaveTextContent('3. Ví CLINIX');
    expect(marked[0]).toHaveClass(
      'bg-brand-soft',
      'border-l-4',
      'border-brand',
    );
  });

  it.each([
    ['không có #', TERMS_PATH],
    ['# lạ', `${TERMS_PATH}#khong-co-muc-nay`],
    ['#vi nhưng ở trang không có mục đó', `${ABOUT_PATH}#vi`],
    ['# viết hoa (mã mục phân biệt hoa thường)', `${TERMS_PATH}#VI`],
  ])(
    'TTI-07 %s ⇒ không mục nào được tô nổi bật, các mục giữ nguyên lớp',
    (_label, path) => {
      renderAt(path);

      expect(highlighted()).toHaveLength(0);
      for (const section of main().querySelectorAll('section'))
        expect(section.className).not.toMatch(/bg-brand-soft|border-l-4/);
    },
  );

  it('TTI-07 đổi từ #vi sang không có # (cùng trang) ⇒ bỏ tô nổi bật', async () => {
    const router = renderAt(TERMS_WALLET_PATH);
    expect(highlighted()).toHaveLength(1);

    await act(() => router.navigate(TERMS_PATH));

    expect(highlighted()).toHaveLength(0);
  });
});

describe('nút quay lại ở đầu bài', () => {
  const back = () => within(main()).getAllByRole('link')[0] as HTMLElement;

  it.each(PAGES)(
    'TTI-08 mở thẳng %s (không có lịch sử) ⇒ liên kết đầu bài ghi "Về trang chủ", trỏ "/", đứng TRƯỚC tiêu đề; bấm thì sang trang chủ',
    async (path, title) => {
      const router = renderAt(path);

      const link = back();
      expect(link).toHaveTextContent('Về trang chủ');
      expect(link).toHaveAttribute('href', '/');
      expect(
        link.compareDocumentPosition(
          screen.getByRole('heading', { level: 1, name: title }),
        ) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      expect(link.closest('article')).not.toBeNull();

      await act(async () => fireEvent.click(link));

      expect(router.state.location.pathname).toBe('/');
    },
  );

  it.each(PAGES)(
    'TTI-08 đi tới %s từ chân trang của trang khác ⇒ ghi "Quay lại", bấm thì lùi về ĐÚNG trang vừa ở (không về trang chủ)',
    async (path, title) => {
      const router = renderAt('/chi-nhanh');
      await act(async () =>
        fireEvent.click(within(footer()).getByRole('link', { name: title })),
      );
      expect(router.state.location.pathname).toBe(path);

      const link = back();
      expect(link).toHaveTextContent('Quay lại');
      expect(link).not.toHaveTextContent('Về trang chủ');
      await act(async () => fireEvent.click(link));

      expect(router.state.location.pathname).toBe('/chi-nhanh');
    },
  );

  it('TTI-08 từ liên kết "Điều khoản" trong Ví (đi vào #vi) rồi bấm "Quay lại" ⇒ về lại trang trước đó của Ví', async () => {
    const router = renderAt('/chi-nhanh');
    await act(() => router.navigate(TERMS_WALLET_PATH));

    await act(async () => fireEvent.click(back()));

    expect(router.state.location.pathname).toBe('/chi-nhanh');
  });

  it('TTI-08 Ctrl hay Cmd + bấm "Quay lại" không lùi trang đang đứng (để trình duyệt mở liên kết nơi khác)', async () => {
    const router = renderAt('/chi-nhanh');
    await act(() => router.navigate(ABOUT_PATH));

    fireEvent.click(back(), { ctrlKey: true });
    fireEvent.click(back(), { metaKey: true });

    expect(router.state.location.pathname).toBe(ABOUT_PATH);
  });

  it('TTI-08 vùng bấm của nút cao tối thiểu `min-h-11`, chỉ một liên kết ngoài nội dung bài thêm vào đầu bài', () => {
    renderAt(ABOUT_PATH);

    expect(back().className).toMatch(/(^|\s)min-h-11(\s|$)/);
    // Liên kết đầu tiên của `main` là nút quay lại; tiêu đề h1 vẫn là MỘT
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  });
});

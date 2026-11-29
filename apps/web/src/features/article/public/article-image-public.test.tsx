import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { ArticleApiContext } from '../api/article-api-context';
import { makeManyPublished, makePublished } from '../testing/article-fixtures';
import { createFakeArticleApi } from '../testing/fake-article-api';
import { renderPublicPages } from '../testing/render-public-pages';
import { HomeHandbookSection } from './home-handbook-section';

// article F4, ABI-09: ảnh đại diện ở thẻ bài của danh sách, trang chi tiết và khối bài viết trang chủ (PLAN 5.12, 5.14). Ảnh trang trí: `loading="lazy"`, `alt=""`.
// Chưa có ảnh (`null`), ảnh lỗi tải hay URL không phải `https://` ⇒ khung biểu tượng dự phòng; khung luôn 16:9. Dữ liệu giả, không gọi mạng.
const PIC = 'https://anh.example.test/articles/a.jpg';
const PIC_B = 'https://anh.example.test/articles/b.jpg';

const cardOf = (title: string) =>
  screen.getByRole('heading', { name: title }).closest('li') as HTMLElement;
const imagesIn = (root: HTMLElement) =>
  Array.from(root.querySelectorAll<HTMLImageElement>('img'));
const isFallback = (root: HTMLElement) =>
  imagesIn(root).length === 0 &&
  root.querySelector('[aria-hidden="true"] svg') !== null;

describe('thẻ bài ở danh sách (ABI-09)', () => {
  async function list(...articles: ReturnType<typeof makePublished>[]) {
    const api = createFakeArticleApi(articles);
    const view = renderPublicPages({ api });
    await screen.findAllByRole('heading', { level: 2 });
    return { api, ...view };
  }

  it('ABI-09 bài có ảnh: <img> `loading="lazy"` `alt=""` đúng nguồn, trong khung 16:9; bài `null` ⇒ khung biểu tượng; mỗi thẻ độc lập', async () => {
    await list(
      makePublished({
        baiVietId: '1',
        tieuDe: 'Có ảnh',
        anhDaiDien: PIC,
        thoiDiemXuatBan: '2026-11-28T05:00:00.000Z',
      }),
      makePublished({
        baiVietId: '2',
        tieuDe: 'Chưa ảnh',
        anhDaiDien: null,
        thoiDiemXuatBan: '2026-11-28T04:00:00.000Z',
      }),
    );
    const withImage = cardOf('Có ảnh');
    const [img] = imagesIn(withImage);
    expect(imagesIn(withImage)).toHaveLength(1);
    expect(img).toHaveAttribute('src', PIC);
    expect(img).toHaveAttribute('loading', 'lazy');
    expect(img).toHaveAttribute('alt', '');
    expect(img.parentElement!.className).toContain('aspect-video');

    const without = cardOf('Chưa ảnh');
    expect(isFallback(without)).toBe(true);
    expect(without.querySelector('[aria-hidden="true"]')!.className).toContain(
      'aspect-video',
    );
  });

  it('ABI-09 ảnh của MỘT thẻ lỗi tải ⇒ chỉ thẻ đó rơi về khung dự phòng, thẻ khác giữ ảnh; liên kết tiêu đề vẫn còn', async () => {
    await list(
      makePublished({
        baiVietId: '1',
        tieuDe: 'Bài một',
        anhDaiDien: PIC,
        thoiDiemXuatBan: '2026-11-28T05:00:00.000Z',
      }),
      makePublished({
        baiVietId: '2',
        tieuDe: 'Bài hai',
        anhDaiDien: PIC_B,
        thoiDiemXuatBan: '2026-11-28T04:00:00.000Z',
      }),
    );
    fireEvent.error(imagesIn(cardOf('Bài một'))[0]);
    expect(isFallback(cardOf('Bài một'))).toBe(true);
    expect(imagesIn(cardOf('Bài hai'))).toHaveLength(1);
    expect(
      within(cardOf('Bài một')).getByRole('link', { name: 'Bài một' }),
    ).toHaveAttribute('href', '/cam-nang/1-bai-mot');
  });

  it.each([
    'javascript:alert(1)',
    'data:image/png;base64,AAAA',
    'http://anh.example.test/a.jpg',
    '//anh.example.test/a.jpg',
  ])(
    'ABI-09 `anhDaiDien` %j (không phải https) ⇒ khung dự phòng, KHÔNG có <img>',
    async (anhDaiDien) => {
      await list(makePublished({ baiVietId: '1', tieuDe: 'Bài', anhDaiDien }));
      expect(isFallback(cardOf('Bài'))).toBe(true);
      expect(document.querySelectorAll('img')).toHaveLength(0);
    },
  );

  it('ABI-09 ảnh không làm đổi cấu trúc thẻ: vẫn một liên kết, ngày, mô tả, tối đa ba thẻ chữ', async () => {
    await list(
      makePublished({
        baiVietId: '1',
        tieuDe: 'Bài đủ',
        moTaNgan: 'Mô tả ngắn.',
        anhDaiDien: PIC,
        hashtag: ['a', 'b', 'c', 'd'],
      }),
    );
    const card = cardOf('Bài đủ');
    expect(within(card).getAllByRole('link')).toHaveLength(1);
    expect(within(card).getByText('Mô tả ngắn.')).toBeInTheDocument();
    expect(within(card).getAllByRole('listitem')).toHaveLength(3);
  });
});

describe('trang chi tiết (ABI-09)', () => {
  const PATH = '/cam-nang/12-sot-xuat-huyet';
  const detail = (anhDaiDien: string | null) =>
    makePublished({
      baiVietId: '12',
      tieuDe: 'Sốt xuất huyết',
      anhDaiDien,
      noiDung: 'Nội dung bài.',
    });
  const heading = () =>
    screen.findByRole('heading', { level: 1, name: 'Sốt xuất huyết' });
  const article = () => screen.getByRole('article');

  it('ABI-09 có ảnh: MỘT <img> `lazy` `alt=""` đúng nguồn trong khung 16:9, nằm SAU dòng thẻ/ngày và TRƯỚC thân bài', async () => {
    renderPublicPages({
      api: createFakeArticleApi([detail(PIC)]),
      path: PATH,
    });
    await heading();
    const [img] = imagesIn(article());
    expect(imagesIn(article())).toHaveLength(1);
    expect(img).toHaveAttribute('src', PIC);
    expect(img).toHaveAttribute('loading', 'lazy');
    expect(img).toHaveAttribute('alt', '');
    expect(img.parentElement!.className).toContain('aspect-video');

    const body = screen.getByText('Nội dung bài.');
    expect(
      img.compareDocumentPosition(body) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      screen.getByRole('heading', { level: 1 }).compareDocumentPosition(img) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('ABI-09 chưa có ảnh (`null`): VẪN hiện khung biểu tượng dự phòng (PLAN 5.14: mọi nơi dùng khung dự phòng), không <img>', async () => {
    renderPublicPages({
      api: createFakeArticleApi([detail(null)]),
      path: PATH,
    });
    await heading();
    expect(isFallback(article())).toBe(true);
  });

  it('ABI-09 ảnh lỗi tải ⇒ khung dự phòng; bài vẫn đọc được (tiêu đề, thân bài)', async () => {
    renderPublicPages({
      api: createFakeArticleApi([detail(PIC)]),
      path: PATH,
    });
    await heading();
    fireEvent.error(imagesIn(article())[0]);
    expect(isFallback(article())).toBe(true);
    expect(screen.getByText('Nội dung bài.')).toBeInTheDocument();
  });

  it.each([
    'javascript:alert(1)',
    'data:image/svg+xml,<svg/>',
    'http://a.test/x.jpg',
  ])(
    'ABI-09 `anhDaiDien` %j ⇒ khung dự phòng, không <img>',
    async (anhDaiDien) => {
      renderPublicPages({
        api: createFakeArticleApi([detail(anhDaiDien)]),
        path: PATH,
      });
      await heading();
      expect(isFallback(article())).toBe(true);
      expect(document.querySelectorAll('img')).toHaveLength(0);
    },
  );

  it('ABI-09 ảnh không phá thứ đã có: một `h1`, nhóm "Bài viết có ích không?" vẫn ở dưới thân bài', async () => {
    renderPublicPages({
      api: createFakeArticleApi([detail(PIC)]),
      path: PATH,
    });
    await heading();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(
      screen.getByRole('group', { name: 'Bài viết có ích không?' }),
    ).toBeInTheDocument();
  });
});

describe('khối bài viết ở trang chủ (ABI-09)', () => {
  function section(api: ReturnType<typeof createFakeArticleApi>) {
    return render(
      <ArticleApiContext.Provider value={api}>
        <MemoryRouter>
          <HomeHandbookSection />
        </MemoryRouter>
      </ArticleApiContext.Provider>,
    );
  }

  it('ABI-09 bài có ảnh `lazy` `alt=""`; bài chưa ảnh, ảnh lỗi tải và URL không https ⇒ khung dự phòng; mỗi thẻ độc lập', async () => {
    const articles = makeManyPublished(4).map((article, index) => ({
      ...article,
      anhDaiDien: [PIC, null, 'javascript:alert(1)', PIC_B][index] ?? null,
    }));
    section(createFakeArticleApi(articles));
    const region = await screen.findByRole('region', {
      name: 'Cẩm nang sức khỏe',
    });
    const items = within(region).getAllByRole('heading', { level: 3 });
    expect(items).toHaveLength(4);
    const cards = items.map((item) => item.closest('li') as HTMLElement);

    expect(imagesIn(cards[0])).toHaveLength(1);
    expect(imagesIn(cards[0])[0]).toHaveAttribute('src', PIC);
    expect(imagesIn(cards[0])[0]).toHaveAttribute('loading', 'lazy');
    expect(imagesIn(cards[0])[0]).toHaveAttribute('alt', '');
    expect(isFallback(cards[1])).toBe(true);
    expect(isFallback(cards[2])).toBe(true);

    fireEvent.error(imagesIn(cards[3])[0]);
    expect(isFallback(cards[3])).toBe(true);
    expect(imagesIn(cards[0])).toHaveLength(1);
  });

  it('ABI-09 mọi ảnh trong khối đều có `alt=""` (trang trí) và `loading="lazy"`: không ảnh nào được đọc ra thành chữ', async () => {
    const articles = makeManyPublished(4).map((article) => ({
      ...article,
      anhDaiDien: PIC,
    }));
    section(createFakeArticleApi(articles));
    const region = await screen.findByRole('region', {
      name: 'Cẩm nang sức khỏe',
    });
    const images = imagesIn(region);
    expect(images).toHaveLength(4);
    for (const img of images) {
      expect(img).toHaveAttribute('alt', '');
      expect(img).toHaveAttribute('loading', 'lazy');
    }
    expect(within(region).queryAllByRole('img')).toEqual([]);
  });
});

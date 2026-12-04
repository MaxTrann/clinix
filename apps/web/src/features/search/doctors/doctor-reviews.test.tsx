import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { DoctorDetail, DoctorReview } from '../api/search-types';
import { ReviewsPanel } from './doctor-detail-panels';

// search BS-02: tab "Đánh giá" công khai (điểm, phân bố, nhận xét; `GET /public/doctors/:id/ratings`). Mã ca WDC-01 đến WDC-04 `[đề xuất]`.
const DOCTOR = { bacSiId: '100' } as DoctorDetail;
const MORE = /^Xem thêm đánh giá \(\d+ còn lại\)$/;
const ALL_SHOWN = 'Đã hiển thị tất cả đánh giá';

const review = (n: number): DoctorReview => ({
  tenRutGon: `Người ${n}.`,
  soSao: 5,
  ngay: '2026-11-10',
  nhanXet: `Nhận xét số ${n}`,
});
const reviews = (count: number) =>
  Array.from({ length: count }, (_, index) => review(index + 1));

// Máy chủ giả: cắt trang đúng như API (mới nhất đứng đầu mảng)
let comments: DoctorReview[];
let starOnly: number;
let distribution: number[];
let failing: boolean;
let gate: Promise<void> | null;
let calls: {
  page: number;
  pageSize: number;
  authorization: string | null;
}[];

const jsonResponse = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

beforeEach(() => {
  comments = [];
  starOnly = 0;
  distribution = [4, 2, 0, 1, 0];
  failing = false;
  gate = null;
  calls = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(String(input), 'http://localhost');
      if (url.pathname !== '/api/public/doctors/100/ratings') {
        throw new Error(`lời gọi ngoài dự kiến: ${url.pathname}`);
      }
      const page = Number(url.searchParams.get('page'));
      const pageSize = Number(url.searchParams.get('pageSize'));
      calls.push({
        page,
        pageSize,
        authorization: new Headers(init?.headers).get('Authorization'),
      });
      if (gate) await gate;
      if (failing) {
        return jsonResponse(500, { maLoi: 'LOI_HE_THONG', thongBao: 'x' });
      }
      const soDanhGia = comments.length + starOnly;
      return jsonResponse(200, {
        diemTrungBinh: soDanhGia === 0 ? null : '4.3',
        soDanhGia,
        phanBo: [5, 4, 3, 2, 1].map((soSao, index) => ({
          soSao,
          soLuot: soDanhGia === 0 ? 0 : distribution[index],
        })),
        items: comments.slice((page - 1) * pageSize, page * pageSize),
        total: comments.length,
        page,
        pageSize,
      });
    }),
  );
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const cards = () => screen.queryAllByText(/^Nhận xét số \d+$/);
const moreButton = () => screen.getByRole('button', { name: MORE });

async function openPanel() {
  const view = render(<ReviewsPanel doctor={DOCTOR} />);
  await waitFor(() =>
    expect(screen.queryByText('Đang tải đánh giá...')).not.toBeInTheDocument(),
  );
  return view;
}

async function loadMore(expectedCards: number) {
  fireEvent.click(moreButton());
  await waitFor(() => expect(cards()).toHaveLength(expectedCards));
}

describe('WDC-01 `[đề xuất]` đang tải, chưa có đánh giá, lỗi', () => {
  it('đang tải rồi câu rỗng của thiết kế; gọi đúng trang 1 cỡ 5, không gắn Authorization; không vẽ điểm 0.0', async () => {
    render(<ReviewsPanel doctor={DOCTOR} />);
    expect(
      screen.getByRole('heading', { level: 2, name: 'Đánh giá' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Đang tải đánh giá...')).toBeInTheDocument();
    expect(
      await screen.findByText('Chưa có đánh giá nào cho bác sĩ này.'),
    ).toBeInTheDocument();
    expect(calls).toEqual([{ page: 1, pageSize: 5, authorization: null }]);
    expect(screen.queryByText('0.0')).not.toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.queryByText(/sẽ hiển thị khi/)).not.toBeInTheDocument();
  });

  it('lỗi máy chủ ⇒ khối lỗi; "Thử lại" tải lại được', async () => {
    failing = true;
    comments = reviews(1);
    render(<ReviewsPanel doctor={DOCTOR} />);
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    failing = false;
    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    expect(await screen.findByText('Nhận xét số 1')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('WDC-02 `[đề xuất]` điểm, phân bố và thẻ nhận xét', () => {
  it('điểm lớn, số lượt, năm hàng từ 5 sao xuống 1 sao với thanh theo tỉ lệ', async () => {
    comments = reviews(2);
    starOnly = 5;
    const { container } = await openPanel();
    expect(screen.getByText('4.3')).toBeInTheDocument();
    expect(screen.getByText('7 đánh giá')).toBeInTheDocument();
    expect(
      screen.getAllByText(/^\d sao: \d+ đánh giá$/).map((n) => n.textContent),
    ).toEqual([
      '5 sao: 4 đánh giá',
      '4 sao: 2 đánh giá',
      '3 sao: 0 đánh giá',
      '2 sao: 1 đánh giá',
      '1 sao: 0 đánh giá',
    ]);
    // Tỉ lệ so với TỔNG số đánh giá (4/7 = 57%), không phải so với mức nhiều nhất (khi đó hàng đầu là 100%); 0 lượt ⇒ thanh rỗng
    expect(
      [...container.querySelectorAll('rect')].map((bar) =>
        bar.getAttribute('width'),
      ),
    ).toEqual(['57%', '29%', '0%', '14%', '0%']);
  });

  it('thanh là trang trí, tô cùng lớp với ngôi sao (không `bg-amber-*`, không `bg-cta`); năm hàng dùng chung cột nên số lượt dài không làm rãnh lệch nhau', async () => {
    comments = reviews(1);
    starOnly = 12_344;
    distribution = [12_345, 0, 0, 0, 0];
    const { container } = await openPanel();
    const rows = screen
      .getByText('5 sao: 12345 đánh giá')
      .closest('ul') as HTMLUListElement;
    expect(rows).toHaveClass('grid-cols-[auto_auto_minmax(0,1fr)_auto]');
    for (const row of rows.querySelectorAll('li')) {
      expect(row).toHaveClass('col-span-4', 'grid', 'grid-cols-subgrid');
    }
    const bars = [...container.querySelectorAll('rect')];
    expect(bars).toHaveLength(5);
    for (const bar of bars) {
      expect(bar.getAttribute('class')).toBe('fill-amber-400');
      expect(bar.closest('svg')).toHaveAttribute('aria-hidden', 'true');
    }
    const star = rows.querySelector('li svg.lucide-star');
    expect(star).toHaveClass('fill-amber-400');
    const classes = [rows, ...rows.querySelectorAll('*')]
      .map((element) => element.getAttribute('class') ?? '')
      .join(' ');
    expect(classes).not.toMatch(/bg-(amber|cta)/);
  });

  it('thẻ: tên rút gọn, số sao, ngày dd/MM/yyyy, nội dung giữ xuống dòng và bẻ được chuỗi liền', async () => {
    comments = [
      {
        tenRutGon: 'Nguyễn A.',
        soSao: 4,
        ngay: '2026-01-05',
        nhanXet: 'Dòng một\nDòng hai',
      },
    ];
    await openPanel();
    const comment = screen.getByText(/Dòng một/);
    expect(comment.textContent).toBe('Dòng một\nDòng hai');
    expect(comment.className).toContain('whitespace-pre-line');
    expect(comment.className).toContain('wrap-anywhere');
    const card = comment.closest('li');
    expect(card).toHaveTextContent('Nguyễn A.');
    expect(card).toHaveTextContent('05/01/2026');
    expect(card?.querySelector('time')).toHaveAttribute(
      'datetime',
      '2026-01-05',
    );
    expect(screen.getByRole('img', { name: '4 sao' })).toBeInTheDocument();
  });
});

describe('WDC-03 `[đề xuất]` "Xem thêm đánh giá"', () => {
  it('5 thẻ đầu, nút ghi số còn lại, nối trang; hết thì nút biến mất và câu kết nhận tiêu điểm', async () => {
    comments = reviews(12);
    await openPanel();
    expect(cards()).toHaveLength(5);
    expect(moreButton()).toHaveTextContent('Xem thêm đánh giá (7 còn lại)');
    expect(screen.queryByText(ALL_SHOWN)).not.toBeInTheDocument();
    await loadMore(10);
    expect(moreButton()).toHaveTextContent('Xem thêm đánh giá (2 còn lại)');
    await loadMore(12);
    expect(calls.map(({ page, pageSize }) => [page, pageSize])).toEqual([
      [1, 5],
      [2, 5],
      [3, 5],
    ]);
    expect(
      screen.queryByRole('button', { name: MORE }),
    ).not.toBeInTheDocument();
    expect(screen.getByText(ALL_SHOWN)).toHaveFocus();
  });

  it('không quá một trang ⇒ không nút, không câu kết', async () => {
    comments = reviews(5);
    await openPanel();
    expect(cards()).toHaveLength(5);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.queryByText(ALL_SHOWN)).not.toBeInTheDocument();
  });

  it('vùng bấm đủ 44 px: nút dùng `h-12` (45 px với cỡ chữ gốc 15 px; `h-11` chỉ được 41,25 px)', async () => {
    comments = reviews(6);
    await openPanel();
    expect(moreButton()).toHaveClass('h-12');
    expect(moreButton()).not.toHaveClass('h-11');
  });

  it('đang tải thêm: nút ghi "Đang tải...", khoá bằng aria-disabled (giữ tiêu điểm), bấm lại không gọi thêm', async () => {
    comments = reviews(8);
    await openPanel();
    let release = () => {};
    gate = new Promise((resolve) => {
      release = resolve;
    });
    const button = moreButton();
    button.focus();
    fireEvent.click(button);
    expect(button).toHaveTextContent('Đang tải...');
    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(button).toHaveFocus();
    fireEvent.click(button);
    expect(calls).toHaveLength(2);
    release();
    await waitFor(() => expect(cards()).toHaveLength(8));
  });
});

describe('WDC-04 `[đề xuất]` chỉ có sao, lỗi khi tải thêm, dữ liệu đổi giữa hai lần bấm', () => {
  it('có sao nhưng chưa ai viết nhận xét ⇒ khối tổng hợp và câu báo, không nút', async () => {
    starOnly = 3;
    await openPanel();
    expect(screen.getByText('3 đánh giá')).toBeInTheDocument();
    expect(screen.getByText('Chưa có nhận xét bằng chữ.')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('tải thêm lỗi ⇒ giữ thẻ đã có, báo lỗi; bấm lại thì được và hết báo lỗi', async () => {
    comments = reviews(8);
    await openPanel();
    failing = true;
    fireEvent.click(moreButton());
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(cards()).toHaveLength(5);
    failing = false;
    await loadMore(8);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('có nhận xét mới chen vào (total đổi) ⇒ tải lại từ trang 1 đủ số thẻ cần hiện, không thẻ trùng', async () => {
    comments = reviews(12);
    await openPanel();
    comments = [review(99), ...comments];
    await loadMore(10);
    expect(calls.map(({ page, pageSize }) => [page, pageSize])).toEqual([
      [1, 5],
      [2, 5],
      [1, 10],
    ]);
    expect(cards().map((card) => card.textContent)).toEqual(
      [99, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `Nhận xét số ${n}`),
    );
    expect(moreButton()).toHaveTextContent('Xem thêm đánh giá (3 còn lại)');
  });

  it('tải lại khi đã chạm trần: pageSize không quá 100, lần bấm sau vẫn nối trang tiếp', async () => {
    comments = reviews(120);
    await openPanel();
    for (let shown = 10; shown <= 100; shown += 5) await loadMore(shown);
    comments = [review(999), ...comments];
    calls = [];
    fireEvent.click(moreButton());
    await waitFor(() =>
      expect(screen.getByText('Nhận xét số 999')).toBeInTheDocument(),
    );
    expect(calls.map(({ page, pageSize }) => [page, pageSize])).toEqual([
      [21, 5],
      [1, 100],
    ]);
    expect(cards()).toHaveLength(100);
    await loadMore(105);
    expect(calls.at(-1)).toMatchObject({ page: 21, pageSize: 5 });
  }, 30_000);
});

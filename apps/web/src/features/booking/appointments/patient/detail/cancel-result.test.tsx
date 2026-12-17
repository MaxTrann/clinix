import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  CANCEL_API_PATH,
  DETAIL_API_PATH,
  PREVIEW_API_PATH,
  cancelButton,
  cancelSettled,
  cleanUpDetailPage,
  confirmButton,
  costRows,
  detailLoaded,
  holdResponse,
  openCancelBox,
  renderDetailPage,
} from '../../../testing/appointment-detail-harness';
import {
  conflictResponse,
  makeDetail,
  notFoundResponse,
} from '../../../testing/fake-appointment-detail-api';
import { jsonResponse } from '../../../testing/fake-appointment-list-api';
import { CANCEL_TEXT, DETAIL_TEXT } from './detail-messages';

// Sau khi huỷ lịch (sửa giao diện 02/12/2026): HH-01 khối kết quả là thông báo thành công, HH-02 tải lại chi tiết để dòng tiền hoàn hiện ngay mà
// khối kết quả vẫn giữ. Mã UILH là [đề xuất]. API giả, dữ liệu giả, không gọi backend thật.
afterEach(() => {
  cleanUpDetailPage();
  vi.restoreAllMocks();
});

type FakeApi = ReturnType<typeof renderDetailPage>['api'];

const PAID = { daThu: '100000.00', conPhaiThu: '200000.00' };
const RESULT_LINE = 'Số tiền hoàn: 100.000đ (100%)';
const PRICE = ['Giá khám', '300.000đ'];
const DEPOSIT = ['Cọc yêu cầu', '100.000đ'];
const PAID_ROW = ['Đã thu', '100.000đ'];
const NO_COUNTER = ['Thu tại quầy', 'Không thu'];

const offline = () => Promise.reject(new TypeError('Failed to fetch'));

// Chi tiết máy chủ trả SAU khi huỷ: đã huỷ, có một lần hoàn
const cancelledDetail = (trangThai: 'ThanhCong' | 'ThatBai') =>
  makeDetail({
    trangThai: 'DaHuy',
    choPhepHuy: false,
    thanhToan: PAID,
    hoanTien: { soTien: '100000.00', trangThai },
  });

// Lịch đã đặt cọc 100.000đ, còn huỷ được và được hoàn đủ
const renderPaid = () =>
  renderDetailPage({
    before: (api) => {
      api.detail = makeDetail({ thanhToan: PAID });
      api.preview = {
        choPhepHuy: true,
        hoanCoc: { tyLe: 100, soTien: '100000.00', mocApDung: 24 },
      };
      api.cancelResult = {
        maLichHen: 'CP20261020001',
        trangThai: 'DaHuy',
        hoanCoc: { tyLe: 100, soTien: '100000.00' },
      };
    },
  });

// Chỉ dùng khi lần GET lại đang bị GIỮ; không giữ thì dùng `cancelSettled` (lý do ở harness)
async function confirmWhileReloadHeld() {
  fireEvent.click(confirmButton());
  return screen.findByRole('region', { name: CANCEL_TEXT.cancelled });
}

const detailGets = (api: FakeApi) => api.callsTo('GET', DETAIL_API_PATH);
const summary = () => screen.getByRole('region', { name: DETAIL_TEXT.summary });
// Khung bọc thân trang (cha của thẻ đầu): mang `aria-busy` khi đang tải lại
const pageBody = () => summary().parentElement as HTMLElement;
// Phần tử nhận tiêu điểm sau khi huỷ xong
const resultMessage = () =>
  screen.getByText(RESULT_LINE).parentElement as HTMLElement;

describe('HH-01: khối kết quả sau khi huỷ là thông báo thành công', () => {
  it('UILH-04 huỷ xong ⇒ khung và chữ theo token `success`, không còn lớp đỏ nào trong khối, kể cả câu "khác số dự kiến"', async () => {
    const { api } = renderPaid();
    await openCancelBox();
    api.cancelResult = {
      maLichHen: 'CP20261020001',
      trangThai: 'DaHuy',
      hoanCoc: { tyLe: 50, soTien: '50000.00' },
    };
    fireEvent.click(confirmButton());
    const region = await cancelSettled();

    expect(region).toHaveClass('border-success-line', 'bg-success-soft');
    expect(
      within(region).getByRole('heading', {
        level: 2,
        name: CANCEL_TEXT.cancelled,
      }),
    ).toHaveClass('text-success');
    expect(
      within(region).getByText('Số tiền hoàn: 50.000đ (50%)').parentElement,
    ).toHaveClass('text-success');
    expect(within(region).getByText(CANCEL_TEXT.differs)).toBeInTheDocument();
    const classes = [region, ...region.querySelectorAll('*')]
      .map((element) => element.getAttribute('class') ?? '')
      .join(' ');
    expect(classes).not.toMatch(/danger|red-/);
  });

  it('UILH-05 ca âm: đang tải xem trước, chờ xác nhận, lỗi bấm lại được (503) và khi dừng (409) thì khối vẫn đỏ, không xanh', async () => {
    const preview = holdResponse(() =>
      jsonResponse({ choPhepHuy: true, hoanCoc: null }),
    );
    const { api } = renderDetailPage({
      before: (fake) => fake.failNext('preview', preview.override),
    });
    await detailLoaded();
    fireEvent.click(cancelButton() as HTMLElement);
    const region = await screen.findByRole('region', {
      name: CANCEL_TEXT.title,
    });
    const expectRed = () => {
      expect(region).toHaveClass('border-danger-line', 'bg-danger-soft');
      expect(region).not.toHaveClass('bg-success-soft');
    };
    expectRed();

    await waitFor(() =>
      expect(api.callsTo('GET', PREVIEW_API_PATH)).toHaveLength(1),
    );
    await act(async () => preview.release());
    await screen.findByText(CANCEL_TEXT.expectedRefund);
    expectRed();

    api.failNext('cancel', () =>
      jsonResponse({ maLoi: 'HE_THONG_DANG_BAN', thongBao: 'Lỗi giả' }, 503),
    );
    fireEvent.click(confirmButton());
    await screen.findByRole('alert');
    expectRed();

    api.failNext('cancel', () => conflictResponse({ trangThai: 'DaHuy' }));
    // 409 kéo theo một lần tải lại chi tiết: để nó treo, kẻo phản hồi tới sau khi test đã xong
    api.failNext('detail', () => new Promise<Response>(() => {}));
    fireEvent.click(confirmButton());
    await screen.findByText('Lịch hẹn này đã được hủy.');
    expectRed();
  });
});

describe('HH-02: huỷ xong thì tải lại chi tiết, khối kết quả vẫn giữ', () => {
  it.each([
    ['ThanhCong', ['Đã hoàn vào ví', '100.000đ']],
    ['ThatBai', ['Hoàn tiền', '100.000đHoàn tiền chưa thành công']],
  ] as const)(
    'UILH-06 hoàn %s: 200 ⇒ đúng MỘT GET chi tiết thêm; đang tải đã là "Đã hủy" mà không nháy; về thì có dòng tiền hoàn, khối và tiêu điểm ở nguyên, vẫn một POST',
    async (refundState, refundRow) => {
      const reload = holdResponse(() =>
        jsonResponse(cancelledDetail(refundState)),
      );
      const { api } = renderPaid();
      await openCancelBox();
      api.failNext('detail', reload.override);
      const region = await confirmWhileReloadHeld();
      await waitFor(() => expect(detailGets(api)).toHaveLength(2));
      const message = resultMessage();

      expect(message).toHaveFocus();
      expect(pageBody()).toHaveAttribute('aria-busy', 'true');
      expect(screen.queryByText(DETAIL_TEXT.loading)).toBeNull();
      expect(within(summary()).getByText('Đã hủy')).toBeInTheDocument();
      expect(costRows()).toEqual([PRICE, DEPOSIT, PAID_ROW, NO_COUNTER]);

      await act(async () => reload.release());
      await waitFor(() =>
        expect(pageBody()).toHaveAttribute('aria-busy', 'false'),
      );
      expect(costRows()).toEqual([
        PRICE,
        DEPOSIT,
        PAID_ROW,
        refundRow,
        NO_COUNTER,
      ]);
      expect(screen.getByRole('region', { name: CANCEL_TEXT.cancelled })).toBe(
        region,
      );
      expect(message).toHaveFocus();
      expect(within(region).getByText(RESULT_LINE)).toBeInTheDocument();
      expect(detailGets(api)).toHaveLength(2);
      expect(api.callsTo('POST', CANCEL_API_PATH)).toHaveLength(1);
    },
  );

  it.each([
    ['mất mạng', offline],
    [
      'HTML 502 (nginx)',
      () => new Response('<html>502</html>', { status: 502 }),
    ],
    ['404', () => notFoundResponse()],
    ['200 sai hình', () => jsonResponse({})],
  ] as const)(
    'UILH-07 tải lại lỗi (%s) ⇒ khối kết quả còn nguyên, trang vẫn "Đã hủy", không màn lỗi và không báo gì thêm',
    async (_name, response) => {
      let fail!: () => void;
      const held = new Promise<void>((resolve) => {
        fail = resolve;
      });
      const { api } = renderPaid();
      await openCancelBox();
      api.failNext('detail', () => held.then(response));
      const region = await confirmWhileReloadHeld();
      await waitFor(() => expect(detailGets(api)).toHaveLength(2));
      const message = resultMessage();
      expect(pageBody()).toHaveAttribute('aria-busy', 'true');

      await act(async () => fail());
      await waitFor(() =>
        expect(pageBody()).toHaveAttribute('aria-busy', 'false'),
      );

      expect(screen.getByRole('region', { name: CANCEL_TEXT.cancelled })).toBe(
        region,
      );
      expect(message).toHaveFocus();
      expect(within(summary()).getByText('Đã hủy')).toBeInTheDocument();
      expect(costRows()).toEqual([PRICE, DEPOSIT, PAID_ROW, NO_COUNTER]);
      expect(cancelButton()).toBeNull();
      expect(screen.queryByRole('alert')).toBeNull();
      expect(screen.queryByRole('button', { name: 'Thử lại' })).toBeNull();
      expect(screen.queryByText(DETAIL_TEXT.notFound)).toBeNull();
      expect(detailGets(api)).toHaveLength(2);
    },
  );

  it.each([
    [
      '409 vì đã huỷ ở nơi khác',
      async (api: FakeApi) => {
        api.failNext('cancel', () => conflictResponse({ trangThai: 'DaHuy' }));
        api.failNext('detail', offline);
        fireEvent.click(confirmButton());
      },
    ],
    [
      '"Tải lại chi tiết" sau lỗi chưa rõ',
      async (api: FakeApi) => {
        api.failNext('cancel', offline);
        fireEvent.click(confirmButton());
        const reload = await screen.findByRole('button', {
          name: CANCEL_TEXT.reload,
        });
        api.failNext('detail', offline);
        fireEvent.click(reload);
      },
    ],
  ] as const)(
    'UILH-08 ca đối chứng: lần tải lại KHÔNG phải sau huỷ thành công mà lỗi (%s) ⇒ như cũ, màn lỗi có "Thử lại"',
    async (_name, fail) => {
      const { api } = renderPaid();
      await openCancelBox();
      await fail(api);

      expect(
        await screen.findByRole('button', { name: 'Thử lại' }),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole('region', { name: DETAIL_TEXT.summary }),
      ).toBeNull();
      // MLB-18 [đề xuất]: đã hiện chi tiết rồi mà tải lại hỏng thì chỉ hộp nhỏ, không màn lỗi lớn
      expect(
        screen.queryByRole('heading', {
          level: 2,
          name: 'Không kết nối được tới hệ thống',
        }),
      ).toBeNull();
      expect(detailGets(api)).toHaveLength(2);
    },
  );
});

// Thẻ chi phí ở PHÍA TRÊN khối kết quả cao thêm một hàng khi lần GET lại về, đẩy khối ra khỏi khung nhìn (đo ở Chromium 02/12/2026: đáy khối vượt khung
// 23,3 px ở 390 px). Đại chốt: cuộn vừa đủ. happy-dom không bố cục nên ca chỉ ghim LỜI GỌI; vị trí thật đo ở trình duyệt.
describe('HH-02: khối kết quả không bị đẩy khỏi khung nhìn', () => {
  const spyScroll = () => vi.spyOn(Element.prototype, 'scrollIntoView');

  it.each([
    ['về được', () => jsonResponse(cancelledDetail('ThanhCong'))],
    ['bị lỗi', () => new Response('<html>502</html>', { status: 502 })],
  ] as const)(
    'UILH-12 lần GET lại %s ⇒ đúng MỘT lần cuộn `nearest` tới khối kết quả, và chỉ SAU khi GET về',
    async (_name, response) => {
      const scroll = spyScroll();
      const reload = holdResponse(response);
      const { api } = renderPaid();
      await openCancelBox();
      api.failNext('detail', reload.override);
      const region = await confirmWhileReloadHeld();
      await waitFor(() => expect(detailGets(api)).toHaveLength(2));
      expect(scroll).not.toHaveBeenCalled();

      await act(async () => reload.release());
      await waitFor(() =>
        expect(pageBody()).toHaveAttribute('aria-busy', 'false'),
      );

      expect(scroll).toHaveBeenCalledTimes(1);
      expect(scroll).toHaveBeenCalledWith({ block: 'nearest' });
      expect(scroll.mock.contexts[0]).toBe(region);
    },
  );

  it('UILH-13 ca âm: mở hộp, 503 rồi 409 kèm tải lại chi tiết ⇒ không cuộn lần nào', async () => {
    const scroll = spyScroll();
    const { api } = renderPaid();
    await openCancelBox();
    api.failNext('cancel', () =>
      jsonResponse({ maLoi: 'HE_THONG_DANG_BAN', thongBao: 'Lỗi giả' }, 503),
    );
    fireEvent.click(confirmButton());
    await screen.findByRole('alert');

    api.failNext('cancel', () => conflictResponse({ trangThai: 'DaHuy' }));
    api.detail = cancelledDetail('ThanhCong');
    fireEvent.click(confirmButton());
    await waitFor(() => {
      expect(screen.getByText('Lịch hẹn này đã được hủy.')).toBeInTheDocument();
      expect(detailGets(api)).toHaveLength(2);
      expect(pageBody()).toHaveAttribute('aria-busy', 'false');
    });

    expect(scroll).not.toHaveBeenCalled();
  });
});

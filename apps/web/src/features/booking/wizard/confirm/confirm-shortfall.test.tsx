import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { setApiAuthHooks } from '../../../../shared/api/auth-hooks';
import { resetAuthForTest } from '../../../auth/auth-session';
import { setAuthState } from '../../../auth/auth-store';
import {
  DEFAULT_DRAFT,
  renderConfirmPanel,
} from '../../testing/confirm-step-harness';
import {
  WALLET_ENOUGH,
  WALLET_SHORT,
  makeCheckResult,
} from '../../testing/fake-booking-api';
import { findPageError } from '../../../../test/page-error';
import { UnexpectedResponseError } from '../../../../shared/api/errors';
import { WALLET_REASON_TEXT } from '../../../payment';

// PR giao diện ví và thanh toán (Đại chốt 01 và 02/12/2026), phần Bước 5: B5-02 (thiếu tiền chỉ cảnh báo, số thiếu do MÁY CHỦ trả) và B5-07 (dòng "Người thân · <quan hệ>").
// UITT-08…UITT-09 và UITT-14 là [đề xuất]. Phần đọc và kiểm bất biến của `tomTat` ở `booking-confirmation.test.ts` (UITT-07).
const costRegion = () => screen.getByRole('region', { name: 'Chi phí' });
const detailsRegion = () =>
  screen.getByRole('region', { name: 'Chi tiết lịch hẹn' });
const confirmButton = () =>
  screen.getByRole('button', { name: /^(Xác nhận|Đang xử lý)/ });
// Giá trị trong hàng "Số dư ví hiện tại" (thẻ chi phí)
const balanceValue = () =>
  within(
    within(costRegion()).getByText('Số dư ví hiện tại').closest('div')!,
  ).getByText(/đ$/);

async function ready(
  tomTat?: Record<string, unknown>,
  choice?: { groupId: string; serviceId: string },
) {
  const view = renderConfirmPanel({
    choice,
    before: (fake) => {
      if (tomTat !== undefined) fake.check = makeCheckResult(tomTat);
    },
  });
  await screen.findByRole('region', { name: 'Chi tiết lịch hẹn' });
  return view;
}

beforeEach(() => window.sessionStorage.clear());
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  setApiAuthHooks(null);
  window.sessionStorage.clear();
});

describe('B5-02 thiếu tiền ở Bước 5 chỉ cảnh báo (UITT-08)', () => {
  it('UITT-08 thiếu: số dư màu đỏ, hộp "Ví còn thiếu" nêu ĐÚNG số máy chủ trả (cố ý khác 100.000 − 20.000), có chữ của Figma phần đúng và KHÔNG có câu sai', async () => {
    await ready({ ...WALLET_SHORT, soTienThieu: '70000.00' });

    expect(balanceValue()).toHaveTextContent('20.000đ');
    expect(balanceValue()).toHaveClass('text-danger');
    expect(balanceValue()).not.toHaveClass('text-success');

    const notice = within(costRegion()).getByRole('status');
    expect(notice).toHaveTextContent('Ví còn thiếu 70.000đ');
    expect(notice).toHaveTextContent(WALLET_REASON_TEXT);
    // Số tự trừ ở client sẽ là 80.000đ: không được xuất hiện
    expect(costRegion()).not.toHaveTextContent('80.000đ');
    // Câu thứ hai của Figma sai với ứng dụng (lịch được tạo và giữ chỗ ngay): Đại chốt cắt (02/12/2026)
    expect(document.body).not.toHaveTextContent('chưa được giữ');
    expect(document.body).not.toHaveTextContent('đưa về đúng lịch hẹn');
  });

  // ĐẢO quyết định 02/12/2026 (Đại chọn "cách Figma, chỉnh cho app thật" 13/12/2026): trước đây ca này khẳng định liên kết mở TAB MỚI (target="_blank", noopener noreferrer, chữ "(mở trong tab mới)")
  it('UITT-08 liên kết "Nạp tiền vào ví" mở CÙNG TAB tới trang ví: không `target`, không `rel`, không chữ "(mở trong tab mới)"', async () => {
    await ready(WALLET_SHORT);
    const link = within(within(costRegion()).getByRole('status')).getByRole(
      'link',
      { name: 'Nạp tiền vào ví' },
    );
    expect(link).toHaveAttribute('href', '/benh-nhan/vi-cua-toi');
    expect(link).not.toHaveAttribute('target');
    expect(link).not.toHaveAttribute('rel');
    expect(link).not.toHaveTextContent('tab mới');
    expect(costRegion()).not.toHaveTextContent('tab mới');
  });

  it('UITT-08 chữ của hộp (13/12/2026, bỏ câu giữ chỗ 14/12/2026): có câu hướng dẫn quay lại đúng khung giờ, KHÔNG còn câu giữ chỗ riêng trong hộp (câu ⓘ dưới hộp vẫn còn), vẫn KHÔNG có hai câu bị cấm', async () => {
    await ready({ ...WALLET_SHORT, soTienThieu: '70000.00' });
    const notice = within(costRegion()).getByRole('status');
    expect(notice).toHaveTextContent('Ví còn thiếu 70.000đ');
    // 18/12/2026 (G2 nhẹ, góp ý khảo sát): câu đầu nói vì sao phải có ví; câu sau mời quay lại đúng khung giờ
    expect(notice).toHaveTextContent(
      'Cọc được trả từ số dư ví, và tiền hoàn cọc cũng được cộng vào ví. Nạp thêm tiền rồi quay lại đúng khung giờ này để tiếp tục.',
    );
    expect(notice).not.toHaveTextContent(
      'Nạp thêm tiền vào ví để thanh toán cọc',
    );
    expect(notice).not.toHaveTextContent('Nạp xong, bạn quay lại');
    // Đại bỏ câu nhỏ xám "Khung giờ chỉ được giữ chỗ sau khi bạn bấm …" vì trùng ý với câu ⓘ ngay dưới hộp: trả câu lại thì ca này đỏ
    expect(notice).not.toHaveTextContent('chỉ được giữ chỗ sau khi');
    expect(notice).not.toHaveTextContent('giữ chỗ');
    expect(notice.querySelectorAll('p')).toHaveLength(2);
    // Câu ⓘ có sẵn nằm NGOÀI hộp (cost-card) và còn nguyên: nói đủ chuyện giữ chỗ, không ghi số phút
    expect(costRegion()).toHaveTextContent(
      'Khi bấm xác nhận, khung giờ được giữ chỗ trong thời gian có hạn',
    );
    expect(notice).not.toContainElement(
      within(costRegion()).getByText(
        /Khi bấm xác nhận, khung giờ được giữ chỗ/,
      ),
    );
    // Tên nút trong câu hướng dẫn của app là tên nút thật của Bước 5
    expect(confirmButton()).toHaveTextContent('Xác nhận và thanh toán cọc');
    expect(notice.textContent).not.toMatch(/\d+\s*phút/);
    expect(document.body).not.toHaveTextContent('chưa được giữ');
    expect(document.body).not.toHaveTextContent('đưa về đúng lịch hẹn');
  });

  it('UITT-08 nút "Nạp tiền vào ví" rộng hết hộp ở MỌI cỡ màn hình (không `sm:w-auto`), chữ giữa, cao tối thiểu 48 px, không dính trái', async () => {
    await ready(WALLET_SHORT);
    const link = within(within(costRegion()).getByRole('status')).getByRole(
      'link',
      { name: 'Nạp tiền vào ví' },
    );
    expect(link).toHaveClass(
      'w-full',
      'min-h-[48px]',
      'justify-center',
      'items-center',
    );
    expect(link).not.toHaveClass('sm:w-auto');
    expect(link).not.toHaveClass('min-h-11');
  });

  it('GY-05 kiểu hộp Bước 5 (mẫu 17/12/2026): nền trắng viền xám, biểu tượng "!", nút nạp ví kiểu VIỀN để không tranh với nút xác nhận', async () => {
    await ready(WALLET_SHORT);
    const notice = within(costRegion()).getByRole('status');
    expect(notice).toHaveClass('bg-white', 'border-gray-200');
    expect(notice).not.toHaveClass('bg-danger-soft');
    expect(within(notice).getByText('!')).toHaveAttribute(
      'aria-hidden',
      'true',
    );
    const link = within(notice).getByRole('link', { name: 'Nạp tiền vào ví' });
    expect(link).toHaveClass(
      'border-brand-strong',
      'bg-white',
      'text-brand-strong',
    );
    expect(link).not.toHaveClass('bg-brand-strong');
    expect(confirmButton()).toHaveClass('bg-brand-strong', 'text-white');
  });

  it('UITT-08 chỉ cảnh báo: nút vẫn bấm được và vẫn tạo lịch đúng MỘT lần (khác Figma: không chặn)', async () => {
    const { api, onCreated } = await ready(WALLET_SHORT);
    await waitFor(() => expect(confirmButton()).toBeEnabled());
    expect(confirmButton()).toHaveTextContent('Xác nhận và thanh toán cọc');
    fireEvent.click(confirmButton());
    await waitFor(() => expect(onCreated).toHaveBeenCalledTimes(1));
    expect(api.createBodies).toHaveLength(1);
  });

  it.each([
    ['đủ tiền', WALLET_ENOUGH],
    [
      'đúng bằng cọc (biên: bằng là đủ)',
      { soDuVi: '100000.00', duSoDu: true, soTienThieu: null },
    ],
  ])(
    'UITT-09 %s: số dư màu xanh, KHÔNG có hộp cảnh báo',
    async (_name, wallet) => {
      await ready(wallet);
      expect(balanceValue()).toHaveClass('text-success');
      expect(balanceValue()).not.toHaveClass('text-danger');
      expect(within(costRegion()).queryByRole('status')).toBeNull();
      expect(document.body).not.toHaveTextContent('Ví còn thiếu');
    },
  );

  it('UITT-09 chưa biết số dư (`null`): KHÔNG có dòng số dư, KHÔNG đỏ, KHÔNG hộp cảnh báo (null không phải "thiếu tiền")', async () => {
    await ready();
    const cost = costRegion();
    expect(within(cost).queryByText('Số dư ví hiện tại')).toBeNull();
    expect(within(cost).queryByRole('status')).toBeNull();
    expect(cost.querySelector('.text-danger')).toBeNull();
  });

  it('UITT-09 dữ liệu mâu thuẫn (thiếu tiền mà không có số thiếu) ⇒ coi là phản hồi hỏng: không vẽ hộp, không vẽ màu, nút TẮT', async () => {
    renderConfirmPanel({
      before: (fake) => {
        fake.check = makeCheckResult({
          soDuVi: '20000.00',
          duSoDu: false,
          soTienThieu: null,
        });
      },
    });
    await findPageError(new UnexpectedResponseError(200));
    expect(screen.queryByRole('region', { name: 'Chi phí' })).toBeNull();
    expect(screen.queryByText(/Ví còn thiếu/)).toBeNull();
    expect(confirmButton()).toBeDisabled();
  });
});

describe('B5-07 dòng phụ của hàng "Người khám" (UITT-14)', () => {
  it.each([
    ['Cha', 'Người thân · Cha'],
    ['Me', 'Người thân · Mẹ'],
    ['Vo', 'Người thân · Vợ'],
    ['Chong', 'Người thân · Chồng'],
    ['Con', 'Người thân · Con'],
    ['AnhChiEm', 'Người thân · Anh/Chị/Em'],
    ['OngBa', 'Người thân · Ông/Bà'],
    ['Khac', 'Người thân · Khác'],
  ])('UITT-14 mã quan hệ %s ⇒ "%s"', async (code, expected) => {
    await ready({
      nguoiKham: {
        hoTen: 'Nguyễn Thị Bích',
        laBanThan: false,
        moiQuanHe: code,
      },
    });
    expect(within(detailsRegion()).getByText(expected)).toBeInTheDocument();
  });

  it('UITT-14 mã quan hệ lạ ⇒ chỉ "Người thân" (không lộ mã thô, không "Người thân · Người thân")', async () => {
    await ready({
      nguoiKham: {
        hoTen: 'Nguyễn Thị Bích',
        laBanThan: false,
        moiQuanHe: 'MaLa',
      },
    });
    expect(within(detailsRegion()).getByText('Người thân')).toBeInTheDocument();
    expect(detailsRegion()).not.toHaveTextContent('MaLa');
    expect(detailsRegion()).not.toHaveTextContent('Người thân · Người thân');
  });

  it('UITT-14 bản thân ⇒ "Bản thân", không có chữ "Người thân"', async () => {
    await ready();
    expect(within(detailsRegion()).getByText('Bản thân')).toBeInTheDocument();
    expect(detailsRegion()).not.toHaveTextContent('Người thân');
  });
});

// Đường quay lại đặt lịch (13/12/2026): bấm "Nạp tiền vào ví" thì GHI NHỚ nơi quay lại (`payment/return/booking-return.ts`) rồi mới sang trang ví. Mã ca QLN-1x là [đề xuất].
// XNS-08 (không kho trình duyệt suốt Bước 5, ở `confirm-create.test.tsx`) vẫn đạt nguyên văn vì chỉ bấm nút này mới ghi.
describe('nút "Nạp tiền vào ví" nhớ nơi quay lại (QLN-1x)', () => {
  const HO_TEN = 'Nguyễn Thị Bệnh Nhân Mẫu';
  const REASON = 'đau ngực dữ dội, khó thở về đêm';
  // Tài khoản đang đăng nhập: `taiKhoanId` (id GIẢ) của nó là nhãn chủ sở hữu trong kho (14/12/2026; hộp chỉ nhớ khi biết mã này, họ tên không vào kho)
  const TK = '101';
  beforeEach(() => {
    resetAuthForTest();
    setAuthState({
      status: 'authenticated',
      user: {
        vaiTro: 'BenhNhan',
        hoTen: HO_TEN,
        taiKhoanId: TK,
        daXacMinhEmail: true,
      },
    });
  });
  afterEach(() => resetAuthForTest());
  const topupLink = () =>
    within(within(costRegion()).getByRole('status')).getByRole('link', {
      name: 'Nạp tiền vào ví',
    });
  const remembered = () =>
    JSON.parse(
      window.sessionStorage.getItem('clinix.quayLaiDatLich') ?? 'null',
    );

  it('QLN-10 chưa bấm thì kho trình duyệt RỖNG (suốt lúc mở Bước 5, lúc thiếu tiền); bấm xong mới có đúng MỘT khoá', async () => {
    const { router } = await ready(WALLET_SHORT);
    expect(window.sessionStorage.length).toBe(0);
    expect(window.localStorage.length).toBe(0);
    fireEvent.click(topupLink());
    expect(window.sessionStorage.length).toBe(1);
    expect(window.localStorage.length).toBe(0);
    await waitFor(() =>
      expect(router.state.location.pathname).toBe('/benh-nhan/vi-cua-toi'),
    );
  });

  it('QLN-11 ★ URL Bước 5 có nhóm và dịch vụ ⇒ kho có ĐÚNG bảy trường: khung giờ, nhóm, dịch vụ, hồ sơ, lý do khám, mã tài khoản (taiKhoanId), mốc giờ', async () => {
    renderConfirmPanel({
      draft: { ...DEFAULT_DRAFT, hoSoNguoiThanId: '77', lyDoKham: REASON },
      choice: { groupId: '3', serviceId: '17' },
      before: (fake) => {
        fake.check = makeCheckResult(WALLET_SHORT);
      },
    });
    await screen.findByRole('region', { name: 'Chi tiết lịch hẹn' });
    const before = Date.now();
    fireEvent.click(topupLink());
    const saved = remembered();
    expect(Object.keys(saved).sort()).toEqual([
      'dichVuId',
      'hoSoNguoiThanId',
      'khungGioId',
      'luuLuc',
      'lyDoKham',
      'nhomId',
      'taiKhoanId',
    ]);
    expect(saved).toMatchObject({
      khungGioId: '5',
      nhomId: '3',
      dichVuId: '17',
      hoSoNguoiThanId: '77',
      lyDoKham: REASON,
    });
    expect(saved.taiKhoanId).toBe(TK);
    expect(saved.luuLuc).toBeGreaterThanOrEqual(before);
    expect(saved.luuLuc).toBeLessThanOrEqual(Date.now());
  });

  it('QLN-11 URL Bước 5 chỉ có khung giờ (lối vào không qua Bước 3), bản thân và không nhập lý do ⇒ nhomId, dichVuId, hoSoNguoiThanId, lyDoKham đều null', async () => {
    await ready(WALLET_SHORT);
    fireEvent.click(topupLink());
    expect(remembered()).toMatchObject({
      khungGioId: '5',
      nhomId: null,
      dichVuId: null,
      hoSoNguoiThanId: null,
      lyDoKham: null,
    });
  });

  it('QLN-12 ★ kho giữ lý do khám và id hồ sơ (để khôi phục ở Bước 5) nhưng KHÔNG chứa họ tên (cả tên tài khoản lẫn tên người khám), số dư, số tiền, mã lịch hay địa chỉ đầy đủ; nhãn tài khoản là chính `taiKhoanId`, không phải tên', async () => {
    const view = renderConfirmPanel({
      draft: { ...DEFAULT_DRAFT, hoSoNguoiThanId: '77', lyDoKham: REASON },
      choice: { groupId: '3', serviceId: '17' },
      before: (fake) => {
        fake.check = makeCheckResult({
          ...WALLET_SHORT,
          nguoiKham: {
            hoTen: 'Nguyễn Thị Bích',
            laBanThan: false,
            moiQuanHe: 'Me',
          },
        });
      },
    });
    await screen.findByRole('region', { name: 'Chi tiết lịch hẹn' });
    // Lý do và tên có trên màn hình (chứng tỏ đã nạp vào bộ nhớ trang)
    expect(detailsRegion()).toHaveTextContent(REASON);
    expect(detailsRegion()).toHaveTextContent('Nguyễn Thị Bích');
    fireEvent.click(topupLink());
    const raw = window.sessionStorage.getItem('clinix.quayLaiDatLich') ?? '';
    // Thứ được phép nằm trong kho: đúng lý do khám và id hồ sơ vừa nhập
    expect(raw).toContain(REASON);
    expect(raw).toContain('"77"');
    // Nhãn chủ sở hữu là đúng `taiKhoanId` của người đang đăng nhập
    expect(JSON.parse(raw).taiKhoanId).toBe(TK);
    for (const secret of [
      'Nguyễn',
      'Bích',
      'Bệnh Nhân',
      'Mẫu',
      HO_TEN,
      '20.000',
      '100.000',
      'CLX',
      'http',
      '/dat-lich',
      '/benh-nhan',
    ]) {
      expect(raw).not.toContain(secret);
    }
    expect(window.localStorage.length).toBe(0);
    view.unmount();
  });

  it('QLN-12 chưa biết taiKhoanId của tài khoản đang đăng nhập ⇒ nút vẫn sang trang ví nhưng KHÔNG ghi gì vào kho (không có nhãn thì không nhớ)', async () => {
    resetAuthForTest();
    const { router } = await ready(WALLET_SHORT);
    fireEvent.click(topupLink());
    await waitFor(() =>
      expect(router.state.location.pathname).toBe('/benh-nhan/vi-cua-toi'),
    );
    expect(window.sessionStorage.length).toBe(0);
  });

  it('QLN-12 API cũ chưa trả taiKhoanId (người dùng đã tải xong nhưng thiếu mã) ⇒ nút vẫn sang trang ví, KHÔNG ghi gì vào kho, không ném lỗi', async () => {
    setAuthState({
      status: 'authenticated',
      user: {
        vaiTro: 'BenhNhan',
        hoTen: HO_TEN,
        taiKhoanId: undefined as unknown as string,
        daXacMinhEmail: true,
      },
    });
    const { router } = await ready(WALLET_SHORT);
    fireEvent.click(topupLink());
    await waitFor(() =>
      expect(router.state.location.pathname).toBe('/benh-nhan/vi-cua-toi'),
    );
    expect(window.sessionStorage.length).toBe(0);
  });

  it('QLN-13 bấm xong đi tới trang ví CÙNG TAB (điều hướng trong ứng dụng) và KHÔNG tạo lịch hẹn nào (nút xác nhận chưa bấm)', async () => {
    const { api, router } = await ready(WALLET_SHORT);
    fireEvent.click(topupLink());
    await waitFor(() =>
      expect(router.state.location.pathname).toBe('/benh-nhan/vi-cua-toi'),
    );
    expect(api.createBodies).toHaveLength(0);
  });

  it('QLN-14 đủ tiền ⇒ không có hộp, không có nút nạp, kho vẫn rỗng', async () => {
    await ready(WALLET_ENOUGH);
    expect(screen.queryByRole('link', { name: 'Nạp tiền vào ví' })).toBeNull();
    expect(window.sessionStorage.length).toBe(0);
  });
});

// Góp ý khảo sát 18/12/2026 (G2 nhẹ): liên kết "Nạp tiền vào ví" mang số còn thiếu của MÁY CHỦ sang trang ví qua `location.state` (trang ví điền sẵn ô, `wallet-page.test.tsx` TPF-30). Mã ca TPF-nn là [đề xuất].
describe('liên kết "Nạp tiền vào ví" mang số còn thiếu sang trang ví (TPF-50)', () => {
  const link = () =>
    within(within(costRegion()).getByRole('status')).getByRole('link', {
      name: 'Nạp tiền vào ví',
    });

  it('TPF-50 bấm ⇒ tới trang ví với `state` đúng MỘT khoá `soTienThieu` giữ nguyên chuỗi của máy chủ; URL không có query', async () => {
    const { router } = await ready({
      ...WALLET_SHORT,
      soTienThieu: '70000.00',
    });
    fireEvent.click(link());
    await waitFor(() =>
      expect(router.state.location.pathname).toBe('/benh-nhan/vi-cua-toi'),
    );
    expect(router.state.location.state).toStrictEqual({
      soTienThieu: '70000.00',
    });
    expect(router.state.location.search).toBe('');
    expect(router.state.location.hash).toBe('');
  });

  it('TPF-50 số mang đi là số MÁY CHỦ trả (cố ý khác 100.000 − 20.000), không tự tính ở client', async () => {
    const { router } = await ready({
      ...WALLET_SHORT,
      soTienThieu: '73500.00',
    });
    fireEvent.click(link());
    await waitFor(() =>
      expect(router.state.location.pathname).toBe('/benh-nhan/vi-cua-toi'),
    );
    expect(router.state.location.state).toStrictEqual({
      soTienThieu: '73500.00',
    });
  });

  it('TPF-50 câu "vì sao phải có ví" của hộp là hằng dùng chung `WALLET_REASON_TEXT` (một nơi định nghĩa, trang thanh toán cọc dùng cùng câu)', async () => {
    await ready(WALLET_SHORT);
    const notice = within(costRegion()).getByRole('status');
    expect(notice.textContent).toContain(WALLET_REASON_TEXT);
    // hộp vẫn đúng hai đoạn: tiêu đề và câu hướng dẫn
    expect(notice.querySelectorAll('p')).toHaveLength(2);
  });
});

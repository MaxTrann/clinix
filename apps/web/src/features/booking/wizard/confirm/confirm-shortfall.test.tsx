import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { setApiAuthHooks } from '../../../../shared/api/auth-hooks';
import { GENERIC_ERROR_MESSAGE } from '../../../../shared/api/error-message';
import { renderConfirmPanel } from '../../testing/confirm-step-harness';
import {
  WALLET_ENOUGH,
  WALLET_SHORT,
  makeCheckResult,
} from '../../testing/fake-booking-api';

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

async function ready(tomTat?: Record<string, unknown>) {
  const view = renderConfirmPanel({
    before: (fake) => {
      if (tomTat !== undefined) fake.check = makeCheckResult(tomTat);
    },
  });
  await screen.findByRole('region', { name: 'Chi tiết lịch hẹn' });
  return view;
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  setApiAuthHooks(null);
});

describe('B5-02 thiếu tiền ở Bước 5 chỉ cảnh báo (UITT-08)', () => {
  it('UITT-08 thiếu: số dư màu đỏ, hộp "Ví còn thiếu" nêu ĐÚNG số máy chủ trả (cố ý khác 100.000 − 20.000), có chữ của Figma phần đúng và KHÔNG có câu sai', async () => {
    await ready({ ...WALLET_SHORT, soTienThieu: '70000.00' });

    expect(balanceValue()).toHaveTextContent('20.000đ');
    expect(balanceValue()).toHaveClass('text-danger');
    expect(balanceValue()).not.toHaveClass('text-success');

    const notice = within(costRegion()).getByRole('status');
    expect(notice).toHaveTextContent('Ví còn thiếu 70.000đ');
    expect(notice).toHaveTextContent('Nạp thêm tiền vào ví để thanh toán cọc.');
    // Số tự trừ ở client sẽ là 80.000đ: không được xuất hiện
    expect(costRegion()).not.toHaveTextContent('80.000đ');
    // Câu thứ hai của Figma sai với ứng dụng (lịch được tạo và giữ chỗ ngay): Đại chốt cắt (02/12/2026)
    expect(document.body).not.toHaveTextContent('chưa được giữ');
    expect(document.body).not.toHaveTextContent('đưa về đúng lịch hẹn');
  });

  it('UITT-08 liên kết "Nạp tiền vào ví" mở TAB MỚI tới trang ví, an toàn (noopener noreferrer) và báo cho trình đọc màn hình', async () => {
    await ready(WALLET_SHORT);
    const link = within(within(costRegion()).getByRole('status')).getByRole(
      'link',
      { name: 'Nạp tiền vào ví (mở trong tab mới)' },
    );
    expect(link).toHaveAttribute('href', '/benh-nhan/vi-cua-toi');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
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
    expect(await screen.findByText(GENERIC_ERROR_MESSAGE)).toBeInTheDocument();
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

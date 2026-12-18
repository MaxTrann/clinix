import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  MA_LICH_HEN,
  apiError,
  cleanUpFakeDepositApi,
  installFakeDepositApi,
  paidBody,
  previewBody,
} from '../testing/fake-deposit-api';
import { PATIENT_WALLET_PATH } from '../../../shared/routes/wallet-paths';
import { DepositPaymentPanel } from './deposit-payment-panel';
import { WALLET_REASON_TEXT } from './deposit-text';

// payment F3: thành phần thanh toán cọc bằng ví với API giả (WTT-01 đến WTT-05, WTT-07). Hình theo Figma `452:2`. Dữ liệu giả.

afterEach(cleanUpFakeDepositApi);

function renderPanel() {
  const onPaid = vi.fn();
  render(
    <MemoryRouter>
      <DepositPaymentPanel maLichHen={MA_LICH_HEN} onPaid={onPaid} />
    </MemoryRouter>,
  );
  return { onPaid };
}

const payButton = () =>
  screen.findByRole('button', { name: 'Thanh toán 100.000đ từ ví' });
const posts = (api: ReturnType<typeof installFakeDepositApi>) =>
  api.calls.filter((call) => call.method === 'POST');
const topupLink = () => screen.findByRole('link', { name: 'Nạp tiền vào ví' });

describe('DepositPaymentPanel (payment F3)', () => {
  it('WTT-01 ★ hiện đúng số máy chủ trả, KHÔNG tự trừ ở client (số dư sau cố ý khác 350.000 − 100.000)', async () => {
    const api = installFakeDepositApi();
    // Đột biến: nếu client tự tính sẽ ra 250.000đ, không phải 249.500đ
    api.handlers.preview = () => ({
      body: previewBody({ soDuSauThanhToan: '249500.00' }),
    });
    renderPanel();
    expect(await payButton()).toBeEnabled();
    expect(screen.getByText('Số tiền cần thanh toán')).toBeVisible();
    expect(screen.getByText('100.000đ')).toBeVisible();
    expect(screen.getByText('350.000đ')).toBeVisible();
    expect(screen.getByText('249.500đ')).toBeVisible();
    expect(screen.queryByText('250.000đ')).toBeNull();
    expect(api.calls).toEqual([
      {
        method: 'GET',
        path: `/patient/appointments/${MA_LICH_HEN}/payment-preview`,
        body: undefined,
      },
    ]);
  });

  it('WTT-02 duSoDu = false ⇒ dòng "Còn thiếu" và liên kết tới ví thay nút thanh toán, không có dòng "sau thanh toán"', async () => {
    const api = installFakeDepositApi();
    api.handlers.preview = () => ({
      body: previewBody({
        soDuKhaDung: '40000.00',
        soDuSauThanhToan: null,
        duSoDu: false,
        soTienThieu: '60000.00',
      }),
    });
    renderPanel();
    expect(await topupLink()).toHaveAttribute('href', '/benh-nhan/vi-cua-toi');
    // Mẫu 17/12/2026: không còn nút thanh toán bị mờ
    expect(screen.queryByRole('button')).toBeNull();
    // UITT-10 TT-06: nêu số thiếu của máy chủ, cả ở thẻ lẫn cho trình đọc màn hình
    expect(screen.getByText('Còn thiếu').nextElementSibling).toHaveTextContent(
      '60.000đ',
    );
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Số dư ví không đủ (thiếu 60.000đ)',
    );
    expect(screen.queryByText('Số dư sau thanh toán')).toBeNull();
    expect(posts(api)).toEqual([]);
  });

  // Đổi theo mẫu Đại duyệt 17/12/2026: màu đỏ chuyển từ số dư sang số còn thiếu; số dư vẫn KHÔNG được xanh
  it('UITT-10 TT-05 máy chủ báo thiếu (`duSoDu` false) ⇒ số còn thiếu màu ĐỎ, số dư không xanh', async () => {
    const api = installFakeDepositApi();
    api.handlers.preview = () => ({
      body: previewBody({
        soDuKhaDung: '40000.00',
        soDuSauThanhToan: null,
        duSoDu: false,
        soTienThieu: '60000.00',
      }),
    });
    renderPanel();
    await topupLink();
    expect(screen.getByText('60.000đ')).toHaveClass('text-danger');
    expect(screen.getByText('40.000đ')).not.toHaveClass('text-danger');
    expect(screen.getByText('40.000đ')).not.toHaveClass('text-success');
  });

  it('UITT-10 TT-05 đủ tiền ⇒ số dư màu xanh; số dư sau thanh toán không đỏ', async () => {
    installFakeDepositApi();
    renderPanel();
    await payButton();
    expect(screen.getByText('350.000đ')).toHaveClass('text-success');
    expect(screen.getByText('350.000đ')).not.toHaveClass('text-danger');
    expect(screen.getByText('250.000đ')).not.toHaveClass('text-danger');
  });

  it('UITT-10 TT-06 đủ tiền ⇒ KHÔNG có hộp "Số dư ví không đủ"', async () => {
    installFakeDepositApi();
    renderPanel();
    await payButton();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText('Còn thiếu')).toBeNull();
    expect(screen.queryByRole('link')).toBeNull();
    expect(document.body).not.toHaveTextContent('không đủ');
  });

  it('UITT-10 TT-06 số thiếu hiện đúng số của máy chủ (cố ý khác phép trừ 100.000 − 40.000 = 60.000), có phần thập phân', async () => {
    const api = installFakeDepositApi();
    api.handlers.preview = () => ({
      body: previewBody({
        soDuKhaDung: '40000.00',
        soDuSauThanhToan: null,
        duSoDu: false,
        soTienThieu: '59999.99',
      }),
    });
    renderPanel();
    await topupLink();
    expect(screen.getByText('59.999,99đ')).toBeVisible();
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Số dư ví không đủ (thiếu 59.999,99đ)',
    );
    expect(document.body).not.toHaveTextContent('60.000đ');
  });

  it('UITT-10 phản hồi mâu thuẫn (thiếu tiền mà không có số thiếu) ⇒ câu lỗi chung, KHÔNG nút thanh toán', async () => {
    const api = installFakeDepositApi();
    api.handlers.preview = () => ({
      body: previewBody({
        duSoDu: false,
        soDuSauThanhToan: null,
        soTienThieu: null,
      }),
    });
    renderPanel();
    expect(
      await screen.findByRole('button', { name: 'Thử lại' }),
    ).toBeVisible();
    expect(screen.queryByRole('button', { name: /^Thanh toán/ })).toBeNull();
  });

  // GY-05 (17/12/2026, chỉnh theo mẫu Đại duyệt cùng ngày): ví thiếu thì MỘT thẻ và MỘT nút chính; không hộp đỏ, không nút thanh toán bị mờ
  const PRIMARY = ['bg-brand-strong', 'text-white', 'w-full', 'h-[45px]'];

  it('GY-05 xem trước báo thiếu ⇒ không hộp đỏ; "Nạp tiền vào ví" cùng chỗ, cùng kiểu với nút thanh toán', async () => {
    const api = installFakeDepositApi();
    api.handlers.preview = () => ({
      body: previewBody({
        soDuKhaDung: '40000.00',
        soDuSauThanhToan: null,
        duSoDu: false,
        soTienThieu: '60000.00',
      }),
    });
    renderPanel();
    expect(await topupLink()).toHaveClass(...PRIMARY);
    // Câu đầy đủ chỉ dành cho trình đọc màn hình
    expect(screen.getByRole('alert')).toHaveClass('sr-only');
    expect(document.querySelector('.bg-danger-soft')).toBeNull();
  });

  it('GY-05 máy chủ báo thiếu lúc bấm trả ⇒ câu theo mã ở hộp nền trắng, nút đổi thành "Nạp tiền vào ví"; lỗi chặn khác giữ hộp đỏ và nút bị vô hiệu', async () => {
    const api = installFakeDepositApi();
    // Lần xem trước đầu còn đủ tiền; đọc lại sau lỗi thì máy chủ báo thiếu
    let previews = 0;
    api.handlers.preview = () => ({
      body: previewBody(
        ++previews === 1
          ? {}
          : {
              soDuKhaDung: '30000.00',
              soDuSauThanhToan: null,
              duSoDu: false,
              soTienThieu: '70000.00',
            },
      ),
    });
    api.handlers.pay = () => apiError(409, 'SO_DU_KHONG_DU');
    renderPanel();
    fireEvent.click(await payButton());
    expect(await topupLink()).toHaveClass(...PRIMARY);
    // Thẻ nêu số MỚI của máy chủ, không còn số dư cũ và dòng "sau thanh toán"
    expect(screen.getByText('Còn thiếu').nextElementSibling).toHaveTextContent(
      '70.000đ',
    );
    expect(screen.getByText('30.000đ')).toBeVisible();
    expect(screen.queryByText('350.000đ')).toBeNull();
    expect(screen.queryByText('Số dư sau thanh toán')).toBeNull();
    const short = screen.getByRole('alert');
    expect(short).toHaveTextContent('Số dư ví không đủ. Hãy nạp thêm tiền.');
    expect(short).toHaveClass('bg-white', 'border-gray-200');
    expect(short).not.toHaveClass('bg-danger-soft');
    expect(screen.queryByRole('button')).toBeNull();
    expect(previews).toBe(2);
    expect(posts(api)).toHaveLength(1);
    cleanup();

    api.handlers.preview = () => ({ body: previewBody() });
    api.handlers.pay = () => apiError(409, 'HET_HAN_GIU_CHO');
    renderPanel();
    const button = await payButton();
    fireEvent.click(button);
    expect(await screen.findByRole('alert')).toHaveClass('bg-danger-soft');
    expect(button).toBeDisabled();
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('WTT-03 ★ bấm thanh toán: nút vô hiệu khi gửi, BẤM ĐÚP chỉ một lời gọi, thân rỗng', async () => {
    const api = installFakeDepositApi();
    let release: (value: { body: unknown; status?: number }) => void = () => {};
    api.handlers.pay = () => ({
      hold: new Promise((resolve) => (release = resolve)),
    });
    const { onPaid } = renderPanel();
    // Giữ ĐÚNG phần tử nút: sau lần bấm đầu tên nút đổi thành "Đang thanh toán..."
    const button = await payButton();
    fireEvent.click(button);
    fireEvent.click(button);
    expect(
      await screen.findByRole('button', { name: 'Đang thanh toán...' }),
    ).toBeDisabled();
    expect(posts(api)).toEqual([
      {
        method: 'POST',
        path: `/patient/appointments/${MA_LICH_HEN}/payment`,
        body: {},
      },
    ]);
    release({ body: paidBody() });
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Thanh toán thành công. Lịch hẹn đã được xác nhận.',
    );
    expect(screen.queryByRole('button')).toBeNull();
    // Số dư hiện tại lấy từ kết quả của máy chủ
    expect(screen.getByText('250.000đ')).toBeVisible();
    expect(screen.queryByText('Số dư sau thanh toán')).toBeNull();
    expect(posts(api)).toHaveLength(1);
    expect(onPaid).toHaveBeenCalledTimes(1);
  });

  it('WTT-03 daXuLyTruocDo = true ⇒ vẫn hiện đã thanh toán, báo ví không bị trừ thêm, gọi onPaid', async () => {
    const api = installFakeDepositApi();
    api.handlers.pay = () => ({ body: paidBody({ daXuLyTruocDo: true }) });
    const { onPaid } = renderPanel();
    fireEvent.click(await payButton());
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Lịch hẹn này đã được thanh toán trước đó. Ví không bị trừ thêm.',
    );
    expect(onPaid).toHaveBeenCalledWith(
      expect.objectContaining({ daXuLyTruocDo: true }),
    );
  });

  it.each([
    [
      'HET_HAN_GIU_CHO',
      'Lịch hẹn đã hết thời gian giữ chỗ và đã bị hủy. Ví của bạn chưa bị trừ tiền.',
      false,
    ],
    [
      'LICH_HEN_KHONG_CHO_THANH_TOAN',
      'Lịch hẹn này không còn ở trạng thái chờ thanh toán.',
      false,
    ],
    ['SO_DU_KHONG_DU', 'Số dư ví không đủ. Hãy nạp thêm tiền.', true],
    ['LICH_HEN_KHONG_CAN_COC', 'Lịch hẹn này không yêu cầu đặt cọc.', false],
  ])(
    'WTT-04 thanh toán trả 409 %s ⇒ đúng câu theo mã, không bấm trả tiếp được, không gọi onPaid',
    async (maLoi, message, topup) => {
      const api = installFakeDepositApi();
      api.handlers.pay = () => apiError(409, maLoi);
      const { onPaid } = renderPanel();
      const button = await payButton();
      fireEvent.click(button);
      expect(await screen.findByRole('alert')).toHaveTextContent(message);
      // Thiếu tiền thì nút thanh toán được thay bằng liên kết nạp ví; lỗi khác thì nút ở lại nhưng vô hiệu
      if (topup) expect(button).not.toBeInTheDocument();
      else expect(button).toBeDisabled();
      expect(screen.queryAllByRole('link')).toHaveLength(topup ? 1 : 0);
      fireEvent.click(button);
      expect(posts(api)).toHaveLength(1);
      expect(onPaid).not.toHaveBeenCalled();
    },
  );

  it('WTT-04 câu chọn theo maLoi, KHÔNG theo thongBao của máy chủ; mã lạ ⇒ câu chung và cho bấm lại', async () => {
    const api = installFakeDepositApi();
    api.handlers.pay = () => apiError(409, 'MA_LA_CHUA_BIET');
    renderPanel();
    fireEvent.click(await payButton());
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Đã có lỗi xảy ra. Vui lòng thử lại sau.',
    );
    expect(screen.queryByText('câu của máy chủ')).toBeNull();
    expect(await payButton()).toBeEnabled();
  });

  it('WTT-04 mất mạng khi gửi ⇒ cảnh báo chưa rõ, KHÔNG tự gửi lại; bấm lại an toàn ⇒ đã thanh toán trước đó', async () => {
    const api = installFakeDepositApi();
    api.handlers.pay = () => ({ network: true });
    const { onPaid } = renderPanel();
    fireEvent.click(await payButton());
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Chưa rõ thanh toán đã được ghi nhận hay chưa.',
    );
    expect(posts(api)).toHaveLength(1);

    api.handlers.pay = () => ({ body: paidBody({ daXuLyTruocDo: true }) });
    fireEvent.click(await payButton());
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Ví không bị trừ thêm.',
    );
    expect(posts(api)).toHaveLength(2);
    expect(onPaid).toHaveBeenCalledTimes(1);
  });

  it('WTT-05 thành công ⇒ gọi onPaid qua props đúng một lần với kết quả của máy chủ', async () => {
    installFakeDepositApi();
    const { onPaid } = renderPanel();
    fireEvent.click(await payButton());
    await waitFor(() => expect(onPaid).toHaveBeenCalledTimes(1));
    expect(onPaid).toHaveBeenCalledWith({
      maLichHen: MA_LICH_HEN,
      trangThai: 'DaXacNhan',
      soTien: '100000.00',
      soDuKhaDung: '250000.00',
      daXuLyTruocDo: false,
    });
  });

  it('WTT-07 payment-preview đang tải ⇒ trạng thái tải, chưa có nút', async () => {
    const api = installFakeDepositApi();
    let release: (value: { body: unknown; status?: number }) => void = () => {};
    api.handlers.preview = () => ({
      hold: new Promise((resolve) => (release = resolve)),
    });
    renderPanel();
    expect(screen.getByRole('status')).toHaveTextContent(
      'Đang tải thông tin thanh toán...',
    );
    expect(screen.queryByRole('button')).toBeNull();
    release({ body: previewBody() });
    expect(await payButton()).toBeEnabled();
  });

  it('WTT-07 payment-preview mất mạng ⇒ câu mất mạng và "Thử lại" tải lại được', async () => {
    const api = installFakeDepositApi();
    api.handlers.preview = () => ({ network: true });
    renderPanel();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Không có kết nối mạng.',
    );
    api.handlers.preview = () => ({ body: previewBody() });
    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    expect(await payButton()).toBeEnabled();
  });

  it('WTT-07 payment-preview lỗi máy chủ hay phản hồi sai hình dạng ⇒ câu lỗi chung kèm "Thử lại"', async () => {
    const api = installFakeDepositApi();
    // Tiền là number thay vì chuỗi decimal ⇒ không được hiện
    api.handlers.preview = () => ({ body: previewBody({ soTienCan: 100000 }) });
    renderPanel();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Đã có lỗi xảy ra. Vui lòng thử lại sau.',
    );
    expect(screen.getByRole('button', { name: 'Thử lại' })).toBeVisible();
  });

  it.each([
    [409, 'HET_HAN_GIU_CHO', 'Lịch hẹn đã hết thời gian giữ chỗ và đã bị hủy.'],
    [404, 'KHONG_TIM_THAY', 'Không tìm thấy lịch hẹn.'],
  ])(
    'WTT-04 payment-preview trả %i %s ⇒ câu theo mã, không có nút thanh toán hay "Thử lại"',
    async (status, maLoi, message) => {
      const api = installFakeDepositApi();
      api.handlers.preview = () => apiError(status, maLoi);
      renderPanel();
      expect(await screen.findByRole('alert')).toHaveTextContent(message);
      expect(screen.queryByRole('button')).toBeNull();
    },
  );
});

// Góp ý khảo sát 18/12/2026 (G2 nhẹ): thiếu tiền thì có một dòng xám nói vì sao phải nạp ví, và liên kết mang số còn thiếu của máy chủ sang trang ví. Mã ca TPF-nn là [đề xuất].
describe('thiếu tiền: lý do nạp ví và số điền sẵn (TPF-40)', () => {
  function WalletProbe() {
    const location = useLocation();
    return (
      <output data-testid="wallet">{JSON.stringify(location.state)}</output>
    );
  }
  function renderRouted() {
    render(
      <MemoryRouter initialEntries={['/thanh-toan']}>
        <Routes>
          <Route
            path="/thanh-toan"
            element={
              <DepositPaymentPanel maLichHen={MA_LICH_HEN} onPaid={vi.fn()} />
            }
          />
          <Route path={PATIENT_WALLET_PATH} element={<WalletProbe />} />
        </Routes>
      </MemoryRouter>,
    );
  }
  const SHORT = {
    soDuKhaDung: '40000.00',
    soDuSauThanhToan: null,
    duSoDu: false,
    soTienThieu: '60000.00',
  };

  it('TPF-40 thiếu tiền ⇒ đúng MỘT dòng lý do (chữ xám nhỏ), đứng TRƯỚC liên kết, đúng câu dùng chung', async () => {
    const api = installFakeDepositApi();
    api.handlers.preview = () => ({ body: previewBody(SHORT) });
    renderRouted();
    const link = await topupLink();
    const reason = screen.getByText(WALLET_REASON_TEXT);
    expect(WALLET_REASON_TEXT).toBe(
      'Cọc được trả từ số dư ví, và tiền hoàn cọc cũng được cộng vào ví.',
    );
    expect(screen.getAllByText(WALLET_REASON_TEXT)).toHaveLength(1);
    expect(reason).toHaveClass('text-gray-600', 'text-[13px]');
    expect(reason.compareDocumentPosition(link)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    // không phải vùng thông báo: người dùng không bị ngắt lời
    expect(reason.closest('[role="alert"], [aria-live]')).toBeNull();
  });

  it('TPF-40 đủ tiền ⇒ KHÔNG có dòng lý do (chỉ hiện khi thiếu)', async () => {
    installFakeDepositApi();
    renderRouted();
    await payButton();
    expect(screen.queryByText(WALLET_REASON_TEXT)).toBeNull();
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('TPF-40 ★ bấm "Nạp tiền vào ví" ⇒ trang ví nhận `state` đúng MỘT khoá `soTienThieu` là số máy chủ trả (cố ý khác 100.000 − 40.000)', async () => {
    const api = installFakeDepositApi();
    api.handlers.preview = () => ({
      body: previewBody({ ...SHORT, soTienThieu: '61250.00' }),
    });
    renderRouted();
    fireEvent.click(await topupLink());
    expect((await screen.findByTestId('wallet')).textContent).toBe(
      JSON.stringify({ soTienThieu: '61250.00' }),
    );
  });

  it('TPF-40 máy chủ báo thiếu lúc bấm trả ⇒ vẫn có dòng lý do, và `state` mang số thiếu MỚI của lần đọc lại', async () => {
    const api = installFakeDepositApi();
    let previews = 0;
    api.handlers.preview = () => ({
      body: previewBody(
        ++previews === 1 ? {} : { ...SHORT, soTienThieu: '70000.00' },
      ),
    });
    api.handlers.pay = () => apiError(409, 'SO_DU_KHONG_DU');
    renderRouted();
    fireEvent.click(await payButton());
    const link = await topupLink();
    expect(screen.getByText(WALLET_REASON_TEXT)).toBeVisible();
    fireEvent.click(link);
    expect((await screen.findByTestId('wallet')).textContent).toBe(
      JSON.stringify({ soTienThieu: '70000.00' }),
    );
  });
});

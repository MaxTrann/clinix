import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanUpFakeAdminWithdrawalApi } from '../testing/fake-admin-withdrawal-api';
import {
  adminError,
  installFakeSpecialRefundApi,
  refundable,
} from '../testing/fake-special-refund-api';
import { SpecialRefundTab } from './special-refund-tab';

// payment F8: tab "Hoàn tiền đặc biệt" với API giả (WQL-04, WQL-05, WQL-09). Hình theo Figma `550:2`; bước tra theo mã lịch hẹn và màn xác nhận là [đề xuất]
// (Trung chốt 20/11/2026). Dữ liệu giả.
afterEach(cleanUpFakeAdminWithdrawalApi);

const CODE = 'CLX-20261010-7K3QF';
const REASON = 'Phòng khám đổi lịch đột xuất, hoàn bù cho bệnh nhân';

const codeInput = () => screen.getByRole('textbox', { name: /Mã lịch hẹn/ });
const amountInput = () =>
  screen.getByRole('textbox', { name: /Số tiền hoàn \(VNĐ\)/ });
const reasonInput = () =>
  screen.getByRole('textbox', { name: /Lý do hoàn tiền/ });
const reviewButton = () =>
  screen.getByRole('button', { name: 'Xem xác nhận hoàn tiền' });

async function searchCode(code = CODE) {
  fireEvent.change(codeInput(), { target: { value: code } });
  fireEvent.click(screen.getByRole('button', { name: 'Tìm' }));
}

async function choosePayment(maGiaoDich = '77', maLichHen = CODE) {
  fireEvent.click(
    await screen.findByRole('radio', {
      name: `Khoản #${maGiaoDich} của lịch ${maLichHen}`,
    }),
  );
}

function fillForm(amount = '100000', reason = REASON) {
  fireEvent.change(amountInput(), { target: { value: amount } });
  fireEvent.change(reasonInput(), { target: { value: reason } });
}

async function openConfirm() {
  fireEvent.click(reviewButton());
  return screen.findByRole('dialog', { name: 'Xác nhận hoàn tiền đặc biệt' });
}

describe('tab Hoàn tiền đặc biệt (payment F8)', () => {
  it('WQL-04 ★ đủ luồng: tra mã lịch, chọn khoản, nhập số tiền và lý do, màn xác nhận, gửi MỘT lời gọi đúng thân; xong thì báo, xoá biểu mẫu, tải lại danh sách', async () => {
    const api = installFakeSpecialRefundApi();
    render(<SpecialRefundTab />);
    // Dải thông tin của Figma `550:2`
    expect(
      screen.getByText(/Mỗi lịch hẹn chỉ được hoàn đặc biệt/),
    ).toBeVisible();
    expect(api.requests).toHaveLength(0);

    await searchCode(`  ${CODE}  `);
    await choosePayment();
    expect(api.lists()).toHaveLength(1);
    expect(api.lists()[0]!.query).toEqual({ maLichHen: CODE });
    fillForm('100000', `  ${REASON}  `);

    const dialog = await openConfirm();
    // Chưa gửi gì khi mới mở màn xác nhận
    expect(api.posts()).toHaveLength(0);
    expect(within(dialog).getByText('#77')).toBeVisible();
    expect(within(dialog).getByText(CODE)).toBeVisible();
    expect(within(dialog).getByText('100.000đ')).toBeVisible();
    expect(within(dialog).getByText(REASON)).toBeVisible();

    fireEvent.click(
      within(dialog).getByRole('button', { name: 'Xác nhận hoàn tiền' }),
    );
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Đã hoàn 100.000đ vào ví của bệnh nhân.',
    );
    expect(api.posts()).toEqual([
      expect.objectContaining({
        path: '/admin/wallet/special-refunds',
        body: { maGiaoDich: '77', soTien: '100000', lyDo: REASON },
      }),
    ]);
    expect(
      screen.queryByRole('dialog', { name: 'Xác nhận hoàn tiền đặc biệt' }),
    ).toBeNull();
    expect(amountInput()).toHaveValue('');
    expect(reasonInput()).toHaveValue('');
    await waitFor(() => expect(api.lists()).toHaveLength(2));
    expect(
      await screen.findByRole('radio', { name: `Khoản #77 của lịch ${CODE}` }),
    ).not.toBeChecked();
  });

  // Lỗi kiểm tay 17/12/2026: lý do dài không dấu cách làm ngăn xác nhận vỡ ngang. jsdom không đo bố cục nên khoá đúng lớp chữa (cột giá trị được co dưới bề rộng chữ, chữ được bẻ);
  // bề rộng thật đo bằng trình duyệt (ảnh trước và sau)
  it('GY-01 màn xác nhận: cột giá trị co được và lý do được bẻ dòng, không kéo ngăn rộng ra', async () => {
    installFakeSpecialRefundApi();
    render(<SpecialRefundTab />);
    await searchCode();
    await choosePayment();
    const longReason = 'khong-co-dau-cach-'.repeat(12);
    fillForm('100000', longReason);
    const dialog = await openConfirm();
    const reason = within(dialog).getByText(longReason);
    expect(reason).toHaveClass('break-words');
    expect(reason.closest('dl')).toHaveClass('grid-cols-[auto_minmax(0,1fr)]');
  });

  it('WQL-11 khung ghi chú và biểu mẫu rộng tối đa 640 px (lệch trái), ô số tiền tối đa 280 px; nút "Tìm" ở ô mã lịch giữ nguyên', () => {
    installFakeSpecialRefundApi();
    render(<SpecialRefundTab />);
    // `span` chữ < `p` khung ghi chú < khung bao ngoài của cả tab
    const wrapper = screen.getByText(/Mỗi lịch hẹn chỉ được hoàn đặc biệt/)
      .parentElement!.parentElement!;
    expect(wrapper).toHaveClass('max-w-[640px]');
    expect(wrapper).not.toHaveClass('mx-auto');
    // Khung ghi chú và thẻ biểu mẫu cùng nằm trong khung bị chặn bề rộng
    expect(wrapper).toContainElement(
      screen.getByRole('heading', { name: 'Nhập thông tin hoàn tiền' }),
    );
    expect(amountInput()).toHaveClass('max-w-[280px]', 'w-full');
    expect(screen.getByRole('button', { name: 'Tìm' })).toHaveAttribute(
      'type',
      'submit',
    );
  });

  it('WQL-04 kiểm ở web trước khi mở xác nhận: thiếu mã lịch, chưa chọn khoản, số tiền không dùng được (0, chữ, để trống), lý do ngắn hơn 10 hay dài hơn 255 ⇒ báo dưới ô, KHÔNG gửi', async () => {
    const api = installFakeSpecialRefundApi();
    render(<SpecialRefundTab />);

    fireEvent.click(screen.getByRole('button', { name: 'Tìm' }));
    expect(await screen.findByText('Vui lòng nhập mã lịch hẹn.')).toBeVisible();
    expect(codeInput()).toHaveAttribute('aria-invalid', 'true');
    expect(api.requests).toHaveLength(0);

    await searchCode();
    await screen.findByRole('radio', { name: `Khoản #77 của lịch ${CODE}` });
    fireEvent.click(reviewButton());
    expect(
      screen.getByText('Vui lòng chọn khoản thanh toán cần hoàn.'),
    ).toBeVisible();
    expect(
      screen.getByText('Số tiền hoàn phải là số nguyên dương, tính bằng đồng.'),
    ).toBeVisible();
    expect(
      screen.getByText('Vui lòng nhập lý do (ít nhất 10 ký tự).'),
    ).toBeVisible();

    await choosePayment();
    // Ô tự định dạng nên chữ không vào được; còn lại 0 và để trống
    for (const [typed, shown] of [
      ['0', '0'],
      ['000', '0'],
      ['abc', ''],
      ['', ''],
    ] as const) {
      fillForm('100000', REASON);
      fillForm(typed);
      fireEvent.click(reviewButton());
      expect(amountInput(), typed).toHaveAttribute('aria-invalid', 'true');
      expect(amountInput()).toHaveValue(shown);
    }
    // Quá 10 chữ số: ô bỏ lần nhập đó, giữ số cũ
    fillForm('100000', REASON);
    fillForm('10000000000');
    expect(amountInput()).toHaveValue('100.000');
    // Biên: 9 ký tự sau trim ⇒ chặn; 256 ⇒ chặn
    fillForm('100000', '  123456789  ');
    fireEvent.click(reviewButton());
    expect(
      screen.getByText('Vui lòng nhập lý do (ít nhất 10 ký tự).'),
    ).toBeVisible();
    fillForm('100000', 'a'.repeat(256));
    fireEvent.click(reviewButton());
    expect(screen.getByText('Lý do tối đa 255 ký tự.')).toBeVisible();
    expect(
      screen.queryByRole('dialog', { name: 'Xác nhận hoàn tiền đặc biệt' }),
    ).toBeNull();
    expect(api.posts()).toHaveLength(0);

    // Biên hợp lệ: đúng 10 và đúng 255 ký tự
    fillForm('1', '1234567890');
    expect(await openConfirm()).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Quay lại' }));
    fillForm('1', 'a'.repeat(255));
    expect(await openConfirm()).toBeVisible();
    expect(api.posts()).toHaveLength(0);
  });

  it.each([
    ['50000', '50.000', '50000'],
    ['100.000', '100.000', '100000'],
    ['  1.250.000  ', '1.250.000', '1250000'],
    // Dấu trừ và dấu chấm gõ tay bị bỏ: người hoàn thấy ngay số thật ở ô và ở màn xác nhận
    ['-1000', '1.000', '1000'],
    ['1000.5', '10.005', '10005'],
  ])(
    'WQL-04 ô số tiền tự ngăn nghìn: nhập %j hiện %s, gửi chuỗi chữ số %s',
    async (typed, shown, soTien) => {
      const api = installFakeSpecialRefundApi();
      render(<SpecialRefundTab />);
      await searchCode();
      await choosePayment();
      fillForm(typed);
      expect(amountInput()).toHaveValue(shown);
      const dialog = await openConfirm();
      expect(within(dialog).getByText(`${shown}đ`)).toBeVisible();
      fireEvent.click(
        within(dialog).getByRole('button', { name: 'Xác nhận hoàn tiền' }),
      );
      await waitFor(() => expect(api.posts()).toHaveLength(1));
      expect(api.posts()[0]!.body).toMatchObject({ soTien });
    },
  );

  it('WQL-04 ★ bấm đúp "Xác nhận hoàn tiền" chỉ MỘT lời gọi; nút vô hiệu khi đang gửi', async () => {
    const api = installFakeSpecialRefundApi();
    let release: (value: { body: unknown; status?: number }) => void = () => {};
    api.handlers.create = () => ({
      hold: new Promise((resolve) => (release = resolve)),
    });
    render(<SpecialRefundTab />);
    await searchCode();
    await choosePayment();
    fillForm();
    const dialog = await openConfirm();
    const confirm = within(dialog).getByRole('button', {
      name: 'Xác nhận hoàn tiền',
    });
    fireEvent.click(confirm);
    fireEvent.click(confirm);
    expect(
      within(dialog).getByRole('button', { name: 'Đang gửi...' }),
    ).toBeDisabled();
    expect(
      within(dialog).getByRole('button', { name: 'Quay lại' }),
    ).toBeDisabled();
    release({ body: { maGiaoDich: '77', soTien: '100000.00' } });
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Đã hoàn 100.000đ',
    );
    expect(api.posts()).toHaveLength(1);
  });

  it('WQL-04 ★ `DA_HOAN_DAC_BIET` ⇒ đóng xác nhận, báo, tải lại danh sách; khoản không còn trong danh sách thì tự bỏ chọn', async () => {
    const api = installFakeSpecialRefundApi();
    api.handlers.create = () => adminError(409, 'DA_HOAN_DAC_BIET');
    render(<SpecialRefundTab />);
    await searchCode();
    await choosePayment();
    fillForm();
    const dialog = await openConfirm();
    api.handlers.list = () => ({ body: { items: [] } });
    fireEvent.click(
      within(dialog).getByRole('button', { name: 'Xác nhận hoàn tiền' }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Khoản thanh toán này đã được hoàn đặc biệt. Danh sách đã được tải lại.',
    );
    expect(
      screen.queryByRole('dialog', { name: 'Xác nhận hoàn tiền đặc biệt' }),
    ).toBeNull();
    expect(
      await screen.findByText(
        /Không có khoản thanh toán qua ví nào còn hoàn được/,
      ),
    ).toBeVisible();
    expect(api.lists()).toHaveLength(2);
    // Bấm lại không mở xác nhận vì không còn khoản nào được chọn
    fireEvent.click(reviewButton());
    expect(
      screen.getByText('Vui lòng chọn khoản thanh toán cần hoàn.'),
    ).toBeVisible();
    expect(api.posts()).toHaveLength(1);
  });

  it('WQL-04 vượt trần ⇒ báo số trần do máy chủ trả trong 409, giữ số tiền và lý do để sửa, tải lại danh sách; `KHONG_TIM_THAY` ⇒ báo và tải lại', async () => {
    const api = installFakeSpecialRefundApi();
    api.handlers.create = () => ({
      status: 409,
      body: {
        maLoi: 'SO_TIEN_HOAN_VUOT_QUA_DA_THANH_TOAN',
        thongBao: 'câu của máy chủ',
        chiTiet: { conCoTheHoan: '150000.00' },
      },
    });
    render(<SpecialRefundTab />);
    await searchCode();
    await choosePayment();
    fillForm('200000');
    fireEvent.click(
      within(await openConfirm()).getByRole('button', {
        name: 'Xác nhận hoàn tiền',
      }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Số tiền hoàn vượt quá số còn hoàn được (150.000đ). Danh sách đã được tải lại.',
    );
    expect(amountInput()).toHaveValue('200.000');
    expect(reasonInput()).toHaveValue(REASON);
    await waitFor(() => expect(api.lists()).toHaveLength(2));

    api.handlers.create = () => adminError(404, 'KHONG_TIM_THAY');
    await choosePayment();
    fireEvent.click(
      within(await openConfirm()).getByRole('button', {
        name: 'Xác nhận hoàn tiền',
      }),
    );
    expect(
      await screen.findByText(
        'Khoản thanh toán không còn hoàn được. Danh sách đã được tải lại.',
      ),
    ).toBeVisible();
    await waitFor(() => expect(api.lists()).toHaveLength(3));
  });

  it('WQL-05 số trần hiện nguyên `conCoTheHoan` của máy chủ (không tự lấy đã thanh toán trừ đã hoàn) và web KHÔNG chặn theo trần: số lớn hơn vẫn được gửi để máy chủ quyết', async () => {
    const api = installFakeSpecialRefundApi();
    // Cố ý cho ba số không khớp phép trừ: nếu web tự tính sẽ hiện 400.000đ
    api.handlers.list = () => ({
      body: {
        items: [
          refundable({
            soTien: '500000.00',
            daHoan: '100000.00',
            conCoTheHoan: '123456.00',
          }),
        ],
      },
    });
    render(<SpecialRefundTab />);
    await searchCode();
    await choosePayment();
    const option = screen
      .getByRole('radio', { name: `Khoản #77 của lịch ${CODE}` })
      .closest('label')!;
    expect(within(option).getByText('Còn hoàn được: 123.456đ')).toBeVisible();
    expect(within(option).getByText('Đã thanh toán: 500.000đ')).toBeVisible();
    expect(within(option).getByText('Đã hoàn: 100.000đ')).toBeVisible();
    expect(
      screen.getByText('Tối đa 123.456đ (số còn hoàn được của khoản đã chọn).'),
    ).toBeVisible();
    expect(screen.queryByText(/400\.000đ/)).toBeNull();

    fillForm('999999');
    fireEvent.click(
      within(await openConfirm()).getByRole('button', {
        name: 'Xác nhận hoàn tiền',
      }),
    );
    await waitFor(() => expect(api.posts()).toHaveLength(1));
    expect(api.posts()[0]!.body).toMatchObject({ soTien: '999999' });
  });

  it('WQL-09 danh sách: đang tải, mất mạng có "Thử lại", rỗng, phản hồi sai hình dạng (tiền là number)', async () => {
    const api = installFakeSpecialRefundApi();
    api.handlers.list = () => ({ network: true });
    const view = render(<SpecialRefundTab />);
    await searchCode();
    // Kiểm ngay sau khi bấm "Tìm", trước khi API giả trả lời
    expect(screen.getByText('Đang tìm khoản thanh toán...')).toBeVisible();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Không có kết nối mạng.',
    );
    api.handlers.list = () => ({ body: { items: [] } });
    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    expect(
      await screen.findByText(
        /Không có khoản thanh toán qua ví nào còn hoàn được/,
      ),
    ).toBeVisible();
    view.unmount();

    api.handlers.list = () => ({
      body: { items: [refundable({ conCoTheHoan: 300000 })] },
    });
    render(<SpecialRefundTab />);
    await searchCode();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Đã có lỗi xảy ra. Vui lòng thử lại sau.',
    );
    expect(screen.queryByRole('radio')).toBeNull();
  });

  it('WQL-09 gửi: mất mạng ⇒ câu "chưa rõ" và tải lại, KHÔNG tự gửi lại; máy chủ từ chối lý do ⇒ báo dưới ô lý do; lỗi khác ⇒ giữ màn xác nhận để thử lại', async () => {
    const api = installFakeSpecialRefundApi();
    api.handlers.create = () => ({ network: true });
    render(<SpecialRefundTab />);
    await searchCode();
    await choosePayment();
    fillForm();
    fireEvent.click(
      within(await openConfirm()).getByRole('button', {
        name: 'Xác nhận hoàn tiền',
      }),
    );
    expect(
      await screen.findByText(/Chưa rõ thao tác đã được ghi nhận hay chưa/),
    ).toBeVisible();
    await waitFor(() => expect(api.lists()).toHaveLength(2));
    expect(api.posts()).toHaveLength(1);

    api.handlers.create = () => ({
      status: 400,
      body: {
        maLoi: 'DU_LIEU_KHONG_HOP_LE',
        thongBao: 'câu của máy chủ',
        loi: [{ truong: 'lyDo', ma: 'LY_DO_BAT_BUOC' }],
      },
    });
    await choosePayment();
    fireEvent.click(
      within(await openConfirm()).getByRole('button', {
        name: 'Xác nhận hoàn tiền',
      }),
    );
    expect(
      await screen.findByText(/Lý do không hợp lệ\. Vui lòng nhập 10 đến 255/),
    ).toBeVisible();
    expect(reasonInput()).toHaveAttribute('aria-invalid', 'true');
    expect(
      screen.queryByRole('dialog', { name: 'Xác nhận hoàn tiền đặc biệt' }),
    ).toBeNull();

    api.handlers.create = () => adminError(500, 'LOI_HE_THONG');
    fillForm();
    const dialog = await openConfirm();
    fireEvent.click(
      within(dialog).getByRole('button', { name: 'Xác nhận hoàn tiền' }),
    );
    expect(
      await within(dialog).findByText(
        'Đã có lỗi xảy ra. Vui lòng thử lại sau.',
      ),
    ).toBeVisible();
    expect(
      within(dialog).getByRole('button', { name: 'Xác nhận hoàn tiền' }),
    ).toBeEnabled();
  });

  it('WQL-08 (nếp F9) không lưu mã lịch, tên, số tiền hay lý do ở kho trình duyệt và URL', async () => {
    installFakeSpecialRefundApi();
    const before = window.location.href;
    render(<SpecialRefundTab />);
    await searchCode();
    await choosePayment();
    fillForm();
    fireEvent.click(
      within(await openConfirm()).getByRole('button', {
        name: 'Xác nhận hoàn tiền',
      }),
    );
    await screen.findByRole('status');
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
    expect(window.location.href).toBe(before);
  });
});

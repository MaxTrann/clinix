import type { EntityManager } from 'typeorm';
import type { TrangThaiLichHen } from '../../admin/entities/enums.js';
import { TRANG_THAI_LICH_HEN } from '../../admin/entities/enums.js';
import type { PaymentMethod, PaymentView } from '../ports/payment.port.js';
import { FakePaymentSummaryPort } from '../testing/fake-ports.js';
import { readCashCollected } from './cash-collected.js';

// GY-03 [đề xuất] (góp ý kiểm tay 17/12/2026): số "Đã thu tại quầy" ở chi tiết của Lễ tân và Quản trị viên chỉ cộng TIỀN MẶT, đọc qua cổng thanh toán.
const manager = { id: 'manager' } as unknown as EntityManager;

const view = (...payments: [PaymentMethod, string][]): PaymentView => ({
  daThu: '0.00',
  conPhaiThu: '0.00',
  giaoDich: payments.map(([phuongThuc, soTien]) => ({
    phuongThuc,
    soTien,
    thoiDiem: '2026-11-10T02:00:00.000Z',
  })),
});

function portWith(result: PaymentView | null) {
  const port = new FakePaymentSummaryPort();
  port.findPaymentCall.returns(result);
  return port;
}

const read = (
  port: FakePaymentSummaryPort,
  trangThai: TrangThaiLichHen = 'DaTiepDon',
) => readCashCollected(port, manager, { lichHenId: '42', trangThai });

describe('readCashCollected (GY-03)', () => {
  it('GY-03 chỉ cộng tiền mặt tại quầy, không cộng ví hay cổng trực tuyến; cộng nhiều khoản bằng chuỗi decimal', async () => {
    const port = portWith(
      view(
        ['Vi', '100000.00'],
        ['TienMatTaiQuay', '9007199254740993.00'],
        ['VNPay', '5000.00'],
        ['TienMatTaiQuay', '0.50'],
        ['MoMo', '7000.00'],
      ),
    );
    await expect(read(port)).resolves.toBe('9007199254740993.50');
    expect(port.findPaymentCall.calls).toEqual([[manager, '42']]);
  });

  it.each([
    ['cổng không biết lịch', null],
    ['chưa thu đồng nào', view()],
    ['mới thu cọc bằng ví', view(['Vi', '100000.00'])],
  ])('GY-03 %s ⇒ null (giao diện không hiện dòng)', async (_name, result) => {
    await expect(read(portWith(result))).resolves.toBeNull();
  });

  it('GY-03 lịch đã đổi (`DaDoiLich`) ⇒ null và KHÔNG hỏi cổng: khoản thu lúc khám lịch mới không hiện lại ở lịch cũ', async () => {
    const port = portWith(view(['TienMatTaiQuay', '200000.00']));
    await expect(read(port, 'DaDoiLich')).resolves.toBeNull();
    expect(port.findPaymentCall.calls).toEqual([]);
  });

  it.each(TRANG_THAI_LICH_HEN.filter((state) => state !== 'DaDoiLich'))(
    'GY-03 trạng thái %s: hiện đúng số đã thu (tiền đã nhận là sự thật, kể cả lịch đã huỷ)',
    async (state) => {
      const port = portWith(view(['TienMatTaiQuay', '200000.00']));
      await expect(read(port, state)).resolves.toBe('200000.00');
    },
  );
});

import type { EntityManager } from 'typeorm';
import type { TrangThaiLichHen } from '../../admin/entities/enums.js';
import { addMoney } from '../../pricing/money.js';
import type { PaymentSummaryPort } from '../ports/payment.port.js';

/**
 * Số "Đã thu tại quầy" ở chi tiết lịch hẹn của nhân sự (Lễ tân, Quản trị viên; góp ý kiểm tay, Đại chốt 17/12/2026): tổng các giao dịch tiền mặt tại quầy trong `findPayment` của cổng thanh toán
 * (cổng chỉ trả giao dịch `ThanhCong`, lấy theo lịch GỐC của chuỗi đổi lịch). `null` khi chưa thu tiền mặt đồng nào: giao diện chỉ hiện dòng khi khác `null`. Lịch đã đổi (`DaDoiLich`) luôn `null`,
 * để khoản thu lúc khám lịch mới không hiện lại ở lịch cũ. Không đọc bảng của `payment` và không tính từ "giá trừ cọc".
 */
export async function readCashCollected(
  payments: PaymentSummaryPort,
  manager: EntityManager,
  appointment: { lichHenId: string; trangThai: TrangThaiLichHen },
): Promise<string | null> {
  if (appointment.trangThai === 'DaDoiLich') return null;
  const view = await payments.findPayment(manager, appointment.lichHenId);
  const cash = (view?.giaoDich ?? []).filter(
    (payment) => payment.phuongThuc === 'TienMatTaiQuay',
  );
  if (cash.length === 0) return null;
  return cash.reduce(
    (total, payment) => addMoney(total, payment.soTien),
    '0.00',
  );
}

import { useState } from 'react';
import { useAuth } from '../../auth';
import type { HeldAppointment } from '../resume/held-appointment-api';
import { useHeldAppointment } from '../resume/use-held-appointment';
import { readBookingReturnPath } from './booking-return';

// Đường quay lại ở trang Ví (Đại chọn "cách Figma, chỉnh cho app thật" 13/12/2026): có ĐÚNG MỘT trong hai, theo thứ tự ưu tiên, hoặc không có gì.
//  1. có lịch đang giữ chỗ còn hạn ⇒ `held` (liên kết "Tiếp tục thanh toán lịch đang giữ chỗ", TT-07; đồng hồ giữ chỗ đang chạy nên đi trước);
//  2. không có lịch giữ chỗ mà có nơi quay lại đang nhớ (của chính tài khoản này) ⇒ `return` (dải "Nạp tiền vào ví, sau đó quay lại đặt lịch →", đường dẫn là BƯỚC 5);
//  3. còn lại ⇒ `none`.
// Chưa biết có lịch giữ chỗ hay không (đang tải) thì CHƯA chọn gì, để dải không nháy lên rồi bị liên kết giữ chỗ thay. Nơi nhớ đọc MỘT lần lúc vào trang: đọc cả lúc render lại thì kho bị sửa
// giữa chừng làm dải đổi theo. Lịch giữ chỗ hỏi MỘT lần (`useHeldAppointment`) cho cả hai khối; hai khối đứng ở hai chỗ khác nhau của trang nên trang gọi hook này một lần rồi đưa kết quả cho từng khối.
export type WalletResume =
  | { kind: 'none' }
  | { kind: 'held'; held: HeldAppointment }
  | { kind: 'return'; path: string };

export function useWalletResume(): WalletResume {
  const { loading, held } = useHeldAppointment();
  const taiKhoanId = useAuth().user?.taiKhoanId;
  // Nơi nhớ của tài khoản KHÁC (`taiKhoanId` không khớp) bị xoá và coi như không có: dải không hiện
  const [returnPath] = useState(() => readBookingReturnPath(taiKhoanId));
  if (loading) return { kind: 'none' };
  if (held !== null) return { kind: 'held', held };
  if (returnPath !== null) return { kind: 'return', path: returnPath };
  return { kind: 'none' };
}

import { useRemote } from '../../../shared/hooks/use-remote';
import {
  getHeldAppointment,
  type HeldAppointment,
} from './held-appointment-api';

// Hỏi máy chủ MỘT lần xem Bệnh nhân có lịch đang giữ chỗ chờ thanh toán không (TT-07). Trang ví và trang kết quả nạp cần biết điều này để chọn giữa "Tiếp tục thanh toán lịch đang giữ chỗ"
// (ưu tiên) và đường quay lại đặt lịch, nên hook trả kết quả cho nơi gọi quyết định thay vì mỗi thành phần tự hỏi (tránh hai lời gọi `GET /patient/appointments`).
// Lỗi hay không có lịch đều là `held === null` (lối đi phụ, im lặng); `loading` để nơi gọi chưa vội chọn nút.
export interface HeldLookup {
  loading: boolean;
  held: HeldAppointment | null;
}

export function useHeldAppointment(): HeldLookup {
  const { state } = useRemote((signal) => getHeldAppointment(signal), []);
  return {
    loading: state.status === 'loading',
    held: state.status === 'ready' ? state.data : null,
  };
}

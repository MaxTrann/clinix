import {
  canTransition,
  type CheckInWindowInput,
} from '../state/appointment-state.matrix.js';

// Việc Lễ tân làm được NGAY trên một dòng lịch `DaXacNhan` của trang Tổng quan (làm lại trang 16/12/2026). Không có luật riêng ở đây: mọi câu trả lời hỏi lại ma trận trạng
// thái (`canTransition`), nên bảng và thao tác thật (tiếp đón, thu tiền) không thể nói khác nhau. Hàm THUẦN: `now` nằm trong `window`, do người gọi lấy MỘT lần cho cả trang.

export type ReceptionRowAction =
  /** Trong cửa sổ tiếp đón, còn tiền phải thu */
  | 'ThuTienTiepDon'
  /** Trong cửa sổ, đã đủ tiền */
  | 'TiepDon'
  /** Chưa tới cửa sổ */
  | 'ChuaDenGio'
  /** Đã hết cửa sổ: chỉ còn ghi vắng mặt (ở trang chi tiết) */
  | 'QuaGio';

export interface ReceptionRowState {
  thaoTac: ReceptionRowAction;
  /** Mốc bắt đầu được tiếp đón, CHỈ khi `ChuaDenGio` */
  tiepDonTu: Date | null;
}

export function receptionRowState(
  window: CheckInWindowInput,
  conPhaiThu: string,
): ReceptionRowState {
  const answer = (thaoTac: ReceptionRowAction): ReceptionRowState => ({
    thaoTac,
    tiepDonTu: null,
  });
  // "Quá giờ" đúng là lúc Lễ tân được ghi Vắng mặt
  const noShow = canTransition({
    actor: 'LeTan',
    from: 'DaXacNhan',
    to: 'VangMat',
    ctx: { window },
  });
  if (noShow.ok) return answer('QuaGio');

  // `ThanhToan` chỉ xét cửa sổ (thu tiền tại quầy tự ghi tiền nên không đòi còn phải thu bằng 0)
  const collect = canTransition({
    actor: 'ThanhToan',
    from: 'DaXacNhan',
    to: 'DaTiepDon',
    ctx: { window },
  });
  if (!collect.ok && collect.reason === 'NgoaiKhungGioTiepDon')
    return { thaoTac: 'ChuaDenGio', tiepDonTu: collect.tu };

  const checkIn = canTransition({
    actor: 'LeTan',
    from: 'DaXacNhan',
    to: 'DaTiepDon',
    ctx: { window, conPhaiThu },
  });
  return answer(checkIn.ok ? 'TiepDon' : 'ThuTienTiepDon');
}

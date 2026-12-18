import type { PaymentView } from '../ports/payment.port.js';
import type { RefundView } from '../ports/wallet.port.js';
import type { PatientRescheduleRequest } from '../reschedule/reschedule-request.types.js';
import { canTransition } from '../state/appointment-state.matrix.js';
import { toItemCore } from './list-item.mapper.js';
import { toMilestones } from './status-milestones.mapper.js';
import type {
  PatientAppointmentDetail,
  PatientAppointmentItem,
  PatientAppointmentListItem,
  PatientVisibleState,
} from './patient-appointments.dto.js';
import type {
  PatientAppointmentDetailRow,
  PatientAppointmentListRow,
  PatientAppointmentRow,
} from './patient-appointments.repository.js';

// Ánh xạ hàng thô thành JSON cho Bệnh nhân, dùng CHUNG cho danh sách (B1) và chi tiết (B2): chỉ MỘT nơi viết `choPhepHuy` và mười ba khoá của một lịch (task B2;
// TRACKING 3.15 B2-B). Chỉ liệt kê từng khoá (không trải hàng thô): cột thừa của repository, như `lichHenId`, không bao giờ ra ngoài (LSH-14).

/** Bệnh nhân huỷ được không: hỏi ma trận P1 (LSH-13), không viết lại luật; ma trận đổi thì `choPhepHuy` đổi theo. Không cần `ctx` (không có điều kiện thời gian cho Bệnh nhân huỷ). */
export function canPatientCancel(trangThai: PatientVisibleState): boolean {
  return canTransition({ actor: 'BenhNhan', from: trangThai, to: 'DaHuy' }).ok;
}

// Mười khoá chung (`toItemCore`, dùng cả cho Lễ tân và Quản trị viên) cộng ba khoá riêng của Bệnh nhân: `chucDanhBacSi` (TQ-03), `hanThanhToan` và `choPhepHuy`.
export function toItem(row: PatientAppointmentRow): PatientAppointmentItem {
  return {
    ...toItemCore(row),
    chucDanhBacSi: row.chucDanhBacSi,
    hanThanhToan: row.hanThanhToan?.toISOString() ?? null,
    choPhepHuy: canPatientCancel(row.trangThai),
  };
}

// Dòng của DANH SÁCH = `toItem` cộng cờ `daDanhGia` (góp ý khảo sát 18/12/2026, G5). Khoá này không nằm trong `toItem` vì chi tiết trải lại `toItem`: chi tiết vẫn đúng hai mươi mốt khoá.
// Cột là cờ logic 0/1 của MySQL (số hay chuỗi tuỳ driver) nên đọc bằng `Number(...) === 1`, như `laBanThan`.
export function toListItem(
  row: PatientAppointmentListRow,
): PatientAppointmentListItem {
  return { ...toItem(row), daDanhGia: Number(row.daDanhGia) === 1 };
}

// Cổng là mã của module khác: ánh xạ TỪNG khoá của hình dạng đã khai, để bản thật có trả thừa trường (mã cổng thanh toán, id ví, người thu) thì cũng không lọt ra JSON.
function toPayment(view: PaymentView | null): PaymentView | null {
  if (view === null) return null;
  return {
    daThu: view.daThu,
    conPhaiThu: view.conPhaiThu,
    giaoDich: view.giaoDich.map((entry) => ({
      phuongThuc: entry.phuongThuc,
      soTien: entry.soTien,
      thoiDiem: entry.thoiDiem,
    })),
  };
}

function toRefund(view: RefundView | null): RefundView | null {
  if (view === null) return null;
  return {
    soTien: view.soTien,
    trangThai: view.trangThai,
    thoiDiem: view.thoiDiem,
  };
}

// Cùng lý do với `toPayment`: ánh xạ TỪNG khoá của hình dạng đã khai, để dữ liệu thừa của bộ đọc đổi lịch (nếu có) không lọt ra JSON.
function toRescheduleRequest(
  view: PatientRescheduleRequest | null,
): PatientRescheduleRequest | null {
  if (view === null) return null;
  return {
    trangThai: view.trangThai,
    thoiGianMongMuon: view.thoiGianMongMuon,
    ghiChuXuLy: view.ghiChuXuLy,
    thoiDiemTao: view.thoiDiemTao,
  };
}

/**
 * Chi tiết = mười ba khoá của `toItem` cộng tám khoá (`lyDoKham`, `thanhToan`, `hoanTien`, `thoiGianMayChu`, `moc`, `choPhepDoiLich`, `yeuCauDoiLich`, và booking UI6:
 * `diaChiChiNhanh`), đồng thời `nguoiKham` có thêm `moiQuanHe` (`null` khi `laBanThan`). `serverTime` do người gọi lấy (đồng hồ giả
 * được trong test); ISO 8601 UTC, GIỮ mili giây (3.15.1, câu (d)). Hai khoá đổi lịch (reschedule B5) do `RescheduleDetailReader` quyết.
 */
export function toDetail(
  row: PatientAppointmentDetailRow,
  extras: {
    thanhToan: PaymentView | null;
    hoanTien: RefundView | null;
    serverTime: Date;
    reschedule: {
      choPhepDoiLich: boolean;
      yeuCauDoiLich: PatientRescheduleRequest | null;
    };
  },
): PatientAppointmentDetail {
  const item = toItem(row);
  return {
    ...item,
    // Ghi đè khoá `nguoiKham` của dòng danh sách (giữ nguyên vị trí khoá): chi tiết thêm quan hệ để phiếu hẹn ghi "<tên> · <quan hệ>"
    nguoiKham: { ...item.nguoiKham, moiQuanHe: row.moiQuanHe },
    diaChiChiNhanh: row.diaChiChiNhanh,
    lyDoKham: row.lyDoKham,
    thanhToan: toPayment(extras.thanhToan),
    hoanTien: toRefund(extras.hoanTien),
    thoiGianMayChu: extras.serverTime.toISOString(),
    moc: toMilestones(row),
    choPhepDoiLich: extras.reschedule.choPhepDoiLich,
    yeuCauDoiLich: toRescheduleRequest(extras.reschedule.yeuCauDoiLich),
  };
}

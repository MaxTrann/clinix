import { IsIn, IsOptional } from 'class-validator';
import type { StatusMilestones } from './status-milestones.mapper.js';
import {
  TRANG_THAI_LICH_HEN,
  type ChucDanhBacSi,
  type MoiQuanHeNguoiThan,
} from '../../admin/entities/enums.js';
import { PageQueryDto } from '../../common/paging/page-query.dto.js';
import type { Paged } from '../../common/paging/paged.js';
import {
  ACTIVE_APPOINTMENT_STATES,
  isActiveAppointmentState,
} from '../active-appointment-states.js';
import type { PaymentView } from '../ports/payment.port.js';
import type { RefundView } from '../ports/wallet.port.js';
import type { PatientRescheduleRequest } from '../reschedule/reschedule-request.types.js';
import {
  CalendarDayParam,
  IdFilterParam,
  KeywordParam,
  NotBeforeParam,
  StateListParam,
  VisitProfileFilterParam,
} from './list-query.decorators.js';

// Danh sách và lịch sử lịch hẹn của Bệnh nhân (task B1; PLAN booking 5.8, 5.9, Q31, Q35; TRACKING 3.13 B1-B, 3.13.1, 3.13.2).

/** Sáu trạng thái Bệnh nhân được thấy: `DaDoiLich` ẩn khỏi danh sách và khỏi số đếm (Q31, LSH-06). */
export type PatientVisibleState = Exclude<
  (typeof TRANG_THAI_LICH_HEN)[number],
  'DaDoiLich'
>;
export const PATIENT_VISIBLE_STATES: readonly PatientVisibleState[] =
  TRANG_THAI_LICH_HEN.filter(
    (state): state is PatientVisibleState => state !== 'DaDoiLich',
  );

export const NHOM_LICH_HEN = ['SapToi', 'LichSu'] as const;
export type NhomLichHen = (typeof NHOM_LICH_HEN)[number];

/** "Sắp tới" = các trạng thái đang hoạt động (một nguồn: `ACTIVE_APPOINTMENT_STATES`); "Lịch sử" = ba trạng thái đã kết thúc (Q31). */
export const NHOM_STATES: Record<NhomLichHen, readonly PatientVisibleState[]> =
  {
    SapToi: ACTIVE_APPOINTMENT_STATES,
    LichSu: PATIENT_VISIBLE_STATES.filter(
      (state) => !isActiveAppointmentState(state),
    ),
  };

/**
 * Query của `GET /patient/appointments`. Kế thừa phân trang của `PageQueryDto`. Chủ sở hữu KHÔNG có ở đây (chỉ từ access token): `benhNhanId` hay
 * khoá lạ khác là 400 `TRUONG_KHONG_DUOC_PHEP` do `forbidNonWhitelisted`. Mọi tham số tuỳ chọn.
 */
export class PatientAppointmentsQueryDto extends PageQueryDto {
  @StateListParam(PATIENT_VISIBLE_STATES)
  trangThai?: PatientVisibleState[];

  @IsOptional()
  @IsIn(NHOM_LICH_HEN)
  nhom?: NhomLichHen;

  @VisitProfileFilterParam()
  hoSoNguoiThanId?: string;

  @IdFilterParam()
  bacSiId?: string;

  @IdFilterParam()
  chuyenKhoaId?: string;

  @CalendarDayParam()
  tuNgay?: string;

  @CalendarDayParam()
  @NotBeforeParam('tuNgay')
  denNgay?: string;

  @KeywordParam()
  q?: string;
}

/** Đầu vào của service: giá trị lấy từ DTO (getter `offset` mất khi chuyển đối tượng thường nên controller lấy ra). */
export interface PatientAppointmentsQuery {
  trangThai?: readonly PatientVisibleState[];
  nhom?: NhomLichHen;
  hoSoNguoiThanId?: string;
  bacSiId?: string;
  chuyenKhoaId?: string;
  tuNgay?: string;
  denNgay?: string;
  q?: string;
  page: number;
  pageSize: number;
  offset: number;
}

/**
 * Một dòng danh sách: ĐÚNG mười ba khoá (danh sách trắng, Q31). Không `lich_hen_id`, `benh_nhan_id`, `khung_gio_id`, `ho_so_nguoi_than_id`, không email hay SĐT
 * của bác sĩ (LSH-14, H10); `lyDoKham`, `thanhToan`, `hoanTien`, `thoiGianMayChu` thuộc chi tiết (`PatientAppointmentDetail`, B2). `thoiGian`, `hanThanhToan`: ISO 8601 UTC. Tiền: chuỗi decimal.
 */
export interface PatientAppointmentItem {
  maLichHen: string;
  trangThai: PatientVisibleState;
  thoiGian: string;
  bacSi: string;
  /** Mã ENUM `bac_si.chuc_danh` (không bao giờ `null`); nhãn do giao diện dựng (TQ-03) */
  chucDanhBacSi: ChucDanhBacSi;
  chuyenKhoa: string;
  chiNhanh: string;
  dichVu: string;
  nguoiKham: { hoTen: string; laBanThan: boolean };
  giaSnapshot: string;
  tienCoc: string;
  hanThanhToan: string | null;
  choPhepHuy: boolean;
}

/**
 * Một dòng của DANH SÁCH `GET /patient/appointments` (góp ý khảo sát 18/12/2026, G5): ĐÚNG mười bốn khoá = mười ba khoá của `PatientAppointmentItem` cộng `daDanhGia`. Khoá này CHỈ ở danh sách:
 * chi tiết trải lại `PatientAppointmentItem` nên vẫn đúng hai mươi mốt khoá (`coTheDanhGia` của chi tiết nằm ở `GET /patient/exam-records/:maLichHen` của module `doctor`).
 */
export interface PatientAppointmentListItem extends PatientAppointmentItem {
  /**
   * Có dòng `danh_gia_bac_si` cho lịch này hay không (cột `lich_hen_id` UNIQUE), kể cả đánh giá đã bị Quản trị viên ẩn (Q19: ẩn không cho đánh giá lại; cùng nghĩa với `daDanhGia` của
   * danh sách Hồ sơ khám bệnh). CHỈ có nghĩa khi lịch `HoanThanh`: mọi trạng thái khác luôn `false`, dù có dòng đánh giá (ví dụ lịch bị Quản trị viên override sau khi hoàn thành).
   * Không lộ nội dung đánh giá. Giao diện dùng để hiện nút "Đánh giá bác sĩ" ở hàng đã hoàn thành mà chưa đánh giá.
   */
  daDanhGia: boolean;
}

/**
 * Chi tiết MỘT lịch hẹn (task B2; PLAN booking 5.8, 5.9, L17; TRACKING 3.15.1): ĐÚNG hai mươi mốt khoá = mười ba khoá của một dòng danh sách (cùng hàm ánh xạ) cộng
 * `lyDoKham` (chuỗi hoặc `null`), `thanhToan` và `hoanTien` (`null` tới khi `payment` và `wallet` có, qua cổng), `thoiGianMayChu` (ISO 8601 UTC, giữ mili giây:
 * để giao diện bù lệch đồng hồ khi đếm ngược theo `hanThanhToan`), `moc` (booking B19: ba mốc `xacNhan`, `tiepDon`, `hoanThanh`) và hai khoá đổi lịch (reschedule B5: `choPhepDoiLich`, `yeuCauDoiLich`;
 * web đọc NGHIÊM, thiếu hay thừa một khoá là cả trang báo lỗi) và khoá của phiếu hẹn Bước 6 (booking UI6, B6-02: `diaChiChiNhanh`; B6-03: `nguoiKham.moiQuanHe`; `chucDanhBacSi` đã ở dòng danh sách).
 * Không `lich_hen_id`, `benh_nhan_id`, `khung_gio_id`, `ho_so_nguoi_than_id`, không email hay SĐT
 * của bác sĩ (LSH-14), không `lyDoHuy` (chờ F2, B12 và Figma `691:2` chốt: thêm khoá sau là cộng thêm), không `ly_do_yeu_cau`, id yêu cầu hay người xử lý.
 */
export interface PatientAppointmentDetail extends PatientAppointmentItem {
  /** Người khám của chi tiết = của dòng danh sách cộng quan hệ: mã ENUM `ho_so_nguoi_than.moi_quan_he` khi khám cho người thân, `null` đúng khi `laBanThan = true` */
  nguoiKham: PatientAppointmentItem['nguoiKham'] & {
    moiQuanHe: MoiQuanHeNguoiThan | null;
  };
  /** `chi_nhanh.dia_chi` nguyên văn (không bao giờ `null`) */
  diaChiChiNhanh: string;
  lyDoKham: string | null;
  thanhToan: PaymentView | null;
  hoanTien: RefundView | null;
  thoiGianMayChu: string;
  /** Mốc từng bước (booking B19): ISO 8601 UTC hoặc `null` từng bước; lịch cũ ba `null` */
  moc: StatusMilestones;
  /** Bệnh nhân bấm "Đổi lịch" hoặc "Gửi yêu cầu đổi lịch" được không: CÙNG bộ luật B2 với `choPhepDoi` của preview (reschedule B5) */
  choPhepDoiLich: boolean;
  /** Yêu cầu đổi lịch MỚI NHẤT của lịch (`thoi_diem_tao` lớn nhất, hoà thì id lớn nhất), hoặc `null` khi chưa có */
  yeuCauDoiLich: PatientRescheduleRequest | null;
}

/** Số lịch theo từng trạng thái hiển thị: đủ sáu khoá, trạng thái không có dòng nào là `0`. */
export type StatusCounts = Record<PatientVisibleState, number>;

export interface PatientAppointmentsPage extends Paged<PatientAppointmentListItem> {
  demTheoTrangThai: StatusCounts;
}

import type {
  LoaiTaiKhoan,
  TrangThaiTaiKhoan,
} from '../auth/entities/enums.js';
import type {
  PhamViQuanTri,
  TrangThaiLichHen,
} from '../admin/entities/enums.js';

type ConfigValue = number | number[];
type AccountState = { trang_thai: TrangThaiTaiKhoan };
type AppointmentState = { trang_thai: TrangThaiLichHen };
type BranchState = { chi_nhanh_id: string };
type EffectiveState = { hieu_luc_tu: string };
type ShiftName = 'CaSang' | 'CaChieu';
// Danh sách trắng cho yêu cầu nghỉ phép: không có lý do của Bác sĩ (Q34); ca = null khi nghỉ cả ngày.
type LeaveRequestFacts = {
  bac_si_id: string;
  ngay_bat_dau: string;
  ngay_ket_thuc: string;
  ca: ShiftName | null;
};
// Bốn trường hồ sơ khám được phép nằm trong nhật ký sửa hồ sơ (doctor-exam P2; PLAN doctor-exam 5.12). Chỉ trường CÓ ĐỔI mới được ghi (Q15).
type WithdrawalDecision<After extends 'DaDuyet' | 'TuChoi'> = {
  truoc: { trang_thai: 'ChoDuyet' };
  sau: { trang_thai: After };
  so_tien: string;
  ly_do?: string;
};
type ExamRecordFacts = Partial<
  Record<
    'trieu_chung' | 'chan_doan_so_bo' | 'huong_xu_ly' | 'ngay_tai_kham_du_kien',
    string | null
  >
>;
// Một bên của lần đổi lịch hộ (reschedule P2; PLAN reschedule 5.11): mã công khai của lịch (`CLX-yyyyMMdd-XXXXX`, không phải id) và giờ hẹn ISO-8601 có múi giờ.
type RescheduleSnapshot = { ma_lich_hen: string; thoi_gian: string };
// Xử lý yêu cầu đổi lịch ngoài chính sách: yêu cầu luôn đi từ `ChoDuyet` sang MỘT trong hai kết quả; ghi chú của người xử lý 1–255 ký tự (Q7 g).
type RequestHandling<After extends 'DaDuyet' | 'TuChoi'> = {
  truoc: { trang_thai: 'ChoDuyet' };
  sau: { trang_thai: After };
  ghi_chu: string;
  ma_lich_hen_cu: string;
};

interface ChangeMap {
  TaoTaiKhoanNhanSu: {
    loai_tai_khoan: Exclude<LoaiTaiKhoan, 'BenhNhan'>;
    chi_nhanh_id: string | null;
    pham_vi?: PhamViQuanTri;
  };
  KhoaTaiKhoan: {
    truoc: AccountState;
    sau: AccountState;
    phien_thu_hoi: number;
  };
  MoKhoaTaiKhoan: {
    truoc: AccountState;
    sau: AccountState;
    phien_thu_hoi: number;
  };
  MoKhoaNoShow: {
    truoc: { khoa_dat_lich_do_no_show: true };
    sau: { khoa_dat_lich_do_no_show: false };
    so_lan_no_show: number;
  };
  DoiChiNhanhBacSi: { truoc: BranchState; sau: BranchState };
  // Đổi phạm vi dữ liệu: chi nhánh của Lễ tân hoặc của Quản trị viên Chi nhánh. `branchId` là chi nhánh MỚI.
  DoiQuyen: { truoc: BranchState; sau: BranchState };
  DuyetThayDoiChiNhanh: {
    hieu_luc_tu: string;
    so_ngay_bao_truoc: number;
    nguoi_de_xuat_id: string;
    so_lich_hen_anh_huong: number;
    so_ca_anh_huong: number;
  };
  TuChoiThayDoiChiNhanh: { ly_do_tu_choi: string; nguoi_de_xuat_id: string };
  RutThayDoiChiNhanh: { nguoi_de_xuat_id: string };
  HuyThayDoiChiNhanh: {
    ly_do_huy: string;
    hieu_luc_tu: string;
    qua_han: boolean;
    so_benh_nhan_da_bao: number;
  };
  DoiHieuLucThayDoiChiNhanh: {
    truoc: EffectiveState;
    sau: EffectiveState;
    so_lan_doi_hieu_luc: number;
    so_benh_nhan_thong_bao_lai: number;
  };
  CapNhatCauHinh: {
    truoc: Record<string, ConfigValue | null>;
    sau: Record<string, ConfigValue>;
    ly_do: string;
  };
  PhanCongLichLamViec: {
    tu_ngay: string;
    den_ngay: string;
    thu_trong_tuan: number[];
    ca: ShiftName[];
    so_ca: number;
  };
  GoLichLamViec: {
    bac_si_id: string;
    ngay: string;
    ca: ShiftName;
    so_khung_gio: number;
  };
  DuyetNghiPhep: LeaveRequestFacts;
  TuChoiNghiPhep: LeaveRequestFacts & { ly_do_tu_choi: string };
  // Quản trị viên override trạng thái lịch hẹn (booking B14, Q24): chỉ trạng thái trước và sau cùng lý do của Admin (1–255);
  // không tên, SĐT, email bệnh nhân; khung giờ, số hoàn, no-show là hệ quả suy ra nên không ghi.
  OverrideLichHen: {
    truoc: AppointmentState;
    sau: AppointmentState;
    ly_do: string;
  };
  // Bác sĩ sửa lại hồ sơ khám SAU khi lịch Hoàn thành (doctor-exam P2; Q3, Q15): chỉ các trường có đổi, hai bên cùng tập khoá; không tên, SĐT, email.
  // CÓ NỘI DUNG KHÁM (dữ liệu sức khoẻ, L3): màn "Nhật ký hành động" của `admin` [SAU] phải che nội dung này hoặc chỉ cho Toàn hệ thống.
  // `branchId` của entry là chi nhánh của LỊCH (để Quản trị viên chi nhánh lọc), `targetId` là `ho_so_kham_id`.
  SuaGhiChuKham: { truoc: ExamRecordFacts; sau: ExamRecordFacts };
  // Quản trị viên ẩn đánh giá bác sĩ (doctor-exam P2; Q8): lý do 10–255 ký tự; KHÔNG nhận xét, không tên người đánh giá.
  // `branchId` là chi nhánh của LỊCH được đánh giá, `targetId` là `danh_gia_bac_si_id`, `bac_si_id` là bác sĩ được đánh giá.
  AnDanhGia: {
    truoc: { bi_an: false };
    sau: { bi_an: true };
    ly_do: string;
    bac_si_id: string;
  };
  // ----- payment P5 (PLAN payment 5.6, 5.8; Q17, L5): danh sách trắng chỉ số tiền, lý do, trạng thái; KHÔNG tên, SĐT, email, số tài khoản ngân hàng.
  // Tiền là chuỗi decimal hai chữ số (`'150000.00'`), > 0, vừa `decimal(12,2)`; giới hạn lý do ở `AUDIT_PAYMENT_LIMITS` (`[đề xuất]`, Trung chốt 18/11/2026).
  // Hoàn tiền đặc biệt (B13): `targetId` là khoản thanh toán được hoàn, `branchId` là chi nhánh của LỊCH GỐC (luôn có).
  HoanTienDacBiet: { so_tien: string; ly_do: string };
  // Quản trị viên xử lý nạp ví chưa cộng (B15): `targetId` là giao dịch nạp, `branchId` null (ví không thuộc chi nhánh). `ket_qua` dùng lại ENUM `ket_qua_doi_soat`;
  // `ly_do` BẮT BUỘC khi `KhongTheXuLy` và KHÔNG có khi `ThanhCong` (union dưới đây buộc điều đó ngay khi viết mã).
  XuLyNapViChuaCong:
    | { ket_qua: 'ThanhCong'; so_tien: string }
    | { ket_qua: 'KhongTheXuLy'; so_tien: string; ly_do: string };
  // Quản trị viên duyệt hoặc từ chối yêu cầu rút tiền (B12): `targetId` là `yeu_cau_rut_tien_id`, `branchId` null. `ly_do` là `ghiChu` tuỳ chọn của Quản trị viên (L11).
  DuyetRutTien: WithdrawalDecision<'DaDuyet'>;
  TuChoiRutTien: WithdrawalDecision<'TuChoi'>;
  // ----- reschedule P2 (PLAN reschedule 5.11; Q6, Q9): danh sách trắng mã lịch, giờ hẹn, lý do hay ghi chú của nhân sự; KHÔNG tên, SĐT, email của Bệnh nhân.
  // Lễ tân đổi hộ (B7): `targetId` là id lịch CŨ, `branchId` là chi nhánh của LỊCH (luôn có). `ly_do` 1–255 (`AUDIT_RESCHEDULE_LIMITS`).
  DoiLichHo: {
    truoc: RescheduleSnapshot;
    sau: RescheduleSnapshot;
    ly_do: string;
  };
  // Lễ tân hoặc Quản trị viên xử lý yêu cầu đổi lịch ngoài chính sách (B9): `targetId` là id yêu cầu, `branchId` là chi nhánh của lịch gốc.
  // `ma_lich_hen_moi` BẮT BUỘC khi duyệt và KHÔNG có khi từ chối (union dưới đây buộc điều đó ngay khi viết mã; khung giờ thật suy ra từ lịch mới).
  XuLyDoiLichNgoaiChinhSach:
    | (RequestHandling<'DaDuyet'> & { ma_lich_hen_moi: string })
    | (RequestHandling<'TuChoi'> & { ma_lich_hen_moi?: never });
}

export type AuditAction = keyof ChangeMap;

// Bảng tra đối tượng theo hành động: mỗi hành động một dòng (thêm hành động mới mà quên dòng ở đây
// thì tsc báo lỗi vì TargetFor<A> không tìm được khoá). Thay cho chuỗi điều kiện lồng nhau trước đây,
// vốn rơi mặc định về 'yeu_cau_thay_doi_chi_nhanh' nên hành động mới dễ bị gán sai đối tượng.
interface TargetMap {
  TaoTaiKhoanNhanSu: 'tai_khoan';
  KhoaTaiKhoan: 'tai_khoan';
  MoKhoaTaiKhoan: 'tai_khoan';
  MoKhoaNoShow: 'benh_nhan';
  DoiChiNhanhBacSi: 'tai_khoan';
  DoiQuyen: 'tai_khoan';
  DuyetThayDoiChiNhanh: 'yeu_cau_thay_doi_chi_nhanh';
  TuChoiThayDoiChiNhanh: 'yeu_cau_thay_doi_chi_nhanh';
  RutThayDoiChiNhanh: 'yeu_cau_thay_doi_chi_nhanh';
  HuyThayDoiChiNhanh: 'yeu_cau_thay_doi_chi_nhanh';
  DoiHieuLucThayDoiChiNhanh: 'yeu_cau_thay_doi_chi_nhanh';
  CapNhatCauHinh: 'cau_hinh_he_thong';
  PhanCongLichLamViec: 'tai_khoan';
  GoLichLamViec: 'lich_lam_viec';
  DuyetNghiPhep: 'yeu_cau_nghi_phep';
  TuChoiNghiPhep: 'yeu_cau_nghi_phep';
  OverrideLichHen: 'lich_hen';
  SuaGhiChuKham: 'ho_so_kham';
  AnDanhGia: 'danh_gia_bac_si';
  HoanTienDacBiet: 'giao_dich_thanh_toan';
  XuLyNapViChuaCong: 'giao_dich_thanh_toan';
  DuyetRutTien: 'yeu_cau_rut_tien';
  TuChoiRutTien: 'yeu_cau_rut_tien';
  DoiLichHo: 'lich_hen';
  XuLyDoiLichNgoaiChinhSach: 'yeu_cau_doi_lich_ngoai_chinh_sach';
}
type TargetFor<A extends AuditAction> = TargetMap[A];

// Discriminated union giữ action/target/payload khớp nhau ngay khi consumer viết mã.
export type AuditEntry = {
  [A in AuditAction]: {
    actorId: string;
    branchId: string | null;
    action: A;
    targetType: TargetFor<A>;
    targetId: string;
    result: 'ThanhCong' | 'ThatBai';
    changes: ChangeMap[A];
  };
}[AuditAction];

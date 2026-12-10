import { DoiLich1793966400000 } from './1793966400000-doi-lich.js';
import { TaoBangNhacLichHen1794052800000 } from './1794052800000-tao-bang-nhac-lich-hen.js';
import { ChiMucThongBaoTaiKhoan1794139200000 } from './1794139200000-chi-muc-thong-bao-tai-khoan.js';
import { TaoBangChat1794225600000 } from './1794225600000-tao-bang-chat.js';
import { ChiMucTinNhanNguoiGui1794312000000 } from './1794312000000-chi-muc-tin-nhan-nguoi-gui.js';
import { TaoBangBaiViet1794398400000 } from './1794398400000-tao-bang-bai-viet.js';
import { AnhDaiDienBaiViet1794484800000 } from './1794484800000-anh-dai-dien-bai-viet.js';
import { MoTaNhomVaDichVu1794571200000 } from './1794571200000-mo-ta-nhom-va-dich-vu.js';
import { AnhDaiDienTaiKhoan1794657600000 } from './1794657600000-anh-dai-dien-tai-khoan.js';
import { DichVuChuyenKhoa1794744000000 } from './1794744000000-dich-vu-chuyen-khoa.js';
import { MocThoiGianLichHen1793793600000 } from './1793793600000-moc-thoi-gian-lich-hen.js';
import { NghiTheoCaNhieuNgay1793880000000 } from './1793880000000-nghi-theo-ca-nhieu-ngay.js';
import { NhatKyPhanCongNghiPhep1793361600000 } from './1793361600000-nhat-ky-phan-cong-nghi-phep.js';
import { TaoBangAnh1793188800000 } from './1793188800000-tao-bang-anh.js';
import { TaoBangAuth1793001600000 } from './1793001600000-tao-bang-auth.js';
import { TaoBangDanhMuc1793024340000 } from './1793024340000-tao-bang-danh-muc.js';
import { TaoBangHoSoKham1793620800000 } from './1793620800000-tao-bang-ho-so-kham.js';
import { TaoBangMocHoanTien1793534400000 } from './1793534400000-tao-bang-moc-hoan-tien.js';
import { TaoBangNghiPhep1793275200000 } from './1793275200000-tao-bang-nghi-phep.js';
import { TaoBangNhanSu1793080000000 } from './1793080000000-tao-bang-nhan-su.js';
import { TaoBangThanhToanVi1793707200000 } from './1793707200000-tao-bang-thanh-toan-vi.js';
import { TaoBangVanHanh1793090000000 } from './1793090000000-tao-bang-van-hanh.js';
import { ThongBaoLichHen1793448000000 } from './1793448000000-thong-bao-lich-hen.js';

// Sổ đăng ký migration, theo thứ tự thời gian. Thêm migration mới vào CUỐI mảng với timestamp lớn hơn;
// bài test registry.spec.ts báo lỗi nếu có file migration chưa được đăng ký hoặc sai thứ tự.
export const MIGRATIONS = [
  TaoBangAuth1793001600000,
  TaoBangDanhMuc1793024340000,
  TaoBangNhanSu1793080000000,
  TaoBangVanHanh1793090000000,
  TaoBangAnh1793188800000,
  TaoBangNghiPhep1793275200000,
  NhatKyPhanCongNghiPhep1793361600000,
  ThongBaoLichHen1793448000000,
  TaoBangMocHoanTien1793534400000,
  TaoBangHoSoKham1793620800000,
  TaoBangThanhToanVi1793707200000,
  MocThoiGianLichHen1793793600000,
  NghiTheoCaNhieuNgay1793880000000,
  DoiLich1793966400000,
  TaoBangNhacLichHen1794052800000,
  ChiMucThongBaoTaiKhoan1794139200000,
  TaoBangChat1794225600000,
  ChiMucTinNhanNguoiGui1794312000000,
  TaoBangBaiViet1794398400000,
  AnhDaiDienBaiViet1794484800000,
  MoTaNhomVaDichVu1794571200000,
  AnhDaiDienTaiKhoan1794657600000,
  DichVuChuyenKhoa1794744000000,
];

import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { DoctorRepository } from '../../admin/doctors/doctor.repository.js';
import type { ChucDanhBacSi, HocViBacSi } from '../../admin/entities/enums.js';
import { AUTH_ERROR_CODES } from '../../auth/auth.constants.js';

/** Đúng sáu khoá của GET /doctor/profile. Chi nhánh, họ tên, email đã có ở GET /profile nên không lặp lại ở đây. */
export interface DoctorSelfProfile {
  chucDanh: ChucDanhBacSi;
  hocVi: HocViBacSi;
  soNamKinhNghiem: number;
  chuyenKhoa: { ten: string };
  /** Giá dịch vụ khám chính + phụ phí, chuỗi decimal như DB */
  giaKham: string;
  moTaChuyenMon: string | null;
}

/**
 * Hồ sơ chuyên môn của CHÍNH bác sĩ đang đăng nhập (ảnh đại diện PR2b). Chỉ đọc: chuyên môn do Quản trị viên sửa.
 * Dùng lại câu đọc của trang quản trị (`DoctorRepository.get`) để giá khám tính cùng một cách ở mọi nơi; KHÔNG lọc theo
 * điều kiện công khai: bác sĩ chưa công khai vẫn xem được hồ sơ của mình.
 */
@Injectable()
export class DoctorSelfProfileService {
  constructor(
    @Inject(DoctorRepository) private readonly doctors: DoctorRepository,
  ) {}

  async get(accountId: string): Promise<DoctorSelfProfile> {
    // Không phạm vi chi nhánh: chỉ đọc hàng của chính tài khoản trong token
    const detail = await this.doctors.get(accountId, undefined);
    if (detail === null) {
      // Guard đã xác nhận đây là tài khoản BacSi mà không có hàng bac_si: dữ liệu lệch, để bộ lọc lỗi trả 500
      throw new Error(
        `Dữ liệu lệch: tài khoản ${accountId} loại BacSi thiếu hàng bac_si`,
      );
    }
    // Tài khoản có thể bị ngừng ngay sau khi guard kiểm
    if (detail.trangThaiTaiKhoan !== 'DangHoatDong') {
      throw new UnauthorizedException(AUTH_ERROR_CODES.SESSION_INACTIVE);
    }
    // Chọn từng khoá: `DoctorDetail` còn có email, SĐT, mã và ảnh cũ, không được trải ra ngoài
    return {
      chucDanh: detail.chucDanh,
      hocVi: detail.hocVi,
      soNamKinhNghiem: detail.soNamKinhNghiem,
      chuyenKhoa: { ten: detail.chuyenKhoa.ten },
      giaKham: detail.giaKham,
      moTaChuyenMon: detail.moTaChuyenMon,
    };
  }
}

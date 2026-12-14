import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { AUTH_ERROR_CODES } from '../auth.constants.js';
import type { LoaiTaiKhoan } from '../entities/enums.js';
import { TaiKhoanRepository } from '../repositories/tai-khoan.repository.js';

/**
 * Thân phản hồi `GET /auth/me`: ĐÚNG bốn trường này (danh sách trắng, DN-23). Không email, số điện thoại, băm hay dữ liệu đăng ký.
 * `taiKhoanId` (chuỗi chữ số vì cột là bigint) là mã của CHÍNH người gọi, thêm ngày 14/12/2026 để web gắn kho đặt lịch tạm (`sessionStorage`)
 * với đúng tài khoản thay cho băm họ tên (hai tài khoản trùng họ tên không còn thấy kho của nhau). Nó chỉ là nhãn so sánh phía trình duyệt,
 * KHÔNG phải quyền: backend vẫn chỉ xác thực bằng access token.
 */
export interface MeResponse {
  taiKhoanId: string;
  vaiTro: LoaiTaiKhoan;
  hoTen: string;
  daXacMinhEmail: boolean;
}

/**
 * GET /auth/me (task A15; PLAN 5.1; TRACKING A15-A…). Chỉ ĐỌC: một câu SELECT thường, không giao dịch, không khoá, không đụng phiên hay cookie.
 * Bốn trường lấy từ CÙNG một hàng nên luôn nhất quán với nhau (mã tài khoản cũng lấy ở hàng này, không từ `user.accountId` của guard);
 * vai trò không lấy từ `user.role` của guard để không có hai nguồn cho một hàng.
 * Guard vừa kiểm tài khoản nhưng hàng có thể biến mất hoặc bị ngưng ngay sau đó (job dọn, admin khoá): khi ấy 401 như A13, không 500, thân lỗi không có mã tài khoản.
 */
@Injectable()
export class MeService {
  constructor(
    @Inject(DataSource) private readonly dataSource: DataSource,
    @Inject(TaiKhoanRepository) private readonly accounts: TaiKhoanRepository,
  ) {}

  async getProfile(accountId: string): Promise<MeResponse> {
    const account = await this.accounts.findProfile(
      this.dataSource.manager,
      accountId,
    );
    if (account?.trangThai !== 'DangHoatDong') {
      throw new UnauthorizedException(AUTH_ERROR_CODES.SESSION_INACTIVE);
    }
    return {
      taiKhoanId: account.taiKhoanId,
      vaiTro: account.loaiTaiKhoan,
      hoTen: account.hoTen,
      daXacMinhEmail: account.daXacMinhEmail,
    };
  }
}

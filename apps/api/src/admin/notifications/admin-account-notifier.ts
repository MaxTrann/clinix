import { Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import { nowVN, toSecond } from '../../common/time/time.js';
import { toSingleLine } from '../../mail/mail-safety.js';

// Thông báo cho chủ tài khoản khi Quản trị viên mở lại đặt lịch sau vắng mặt hoặc đổi chi nhánh của nhân sự (Đại chốt 17/12/2026). CHỈ trong ứng dụng, không thư.
// Ghi bằng `em` của NGƯỜI GỌI nên cùng commit và cùng rollback với thay đổi.

/** Mã sự kiện (`thong_bao.loai_su_kien`). */
export const ADMIN_ACCOUNT_NOTIFICATION_EVENTS = {
  NO_SHOW_UNLOCKED: 'MoKhoaDatLich',
  BRANCH_TRANSFERRED: 'DoiChiNhanhNhanSu',
} as const;

// Tài khoản đang khóa hay chờ kích hoạt không nhận: SELECT không ra hàng nào thì không chèn gì
const INSERT_SQL = `INSERT INTO thong_bao (tai_khoan_id, noi_dung, loai_su_kien, thoi_diem_tao)
SELECT tai_khoan_id, ?, ?, ? FROM tai_khoan WHERE tai_khoan_id = ? AND trang_thai = 'DangHoatDong'`;

@Injectable()
export class AdminAccountNotifier {
  async notifyNoShowUnlocked(
    em: EntityManager,
    taiKhoanId: string,
  ): Promise<void> {
    await this.insert(
      em,
      taiKhoanId,
      ADMIN_ACCOUNT_NOTIFICATION_EVENTS.NO_SHOW_UNLOCKED,
      'Bạn có thể đặt lịch khám trực tuyến trở lại.',
    );
  }

  /** `chiNhanhId` là chi nhánh MỚI; câu nêu tên chi nhánh đó. */
  async notifyBranchTransferred(
    em: EntityManager,
    taiKhoanId: string,
    chiNhanhId: string,
  ): Promise<void> {
    const rows = await em.query<{ ten: string }[]>(
      'SELECT ten FROM chi_nhanh WHERE chi_nhanh_id = ?',
      [chiNhanhId],
    );
    const ten = rows[0]?.ten;
    // Người gọi đã kiểm chi nhánh tồn tại trong cùng giao dịch: thiếu là lỗi lập trình, hoàn tác
    if (ten === undefined) throw new Error('chi nhánh mới không còn');
    await this.insert(
      em,
      taiKhoanId,
      ADMIN_ACCOUNT_NOTIFICATION_EVENTS.BRANCH_TRANSFERRED,
      `Bạn được chuyển sang chi nhánh ${toSingleLine(ten, 200)}.`,
    );
  }

  private async insert(
    em: EntityManager,
    taiKhoanId: string,
    loaiSuKien: string,
    noiDung: string,
  ): Promise<void> {
    await em.query(INSERT_SQL, [
      noiDung,
      loaiSuKien,
      toSecond(nowVN()),
      taiKhoanId,
    ]);
  }
}

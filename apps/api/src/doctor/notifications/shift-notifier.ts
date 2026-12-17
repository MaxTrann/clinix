import { Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import { nowVN, toSecond } from '../../common/time/time.js';
import { formatDate, SHIFT_LABELS } from './leave-notifier.js';

// Thông báo cho Bác sĩ khi Quản trị viên phân công hoặc gỡ ca (Đại chốt 17/12/2026). CHỈ trong ứng dụng, không thư.
// Ghi bằng `em` của NGƯỜI GỌI nên cùng commit và cùng rollback với lần phân công, gỡ ca.

/** Mã sự kiện (`thong_bao.loai_su_kien`). */
export const SHIFT_NOTIFICATION_EVENTS = {
  CHANGED: 'LichLamViecThayDoi',
} as const;

// Bác sĩ đang khóa hay chờ kích hoạt không nhận: SELECT không ra hàng nào thì không chèn gì
const INSERT_SQL = `INSERT INTO thong_bao (tai_khoan_id, noi_dung, loai_su_kien, thoi_diem_tao)
SELECT tai_khoan_id, ?, ?, ? FROM tai_khoan WHERE tai_khoan_id = ? AND trang_thai = 'DangHoatDong'`;

@Injectable()
export class ShiftNotifier {
  /**
   * MỘT thông báo cho MỘT Bác sĩ trong một lần phân công (không phải mỗi ca một tin). `cacNgay` là ngày (`YYYY-MM-DD`) của từng ca vừa tạo cho Bác sĩ đó:
   * khoảng ngày trong câu là khoảng của ca THẬT, không phải khoảng Quản trị viên chọn trên biểu mẫu.
   */
  async notifyAssigned(
    em: EntityManager,
    bacSiId: string,
    cacNgay: readonly string[],
  ): Promise<void> {
    const sorted = [...cacNgay].sort(); // `YYYY-MM-DD` sắp theo chữ cũng là sắp theo ngày
    const first = formatDate(sorted[0] as string);
    const last = formatDate(sorted[sorted.length - 1] as string);
    const when = first === last ? `ngày ${first}` : `từ ${first} đến ${last}`;
    await this.insert(
      em,
      bacSiId,
      `Bạn được phân công ${String(sorted.length)} ca ${when}.`,
    );
  }

  /** Gỡ MỘT ca: nêu ca và ngày. */
  async notifyRemoved(
    em: EntityManager,
    bacSiId: string,
    ca: keyof typeof SHIFT_LABELS,
    ngay: string,
  ): Promise<void> {
    await this.insert(
      em,
      bacSiId,
      `Bạn đã được gỡ khỏi ${SHIFT_LABELS[ca]} ngày ${formatDate(ngay)}.`,
    );
  }

  private async insert(
    em: EntityManager,
    bacSiId: string,
    noiDung: string,
  ): Promise<void> {
    await em.query(INSERT_SQL, [
      noiDung,
      SHIFT_NOTIFICATION_EVENTS.CHANGED,
      toSecond(nowVN()),
      bacSiId,
    ]);
  }
}

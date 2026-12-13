import { Inject, Injectable } from '@nestjs/common';
import { DataSource, type EntityManager } from 'typeorm';
import type { LoaiTaiKhoan } from '../../auth/entities/enums.js';
import { ACCOUNT_FROM_SQL } from '../accounts/account-visibility.js';
import type { PhamViQuanTri } from '../entities/enums.js';

export interface BranchTarget {
  loaiTaiKhoan: LoaiTaiKhoan;
  phamViQuanTri: PhamViQuanTri | null;
  /** Chi nhánh hiện tại của Lễ tân hoặc Quản trị viên; null với các loại còn lại. */
  chiNhanhId: string | null;
}

/** Hai loại tài khoản đổi được chi nhánh ở đây. */
export type BranchHolder = 'LeTan' | 'QuanTriVien';

@Injectable()
export class AccountBranchRepository {
  constructor(@Inject(DataSource) private readonly db: DataSource) {}

  transaction<T>(work: (manager: EntityManager) => Promise<T>): Promise<T> {
    return this.db.transaction('READ COMMITTED', work);
  }

  /** Đọc đích và khoá hàng `tai_khoan`, để hai lần đổi cùng một tài khoản xếp hàng. */
  async lockTarget(
    manager: EntityManager,
    id: string,
  ): Promise<BranchTarget | null> {
    const rows: BranchTarget[] = await manager.query(
      `SELECT t.loai_tai_khoan AS loaiTaiKhoan, qv.pham_vi_quan_tri AS phamViQuanTri,
         CAST(CASE t.loai_tai_khoan WHEN 'LeTan' THEN le.chi_nhanh_id
           WHEN 'QuanTriVien' THEN qv.chi_nhanh_id END AS CHAR) AS chiNhanhId
       FROM ${ACCOUNT_FROM_SQL}
       WHERE t.tai_khoan_id = ? FOR UPDATE OF t`,
      [id],
    );
    return rows[0] ?? null;
  }

  async branchExists(
    manager: EntityManager,
    branchId: string,
  ): Promise<boolean> {
    const rows: unknown[] = await manager.query(
      'SELECT 1 FROM chi_nhanh WHERE chi_nhanh_id = ?',
      [branchId],
    );
    return rows.length > 0;
  }

  async setBranch(
    manager: EntityManager,
    holder: BranchHolder,
    id: string,
    branchId: string,
  ): Promise<void> {
    const table = holder === 'LeTan' ? 'le_tan' : 'quan_tri_vien';
    await manager.query(
      `UPDATE ${table} SET chi_nhanh_id = ? WHERE tai_khoan_id = ?`,
      [branchId, id],
    );
  }
}

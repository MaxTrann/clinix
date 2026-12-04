import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { DataSource, type EntityManager } from 'typeorm';
import { AppException } from '../errors/app.exception.js';
import { toSecond } from '../time/time.js';
import type { UploadPurpose } from './anh-tai-len.entity.js';
import { SPECIALTY_IMAGE_POLICY as P } from './upload-policy.js';

export interface CleanupItem {
  id: string;
  publicId: string;
  token: string;
}
interface UploadRow {
  anh_tai_len_id: string;
  public_id: string;
  secure_url: string | null;
  nguoi_tai_len_id: string;
  muc_dich: string;
  trang_thai: string;
  upload_xac_nhan_luc: Date | null;
  het_han_gan_luc: Date;
}

// Bảng giữ khóa ngoại `anh_tai_len_id` (chủ sở hữu của ảnh) và mục đích ảnh tương ứng. CHỈ hằng dưới đây được ghép vào SQL (tên bảng, tên cột), không bao giờ giá trị từ client.
interface ImageOwner {
  readonly table: 'chuyen_khoa' | 'bai_viet' | 'tai_khoan';
  readonly idColumn: 'chuyen_khoa_id' | 'bai_viet_id' | 'tai_khoan_id';
  readonly purpose: UploadPurpose;
  /** `true` thì khi đổi ảnh ghi luôn `cap_nhat_lan_cuoi` bằng đồng hồ ứng dụng (bài viết; chuyên khoa không có cột này). */
  readonly touchUpdatedAt: boolean;
}
const SPECIALTY_OWNER: ImageOwner = {
  table: 'chuyen_khoa',
  idColumn: 'chuyen_khoa_id',
  purpose: 'ChuyenKhoa',
  touchUpdatedAt: false,
};
const ARTICLE_OWNER: ImageOwner = {
  table: 'bai_viet',
  idColumn: 'bai_viet_id',
  purpose: 'BaiViet',
  touchUpdatedAt: true,
};
const ACCOUNT_OWNER: ImageOwner = {
  table: 'tai_khoan',
  idColumn: 'tai_khoan_id',
  purpose: 'AnhDaiDien',
  touchUpdatedAt: false,
};

@Injectable()
export class UploadRepository {
  constructor(@Inject(DataSource) private readonly db: DataSource) {}

  async isSystemAdmin(accountId: string): Promise<boolean> {
    const rows: { tai_khoan_id: string }[] = await this.db.query(
      `SELECT q.tai_khoan_id FROM quan_tri_vien q JOIN tai_khoan t ON t.tai_khoan_id=q.tai_khoan_id
       WHERE q.tai_khoan_id=? AND q.pham_vi_quan_tri='ToanHeThong' AND t.loai_tai_khoan='QuanTriVien' AND t.trang_thai='DangHoatDong'`,
      [accountId],
    );
    return rows.length === 1;
  }

  async createPending(
    id: string,
    publicId: string,
    accountId: string,
    now: Date,
    expires: Date,
    purpose: UploadPurpose = 'ChuyenKhoa',
  ): Promise<void> {
    await this.db.query(
      `INSERT INTO anh_tai_len (anh_tai_len_id,public_id,nguoi_tai_len_id,muc_dich,tao_luc,het_han_gan_luc) VALUES (?,?,?,?,?,?)`,
      [id, publicId, accountId, purpose, toSecond(now), toSecond(expires)],
    );
  }

  async confirm(id: string, url: string, now: Date): Promise<void> {
    const result: { affectedRows: number } = await this.db.query(
      `UPDATE anh_tai_len SET secure_url=?,upload_xac_nhan_luc=?,ma_loi_cuoi=NULL WHERE anh_tai_len_id=? AND trang_thai='ChuaGan' AND upload_xac_nhan_luc IS NULL`,
      [url, toSecond(now), id],
    );
    if (result.affectedRows !== 1) throw new Error('UPLOAD_CONFIRM_CONFLICT');
  }

  async markUnknown(id: string): Promise<void> {
    await this.db.query(
      `UPDATE anh_tai_len SET ma_loi_cuoi='UPLOAD_CAN_KIEM_TRA' WHERE anh_tai_len_id=? AND upload_xac_nhan_luc IS NULL`,
      [id],
    );
  }

  // B1 gọi TRONG giao dịch lưu chuyên khoa, dùng cùng manager; không có network ở đây.
  async assignSpecialty(
    manager: EntityManager,
    specialtyId: string,
    accountId: string,
    imageId: string | null | undefined,
    now: Date,
  ): Promise<void> {
    await this.assignImage(
      SPECIALTY_OWNER,
      manager,
      specialtyId,
      accountId,
      imageId,
      now,
    );
  }

  // article B4: gắn / thay / gỡ ảnh đại diện bài viết, gọi TRONG giao dịch lưu bài (cùng manager). Cùng luật với chuyên khoa, khác mục đích ('BaiViet').
  async assignArticle(
    manager: EntityManager,
    articleId: string,
    accountId: string,
    imageId: string | null | undefined,
    now: Date,
  ): Promise<void> {
    await this.assignImage(
      ARTICLE_OWNER,
      manager,
      articleId,
      accountId,
      imageId,
      now,
    );
  }

  // Ảnh đại diện người dùng: chủ sở hữu CŨNG là người tải (một `accountId`), nên ảnh người khác tải lên không gắn được. `null` = bỏ ảnh.
  async assignAccountAvatar(
    manager: EntityManager,
    accountId: string,
    imageId: string | null,
    now: Date,
  ): Promise<void> {
    await this.assignImage(
      ACCOUNT_OWNER,
      manager,
      accountId,
      accountId,
      imageId,
      now,
    );
  }

  // Lõi dùng chung của assignSpecialty, assignArticle và assignAccountAvatar. `imageId`: undefined = giữ nguyên, null = gỡ, chuỗi = gắn ảnh đó.
  private async assignImage(
    owner: ImageOwner,
    manager: EntityManager,
    ownerId: string,
    accountId: string,
    imageId: string | null | undefined,
    now: Date,
  ): Promise<void> {
    if (imageId === undefined) return;
    if (!manager.queryRunner?.isTransactionActive)
      throw new Error('UPLOAD_ASSIGN_REQUIRES_TRANSACTION');
    const rows: { anh_tai_len_id: string | null }[] = await manager.query(
      `SELECT anh_tai_len_id FROM ${owner.table} WHERE ${owner.idColumn}=? FOR UPDATE`,
      [ownerId],
    );
    const current = rows[0];
    if (!current) throw new AppException(404, 'KHONG_TIM_THAY');
    if (imageId !== null && current.anh_tai_len_id === imageId) return;
    // Khóa theo thứ tự cố định khi thay ảnh, tránh hai lần thay khóa ngược nhau.
    const ids = [
      ...new Set(
        [current.anh_tai_len_id, imageId].filter(
          (id): id is string => id !== null,
        ),
      ),
    ].sort();
    for (const id of ids)
      await manager.query(
        'SELECT anh_tai_len_id FROM anh_tai_len WHERE anh_tai_len_id=? FOR UPDATE',
        [id],
      );
    if (imageId !== null) {
      const images: UploadRow[] = await manager.query(
        'SELECT * FROM anh_tai_len WHERE anh_tai_len_id=?',
        [imageId],
      );
      const image = images[0];
      if (
        !image ||
        String(image.nguoi_tai_len_id) !== accountId ||
        image.muc_dich !== owner.purpose ||
        image.trang_thai !== 'ChuaGan' ||
        !image.upload_xac_nhan_luc ||
        !image.secure_url ||
        image.het_han_gan_luc.getTime() <= now.getTime()
      ) {
        throw new AppException(400, 'ANH_TAI_LEN_KHONG_HOP_LE');
      }
      await manager.query(
        `UPDATE anh_tai_len SET trang_thai='DaGan' WHERE anh_tai_len_id=?`,
        [imageId],
      );
    }
    // Bỏ đường dẫn cũ khi chủ động thay/gỡ, tránh fallback làm ảnh đã gỡ xuất hiện lại.
    await manager.query(
      `UPDATE ${owner.table} SET anh_tai_len_id=?,anh_dai_dien=NULL${owner.touchUpdatedAt ? ',cap_nhat_lan_cuoi=?' : ''} WHERE ${owner.idColumn}=?`,
      owner.touchUpdatedAt
        ? [imageId, toSecond(now), ownerId]
        : [imageId, ownerId],
    );
    if (current.anh_tai_len_id)
      await manager.query(
        `UPDATE anh_tai_len SET trang_thai='ChoXoa',thu_xoa_lai_luc=? WHERE anh_tai_len_id=?`,
        [toSecond(now), current.anh_tai_len_id],
      );
  }

  /** Ảnh đại diện đang gắn của một tài khoản (chỉ đọc `anh_tai_len`, không đụng cột cũ); `null` khi chưa có. */
  async findAccountAvatar(
    accountId: string,
  ): Promise<{ id: string; url: string } | null> {
    const rows: { id: string; url: string }[] = await this.db.query(
      'SELECT a.anh_tai_len_id AS id, a.secure_url AS url FROM tai_khoan t JOIN anh_tai_len a ON a.anh_tai_len_id=t.anh_tai_len_id WHERE t.tai_khoan_id=?',
      [accountId],
    );
    return rows[0] ?? null;
  }

  async claimCleanup(now: Date): Promise<CleanupItem[]> {
    return this.db.transaction('READ COMMITTED', async (manager) => {
      const rows: { anh_tai_len_id: string; public_id: string }[] =
        await manager.query(
          `SELECT anh_tai_len_id,public_id FROM anh_tai_len
         WHERE upload_xac_nhan_luc IS NOT NULL AND so_lan_thu_xoa < ?
         AND (trang_thai='ChoXoa' OR (trang_thai='ChuaGan' AND het_han_gan_luc<=?))
         AND (thu_xoa_lai_luc IS NULL OR thu_xoa_lai_luc<=?)
         AND (khoa_don_den_luc IS NULL OR khoa_don_den_luc<=?)
         ORDER BY tao_luc LIMIT 50 FOR UPDATE SKIP LOCKED`,
          [P.maxDeleteAttempts, now, now, now],
        );
      const claimed: CleanupItem[] = [];
      for (const row of rows) {
        // Ảnh còn được chuyên khoa, bài viết HOẶC tài khoản tham chiếu thì KHÔNG nhận việc (hàng rào thứ nhất; hàng rào thứ hai ở `cleanupOwned`).
        const refs: { used: number }[] = await manager.query(
          'SELECT 1 AS used FROM chuyen_khoa WHERE anh_tai_len_id=? UNION ALL SELECT 1 FROM bai_viet WHERE anh_tai_len_id=? UNION ALL SELECT 1 FROM tai_khoan WHERE anh_tai_len_id=?',
          [row.anh_tai_len_id, row.anh_tai_len_id, row.anh_tai_len_id],
        );
        if (refs.length) continue;
        const token = randomUUID();
        await manager.query(
          `UPDATE anh_tai_len SET trang_thai='ChoXoa',khoa_don_token=?,khoa_don_den_luc=? WHERE anh_tai_len_id=?`,
          [
            token,
            toSecond(new Date(now.getTime() + P.cleanupLeaseMs)),
            row.anh_tai_len_id,
          ],
        );
        claimed.push({
          id: row.anh_tai_len_id,
          publicId: row.public_id,
          token,
        });
      }
      return claimed;
    });
  }

  async cleanupOwned(item: CleanupItem, now: Date): Promise<boolean> {
    const rows: { anh_tai_len_id: string }[] = await this.db.query(
      `SELECT a.anh_tai_len_id FROM anh_tai_len a WHERE a.anh_tai_len_id=? AND a.khoa_don_token=? AND a.khoa_don_den_luc>? AND a.trang_thai='ChoXoa' AND NOT EXISTS (SELECT 1 FROM chuyen_khoa c WHERE c.anh_tai_len_id=a.anh_tai_len_id) AND NOT EXISTS (SELECT 1 FROM bai_viet b WHERE b.anh_tai_len_id=a.anh_tai_len_id) AND NOT EXISTS (SELECT 1 FROM tai_khoan t WHERE t.anh_tai_len_id=a.anh_tai_len_id)`,
      [item.id, item.token, now],
    );
    return rows.length === 1;
  }

  async cleanupDone(item: CleanupItem): Promise<void> {
    await this.db.query(
      `DELETE FROM anh_tai_len WHERE anh_tai_len_id=? AND khoa_don_token=? AND trang_thai='ChoXoa'`,
      [item.id, item.token],
    );
  }

  async cleanupFailed(item: CleanupItem, now: Date): Promise<void> {
    await this.db.query(
      `UPDATE anh_tai_len SET so_lan_thu_xoa=so_lan_thu_xoa+1,thu_xoa_lai_luc=?,khoa_don_token=NULL,khoa_don_den_luc=NULL,ma_loi_cuoi='XOA_ANH_THAT_BAI' WHERE anh_tai_len_id=? AND khoa_don_token=? AND so_lan_thu_xoa<?`,
      [
        toSecond(new Date(now.getTime() + 3_600_000)),
        item.id,
        item.token,
        P.maxDeleteAttempts,
      ],
    );
  }
}

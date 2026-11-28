import type { MigrationInterface, QueryRunner } from 'typeorm';

// article B4 (issue #801, Epic #794; PLAN article 5.14, T4, T16): ảnh đại diện của bài viết đi qua `anh_tai_len` như ảnh chuyên khoa (P7). Bổ sung, KHÔNG sửa migration đã áp dụng.
// Năm câu ALTER theo đúng thứ tự, trích NGUYÊN VĂN từ khối "article B4" ở cuối docs/database/clinix_mysql.sql (migration-source.spec.ts so từng câu; schema-parity.int-spec.ts so SHOW CREATE TABLE):
//  1. cột `bai_viet.anh_tai_len_id` (NULL được; bài cũ và bài chưa có ảnh để trống);
//  2. UNIQUE `uq_bai_viet_anh`: một ảnh tối đa một bài;
//  3. khóa ngoại `fk_bai_viet_anh` ON DELETE RESTRICT: không xóa được dòng ảnh còn bài trỏ tới;
//  4, 5. mở CHECK `chk_anh_muc_dich` từ chỉ 'ChuyenKhoa' thành ('ChuyenKhoa','BaiViet') (MySQL không sửa CHECK tại chỗ nên DROP rồi ADD cùng tên).
// Cột cũ `bai_viet.anh_dai_dien varchar(255)` GIỮ NGUYÊN (luôn NULL với bài mới; ảnh đọc bằng COALESCE(a.secure_url, b.anh_dai_dien)).
export const ANH_DAI_DIEN_BAI_VIET_SQL: readonly string[] = [
  'ALTER TABLE `bai_viet` ADD COLUMN `anh_tai_len_id` char(36) CHARACTER SET ascii COLLATE ascii_bin NULL',
  'ALTER TABLE `bai_viet` ADD UNIQUE KEY `uq_bai_viet_anh` (`anh_tai_len_id`)',
  'ALTER TABLE `bai_viet` ADD CONSTRAINT `fk_bai_viet_anh` FOREIGN KEY (`anh_tai_len_id`) REFERENCES `anh_tai_len` (`anh_tai_len_id`) ON DELETE RESTRICT',
  'ALTER TABLE `anh_tai_len` DROP CHECK `chk_anh_muc_dich`',
  "ALTER TABLE `anh_tai_len` ADD CONSTRAINT `chk_anh_muc_dich` CHECK (`muc_dich` IN ('ChuyenKhoa','BaiViet'))",
];

export class AnhDaiDienBaiViet1794484800000 implements MigrationInterface {
  name = 'AnhDaiDienBaiViet1794484800000';

  async up(queryRunner: QueryRunner): Promise<void> {
    for (const statement of ANH_DAI_DIEN_BAI_VIET_SQL) {
      await queryRunner.query(statement);
    }
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    // TỪ CHỐI khi còn ảnh mục đích 'BaiViet' (kể cả ảnh chưa gắn hay đang chờ xóa): thêm lại CHECK chỉ-'ChuyenKhoa' sẽ lỗi GIỮA CHỪNG (DDL của MySQL không hoàn tác được),
    // và bỏ cột `anh_tai_len_id` làm mất dấu ảnh Cloudinary còn tồn tại. Một phép đếm trên `anh_tai_len` đủ vì mọi tham chiếu của `bai_viet` trỏ tới dòng 'BaiViet'.
    const rows: { n: string | number }[] = await queryRunner.query(
      "SELECT COUNT(*) AS n FROM `anh_tai_len` WHERE `muc_dich` = 'BaiViet'",
    );
    if (Number(rows[0]?.n ?? 0) > 0)
      throw new Error(
        'Không hạ migration ảnh đại diện bài viết khi anh_tai_len còn ảnh mục đích BaiViet (xử lý ảnh đó trước nếu thật sự muốn)',
      );
    await queryRunner.query(
      'ALTER TABLE `bai_viet` DROP FOREIGN KEY `fk_bai_viet_anh`',
    );
    await queryRunner.query(
      'ALTER TABLE `bai_viet` DROP INDEX `uq_bai_viet_anh`',
    );
    await queryRunner.query(
      'ALTER TABLE `bai_viet` DROP COLUMN `anh_tai_len_id`',
    );
    await queryRunner.query(
      'ALTER TABLE `anh_tai_len` DROP CHECK `chk_anh_muc_dich`',
    );
    await queryRunner.query(
      "ALTER TABLE `anh_tai_len` ADD CONSTRAINT `chk_anh_muc_dich` CHECK (`muc_dich` = 'ChuyenKhoa')",
    );
  }
}

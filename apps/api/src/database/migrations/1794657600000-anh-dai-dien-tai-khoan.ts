import type { MigrationInterface, QueryRunner } from 'typeorm';

// Ảnh đại diện của người dùng (cả bốn vai trò) đi qua `anh_tai_len` như ảnh chuyên khoa (P7) và ảnh bài viết (article B4). Bổ sung, KHÔNG sửa migration đã áp dụng.
// Năm câu ALTER theo đúng thứ tự, trích NGUYÊN VĂN từ khối cuối docs/database/clinix_mysql.sql (migration-source.spec.ts so từng câu; schema-parity.int-spec.ts so SHOW CREATE TABLE):
//  1. cột `tai_khoan.anh_tai_len_id` (NULL được: tài khoản chưa có ảnh để trống);
//  2. UNIQUE `uq_tai_khoan_anh`: một ảnh tối đa một tài khoản;
//  3. khóa ngoại `fk_tai_khoan_anh` ON DELETE RESTRICT: không xóa được dòng ảnh còn tài khoản trỏ tới;
//  4, 5. mở CHECK `chk_anh_muc_dich` thêm 'AnhDaiDien' (MySQL không sửa CHECK tại chỗ nên DROP rồi ADD cùng tên).
// Khóa ngoại thành VÒNG (`anh_tai_len.nguoi_tai_len_id` trỏ về `tai_khoan`): chấp nhận được vì đường xóa tài khoản duy nhất là xóa Bệnh nhân CHƯA xác minh
// (chưa đăng nhập được nên không thể có ảnh).
// Cột cũ `tai_khoan.anh_dai_dien varchar(255)` GIỮ NGUYÊN (không nơi nào ghi; đọc công khai bằng COALESCE(a.secure_url, t.anh_dai_dien)).
export const ANH_DAI_DIEN_TAI_KHOAN_SQL: readonly string[] = [
  'ALTER TABLE `tai_khoan` ADD COLUMN `anh_tai_len_id` char(36) CHARACTER SET ascii COLLATE ascii_bin NULL',
  'ALTER TABLE `tai_khoan` ADD UNIQUE KEY `uq_tai_khoan_anh` (`anh_tai_len_id`)',
  'ALTER TABLE `tai_khoan` ADD CONSTRAINT `fk_tai_khoan_anh` FOREIGN KEY (`anh_tai_len_id`) REFERENCES `anh_tai_len` (`anh_tai_len_id`) ON DELETE RESTRICT',
  'ALTER TABLE `anh_tai_len` DROP CHECK `chk_anh_muc_dich`',
  "ALTER TABLE `anh_tai_len` ADD CONSTRAINT `chk_anh_muc_dich` CHECK (`muc_dich` IN ('ChuyenKhoa','BaiViet','AnhDaiDien'))",
];

export class AnhDaiDienTaiKhoan1794657600000 implements MigrationInterface {
  name = 'AnhDaiDienTaiKhoan1794657600000';

  async up(queryRunner: QueryRunner): Promise<void> {
    for (const statement of ANH_DAI_DIEN_TAI_KHOAN_SQL) {
      await queryRunner.query(statement);
    }
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    // TỪ CHỐI khi còn ảnh mục đích 'AnhDaiDien' (kể cả ảnh chưa gắn hay đang chờ xóa): thêm lại CHECK hai giá trị sẽ lỗi GIỮA CHỪNG (DDL của MySQL không hoàn tác được),
    // và bỏ cột `anh_tai_len_id` làm mất dấu ảnh Cloudinary còn tồn tại.
    const rows: { n: string | number }[] = await queryRunner.query(
      "SELECT COUNT(*) AS n FROM `anh_tai_len` WHERE `muc_dich` = 'AnhDaiDien'",
    );
    if (Number(rows[0]?.n ?? 0) > 0)
      throw new Error(
        'Không hạ migration ảnh đại diện người dùng khi anh_tai_len còn ảnh mục đích AnhDaiDien (xử lý ảnh đó trước nếu thật sự muốn)',
      );
    await queryRunner.query(
      'ALTER TABLE `tai_khoan` DROP FOREIGN KEY `fk_tai_khoan_anh`',
    );
    await queryRunner.query(
      'ALTER TABLE `tai_khoan` DROP INDEX `uq_tai_khoan_anh`',
    );
    await queryRunner.query(
      'ALTER TABLE `tai_khoan` DROP COLUMN `anh_tai_len_id`',
    );
    await queryRunner.query(
      'ALTER TABLE `anh_tai_len` DROP CHECK `chk_anh_muc_dich`',
    );
    await queryRunner.query(
      "ALTER TABLE `anh_tai_len` ADD CONSTRAINT `chk_anh_muc_dich` CHECK (`muc_dich` IN ('ChuyenKhoa','BaiViet'))",
    );
  }
}

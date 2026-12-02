import type { MigrationInterface, QueryRunner } from 'typeorm';

// search B1-01, B2-01 (PR giao diện đặt lịch theo Figma, Đại chốt 01/12/2026): mô tả ngắn của nhóm dịch vụ (thẻ bước 1, thẻ Trang chủ, bảng quản trị) và của dịch vụ khám (thẻ bước 2).
// Bổ sung, KHÔNG sửa migration đã áp dụng. Hai câu ALTER trích NGUYÊN VĂN từ khối cuối docs/database/clinix_mysql.sql (migration-source.spec.ts so từng câu; schema-parity.int-spec.ts so
// SHOW CREATE TABLE). Cột nullable đứng CUỐI bảng: dòng cũ nhận NULL (giao diện không hiện dòng mô tả), mã bản trước không chọn cột này nên vẫn chạy khi quay lại image cũ.
export const MO_TA_NHOM_VA_DICH_VU_SQL: readonly string[] = [
  "ALTER TABLE `nhom_dich_vu` ADD COLUMN `mo_ta` varchar(255) NULL COMMENT 'Mô tả ngắn hiện dưới tên nhóm (bước 1 đặt lịch, Trang chủ, trang quản trị), NULL thì không hiện'",
  "ALTER TABLE `dich_vu_kham` ADD COLUMN `mo_ta` varchar(255) NULL COMMENT 'Mô tả ngắn trên thẻ dịch vụ ở bước 2 đặt lịch (tối đa 2 dòng), NULL thì không hiện'",
];

const TABLES = ['nhom_dich_vu', 'dich_vu_kham'] as const;

export class MoTaNhomVaDichVu1794571200000 implements MigrationInterface {
  name = 'MoTaNhomVaDichVu1794571200000';

  async up(queryRunner: QueryRunner): Promise<void> {
    for (const statement of MO_TA_NHOM_VA_DICH_VU_SQL) {
      await queryRunner.query(statement);
    }
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    // TỪ CHỐI khi còn mô tả đã nhập: bỏ cột làm mất chữ do Quản trị viên gõ tay. Đếm CẢ HAI bảng trước khi đổi gì (DDL của MySQL không hoàn tác được).
    for (const table of TABLES) {
      const rows: { n: string | number }[] = await queryRunner.query(
        `SELECT COUNT(*) AS n FROM \`${table}\` WHERE \`mo_ta\` IS NOT NULL`,
      );
      if (Number(rows[0]?.n ?? 0) > 0)
        throw new Error(
          `Không hạ migration mô tả khi bảng ${table} còn mô tả đã nhập (xoá hoặc sao lưu mô tả trước nếu thật sự muốn)`,
        );
    }
    for (const table of TABLES) {
      await queryRunner.query(`ALTER TABLE \`${table}\` DROP COLUMN \`mo_ta\``);
    }
  }
}

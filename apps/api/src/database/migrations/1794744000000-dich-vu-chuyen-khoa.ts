import type { MigrationInterface, QueryRunner } from 'typeorm';

// Dịch vụ khám theo chuyên khoa (Đại, 10/12/2026): dịch vụ khai chuyên khoa thì chỉ bác sĩ cùng chuyên khoa được nhận ("Khám Mắt" không nhận bác sĩ Thần kinh).
// Bổ sung, KHÔNG sửa migration đã áp dụng. Hai câu ALTER trích NGUYÊN VĂN từ khối cuối docs/database/clinix_mysql.sql (migration-source.spec.ts so từng câu; schema-parity.int-spec.ts
// so SHOW CREATE TABLE). Cột nullable đứng CUỐI bảng: dòng cũ nhận NULL (mọi chuyên khoa), mã bản trước không chọn cột này nên vẫn chạy khi quay lại image cũ.
export const DICH_VU_CHUYEN_KHOA_SQL: readonly string[] = [
  "ALTER TABLE `dich_vu_kham` ADD COLUMN `chuyen_khoa_id` bigint NULL COMMENT 'Chỉ bác sĩ cùng chuyên khoa được nhận dịch vụ này, NULL thì mọi chuyên khoa'",
  'ALTER TABLE `dich_vu_kham` ADD CONSTRAINT `fk_dich_vu_kham_chuyen_khoa` FOREIGN KEY (`chuyen_khoa_id`) REFERENCES `chuyen_khoa` (`chuyen_khoa_id`) ON DELETE RESTRICT',
];

export class DichVuChuyenKhoa1794744000000 implements MigrationInterface {
  name = 'DichVuChuyenKhoa1794744000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    for (const statement of DICH_VU_CHUYEN_KHOA_SQL) {
      await queryRunner.query(statement);
    }
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    // TỪ CHỐI khi còn dịch vụ đã khai chuyên khoa: bỏ cột là mất dữ liệu Quản trị viên đã chọn
    const rows: { n: string | number }[] = await queryRunner.query(
      'SELECT COUNT(*) AS n FROM `dich_vu_kham` WHERE `chuyen_khoa_id` IS NOT NULL',
    );
    if (Number(rows[0]?.n ?? 0) > 0)
      throw new Error(
        'Không hạ migration chuyên khoa của dịch vụ khi còn dịch vụ đã khai chuyên khoa (bỏ chọn trước nếu thật sự muốn)',
      );
    await queryRunner.query(
      'ALTER TABLE `dich_vu_kham` DROP FOREIGN KEY `fk_dich_vu_kham_chuyen_khoa`',
    );
    await queryRunner.query(
      'ALTER TABLE `dich_vu_kham` DROP COLUMN `chuyen_khoa_id`',
    );
  }
}

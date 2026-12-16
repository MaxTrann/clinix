import { access } from 'node:fs/promises';
import { join } from 'node:path';
import type { DataSource } from 'typeorm';
import { expect } from 'vitest';

// chat X2 — bất biến của nhắn tin (PLAN chat 5.4 "Bất biến"), chạy SAU mỗi vòng của ca đồng thời CCH. Mỗi bất biến là MỘT câu đếm "số dòng vi phạm" (phải bằng 0),
// đọc thẳng bảng chứ không qua mã của module, để lỗi của mã không che được lỗi của dữ liệu (nếp `notification-invariants.ts`).

const VIOLATIONS: Readonly<Record<string, string>> = {
  // IVC-01: tối đa một hội thoại mỗi cặp (Bệnh nhân, Bác sĩ) và (Bệnh nhân, chi nhánh)
  'IVC-01 trùng cặp (Bệnh nhân, Bác sĩ)': `SELECT COUNT(*) AS n FROM (
      SELECT h.nguoi_tao_id, m.tai_khoan_id FROM hoi_thoai h
        JOIN tai_khoan_hoi_thoai m ON m.hoi_thoai_id = h.hoi_thoai_id AND m.tai_khoan_id <> h.nguoi_tao_id
       WHERE h.loai = 'BenhNhan_BacSi'
       GROUP BY h.nguoi_tao_id, m.tai_khoan_id HAVING COUNT(*) > 1) d`,
  'IVC-01 trùng cặp (Bệnh nhân, chi nhánh)': `SELECT COUNT(*) AS n FROM (
      SELECT nguoi_tao_id, chi_nhanh_id FROM hoi_thoai WHERE loai = 'BenhNhan_LeTan'
       GROUP BY nguoi_tao_id, chi_nhanh_id HAVING COUNT(*) > 1) d`,
  // IVC-02: người tạo là Bệnh nhân và là thành viên; hội thoại bác sĩ có đúng hai thành viên (người tạo, một Bác sĩ), không chi nhánh;
  // hộp thư chung có chi nhánh, thành viên khác người tạo đều là Lễ tân
  'IVC-02 người tạo không phải Bệnh nhân thành viên': `SELECT COUNT(*) AS n FROM hoi_thoai h
      JOIN tai_khoan t ON t.tai_khoan_id = h.nguoi_tao_id
     WHERE t.loai_tai_khoan <> 'BenhNhan'
        OR NOT EXISTS (SELECT 1 FROM tai_khoan_hoi_thoai m WHERE m.hoi_thoai_id = h.hoi_thoai_id AND m.tai_khoan_id = h.nguoi_tao_id)`,
  'IVC-02 hội thoại bác sĩ sai thành viên': `SELECT COUNT(*) AS n FROM hoi_thoai h
     WHERE h.loai = 'BenhNhan_BacSi'
       AND (h.chi_nhanh_id IS NOT NULL
         OR (SELECT COUNT(*) FROM tai_khoan_hoi_thoai m WHERE m.hoi_thoai_id = h.hoi_thoai_id) <> 2
         OR (SELECT COUNT(*) FROM tai_khoan_hoi_thoai m JOIN tai_khoan t ON t.tai_khoan_id = m.tai_khoan_id
              WHERE m.hoi_thoai_id = h.hoi_thoai_id AND m.tai_khoan_id <> h.nguoi_tao_id AND t.loai_tai_khoan = 'BacSi') <> 1)`,
  'IVC-02 hộp thư chung sai thành viên': `SELECT COUNT(*) AS n FROM hoi_thoai h
     WHERE h.loai = 'BenhNhan_LeTan'
       AND (h.chi_nhanh_id IS NULL
         OR EXISTS (SELECT 1 FROM tai_khoan_hoi_thoai m JOIN tai_khoan t ON t.tai_khoan_id = m.tai_khoan_id
              WHERE m.hoi_thoai_id = h.hoi_thoai_id AND m.tai_khoan_id <> h.nguoi_tao_id AND t.loai_tai_khoan <> 'LeTan'))`,
  // IVC-03: mọi hội thoại có ít nhất một tin
  'IVC-03 hội thoại không có tin': `SELECT COUNT(*) AS n FROM hoi_thoai h
     WHERE NOT EXISTS (SELECT 1 FROM tin_nhan t WHERE t.hoi_thoai_id = h.hoi_thoai_id)`,
  // IVC-04: mọi mốc đã đọc trỏ tin cùng hội thoại
  'IVC-04 mốc đã đọc trỏ tin khác hội thoại': `SELECT COUNT(*) AS n FROM tai_khoan_hoi_thoai m
      LEFT JOIN tin_nhan t ON t.tin_nhan_id = m.tin_nhan_cuoi_da_doc_id
     WHERE m.tin_nhan_cuoi_da_doc_id IS NOT NULL AND (t.tin_nhan_id IS NULL OR t.hoi_thoai_id <> m.hoi_thoai_id)`,
  // IVC-05: không hai tin cùng (người gửi, mã gửi)
  'IVC-05 trùng (người gửi, mã gửi)': `SELECT COUNT(*) AS n FROM (
      SELECT nguoi_gui_id, ma_gui FROM tin_nhan WHERE ma_gui IS NOT NULL
       GROUP BY nguoi_gui_id, ma_gui HAVING COUNT(*) > 1) d`,
  // IVC-06: tối đa một thông báo chưa đọc `TinNhanMoi:{id}` mỗi (tài khoản, hội thoại)
  'IVC-06 trùng thông báo chưa đọc TinNhanMoi': `SELECT COUNT(*) AS n FROM (
      SELECT tai_khoan_id, loai_su_kien FROM thong_bao
       WHERE trang_thai_doc = 0 AND loai_su_kien LIKE 'TinNhanMoi:%'
       GROUP BY tai_khoan_id, loai_su_kien HAVING COUNT(*) > 1) d`,
  // IVC-07: người gửi là Bệnh nhân chủ, Bác sĩ thành viên, hoặc tài khoản Lễ tân (hộp thư chung)
  'IVC-07 người gửi không hợp lệ': `SELECT COUNT(*) AS n FROM tin_nhan t
      JOIN hoi_thoai h ON h.hoi_thoai_id = t.hoi_thoai_id
      JOIN tai_khoan a ON a.tai_khoan_id = t.nguoi_gui_id
     WHERE t.nguoi_gui_id <> h.nguoi_tao_id
       AND NOT (
         (h.loai = 'BenhNhan_BacSi' AND a.loai_tai_khoan = 'BacSi'
           AND EXISTS (SELECT 1 FROM tai_khoan_hoi_thoai m WHERE m.hoi_thoai_id = h.hoi_thoai_id AND m.tai_khoan_id = t.nguoi_gui_id))
         OR (h.loai = 'BenhNhan_LeTan' AND a.loai_tai_khoan = 'LeTan'))`,
};

/** Đếm vi phạm của IVC-01…IVC-07; `fileRoot` có ⇒ kiểm thêm IVC-08 (mọi `tep_dinh_kem` có tệp trên đĩa của kho test). Mọi số phải bằng 0. */
export async function assertChatInvariants(
  db: DataSource,
  fileRoot?: string,
): Promise<void> {
  const found: Record<string, number> = {};
  for (const [name, sql] of Object.entries(VIOLATIONS)) {
    const rows = (await db.query(sql)) as { n: string | number }[];
    found[name] = Number(rows[0]?.n ?? 0);
  }
  if (fileRoot !== undefined) {
    const keys = (await db.query(
      'SELECT tep_dinh_kem AS khoa FROM tin_nhan WHERE tep_dinh_kem IS NOT NULL',
    )) as { khoa: string }[];
    let missing = 0;
    for (const { khoa } of keys)
      await access(join(fileRoot, ...khoa.split('/'))).catch(() => {
        missing += 1;
      });
    found['IVC-08 tệp đính kèm không có trên đĩa'] = missing;
  }
  const broken = Object.fromEntries(
    Object.entries(found).filter(([, n]) => n !== 0),
  );
  expect(broken, 'bất biến của nhắn tin bị vi phạm').toEqual({});
}

import 'reflect-metadata';
import type { EntityManager } from 'typeorm';
import { vi } from 'vitest';
import { PATIENT_VISIBLE_STATES } from './patient-appointments.dto.js';
import {
  PatientAppointmentsRepository,
  type PatientAppointmentFilter,
} from './patient-appointments.repository.js';

// Góp ý khảo sát 18/12/2026 (G5, mục 3b) — câu SQL mà repository của Bệnh nhân SINH RA (không DB): cờ `daDanhGia` chỉ ở câu TRANG, một biểu thức `EXISTS` trong CÙNG câu (không câu thứ hai, không N+1), đọc thường
// (không khoá), không lộ nội dung đánh giá, điều kiện chủ sở hữu vẫn đứng đầu `WHERE`. Kết quả thật trên MySQL: patient-appointments.int-spec.ts (GKS-04). Mã GKS-nn là [đề xuất].
const filter: PatientAppointmentFilter = {
  states: PATIENT_VISIBLE_STATES,
  hoSoNguoiThanId: null,
  bacSiId: null,
  chuyenKhoaId: null,
  from: null,
  to: null,
  keyword: null,
};

function setup(rows: unknown[] = []) {
  const query = vi.fn((_sql: string, _params: unknown[]) =>
    Promise.resolve(rows),
  );
  const em = { query } as unknown as EntityManager;
  const call = () => {
    const [sql, params] = query.mock.calls[0] ?? ['', []];
    return { sql, params };
  };
  return { repo: new PatientAppointmentsRepository(), em, query, call };
}

const LOCKING_READ = /\bFOR\s+(UPDATE|SHARE)\b|LOCK\s+IN\s+SHARE\s+MODE/i;

describe('GKS-04 câu TRANG của Bệnh nhân: cột `daDanhGia`', () => {
  it('GKS-04 MỘT câu duy nhất, có `EXISTS` trên `danh_gia_bac_si.lich_hen_id` và chỉ true khi lịch `HoanThanh`', async () => {
    const { repo, em, query, call } = setup();
    await repo.findPage(em, '7', filter, 'DESC', 20, 0);
    expect(query).toHaveBeenCalledTimes(1);
    const { sql } = call();
    expect(sql).toContain(
      "(lh.trang_thai = 'HoanThanh'\n    AND EXISTS (SELECT 1 FROM danh_gia_bac_si dg WHERE dg.lich_hen_id = lh.lich_hen_id)) AS daDanhGia",
    );
  });

  it('GKS-04 không lộ nội dung đánh giá (không đọc số sao, nhận xét, lý do ẩn) và đọc thường, không khoá', async () => {
    const { repo, em, call } = setup();
    await repo.findPage(em, '7', filter, 'DESC', 20, 0);
    const { sql } = call();
    expect(sql).not.toMatch(/so_sao|nhan_xet|ly_do_an|bi_an/);
    expect(sql).not.toMatch(LOCKING_READ);
    // đúng MỘT chỗ nhắc bảng của module doctor
    expect(sql.match(/danh_gia_bac_si/g)).toHaveLength(1);
  });

  it('GKS-04 điều kiện chủ sở hữu vẫn đứng đầu WHERE và là tham số đầu; cột mới không thêm tham số', async () => {
    const { repo, em, call } = setup();
    await repo.findPage(em, '7', filter, 'ASC', 20, 40);
    const { sql, params } = call();
    expect(sql).toContain('WHERE lh.benh_nhan_id = ?\n  AND lh.trang_thai IN');
    expect(params[0]).toBe('7');
    // chủ sở hữu, sáu trạng thái, LIMIT, OFFSET: không tham số nào của đánh giá
    expect(params).toStrictEqual(['7', ...PATIENT_VISIBLE_STATES, 20, 40]);
  });

  it('GKS-04 câu ĐẾM, câu THEO TRẠNG THÁI và câu CHI TIẾT KHÔNG đọc `danh_gia_bac_si` (cột chỉ của câu trang)', async () => {
    const counting = setup([{ total: '0' }]);
    await counting.repo.count(counting.em, '7', filter);
    const byStatus = setup([]);
    await byStatus.repo.countByStatus(byStatus.em, '7', filter);
    const detail = setup([]);
    await detail.repo.findDetail(detail.em, '7', 'CLX-20261110-7K3QD', [
      'DaXacNhan',
    ]);
    for (const { call } of [counting, byStatus, detail])
      expect(call().sql).not.toContain('danh_gia_bac_si');
  });
});

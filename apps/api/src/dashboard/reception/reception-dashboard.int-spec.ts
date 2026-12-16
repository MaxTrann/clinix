import type { DataSource } from 'typeorm';
import { vi } from 'vitest';
import { ChiNhanh } from '../../admin/entities/chi-nhanh.entity.js';
import type { TrangThaiLichHen } from '../../admin/entities/enums.js';
import {
  recordStatements,
  WRITE_OR_LOCK_SQL,
} from '../../appointments/testing/statement-recorder.js';
import { useIntegrationHooks } from '../../auth/testing/int-hooks.js';
import { AppException } from '../../common/errors/app.exception.js';
import { ReceptionScopeRepository } from '../../rbac/reception-scope.repository.js';
import { ReceptionScopeService } from '../../rbac/reception-scope.service.js';
import {
  D0_NOW,
  DashboardFixtures,
  type D0World,
} from '../testing/dashboard-fixtures.js';
import { ReceptionDashboardService } from './reception-dashboard.service.js';

// dashboard B3 — tầng service và SQL của `GET /reception/dashboard` trên MySQL THẬT với bộ D0 (PLAN dashboard 7.0, 7.8): DLT-02, DLT-05, DLT-06 (phần service)
// và chỉ đọc (T14, cặp DRG-02). Phần HTTP (quyền, khoá lạ, header, đối chiếu danh sách) ở `test/dashboard-reception.e2e-spec.ts`.
// Đồng hồ giả ở 04/12/2026 10:00 giờ Việt Nam.

let db: DataSource;
let dfx: DashboardFixtures;
let service: ReceptionDashboardService;

useIntegrationHooks((source) => {
  db = source;
  dfx = new DashboardFixtures(source);
  service = new ReceptionDashboardService(
    source,
    new ReceptionScopeService(new ReceptionScopeRepository(source)),
  );
});

beforeEach(() => {
  vi.setSystemTime(D0_NOW);
});

/** Bộ D0 kèm một Lễ tân ở chi nhánh B (D0 chỉ có Lễ tân A). */
async function world(): Promise<D0World & { receptionistB: string }> {
  const w = await dfx.d0();
  const branchB = await db
    .getRepository(ChiNhanh)
    .findOneByOrFail({ chiNhanhId: w.branchB });
  const receptionistB = await dfx.fx.admin.receptionist(branchB);
  return { ...w, receptionistB: receptionistB.account.taiKhoanId };
}

const branchName = async (chiNhanhId: string) =>
  (await db.getRepository(ChiNhanh).findOneByOrFail({ chiNhanhId })).ten;

/** Thêm lịch ở trạng thái cho trước vào các khung mới của MỘT ca mới của bác sĩ D1 (chi nhánh A). */
async function addD1Appointments(
  w: D0World,
  ngay: string,
  ca: 'CaSang' | 'CaChieu',
  items: readonly (readonly [string, TrangThaiLichHen])[],
): Promise<void> {
  const doctor = w.d1.profile;
  const slotIds = await dfx.shift(
    doctor,
    ngay,
    ca,
    items.map(([time]) => time),
  );
  for (const [index, [, trangThai]] of items.entries()) {
    const khungGioId = slotIds[index];
    if (khungGioId === undefined) throw new Error('Thiếu khung');
    await dfx.fx.appointmentIn(trangThai, {
      doctor,
      khungGioId,
      patientId: w.patient.account.taiKhoanId,
    });
  }
}

async function errorOf(promise: Promise<unknown>): Promise<AppException> {
  const outcome = await promise.then(
    () => null,
    (error: unknown) => error,
  );
  if (outcome instanceof AppException) return outcome;
  throw outcome ?? new Error('Lẽ ra phải ném AppException');
}

describe('dashboard B3 — số liệu của Lễ tân trên bộ D0', () => {
  it('DLT-02: Lễ tân A và Lễ tân B đúng bảng 7.0 (A: 3, 1, 1, 1, 0; đổi lịch 2 — B: toàn 0; đổi lịch 1)', async () => {
    const w = await world();
    const a = await service.overview(w.receptionistA.account.taiKhoanId);
    // So TOÀN BỘ phản hồi: đúng chín khoá (tám của hợp đồng 5.7 và `quaGioTiepDon`; D0 không có cấu hình cửa sổ nên là 0)
    expect(a).toStrictEqual({
      ngay: '2026-12-04',
      chiNhanh: { id: w.branchA, ten: await branchName(w.branchA) },
      lichKham: 3,
      choTiepDon: 1,
      daTiepDon: 1,
      hoanThanh: 1,
      vangMat: 0,
      yeuCauDoiLichChoDuyet: 2,
      quaGioTiepDon: 0,
    });
    // B: lịch hôm nay của A (L5, L7, L8) KHÔNG lọt sang B (đột biến 12: bỏ lọc chi nhánh thì B thấy 3)
    expect(await service.overview(w.receptionistB)).toStrictEqual({
      ngay: '2026-12-04',
      chiNhanh: { id: w.branchB, ten: await branchName(w.branchB) },
      lichKham: 0,
      choTiepDon: 0,
      daTiepDon: 0,
      hoanThanh: 0,
      vangMat: 0,
      yeuCauDoiLichChoDuyet: 1,
      quaGioTiepDon: 0,
    });
  });

  it('DLT-02 (ca âm): lịch chờ thanh toán (L9), đã huỷ, đã đổi lịch hôm nay KHÔNG vào thẻ nào; đối chứng: một lịch vắng mặt cùng lô thì đúng thẻ đó và tổng tăng 1', async () => {
    const w = await world();
    // Ca CHIỀU: D1 đã có ca sáng 04/12 trong D0 (UNIQUE bác sĩ, ngày, ca)
    await addD1Appointments(w, '2026-12-04', 'CaChieu', [
      ['13:30', 'DaHuy'],
      ['14:00', 'DaDoiLich'],
      ['14:30', 'ChoThanhToan'],
      ['15:00', 'VangMat'],
    ]);
    expect(
      await service.overview(w.receptionistA.account.taiKhoanId),
    ).toMatchObject({
      lichKham: 4,
      choTiepDon: 1,
      daTiepDon: 1,
      hoanThanh: 1,
      vangMat: 1,
    });
  });

  it.each(['UTC', 'Asia/Ho_Chi_Minh'])(
    'DLT-05 (TZ=%s): đồng hồ qua nửa đêm giờ Việt Nam ⇒ đổi ngày đúng; 23:59:59 thuộc hôm trước, 00:00:00 thuộc hôm sau',
    async (zone) => {
      const previous = process.env.TZ;
      process.env.TZ = zone;
      try {
        const w = await world();
        await addD1Appointments(w, '2026-12-04', 'CaChieu', [
          ['23:59:59', 'HoanThanh'],
        ]);
        await addD1Appointments(w, '2026-12-05', 'CaSang', [
          ['00:00:00', 'DaXacNhan'],
          ['08:00', 'DaTiepDon'],
        ]);
        const receptionist = w.receptionistA.account.taiKhoanId;

        vi.setSystemTime(new Date('2026-12-04T23:59:59+07:00'));
        expect(await service.overview(receptionist)).toMatchObject({
          ngay: '2026-12-04',
          lichKham: 4,
          hoanThanh: 2,
          choTiepDon: 1,
        });

        vi.setSystemTime(new Date('2026-12-05T00:00:00+07:00'));
        expect(await service.overview(receptionist)).toMatchObject({
          ngay: '2026-12-05',
          lichKham: 2,
          choTiepDon: 1,
          daTiepDon: 1,
          hoanThanh: 0,
          vangMat: 0,
          // Yêu cầu đổi lịch chờ duyệt không theo ngày
          yeuCauDoiLichChoDuyet: 2,
        });
      } finally {
        if (previous === undefined) delete process.env.TZ;
        else process.env.TZ = previous;
      }
    },
  );
});

describe('dashboard — số lịch quá giờ tiếp đón', () => {
  it('DLT-07: chỉ lịch `DaXacNhan` hôm nay ĐÃ HẾT cửa sổ (đúng mốc cuối còn tính là trong cửa sổ, +1 giây mới quá giờ); không tính lịch đã tiếp đón, lịch chưa tới, chi nhánh khác', async () => {
    const w = await world();
    await dfx.fx.systemConfig();
    // Lịch chờ lúc 13:30, chưa tới giờ: không tính
    await addD1Appointments(w, '2026-12-04', 'CaChieu', [
      ['13:30', 'DaXacNhan'],
    ]);
    const receptionist = w.receptionistA.account.taiKhoanId;
    const overdue = async (now: string) => {
      vi.setSystemTime(new Date(`2026-12-04T${now}+07:00`));
      return (await service.overview(receptionist)).quaGioTiepDon;
    };
    // L5 hẹn 08:00, cửa sổ đóng lúc 08:15 (15 phút sau); L7 (đã tiếp đón, 08:30) không bao giờ tính
    expect(await overdue('08:15:00')).toBe(0);
    expect(await overdue('08:15:01')).toBe(1);
    expect(await overdue('13:45:00')).toBe(1);
    expect(await overdue('13:45:01')).toBe(2);
    expect((await service.overview(w.receptionistB)).quaGioTiepDon).toBe(0);
  });
});

describe('dashboard B3 — phạm vi và chỉ đọc', () => {
  it('DLT-06: Lễ tân A đổi sang chi nhánh B giữa hai request ⇒ request sau trả số của B (phạm vi đọc DB mỗi lần)', async () => {
    const w = await world();
    const receptionist = w.receptionistA.account.taiKhoanId;
    const before = await service.overview(receptionist);
    expect(before).toMatchObject({
      chiNhanh: { id: w.branchA },
      lichKham: 3,
      yeuCauDoiLichChoDuyet: 2,
    });
    await db.query(
      'UPDATE le_tan SET chi_nhanh_id = ? WHERE tai_khoan_id = ?',
      [w.branchB, receptionist],
    );
    expect(await service.overview(receptionist)).toMatchObject({
      chiNhanh: { id: w.branchB },
      lichKham: 0,
      yeuCauDoiLichChoDuyet: 1,
    });
  });

  it('DLT-06: Lễ tân bị khoá giữa hai request ⇒ 403 KHONG_DU_QUYEN, không trả số nào; tài khoản không phải Lễ tân cũng 403', async () => {
    const w = await world();
    const receptionist = w.receptionistA.account.taiKhoanId;
    expect((await service.overview(receptionist)).lichKham).toBe(3);
    await db.query(
      "UPDATE tai_khoan SET trang_thai = 'NgungHoatDong' WHERE tai_khoan_id = ?",
      [receptionist],
    );
    for (const accountId of [receptionist, w.adminA.account.taiKhoanId]) {
      const error = await errorOf(service.overview(accountId));
      expect(error.getStatus()).toBe(403);
      expect(error.maLoi).toBe('KHONG_DU_QUYEN');
    }
  });

  it('T14 (cặp DRG-02): MỘT giao dịch READ ONLY cho mọi câu; chỉ SELECT, không câu ghi hay mệnh đề khoá', async () => {
    const w = await world();
    const seen = recordStatements(db);
    await service.overview(w.receptionistA.account.taiKhoanId);
    expect(seen.filter((sql) => /READ ONLY/i.test(sql))).toHaveLength(1);
    expect(
      seen.filter((sql) => /^\s*START TRANSACTION/i.test(sql)),
    ).toHaveLength(1);
    expect(seen.filter((sql) => /^\s*COMMIT/i.test(sql))).toHaveLength(1);
    // Bốn câu nằm GIỮA mở và đóng giao dịch: tên chi nhánh, lịch hôm nay theo trạng thái, đổi lịch chờ duyệt, giờ hẹn các lịch còn chờ
    // (câu đọc phạm vi của `ReceptionScopeService` chạy trước, ngoài giao dịch, như mọi route của Lễ tân)
    const start = seen.findIndex((sql) => /^\s*START TRANSACTION/i.test(sql));
    const end = seen.findIndex((sql) => /^\s*COMMIT/i.test(sql));
    const inside = seen
      .slice(start + 1, end)
      .filter((sql) => !/^\s*SET TRANSACTION/i.test(sql));
    expect(inside).toHaveLength(4);
    for (const sql of seen.filter(
      (s) => !/^\s*(SET TRANSACTION|START TRANSACTION|COMMIT)\b/i.test(s),
    )) {
      expect(sql.trim()).toMatch(/^SELECT\b/i);
      expect(sql).not.toMatch(WRITE_OR_LOCK_SQL);
    }
  });
});

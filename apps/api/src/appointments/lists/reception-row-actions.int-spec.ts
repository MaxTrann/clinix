import type { DataSource } from 'typeorm';
import { vi } from 'vitest';
import type { TrangThaiLichHen } from '../../admin/entities/enums.js';
import { SystemConfigRepository } from '../../admin/system-config/system-config.repository.js';
import { SystemConfigService } from '../../admin/system-config/system-config.service.js';
import { useIntegrationHooks } from '../../auth/testing/int-hooks.js';
import { PaymentChain } from '../../payment/ports/payment-chain.js';
import { PaymentSummaryReader } from '../../payment/ports/payment-summary.reader.js';
import { PaymentFixtures } from '../../payment/testing/payment-fixtures.js';
import { BranchAccessPolicy } from '../../rbac/branch-access.policy.js';
import { ReceptionScopeRepository } from '../../rbac/reception-scope.repository.js';
import { ReceptionScopeService } from '../../rbac/reception-scope.service.js';
import { WalletFixtures } from '../../wallet/testing/wallet-fixtures.js';
import { AppointmentListFixtures } from '../testing/appointment-list-fixtures.js';
import { BookingFixtures } from '../testing/booking-fixtures.js';
import { OperationsListFixtures } from '../testing/operations-list-fixtures.js';
import { realRescheduleDetailReader } from '../testing/reschedule-detail-world.js';
import { recordStatements } from '../testing/statement-recorder.js';
import type { OperationsAppointmentsQuery } from './operations-appointments.dto.js';
import { OperationsAppointmentsRepository } from './operations-appointments.repository.js';
import { OperationsAppointmentsService } from './operations-appointments.service.js';
import { ReceptionAppointmentsService } from './reception-appointments.service.js';

// `listWithActions` (bảng Tổng quan Lễ tân, 16/12/2026) trên MySQL THẬT với lớp thanh toán THẬT: số còn phải thu, việc làm được trên từng dòng, phạm vi chi nhánh và số câu
// SELECT. Mã TQLT-nn là [đề xuất] (PLAN dashboard 7.8). Dữ liệu giả. "Hôm nay" của file là 10/11/2026, cửa sổ 30 phút trước đến 15 phút sau.
let db: DataSource;
let fx: BookingFixtures;
let ofx: OperationsListFixtures;
let wf: WalletFixtures;
let service: ReceptionAppointmentsService;

useIntegrationHooks((source) => {
  db = source;
  fx = new BookingFixtures(source);
  ofx = new OperationsListFixtures(
    fx,
    new AppointmentListFixtures(fx, source),
    source,
  );
  wf = new WalletFixtures(source);
  service = new ReceptionAppointmentsService(
    source,
    new ReceptionScopeService(new ReceptionScopeRepository(source)),
    new OperationsAppointmentsService(
      source,
      new OperationsAppointmentsRepository(),
      new BranchAccessPolicy(),
    ),
    new PaymentSummaryReader(new PaymentChain()),
    new SystemConfigService(new SystemConfigRepository(source)),
    realRescheduleDetailReader(source),
  );
});

const DAY = '2026-11-10';
const at = (time: string) => new Date(`${DAY}T${time}+07:00`);
beforeEach(() => {
  vi.setSystemTime(at('10:00:00'));
});

const today = (
  extra: Partial<OperationsAppointmentsQuery> = {},
): OperationsAppointmentsQuery => ({
  tuNgay: DAY,
  denNgay: DAY,
  page: 1,
  pageSize: 100,
  offset: 0,
  ...extra,
});

/**
 * Chi nhánh A: tám lịch hôm nay phủ bốn tình huống của cột thao tác và các trạng thái còn lại (giá 100.000). Chi nhánh B: một lịch trong cửa sổ.
 */
async function world(input: { config?: boolean } = {}) {
  if (input.config !== false) await fx.systemConfig();
  const a = await ofx.branchWith('Bác Sĩ Một');
  const b = await ofx.branchWith('Bác Sĩ Hai');
  const patient = await fx.admin.patient();
  const patientId = patient.account.taiKhoanId;
  const receptionA = a.reception.account.taiKhoanId;
  const book = (trangThai: TrangThaiLichHen, gio: string) =>
    ofx.book(a.doctor.profile, trangThai, { patientId, ngay: DAY, gio });
  const rows = {
    quaGio: await book('DaXacNhan', '09:00:00'),
    daTiepDon: await book('DaTiepDon', '09:30:00'),
    thuTien: await book('DaXacNhan', '10:00:00'),
    daDu: await book('DaXacNhan', '10:10:00'),
    chuaDen: await book('DaXacNhan', '11:00:00'),
    hoanThanh: await book('HoanThanh', '11:30:00'),
    vangMat: await book('VangMat', '12:00:00'),
    daHuy: await book('DaHuy', '12:30:00'),
  };
  const otherBranch = await ofx.book(b.doctor.profile, 'DaXacNhan', {
    patientId,
    ngay: DAY,
    gio: '10:00:00',
  });
  const pay = (lichHenId: string, soTien: string) =>
    wf.insertPayment({
      lichHenId,
      loai: 'ThanhToanLichHen',
      phuongThuc: 'TienMatTaiQuay',
      soTien,
      nguoiThuId: receptionA,
    });
  await pay(rows.daDu.lichHenId, '100000.00');
  await pay(rows.daTiepDon.lichHenId, '40000.00');
  return {
    receptionA,
    receptionB: b.reception.account.taiKhoanId,
    doctor: a.doctor.profile,
    patientId,
    rows,
    otherBranch,
    pay,
  };
}

const rowsOf = async (accountId: string, extra = today()) => {
  const page = await service.listWithActions(accountId, extra);
  return new Map(page.items.map((item) => [item.maLichHen, item]));
};

describe('TQLT-03 từng dòng: số còn phải thu và việc làm được', () => {
  it('đủ bốn tình huống của lịch đã xác nhận; trạng thái khác không có thao tác; vắng mặt và đã hủy không có số tiền', async () => {
    const w = await world();
    const found = await rowsOf(w.receptionA);
    const cells = Object.fromEntries(
      Object.entries(w.rows).map(([name, row]) => {
        const item = found.get(row.maLichHen);
        return [name, [item?.conPhaiThu, item?.thaoTac, item?.tiepDonTu]];
      }),
    );
    expect(cells).toStrictEqual({
      quaGio: ['100000.00', 'QuaGio', null],
      daTiepDon: ['60000.00', null, null],
      thuTien: ['100000.00', 'ThuTienTiepDon', null],
      daDu: ['0.00', 'TiepDon', null],
      chuaDen: ['100000.00', 'ChuaDenGio', at('10:30:00').toISOString()],
      hoanThanh: ['100000.00', null, null],
      vangMat: [null, null, null],
      daHuy: [null, null, null],
    });
  });

  it('TQLT-04: mỗi dòng đúng MƯỜI BỐN khoá; bỏ ba khoá mới thì bằng đúng dòng của danh sách thường (mười một khoá, không đổi)', async () => {
    const w = await world();
    const plain = await service.list(w.receptionA, today());
    const enriched = await service.listWithActions(w.receptionA, today());
    expect(Object.keys(plain.items[0] ?? {})).toHaveLength(11);
    expect(Object.keys(enriched.items[0] ?? {})).toHaveLength(14);
    expect(enriched.total).toBe(plain.total);
    expect(
      enriched.items.map(
        ({ conPhaiThu: _a, thaoTac: _b, tiepDonTu: _c, ...rest }) => rest,
      ),
    ).toStrictEqual(plain.items);
  });

  it.each([
    ['09:15:00', 'quaGio', 'ThuTienTiepDon'],
    ['09:15:01', 'quaGio', 'QuaGio'],
    ['10:29:59', 'chuaDen', 'ChuaDenGio'],
    ['10:30:00', 'chuaDen', 'ThuTienTiepDon'],
  ] as const)(
    'TQLT-05: lúc %s dòng %s là %s (đúng mốc và lệch 1 giây)',
    async (now, row, thaoTac) => {
      const w = await world();
      vi.setSystemTime(at(now));
      const found = await rowsOf(w.receptionA);
      expect(found.get(w.rows[row].maLichHen)?.thaoTac).toBe(thaoTac);
    },
  );

  it('TQLT-06 (ca âm): chưa có cấu hình ⇒ không dòng nào có thao tác, số còn phải thu vẫn đúng', async () => {
    const w = await world({ config: false });
    const found = await rowsOf(w.receptionA);
    expect([...found.values()].map((item) => item.thaoTac)).toStrictEqual(
      Array<null>(8).fill(null),
    );
    expect(found.get(w.rows.daTiepDon.maLichHen)?.conPhaiThu).toBe('60000.00');
  });

  it('TQLT-07: chỉ lịch của chi nhánh mình (hỏi thêm `chiNhanhId` khác cũng vậy)', async () => {
    const w = await world();
    const a = await rowsOf(w.receptionA, today({ chiNhanhId: '999999' }));
    expect(a.size).toBe(8);
    expect(a.has(w.otherBranch.maLichHen)).toBe(false);
    const b = await rowsOf(w.receptionB);
    expect([...b.keys()]).toStrictEqual([w.otherBranch.maLichHen]);
  });

  it('TQLT-08: lịch đã đổi chuỗi: tiền trả ở lịch GỐC được trừ cho lịch mới', async () => {
    const w = await world();
    const old = await ofx.book(w.doctor, 'DaDoiLich', {
      patientId: w.patientId,
      ngay: '2026-11-09',
    });
    await w.pay(old.lichHenId, '100000.00');
    await new PaymentFixtures(db, fx).linkPrevious(
      w.rows.thuTien.lichHenId,
      old.lichHenId,
    );
    const item = (await rowsOf(w.receptionA)).get(w.rows.thuTien.maLichHen);
    expect([item?.conPhaiThu, item?.thaoTac]).toStrictEqual([
      '0.00',
      'TiepDon',
    ]);
  });

  it('TQLT-09: số câu SQL của MỘT dòng và của TÁM dòng bằng nhau', async () => {
    const w = await world();
    // Bộ ghi chỉ gắn được MỘT lần mỗi ca (xem `interceptStatements`): mỗi lượt đo phần câu mới thêm
    const seen = recordStatements(db);
    const statementsFor = async (query: OperationsAppointmentsQuery) => {
      const before = seen.length;
      const page = await service.listWithActions(w.receptionA, query);
      return { rows: page.items.length, statements: seen.length - before };
    };
    const one = await statementsFor(today({ q: w.rows.thuTien.maLichHen }));
    const all = await statementsFor(today());
    expect([one.rows, all.rows]).toStrictEqual([1, 8]);
    expect(all.statements).toBe(one.statements);
  });
});

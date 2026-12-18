import 'reflect-metadata';
import { Controller, Get, Post, SetMetadata } from '@nestjs/common';
import { MODULE_METADATA } from '@nestjs/common/constants.js';
import { ScheduleModule } from '@nestjs/schedule';
import { relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { IS_PUBLIC_KEY } from '../auth/decorators/public.decorator.js';
import { ROLES_KEY, Roles } from '../auth/decorators/roles.decorator.js';
import { DoctorModule } from '../doctor/doctor.module.js';
import {
  listSourceFiles,
  readSource,
  stripComments,
  walkModuleTree,
} from '../doctor/testing/architecture-scan.js';
import { PaymentPortsModule } from '../payment/ports/payment-ports.module.js';
import { SchedulingModule } from '../scheduling/scheduling.module.js';
import { WalletModule } from '../wallet/wallet.module.js';
import { AppointmentsModule } from './appointments.module.js';
import { PatientCancelController } from './cancel/patient-cancel.controller.js';
import { AdminAppointmentsController } from './lists/admin-appointments.controller.js';
import { DoctorAppointmentsController } from './lists/doctor-appointments.controller.js';
import { PatientAppointmentsController } from './lists/patient-appointments.controller.js';
import { ReceptionAppointmentsController } from './lists/reception-appointments.controller.js';
import { AdminOverrideController } from './status/admin-override.controller.js';
import { ReceptionStatusController } from './status/reception-status.controller.js';
import {
  ALLOWED_WRITES,
  AUDIT_TABLE_READER,
  findAuditTableViolations,
  findClockViolations,
  findIndexAndLockViolations,
  findHealthRecordTableViolations,
  findInternalWriteViolations,
  findRatingTableViolations,
  findRouteRoleViolations,
  findWriteViolations,
  HEALTH_RECORD_READER,
  INTERNAL_WRITE_RULES,
  RATING_TABLE_READER,
  type SourceFile,
} from './testing/architecture-rules.js';

// Task P1 — AR-01, AR-04, AR-05 (quét mã nguồn) và phần không cần AppModule của AR-03 (PLAN booking 7.11; TRACKING 3.3 P1-I). Phần cây AppModule của AR-03: architecture.int-spec.ts.
// Task B1 — AR-02 và QB-07 (quét metadata route; TRACKING 3.13).
// Task B6b — AR-06 và CG-10 (luật nội bộ: mỗi bảng chỉ MỘT nơi ghi trong appointments/; TRACKING 3.14 B6-G).
// Task B12 — AR-02 cho route đổi trạng thái của Lễ tân; AR-06 thêm mẫu `UPDATE benh_nhan` chỉ ở state/ (TRACKING 3.26 câu (i)).
// Task B4 — AR-02 cho hai route đọc của Quản trị viên; AR-08 (bảng `nhat_ky_hanh_dong` của audit/ chỉ được ĐỌC ở MỘT file, không câu ghi nào; TRACKING 3.33 B4-E).
// Task B3 (doctor-exam) — AR-09 (bảng `ho_so_kham` của doctor/ chỉ được ĐỌC ở MỘT file, không câu ghi nào; TRACKING doctor-exam 17).
// Góp ý khảo sát 18/12/2026 (G5 mục 3b) — AR-10 (bảng `danh_gia_bac_si` của doctor/ chỉ được ĐỌC ở MỘT file, `lists/patient-appointments.repository.ts`, không câu ghi nào; TRACKING booking 19).
// Bộ quét dùng lại hàm của doctor (TECH_DEBT dòng 88); luật riêng ở testing/architecture-rules.ts, nhận `{ path, source }[]` nên test bằng dữ liệu tổng hợp.
const SRC_DIR = fileURLToPath(new URL('..', import.meta.url));

function loadSrc(): SourceFile[] {
  return listSourceFiles(SRC_DIR).map((file) => ({
    path: relative(SRC_DIR, file).split(sep).join('/'),
    source: readSource(file),
  }));
}
const files = loadSrc();
const file = (path: string, source: string): SourceFile => ({ path, source });

describe('AR-01 chỉ appointments/ ghi lich_hen và khung_gio (H7)', () => {
  it('cây src/ thật: không file nào ngoài appointments/ có câu ghi lich_hen hay khung_gio ngoài ngoại lệ', () => {
    expect(files.length).toBeGreaterThan(100);
    expect(findWriteViolations(files)).toEqual([]);
  });

  it('bộ quét THẤY câu ghi thật: bỏ ngoại lệ thì lộ đúng chỗ INSERT khung_gio của bộ sinh khung giờ (doctor D1) và DELETE khung_gio của gỡ ca (doctor B4, D7)', () => {
    const withoutExceptions = findWriteViolations(files, []);
    expect(withoutExceptions.length).toBeGreaterThan(0);
    // Doctor chỉ có đúng hai kiểu ghi khung_gio được phép (D7): chèn ô ConTrong khi sinh và xoá ô ConTrong khi gỡ ca; không UPDATE.
    // Ngoại lệ có sẵn thứ hai (ALLOWED_WRITES, `database/seeds/`): seed dữ liệu mẫu chỉ INSERT lich_hen (doctor-exam B10: exam-demo), không UPDATE.
    for (const line of withoutExceptions)
      expect(line).toMatch(
        /(?:INSERT INTO|DELETE FROM) khung_gio|^database\/seeds\/[\w.-]+: INSERT INTO lich_hen /,
      );
    expect(
      withoutExceptions.some((line) =>
        line.startsWith('scheduling/slots/slot-generator.ts:'),
      ),
    ).toBe(true);
    expect(
      withoutExceptions.some((line) =>
        line.startsWith('doctor/shifts/shift-removal.repository.ts:'),
      ),
    ).toBe(true);
  });

  it.each([
    ['UPDATE lich_hen', "db.query('UPDATE lich_hen SET trang_thai = 1')"],
    ['UPDATE lich_hen', 'await q(`update `lich_hen` set a = 1`)'],
    // reschedule B1 (AR-01): câu của `markReplaced` ở module lạ cũng bị bắt; chỉ appointments/ được chuyển lịch sang DaDoiLich
    [
      'UPDATE lich_hen',
      "x(\"UPDATE lich_hen SET trang_thai = 'DaDoiLich' WHERE lich_hen_id = ? AND trang_thai = 'DaXacNhan'\")",
    ],
    ['UPDATE khung_gio', "x('UPDATE   khung_gio SET trang_thai = ?')"],
    ['UPDATE khung_gio', 'x("UPDATE IGNORE khung_gio SET a = 1")'],
    ['INSERT INTO lich_hen', "x('INSERT INTO lich_hen (a) VALUES (1)')"],
    ['INSERT INTO lich_hen', "x('REPLACE INTO lich_hen (a) VALUES (1)')"],
    ['DELETE FROM lich_hen', "x('DELETE FROM lich_hen WHERE a = 1')"],
    ['INSERT INTO khung_gio', "x('INSERT INTO khung_gio (a) VALUES (1)')"],
    ['DELETE FROM khung_gio', "x('DELETE FROM `khung_gio` WHERE a = 1')"],
    ['TRUNCATE lich_hen hoặc khung_gio', "x('TRUNCATE TABLE khung_gio')"],
    [
      'ghi thực thể LichHen hoặc KhungGio',
      'await manager.update(LichHen, { a: 1 }, {})',
    ],
    ['ghi thực thể LichHen hoặc KhungGio', 'await manager.save(KhungGio, row)'],
    [
      'ghi thực thể LichHen hoặc KhungGio',
      'await db.getRepository(LichHen).update(1, {})',
    ],
  ])('đột biến: mẫu "%s" ở module lạ bị bắt', (rule, source) => {
    const found = findWriteViolations([file('patient/x.service.ts', source)]);
    expect(found).toHaveLength(1);
    expect(found[0]).toContain('patient/x.service.ts');
    expect(found[0]).toContain(rule);
    expect(found[0]).toContain('ALLOWED_WRITES');
  });

  it('không bắt nhầm: comment, đọc (SELECT, JOIN, FOR SHARE), bảng có tiền tố giống tên, và chính appointments/', () => {
    const clean = [
      file(
        'x/a.ts',
        '// UPDATE lich_hen SET a = 1\n/* DELETE FROM khung_gio */',
      ),
      file(
        'x/b.ts',
        "q('SELECT * FROM lich_hen lh JOIN khung_gio kg ON kg.khung_gio_id = lh.khung_gio_id FOR SHARE')",
      ),
      file('x/c.ts', "q('UPDATE lich_hen_cho SET a = 1')"),
      file('x/d.ts', "q('UPDATE khung_gio_dang_moi SET a = 1')"),
      file('x/e.ts', "q('DELETE FROM lich_hen_index WHERE a = 1')"),
      file('x/f.ts', 'repo.find(LichHen); manager.findOne(KhungGio, {})'),
      file(
        'appointments/state/transition.ts',
        "q('UPDATE lich_hen SET trang_thai = ?')",
      ),
    ];
    expect(findWriteViolations(clean)).toEqual([]);
  });

  it('ngoại lệ có chủ đích hoạt động đúng THƯ MỤC và đúng MẪU', () => {
    const insertKhungGio = "q('INSERT INTO khung_gio (a) VALUES (1)')";
    const deleteKhungGio = "q('DELETE FROM khung_gio WHERE a = 1')";
    // scheduling/ và doctor/: được INSERT và DELETE khung_gio
    expect(
      findWriteViolations([
        file('scheduling/slots/x.ts', insertKhungGio),
        file('doctor/shifts/y.ts', deleteKhungGio),
      ]),
    ).toEqual([]);
    // …nhưng KHÔNG UPDATE khung_gio, không ghi lich_hen, và thư mục khác không được thừa hưởng
    expect(
      findWriteViolations([
        file('scheduling/slots/x.ts', "q('UPDATE khung_gio SET a = 1')"),
        file('doctor/shifts/y.ts', "q('UPDATE lich_hen SET a = 1')"),
        file('doctor/shifts/z.ts', "q('INSERT INTO lich_hen (a) VALUES (1)')"),
        file('patient/w.ts', insertKhungGio),
        file('doctor-demo/w.ts', insertKhungGio),
      ]),
    ).toHaveLength(5);
    // migration: mọi mẫu; seeds: chỉ INSERT
    expect(
      findWriteViolations([
        file('database/migrations/1-x.ts', "q('UPDATE lich_hen SET a = 1')"),
        file('database/seeds/s.ts', "q('INSERT INTO lich_hen (a) VALUES (1)')"),
      ]),
    ).toEqual([]);
    expect(
      findWriteViolations([
        file('database/seeds/s.ts', "q('UPDATE lich_hen SET a = 1')"),
      ]),
    ).toHaveLength(1);
  });

  it('danh sách ngoại lệ mỗi dòng đều có thư mục kết thúc bằng "/" và lý do', () => {
    for (const entry of ALLOWED_WRITES) {
      expect(entry.dir.endsWith('/')).toBe(true);
      expect(entry.lyDo.length).toBeGreaterThan(10);
      if (entry.rules !== 'ALL') expect(entry.rules.length).toBeGreaterThan(0);
    }
  });
});

describe('AR-06 và CG-10: trong appointments/, UPDATE khung_gio chỉ ở slots/, UPDATE lich_hen chỉ ở state/, INSERT INTO lich_hen chỉ ở create/, không INSERT/DELETE khung_gio (D7)', () => {
  it('cây src/ thật đạt, và bộ quét THẤY ba nơi ghi thật (bỏ mọi chỗ được phép thì lộ đúng slots/, state/ và, từ B8, create/)', () => {
    expect(findInternalWriteViolations(files)).toEqual([]);
    const noneAllowed = INTERNAL_WRITE_RULES.map((entry) => ({
      ...entry,
      allowedDirs: [],
    }));
    const exposed = findInternalWriteViolations(files, noneAllowed);
    expect(
      exposed.some((line) =>
        line.startsWith(
          'appointments/slots/slot-hold.service.ts: UPDATE khung_gio',
        ),
      ),
    ).toBe(true);
    expect(
      exposed.some((line) =>
        line.startsWith('appointments/state/lapsed-hold.ts: UPDATE lich_hen'),
      ),
    ).toBe(true);
    // reschedule B1: `markReplaced` (lịch cũ thành DaDoiLich) là nơi ghi `lich_hen.trang_thai` của đổi lịch và nằm ở state/; `claim-slot.ts` KHÔNG có câu ghi nào (mọi ghi khung giờ đi qua SlotHoldService)
    expect(
      exposed.some((line) =>
        line.startsWith('appointments/state/mark-replaced.ts: UPDATE lich_hen'),
      ),
    ).toBe(true);
    expect(
      exposed.filter((line) =>
        /^appointments\/(?:reschedule\/|slots\/claim-slot\.ts)/.test(line),
      ),
    ).toEqual([]);
    // B8 (TRACKING 3.21 câu (b)): `INSERT INTO lich_hen` thật đã nằm ở create/ (nơi DUY NHẤT; ngoại lệ `INTERNAL_WRITE_RULES` có sẵn từ P1), và KHÔNG có `UPDATE lich_hen` nào ngoài state/
    expect(
      exposed.some((line) =>
        line.startsWith(
          'appointments/create/lich-hen-insert.query.ts: INSERT INTO lich_hen',
        ),
      ),
    ).toBe(true);
    expect(
      exposed
        .filter((line) => line.includes('INSERT INTO lich_hen'))
        .every((line) => line.startsWith('appointments/create/')),
    ).toBe(true);
    expect(
      exposed
        .filter((line) => line.includes('UPDATE lich_hen'))
        .every((line) => line.startsWith('appointments/state/')),
    ).toBe(true);
    // B12 (TRACKING 3.26 câu (i)): `UPDATE benh_nhan` thật chỉ ở state/no-show-counter.query.ts (bộ đếm no-show có đúng MỘT nơi ghi trong booking)
    expect(
      exposed.some((line) =>
        line.startsWith(
          'appointments/state/no-show-counter.query.ts: UPDATE benh_nhan',
        ),
      ),
    ).toBe(true);
    expect(
      exposed
        .filter((line) => line.includes('UPDATE benh_nhan'))
        .every((line) => line.startsWith('appointments/state/')),
    ).toBe(true);
    // CG-10: ngoài slots/ không file nào của appointments/ có UPDATE khung_gio
    expect(
      exposed
        .filter((line) => line.includes('UPDATE khung_gio'))
        .every((line) => line.startsWith('appointments/slots/')),
    ).toBe(true);
    // B15 (TRACKING 3.37 B15-G): hai câu INSERT thật của thông báo chỉ ở notifications/thong-bao-insert.query.ts; không có UPDATE email_thong_bao nào cho tới giai đoạn worker
    for (const rule of ['INSERT INTO thong_bao', 'INSERT INTO email_thong_bao'])
      expect(
        exposed.some((line) =>
          line.startsWith(
            `appointments/notifications/thong-bao-insert.query.ts: ${rule}`,
          ),
        ),
        rule,
      ).toBe(true);
    for (const rule of [
      'INSERT INTO thong_bao',
      'INSERT INTO email_thong_bao',
      'UPDATE email_thong_bao',
    ])
      expect(
        exposed
          .filter((line) => line.includes(`: ${rule} `))
          .every((line) => line.startsWith('appointments/notifications/')),
        rule,
      ).toBe(true);
  });

  it.each([
    [
      'UPDATE khung_gio',
      'appointments/create/x.ts',
      "q('UPDATE khung_gio SET a = 1')",
    ],
    [
      'UPDATE khung_gio',
      'appointments/state/x.ts',
      'q(`update `khung_gio` set a = 1`)',
    ],
    [
      'UPDATE lich_hen',
      'appointments/slots/x.ts',
      "q('UPDATE lich_hen SET trang_thai = ?')",
    ],
    [
      'UPDATE lich_hen',
      'appointments/create/x.ts',
      "q('UPDATE IGNORE lich_hen SET a = 1')",
    ],
    [
      'INSERT INTO lich_hen',
      'appointments/slots/x.ts',
      "q('INSERT INTO lich_hen (a) VALUES (1)')",
    ],
    [
      'INSERT INTO lich_hen',
      'appointments/state/x.ts',
      "q('REPLACE INTO lich_hen (a) VALUES (1)')",
    ],
    [
      'INSERT INTO khung_gio',
      'appointments/slots/x.ts',
      "q('INSERT INTO khung_gio (a) VALUES (1)')",
    ],
    [
      'INSERT INTO khung_gio',
      'appointments/create/x.ts',
      "q('INSERT INTO khung_gio (a) VALUES (1)')",
    ],
    [
      'DELETE FROM khung_gio',
      'appointments/slots/x.ts',
      "q('DELETE FROM `khung_gio` WHERE a = 1')",
    ],
    [
      'DELETE FROM khung_gio',
      'appointments/state/x.ts',
      "q('DELETE FROM khung_gio WHERE a = 1')",
    ],
    [
      'UPDATE benh_nhan',
      'appointments/create/x.ts',
      "q('UPDATE benh_nhan SET so_lan_no_show = 0 WHERE tai_khoan_id = ?')",
    ],
    [
      'UPDATE benh_nhan',
      'appointments/cancel/x.ts',
      "q('UPDATE IGNORE benh_nhan SET a = 1')",
    ],
    // B15 (TRACKING 3.37 B15-G): thong_bao và hộp thư đi của booking chỉ ghi ở notifications/ (lõi tự ghi thông báo là vi phạm)
    [
      'INSERT INTO thong_bao',
      'appointments/state/x.ts',
      "q('INSERT INTO thong_bao (a) VALUES (1)')",
    ],
    [
      'INSERT INTO thong_bao',
      'appointments/cancel/x.ts',
      'q(`insert ignore into `thong_bao` (a) values (1)`)',
    ],
    [
      'INSERT INTO email_thong_bao',
      'appointments/create/x.ts',
      "q('INSERT INTO email_thong_bao (thong_bao_id) VALUES (1)')",
    ],
    [
      'UPDATE email_thong_bao',
      'appointments/status/x.ts',
      "q('UPDATE email_thong_bao SET trang_thai = ?')",
    ],
    [
      'UPDATE benh_nhan',
      'appointments/slots/x.ts',
      'q(`update `benh_nhan` set a = 1`)',
    ],
    // reschedule B1 (AR-06): đổi lịch (appointments/reschedule/) KHÔNG tự ghi: chuyển trạng thái đi qua `markReplaced` (state/), chèn lịch mới qua `insertLichHen` (create/), khung giờ qua `SlotHoldService` (slots/)
    [
      'UPDATE lich_hen',
      'appointments/reschedule/x.ts',
      'q("UPDATE lich_hen SET trang_thai = \'DaDoiLich\' WHERE lich_hen_id = ?")',
    ],
    [
      'INSERT INTO lich_hen',
      'appointments/reschedule/x.ts',
      "q('INSERT INTO lich_hen (lich_hen_truoc_id) VALUES (?)')",
    ],
    [
      'UPDATE khung_gio',
      'appointments/reschedule/x.ts',
      'q("UPDATE khung_gio SET trang_thai = \'DaDat\' WHERE khung_gio_id = ?")',
    ],
  ])('đột biến: mẫu "%s" sai chỗ (%s) bị bắt', (rule, path, source) => {
    const found = findInternalWriteViolations([file(path, source)]);
    expect(found).toHaveLength(1);
    expect(found[0]).toContain(path);
    expect(found[0]).toContain(rule);
    expect(found[0]).toContain('Chỗ được phép:');
  });

  it('không bắt nhầm: đúng chỗ được phép, comment, đọc có khoá, bảng có tiền tố giống tên, và file ngoài appointments/ (đó là việc của AR-01)', () => {
    const clean = [
      file('appointments/slots/hold.ts', "q('UPDATE khung_gio SET a = 1')"),
      file('appointments/state/lapsed.ts', "q('UPDATE lich_hen SET a = 1')"),
      file(
        'appointments/create/new.ts',
        "q('INSERT INTO lich_hen (a) VALUES (1)')",
      ),
      file(
        'appointments/slots/a.ts',
        '// UPDATE khung_gio SET a = 1 ở nơi khác\n/* DELETE FROM khung_gio */',
      ),
      file(
        'appointments/cancel/b.ts',
        "q('SELECT * FROM khung_gio WHERE khung_gio_id = ? FOR UPDATE')",
      ),
      file(
        'appointments/cancel/c.ts',
        "q('SELECT * FROM lich_hen WHERE lich_hen_id = ? FOR UPDATE')",
      ),
      file(
        'appointments/cancel/d.ts',
        "q('UPDATE lich_hen_cho SET a = 1'); q('UPDATE khung_gio_dang_moi SET a = 1')",
      ),
      file('doctor/shifts/e.ts', "q('DELETE FROM khung_gio WHERE a = 1')"),
      file(
        'scheduling/slots/f.ts',
        "q('INSERT INTO khung_gio (a) VALUES (1)')",
      ),
      // B12: `UPDATE benh_nhan` đúng chỗ; đọc có khoá ở create/ (khoá `benh_nhan` là tầng 2); bảng có tiền tố giống tên; module khác ghi bảng của chính họ
      file(
        'appointments/state/counter.ts',
        "q('UPDATE benh_nhan SET so_lan_no_show = so_lan_no_show + 1')",
      ),
      file(
        'appointments/create/g.ts',
        "q('SELECT * FROM benh_nhan WHERE tai_khoan_id = ? FOR UPDATE')",
      ),
      file('appointments/cancel/h.ts', "q('UPDATE benh_nhan_phu SET a = 1')"),
      file('patient/i.ts', "q('UPDATE benh_nhan SET a = 1')"),
      file('auth/j.ts', "q('UPDATE benh_nhan SET a = 1')"),
      // B15: ghi thong_bao và email_thong_bao đúng chỗ (notifications/); đọc ở nơi khác; bảng tiền tố giống tên; doctor/ ghi thong_bao của nghỉ phép (không thuộc AR-06)
      file(
        'appointments/notifications/n.ts',
        "q('INSERT INTO thong_bao (a) VALUES (1)'); q('INSERT INTO email_thong_bao (a) VALUES (1)'); q('UPDATE email_thong_bao SET a = 1')",
      ),
      file(
        'appointments/lists/k.ts',
        "q('SELECT * FROM thong_bao WHERE a = 1'); q('SELECT * FROM email_thong_bao')",
      ),
      file(
        'appointments/state/l.ts',
        "q('INSERT INTO thong_bao_phu (a) VALUES (1)'); q('UPDATE email_thong_bao_log SET a = 1')",
      ),
      file(
        'appointments/state/m.ts',
        '// INSERT INTO thong_bao ở comment không tính\n/* UPDATE email_thong_bao */',
      ),
      file('doctor/leave/o.ts', "q('INSERT INTO thong_bao (a) VALUES (1)')"),
    ];
    expect(findInternalWriteViolations(clean)).toEqual([]);
  });

  it('`UPDATE benh_nhan` KHÔNG nằm trong WRITE_RULES của AR-01 (bảng thuộc auth và patient): AR-01 không cấm module khác ghi bảng của chính họ, chỉ AR-06 giữ bộ đếm trong appointments/state/', () => {
    expect(
      findWriteViolations(
        [
          file('patient/x.ts', "q('UPDATE benh_nhan SET a = 1')"),
          file('auth/y.ts', "q('UPDATE benh_nhan SET a = 1')"),
          file('admin/z.ts', "q('UPDATE benh_nhan SET a = 1')"),
        ],
        [],
      ),
    ).toEqual([]);
    expect(
      INTERNAL_WRITE_RULES.some((entry) => entry.rule === 'UPDATE benh_nhan'),
    ).toBe(true);
  });

  it('mỗi luật nội bộ đều có mẫu thật trong WRITE_RULES, lý do và thư mục (nếu có) kết thúc bằng "/"; sai tên mẫu thì báo lỗi chứ không im lặng bỏ qua', () => {
    for (const entry of INTERNAL_WRITE_RULES) {
      expect(entry.lyDo.length).toBeGreaterThan(10);
      for (const dir of entry.allowedDirs)
        expect(dir).toMatch(/^appointments\/.*\/$/);
    }
    expect(() =>
      findInternalWriteViolations(
        [file('appointments/x.ts', 'a')],
        [{ rule: 'không có mẫu này', allowedDirs: [], lyDo: 'thử' }],
      ),
    ).toThrow(/không có mẫu/);
  });
});

describe('AR-08 bảng nhat_ky_hanh_dong của audit/: trong appointments/ chỉ ĐỌC ở MỘT file, không câu ghi nào', () => {
  const reader = AUDIT_TABLE_READER;

  it('cây src/ thật đạt, và bộ quét THẤY câu đọc thật (đổi nơi được phép thì lộ đúng appointment-history.reader.ts)', () => {
    expect(findAuditTableViolations(files)).toEqual([]);
    expect(files.some((f) => f.path === reader)).toBe(true);
    const exposed = findAuditTableViolations(files, 'appointments/khac.ts');
    expect(exposed).toHaveLength(1);
    expect(exposed[0]).toMatch(
      /^appointments\/lists\/appointment-history\.reader\.ts: đọc nhat_ky_hanh_dong/,
    );
  });

  it.each([
    ['INSERT INTO', 'INSERT INTO nhat_ky_hanh_dong (tai_khoan_id) VALUES (1)'],
    [
      'INSERT IGNORE INTO',
      'INSERT IGNORE INTO `nhat_ky_hanh_dong` () VALUES ()',
    ],
    ['REPLACE INTO', 'REPLACE INTO nhat_ky_hanh_dong () VALUES ()'],
    ['UPDATE', 'UPDATE nhat_ky_hanh_dong SET ket_qua = 1'],
    ['DELETE FROM', 'DELETE FROM nhat_ky_hanh_dong WHERE 1 = 1'],
    ['TRUNCATE', 'TRUNCATE TABLE nhat_ky_hanh_dong'],
    [
      'manager.insert(NhatKyHanhDong',
      'await manager.insert(NhatKyHanhDong, {})',
    ],
    [
      'getRepository(NhatKyHanhDong).save',
      'em.getRepository(NhatKyHanhDong).save(x)',
    ],
  ])(
    'đột biến: câu ghi "%s" bị bắt dù ở chính file được phép đọc',
    (_name, sql) => {
      const found = findAuditTableViolations([file(reader, `q(\`${sql}\`)`)]);
      expect(found).toHaveLength(1);
      expect(found[0]).toContain('AuditService.record');
    },
  );

  it.each(['FROM nhat_ky_hanh_dong', 'JOIN `nhat_ky_hanh_dong` n ON 1 = 1'])(
    'đột biến: câu ĐỌC "%s" ở file khác bị bắt',
    (sql) => {
      const found = findAuditTableViolations([
        file('appointments/queries/x.ts', `q('SELECT 1 ${sql}')`),
      ]);
      expect(found).toHaveLength(1);
      expect(found[0]).toContain(`chỉ ${reader} được đọc`);
    },
  );

  it('không bắt nhầm: comment, tên bảng đứng một mình (lock-order), tên cột có tiền tố giống, file test, và nơi ngoài appointments/ (audit/ ghi bảng của chính nó)', () => {
    expect(
      findAuditTableViolations([
        file(
          'appointments/a.ts',
          '// SELECT FROM nhat_ky_hanh_dong, INSERT INTO nhat_ky_hanh_dong',
        ),
        file(
          'appointments/locking/b.ts',
          "const order = ['nhat_ky_hanh_dong']",
        ),
        file('appointments/c.ts', 'SELECT nhat_ky_hanh_dong_id AS id'),
        file('appointments/d.ts', 'SELECT 1 FROM nhat_ky_hanh_dong_cu'),
        file(
          'audit/audit.repository.ts',
          'INSERT INTO nhat_ky_hanh_dong () VALUES ()',
        ),
        file(reader, "q('SELECT 1 FROM nhat_ky_hanh_dong WHERE 1 = 1')"),
      ]),
    ).toEqual([]);
  });
});

describe('AR-09 bảng ho_so_kham của doctor/: trong appointments/ chỉ ĐỌC ở MỘT file, không câu ghi nào', () => {
  const reader = HEALTH_RECORD_READER;

  it('cây src/ thật đạt, và bộ quét THẤY câu đọc thật (đổi nơi được phép thì lộ đúng doctor-appointments.repository.ts)', () => {
    expect(findHealthRecordTableViolations(files)).toEqual([]);
    expect(files.some((f) => f.path === reader)).toBe(true);
    const exposed = findHealthRecordTableViolations(
      files,
      'appointments/khac.ts',
    );
    expect(exposed).toHaveLength(1);
    expect(exposed[0]).toMatch(
      /^appointments\/lists\/doctor-appointments\.repository\.ts: đọc ho_so_kham/,
    );
  });

  it.each([
    ['INSERT INTO', 'INSERT INTO ho_so_kham (lich_hen_id) VALUES (1)'],
    ['INSERT IGNORE INTO', 'INSERT IGNORE INTO `ho_so_kham` () VALUES ()'],
    ['REPLACE INTO', 'REPLACE INTO ho_so_kham () VALUES ()'],
    ['UPDATE', 'UPDATE ho_so_kham SET trieu_chung = NULL'],
    ['DELETE FROM', 'DELETE FROM ho_so_kham WHERE 1 = 1'],
    ['TRUNCATE', 'TRUNCATE TABLE ho_so_kham'],
    ['manager.insert(HoSoKham', 'await manager.insert(HoSoKham, {})'],
    ['getRepository(HoSoKham).save', 'em.getRepository(HoSoKham).save(x)'],
  ])(
    'đột biến: câu ghi "%s" bị bắt dù ở chính file được phép đọc',
    (_name, sql) => {
      const found = findHealthRecordTableViolations([
        file(reader, `q(\`${sql}\`)`),
      ]);
      expect(found).toHaveLength(1);
      expect(found[0]).toContain('doctor/examination');
    },
  );

  it.each(['FROM ho_so_kham', 'JOIN `ho_so_kham` hk ON 1 = 1'])(
    'đột biến: câu ĐỌC "%s" ở file khác bị bắt',
    (sql) => {
      const found = findHealthRecordTableViolations([
        file('appointments/lists/list-query.sql.ts', `q('SELECT 1 ${sql}')`),
      ]);
      expect(found).toHaveLength(1);
      expect(found[0]).toContain(`chỉ ${reader} được đọc`);
    },
  );

  it('không bắt nhầm: comment, tên bảng đứng một mình (lock-order), cột và bảng có tiền tố giống, file test, và nơi ngoài appointments/ (doctor/ ghi bảng của chính nó)', () => {
    expect(
      findHealthRecordTableViolations([
        file(
          'appointments/a.ts',
          '// SELECT FROM ho_so_kham, INSERT INTO ho_so_kham',
        ),
        file('appointments/locking/b.ts', "const order = ['ho_so_kham']"),
        file('appointments/c.ts', 'SELECT hk.ho_so_kham_id AS id'),
        file('appointments/d.ts', 'SELECT 1 FROM ho_so_kham_cu'),
        file(
          'doctor/examination/exam-record/exam-record.repository.ts',
          'INSERT INTO ho_so_kham (lich_hen_id) VALUES (1)',
        ),
        file(reader, "q('SELECT 1 FROM x LEFT JOIN ho_so_kham hk ON 1 = 1')"),
      ]),
    ).toEqual([]);
  });
});

describe('AR-10 bảng danh_gia_bac_si của doctor/: trong appointments/ chỉ ĐỌC ở MỘT file, không câu ghi nào', () => {
  const reader = RATING_TABLE_READER;

  it('cây src/ thật đạt, và bộ quét THẤY câu đọc thật (đổi nơi được phép thì lộ đúng patient-appointments.repository.ts)', () => {
    expect(findRatingTableViolations(files)).toEqual([]);
    expect(files.some((f) => f.path === reader)).toBe(true);
    const exposed = findRatingTableViolations(files, 'appointments/khac.ts');
    expect(exposed).toHaveLength(1);
    expect(exposed[0]).toMatch(
      /^appointments\/lists\/patient-appointments\.repository\.ts: đọc danh_gia_bac_si/,
    );
  });

  it.each([
    ['INSERT INTO', 'INSERT INTO danh_gia_bac_si (lich_hen_id) VALUES (1)'],
    ['INSERT IGNORE INTO', 'INSERT IGNORE INTO `danh_gia_bac_si` () VALUES ()'],
    ['REPLACE INTO', 'REPLACE INTO danh_gia_bac_si () VALUES ()'],
    ['UPDATE', 'UPDATE danh_gia_bac_si SET bi_an = 1'],
    ['DELETE FROM', 'DELETE FROM danh_gia_bac_si WHERE 1 = 1'],
    ['TRUNCATE', 'TRUNCATE TABLE danh_gia_bac_si'],
    ['manager.insert(DanhGiaBacSi', 'await manager.insert(DanhGiaBacSi, {})'],
    [
      'getRepository(DanhGiaBacSi).save',
      'em.getRepository(DanhGiaBacSi).save(x)',
    ],
  ])(
    'đột biến: câu ghi "%s" bị bắt dù ở chính file được phép đọc',
    (_name, sql) => {
      const found = findRatingTableViolations([file(reader, `q(\`${sql}\`)`)]);
      expect(found).toHaveLength(1);
      expect(found[0]).toContain('doctor/');
    },
  );

  it.each([
    'FROM danh_gia_bac_si',
    'JOIN `danh_gia_bac_si` dg ON 1 = 1',
    // Hoa thường lẫn lộn vẫn bị bắt (cờ `i` như AR-08, AR-09): tên bảng MySQL có thể bị gõ hoa trên máy không phân biệt
    'from DANH_GIA_BAC_SI dg',
    'Join `Danh_Gia_Bac_Si` dg ON 1 = 1',
  ])('đột biến: câu ĐỌC "%s" ở file khác bị bắt', (sql) => {
    const found = findRatingTableViolations([
      file(
        'appointments/lists/admin-appointments.repository.ts',
        `q('SELECT 1 ${sql}')`,
      ),
    ]);
    expect(found).toHaveLength(1);
    expect(found[0]).toContain(`chỉ ${reader} được đọc`);
  });

  it('không bắt nhầm: comment, tên bảng đứng một mình (lock-order), cột và bảng có tiền tố giống, file test, và nơi ngoài appointments/ (doctor/ ghi bảng của chính nó)', () => {
    expect(
      findRatingTableViolations([
        file(
          'appointments/a.ts',
          '// SELECT FROM danh_gia_bac_si, INSERT INTO danh_gia_bac_si',
        ),
        file(
          'appointments/locking/b.ts',
          "const order = ['ho_so_kham', 'danh_gia_bac_si']",
        ),
        file('appointments/c.ts', 'SELECT dg.danh_gia_bac_si_id AS id'),
        file('appointments/d.ts', 'SELECT 1 FROM danh_gia_bac_si_cu'),
        file(
          'doctor/rating/rating.repository.ts',
          'INSERT INTO danh_gia_bac_si (lich_hen_id) VALUES (1)',
        ),
        file(
          reader,
          "q('SELECT 1 FROM lich_hen lh WHERE EXISTS (SELECT 1 FROM danh_gia_bac_si dg WHERE dg.lich_hen_id = lh.lich_hen_id)')",
        ),
      ]),
    ).toEqual([]);
  });
});

describe('AR-04 không dùng giờ của DB trong appointments/ (H8)', () => {
  it('appointments/ thật: không NOW(), CURDATE() và các hàm giờ khác', () => {
    expect(files.some((f) => f.path.startsWith('appointments/'))).toBe(true);
    expect(findClockViolations(files)).toEqual([]);
  });

  it.each([
    'NOW()',
    'now ( )',
    'CURDATE()',
    'CURTIME()',
    'SYSDATE()',
    'UTC_TIMESTAMP()',
    'CURRENT_DATE',
    'CURRENT_TIMESTAMP',
  ])('đột biến: "%s" trong appointments/ bị bắt', (call) => {
    const found = findClockViolations([
      file('appointments/slots/x.ts', `q('SELECT ${call} AS t')`),
    ]);
    expect(found).toHaveLength(1);
  });

  it('không bắt nhầm: comment, :now, nơi khác ngoài appointments/ (entity có default CURRENT_TIMESTAMP)', () => {
    expect(
      findClockViolations([
        file('appointments/a.ts', '// không dùng NOW() hay CURDATE()'),
        file('appointments/b.ts', "q('WHERE han_thanh_toan <= :now')"),
        file('admin/entities/c.ts', "default: () => 'CURRENT_TIMESTAMP'"),
      ]),
    ).toEqual([]);
  });
});

describe('AR-05 không bọc cột chỉ mục, không khoá lich_hen qua khung_gio_id (doctor M10, M12)', () => {
  it('toàn src/ thật: không có DATE(thoi_gian) và không khoá lich_hen theo khung_gio_id hay khung_gio_dang_giu', () => {
    expect(findIndexAndLockViolations(files)).toEqual([]);
  });

  it.each([
    'WHERE DATE(thoi_gian) = ?',
    'WHERE DATE(lh.thoi_gian) = ?',
    'WHERE date( `thoi_gian` ) >= ?',
    'WHERE DATE(`lh`.`thoi_gian`) = ?',
  ])('đột biến: "%s" bị bắt', (clause) => {
    const found = findIndexAndLockViolations([
      file('appointments/x.ts', `q('SELECT 1 FROM lich_hen lh ${clause}')`),
    ]);
    expect(found).toHaveLength(1);
    expect(found[0]).toContain('DATE(thoi_gian)');
  });

  it.each([
    [
      'khung_gio_id',
      'SELECT lich_hen_id FROM lich_hen WHERE khung_gio_id = ? FOR UPDATE',
    ],
    [
      'khung_gio_id',
      'SELECT lich_hen_id FROM lich_hen lh WHERE lh.khung_gio_id IN (?, ?) FOR SHARE',
    ],
    [
      'khung_gio_dang_giu',
      'SELECT lich_hen_id FROM lich_hen WHERE khung_gio_dang_giu = ? FOR UPDATE',
    ],
    [
      'khung_gio_id',
      'SELECT kg.khung_gio_id FROM khung_gio kg JOIN lich_hen lh ON lh.khung_gio_id = kg.khung_gio_id WHERE kg.khung_gio_id = ? FOR UPDATE',
    ],
  ])('đột biến: khoá lich_hen theo %s bị bắt (%s)', (column, sql) => {
    for (const quote of ["'", '"', '`']) {
      const found = findIndexAndLockViolations([
        file('doctor/shifts/x.ts', `q(${quote}${sql}${quote})`),
      ]);
      expect(found, quote).toHaveLength(1);
      expect(found[0]).toContain(column);
      expect(found[0]).toContain('quy tắc 7');
    }
  });

  it('không bắt nhầm: khoá khung_gio theo khoá chính, khoá lich_hen theo khoá chính hoặc ma_lich_hen, đọc thường theo khung_gio_dang_giu, DATE_FORMAT, DATE của cột khác', () => {
    const clean = [
      "q('SELECT trang_thai FROM khung_gio WHERE khung_gio_id = ? FOR UPDATE')",
      "q('SELECT trang_thai FROM lich_hen WHERE lich_hen_id = ? FOR UPDATE')",
      "q('SELECT trang_thai FROM lich_hen WHERE ma_lich_hen = ? FOR UPDATE')",
      "q('SELECT lich_hen_id FROM lich_hen WHERE khung_gio_dang_giu = ?')",
      "q('SELECT lh.lich_hen_id FROM lich_hen lh JOIN khung_gio kg ON kg.khung_gio_id = lh.khung_gio_id WHERE lh.lich_hen_id = ? FOR UPDATE')",
      'q("SELECT DATE_FORMAT(thoi_gian, \'%Y-%m-%d\') AS ngay FROM lich_hen WHERE bac_si_id = ?")',
      "q('SELECT 1 FROM lich_lam_viec WHERE DATE(ngay) = ?')",
      "q('SELECT 1 FROM lich_hen WHERE thoi_gian >= ? AND thoi_gian < ?')",
      '// SELECT lich_hen_id FROM lich_hen WHERE khung_gio_id = ? FOR UPDATE',
    ];
    expect(
      findIndexAndLockViolations(
        clean.map((s, i) => file(`x/${String(i)}.ts`, s)),
      ),
    ).toEqual([]);
  });
});

// Controller giả cho AR-02: mỗi lớp là một kiểu vi phạm. Quét thật (QP-08) đã có test riêng ở patient/testing/patient-route-audit.spec.ts; ở đây chứng minh luật của booking NỐI đúng.
@Controller('x')
class Missing {
  @Get() list() {}
}
@Controller('x')
class EmptyRoles {
  @Get() @SetMetadata(ROLES_KEY, []) list() {}
}
@Controller('x')
class Public {
  @Get() @Roles('BenhNhan') @SetMetadata(IS_PUBLIC_KEY, true) list() {}
}
@Controller('x')
class UnknownRole {
  @Get() @SetMetadata(ROLES_KEY, ['Khach']) list() {}
}
@Controller('x')
@Roles('LeTan')
class ClassLevel {
  @Get() list() {}
  @Post() create() {}
}
@Controller('x')
class OneBad {
  @Get() @Roles('BacSi') good() {}
  @Post() bad() {}
}

describe('AR-02, QB-07 mọi route của appointments/ có @Roles, không @Public', () => {
  const controllers = (Reflect.getMetadata(
    MODULE_METADATA.CONTROLLERS,
    AppointmentsModule,
  ) ?? []) as Parameters<typeof findRouteRoleViolations>[0];

  it('AppointmentsModule thật: có controller (không đạt giả vì rỗng), gồm PatientAppointmentsController và ReceptionAppointmentsController (B3), và không route nào thiếu @Roles hay có @Public', () => {
    expect([...controllers].length).toBeGreaterThan(0);
    expect([...controllers]).toContain(PatientAppointmentsController);
    expect([...controllers]).toContain(ReceptionAppointmentsController);
    expect([...controllers]).toContain(DoctorAppointmentsController);
    expect([...controllers]).toContain(PatientCancelController);
    // B12: route GHI của Lễ tân tự bị quét (danh sách controller lấy từ metadata của module, không viết tay)
    expect([...controllers]).toContain(ReceptionStatusController);
    // B14 (OVR-16): route GHI của Quản trị viên cũng tự bị quét, nên bỏ `@Roles('QuanTriVien')` khỏi route là ca này đỏ (e2e KHÔNG bắt: `AdminScopeGuard` đã trả 403 cho vai trò khác)
    expect([...controllers]).toContain(AdminOverrideController);
    // B4: hai route đọc của Quản trị viên cũng tự bị quét
    expect([...controllers]).toContain(AdminAppointmentsController);
    expect(findRouteRoleViolations(controllers)).toEqual([]);
  });

  it.each([
    ['thiếu @Roles', Missing, 'Missing.list: thiếu @Roles (hoặc rỗng)'],
    ['@Roles rỗng', EmptyRoles, 'EmptyRoles.list: thiếu @Roles (hoặc rỗng)'],
    ['@Public', Public, 'Public.list: có @Public'],
    [
      'vai trò lạ',
      UnknownRole,
      'UnknownRole.list: @Roles có vai trò không thuộc LOAI_TAI_KHOAN',
    ],
    [
      'một route trong hai thiếu',
      OneBad,
      'OneBad.bad: thiếu @Roles (hoặc rỗng)',
    ],
  ])(
    'đột biến: controller %s bị bắt, thông điệp có TênController.tênHàm',
    (_name, controller, message) => {
      expect(findRouteRoleViolations([controller])).toEqual([message]);
    },
  );

  it('không bắt nhầm: @Roles ở class đủ cho mọi route (khớp RolesGuard)', () => {
    expect(findRouteRoleViolations([ClassLevel])).toEqual([]);
  });
});

describe('AR-03 hướng phụ thuộc module (doctor H20), không cần AppModule', () => {
  it('cây của AppointmentsModule không có chu trình, không chứa DoctorModule hay ScheduleModule', async () => {
    const tree = await walkModuleTree(AppointmentsModule);
    expect(tree.cycle).toBeNull();
    expect(tree.references.has(DoctorModule)).toBe(false);
    expect(tree.references.has(ScheduleModule)).toBe(false);
  });

  it('cây của SchedulingModule không chứa AppointmentsModule (doctor → appointments → scheduling, một chiều)', async () => {
    const tree = await walkModuleTree(SchedulingModule);
    expect(tree.cycle).toBeNull();
    expect(tree.references.has(AppointmentsModule)).toBe(false);
  });

  it('mã appointments/ không gọi ScheduleModule.forRoot( và không import doctor/ (chỉ app.module.ts được gọi forRoot)', () => {
    const own = files.filter((f) => f.path.startsWith('appointments/'));
    expect(own.length).toBeGreaterThan(3);
    for (const f of own) {
      const code = stripComments(f.source);
      expect(code, f.path).not.toMatch(/ScheduleModule\s*\.\s*forRoot\s*\(/);
      const imports = [...code.matchAll(/from\s+'([^']+)'/g)].map(
        (match) => match[1] ?? '',
      );
      expect(
        imports.filter((path) => /(^|\/)doctor\//.test(path)),
        f.path,
      ).toEqual([]);
    }
  });

  it('B7 (HDT-11, M16): cây của AppointmentsModule có PaymentPortsModule và WalletModule, KHÔNG có PaymentModule, và vẫn không chu trình', async () => {
    const tree = await walkModuleTree(AppointmentsModule);
    expect(tree.cycle).toBeNull();
    expect(tree.references.has(PaymentPortsModule)).toBe(true);
    expect(tree.references.has(WalletModule)).toBe(true);
    expect(
      [...tree.references.keys()].map((module) => module.name),
    ).not.toContain('PaymentModule');
  });

  it('B7 (HDT-11): mã appointments/ không dùng forwardRef (vòng nhập với payment, wallet phải tháo bằng module lá, không bằng forwardRef)', () => {
    const own = files.filter((f) => f.path.startsWith('appointments/'));
    expect(own.length).toBeGreaterThan(3);
    for (const f of own)
      expect(stripComments(f.source), f.path).not.toMatch(/\bforwardRef\b/);
    // đột biến dữ liệu tổng hợp: mẫu bắt được lời gọi thật và bỏ qua chú thích
    expect(stripComments('imports: [forwardRef(() => PaymentModule)]')).toMatch(
      /\bforwardRef\b/,
    );
    expect(stripComments('// không dùng forwardRef ở đây')).not.toMatch(
      /\bforwardRef\b/,
    );
  });

  it('bộ quét thật sự bắt được lỗi (đột biến): ScheduleModule.forRoot( trong mã appointments/ bị phát hiện bằng chính mẫu trên', () => {
    const sample = stripComments('imports: [ScheduleModule.forRoot()]');
    expect(sample).toMatch(/ScheduleModule\s*\.\s*forRoot\s*\(/);
    const commented = stripComments(
      '// ScheduleModule.forRoot() ở app.module.ts',
    );
    expect(commented).not.toMatch(/ScheduleModule\s*\.\s*forRoot\s*\(/);
  });
});

import { stripComments } from '../../doctor/testing/architecture-scan.js';
import { auditPatientControllers } from '../../patient/testing/patient-route-audit.js';
import { LICH_HEN_FORBIDDEN_LOCK_COLUMNS } from '../locking/lock-order.js';

// Luật quét mã nguồn cho test kiến trúc của booking (PLAN booking 7.11: AR-01, AR-04, AR-05; TRACKING 3.3 P1-I). Hàm THUẦN nhận danh sách `{ path, source }` để test được
// bằng dữ liệu tổng hợp; `architecture.spec.ts` nạp cây `src/` thật. Dùng `stripComments` của doctor (TECH_DEBT dòng 88), không sao chép.
//
// GIỚI HẠN ĐÃ BIẾT (heuristic trên văn bản, không phải trình phân tích SQL): không bắt SQL ghép chuỗi từ nhiều biến, ghi qua đối tượng repository đặt tên biến
// (`repo.save(x)`), hay `FOR UPDATE OF <bảng>` của MySQL 8; phần còn lại do review (H7). Chỉ cấm GHI, không cấm đọc (`SELECT`, `JOIN`, `FOR SHARE`).

export interface SourceFile {
  /** Đường dẫn tương đối so với `apps/api/src/`, dấu `/` (ví dụ `scheduling/slots/slot-generator.ts`) */
  path: string;
  source: string;
}

interface Rule {
  name: string;
  patterns: readonly RegExp[];
}

const ENTITY_WRITE_METHODS =
  'update|save|insert|delete|remove|softDelete|softRemove|upsert|increment|decrement';

// AR-01: câu ghi `lich_hen` và `khung_gio`. Tên bảng khớp theo ranh giới từ (`lich_hen_cho` KHÔNG bị bắt nhầm).
export const WRITE_RULES: readonly Rule[] = [
  {
    name: 'UPDATE lich_hen',
    patterns: [/\bUPDATE\s+(?:IGNORE\s+)?`?lich_hen`?(?!\w)/i],
  },
  {
    name: 'UPDATE khung_gio',
    patterns: [/\bUPDATE\s+(?:IGNORE\s+)?`?khung_gio`?(?!\w)/i],
  },
  {
    name: 'INSERT INTO lich_hen',
    patterns: [
      /\b(?:INSERT|REPLACE)\s+(?:IGNORE\s+)?INTO\s+`?lich_hen`?(?!\w)/i,
    ],
  },
  {
    name: 'DELETE FROM lich_hen',
    patterns: [/\bDELETE\s+(?:IGNORE\s+)?FROM\s+`?lich_hen`?(?!\w)/i],
  },
  {
    name: 'INSERT INTO khung_gio',
    patterns: [
      /\b(?:INSERT|REPLACE)\s+(?:IGNORE\s+)?INTO\s+`?khung_gio`?(?!\w)/i,
    ],
  },
  {
    name: 'DELETE FROM khung_gio',
    patterns: [/\bDELETE\s+(?:IGNORE\s+)?FROM\s+`?khung_gio`?(?!\w)/i],
  },
  {
    name: 'TRUNCATE lich_hen hoặc khung_gio',
    patterns: [/\bTRUNCATE\s+(?:TABLE\s+)?`?(?:lich_hen|khung_gio)`?(?!\w)/i],
  },
  {
    name: 'ghi thực thể LichHen hoặc KhungGio',
    patterns: [
      new RegExp(
        `\\.\\s*(?:${ENTITY_WRITE_METHODS})\\s*\\(\\s*(?:LichHen|KhungGio)\\b`,
      ),
      new RegExp(
        `getRepository\\s*(?:<[^>]*>)?\\s*\\(\\s*(?:LichHen|KhungGio)\\s*\\)\\s*\\.\\s*(?:${ENTITY_WRITE_METHODS})\\b`,
      ),
    ],
  },
];

/** Ngoại lệ có chủ đích: THƯ MỤC được dùng một số mẫu ghi, kèm lý do. Thêm dòng ở đây là cách DUY NHẤT để module khác có SQL ghi hợp lệ; báo chủ module booking. */
export interface AllowedWrite {
  /** Tiền tố đường dẫn (kết thúc bằng `/`) */
  dir: string;
  /** Tên các mẫu của `WRITE_RULES` được phép, hoặc 'ALL' */
  rules: readonly string[] | 'ALL';
  lyDo: string;
}

export const ALLOWED_WRITES: readonly AllowedWrite[] = [
  {
    dir: 'scheduling/',
    rules: ['INSERT INTO khung_gio', 'DELETE FROM khung_gio'],
    lyDo: 'doctor D1, D7: bộ sinh `khung_gio` chèn ô `ConTrong` (slot-generator.ts); không có ngoại lệ nào cho UPDATE',
  },
  {
    dir: 'doctor/',
    rules: ['INSERT INTO khung_gio', 'DELETE FROM khung_gio'],
    lyDo: 'doctor D7: gỡ ca chỉ xoá ô `ConTrong` sau `FOR UPDATE` đúng hàng đó (B4 của doctor); không có ngoại lệ nào cho UPDATE',
  },
  {
    dir: 'database/migrations/',
    rules: 'ALL',
    lyDo: 'lịch sử schema: migration không phải đường ghi nghiệp vụ',
  },
  {
    dir: 'database/seeds/',
    rules: ['INSERT INTO lich_hen', 'INSERT INTO khung_gio'],
    lyDo: 'dữ liệu mẫu chỉ chèn, không đổi trạng thái',
  },
];

const OWN_DIR = 'appointments/';

const isAllowed = (
  path: string,
  ruleName: string,
  allowed: readonly AllowedWrite[],
) =>
  allowed.some(
    (entry) =>
      path.startsWith(entry.dir) &&
      (entry.rules === 'ALL' || entry.rules.includes(ruleName)),
  );

/**
 * AR-01 (H7): câu ghi `lich_hen` và `khung_gio` NGOÀI `appointments/`, trừ ngoại lệ trong `allowed`. Trả danh sách thông điệp (rỗng = đạt), mỗi dòng nói
 * file, mẫu bị bắt và cách xử lý.
 */
export function findWriteViolations(
  files: readonly SourceFile[],
  allowed: readonly AllowedWrite[] = ALLOWED_WRITES,
): string[] {
  const found: string[] = [];
  for (const file of files) {
    if (file.path.startsWith(OWN_DIR)) continue;
    const code = stripComments(file.source);
    for (const rule of WRITE_RULES) {
      if (!rule.patterns.some((pattern) => pattern.test(code))) continue;
      if (isAllowed(file.path, rule.name, allowed)) continue;
      found.push(
        `${file.path}: ${rule.name} — chỉ module booking (appointments/) được ghi lich_hen và khung_gio. Nếu hợp lệ, thêm dòng vào ALLOWED_WRITES ở appointments/testing/architecture-rules.ts kèm lý do và báo chủ module booking`,
      );
    }
  }
  return found;
}

/**
 * AR-02 và QB-07 (task B1; PLAN booking 5.9, 7.9, 7.11): mọi route của các controller đã đăng ký trong `AppointmentsModule` phải có `@Roles` hợp lệ (đọc cùng cách `RolesGuard`:
 * method thay thế class) và không có `@Public`; không có `@Roles` thì mọi vai trò đã đăng nhập đi qua. DÙNG LẠI bộ quét metadata của patient (QP-08: hàm không có gì riêng của patient,
 * đã có test riêng), không chép. Khác các luật AR-01, AR-04, AR-05 ở trên (quét VĂN BẢN nguồn), luật này đọc metadata của lớp controller nên nhận danh sách lớp, không nhận `SourceFile`.
 * Controller lấy từ metadata của module nên không phải giữ danh sách route viết tay: controller mới đăng ký là tự bị quét. Trả danh sách vi phạm, rỗng = đạt.
 */
export function findRouteRoleViolations(
  controllers: Parameters<typeof auditPatientControllers>[0],
): string[] {
  return auditPatientControllers(controllers);
}

/**
 * Luật NỘI BỘ của AR-06 (task B6b; TRACKING 3.14 B6-G; CG-10 là phần `khung_gio`): AR-01 chỉ cấm ghi NGOÀI `appointments/`; trong `appointments/` mỗi bảng chỉ có MỘT nơi ghi: `UPDATE khung_gio`
 * chỉ ở `slots/` (`SlotHoldService`), `UPDATE lich_hen` chỉ ở `state/` (`cancelLapsedHold`, B9 thêm lớp cạnh nó), `INSERT INTO lich_hen` chỉ ở `create/` (B8), và `INSERT INTO khung_gio`,
 * `DELETE FROM khung_gio` KHÔNG ở đâu cả (D7: booking không chèn, không xoá khung giờ). Tên mẫu lấy từ `WRITE_RULES` (một chỗ định nghĩa mẫu); thêm ngoại lệ là sửa mảng này kèm lý do.
 */
export interface InternalWriteRule {
  /** Tên mẫu trong `WRITE_RULES`, hoặc tên tuỳ ý khi có `patterns` riêng */
  rule: string;
  /**
   * Mẫu RIÊNG của luật nội bộ, cho bảng KHÔNG thuộc quyền riêng của booking (task B12: `benh_nhan` thuộc auth và patient): không đưa vào `WRITE_RULES`, vì AR-01 sẽ cấm các module đó ghi bảng của chính họ.
   * Vắng thì tra `WRITE_RULES` theo `rule` (sai tên ⇒ ném lỗi, không im lặng bỏ qua).
   */
  patterns?: readonly RegExp[];
  /** Thư mục (kết thúc bằng `/`, tính từ `src/`) được dùng mẫu này; rỗng = không nơi nào */
  allowedDirs: readonly string[];
  /** Vì sao, và nếu hợp lệ thì làm gì */
  lyDo: string;
}

export const INTERNAL_WRITE_RULES: readonly InternalWriteRule[] = [
  {
    rule: 'UPDATE khung_gio',
    allowedDirs: ['appointments/slots/'],
    lyDo: 'mọi ghi khung_gio đi qua SlotHoldService (CG-10, doctor D7, PLAN 5.10 W3)',
  },
  {
    rule: 'UPDATE lich_hen',
    allowedDirs: ['appointments/state/'],
    lyDo: 'chỉ lớp trạng thái (appointments/state/) ghi lich_hen.trang_thai (H7)',
  },
  {
    rule: 'INSERT INTO lich_hen',
    allowedDirs: ['appointments/create/'],
    lyDo: 'chỉ luồng tạo lịch (appointments/create/, task B8) chèn lich_hen',
  },
  {
    // B12 (TRACKING 3.26 câu (i)): bộ đếm no-show có đúng MỘT nơi ghi trong booking (`state/no-show-counter.query.ts`)
    rule: 'UPDATE benh_nhan',
    patterns: [/\bUPDATE\s+(?:IGNORE\s+)?`?benh_nhan`?(?!\w)/i],
    allowedDirs: ['appointments/state/'],
    lyDo: 'chỉ lớp trạng thái (appointments/state/no-show-counter.query.ts) ghi so_lan_no_show và khoa_dat_lich_do_no_show của benh_nhan (Q14, Q25; bảng thuộc auth và patient)',
  },
  // B15 (TRACKING 3.37 B15-G): thông báo của booking và hộp thư đi của nó có đúng MỘT thư mục ghi (`appointments/notifications/`). Mẫu riêng vì `thong_bao` và `email_thong_bao` thuộc admin, và `doctor/` (nghỉ phép) cũng ghi
  // `thong_bao` hợp lệ: AR-01 không được cấm các module khác ghi bảng của chính họ (nên không đưa vào `WRITE_RULES`), chỉ AR-06 giữ phần của booking cho gọn: không lõi nào (`state/`, `cancel/`, `create/`…) tự ghi thông báo.
  {
    rule: 'INSERT INTO thong_bao',
    patterns: [
      /\b(?:INSERT|REPLACE)\s+(?:IGNORE\s+)?INTO\s+`?thong_bao`?(?!\w)/i,
    ],
    allowedDirs: ['appointments/notifications/'],
    lyDo: 'chỉ appointments/notifications/ (BookingNotifier, B15) ghi thong_bao của booking; lõi đổi trạng thái chỉ gọi AppointmentNotifier.notify',
  },
  {
    rule: 'INSERT INTO email_thong_bao',
    patterns: [
      /\b(?:INSERT|REPLACE)\s+(?:IGNORE\s+)?INTO\s+`?email_thong_bao`?(?!\w)/i,
    ],
    allowedDirs: ['appointments/notifications/'],
    lyDo: 'chỉ appointments/notifications/ xếp dòng hộp thư đi email_thong_bao của booking (cùng giao dịch với thong_bao)',
  },
  {
    rule: 'UPDATE email_thong_bao',
    patterns: [/\bUPDATE\s+(?:IGNORE\s+)?`?email_thong_bao`?(?!\w)/i],
    allowedDirs: ['appointments/notifications/'],
    lyDo: 'chỉ appointments/notifications/ (worker gửi thư, B15) đổi trạng thái email_thong_bao: một nơi giữ điều kiện nhận việc để không gửi trùng',
  },
  {
    rule: 'INSERT INTO khung_gio',
    allowedDirs: [],
    lyDo: 'booking không chèn khung_gio (doctor D1: chỉ bộ sinh khung giờ của scheduling/ chèn ô ConTrong)',
  },
  {
    rule: 'DELETE FROM khung_gio',
    allowedDirs: [],
    lyDo: 'booking không xoá khung_gio (doctor D7: chỉ gỡ ca của doctor/ xoá ô ConTrong)',
  },
];

/**
 * AR-06: câu ghi SAI CHỖ trong `appointments/` (code, không phải `testing/` hay file test: bộ nạp đã bỏ). Trả danh sách thông điệp (rỗng = đạt). Cùng giới hạn đã biết của AR-01 (văn bản, không bắt SQL ghép chuỗi).
 */
export function findInternalWriteViolations(
  files: readonly SourceFile[],
  rules: readonly InternalWriteRule[] = INTERNAL_WRITE_RULES,
): string[] {
  const found: string[] = [];
  for (const file of files) {
    if (!file.path.startsWith(OWN_DIR)) continue;
    const code = stripComments(file.source);
    for (const entry of rules) {
      const patterns =
        entry.patterns ??
        WRITE_RULES.find((candidate) => candidate.name === entry.rule)
          ?.patterns;
      if (patterns === undefined)
        throw new Error(
          `INTERNAL_WRITE_RULES: không có mẫu "${entry.rule}" trong WRITE_RULES`,
        );
      if (!patterns.some((pattern) => pattern.test(code))) continue;
      if (entry.allowedDirs.some((dir) => file.path.startsWith(dir))) continue;
      found.push(
        `${file.path}: ${entry.rule} — ${entry.lyDo}. Chỗ được phép: ${entry.allowedDirs.length === 0 ? 'không nơi nào' : entry.allowedDirs.join(', ')}`,
      );
    }
  }
  return found;
}

// AR-04 (H8): giờ của DB. Mọi mốc từ `nowVN()` rồi `toSecond()` và truyền `:now` vào SQL (test dùng đồng hồ giả).
const CLOCK_RULES: readonly Rule[] = [
  { name: 'NOW()', patterns: [/\bNOW\s*\(/i] },
  { name: 'CURDATE()', patterns: [/\bCURDATE\s*\(/i] },
  { name: 'CURTIME()', patterns: [/\bCURTIME\s*\(/i] },
  { name: 'SYSDATE()', patterns: [/\bSYSDATE\s*\(/i] },
  { name: 'UTC_TIMESTAMP()', patterns: [/\bUTC_TIMESTAMP\s*\(/i] },
  { name: 'CURRENT_DATE', patterns: [/\bCURRENT_DATE\b/i] },
  { name: 'CURRENT_TIMESTAMP', patterns: [/\bCURRENT_TIMESTAMP\b/i] },
];

/** AR-04: hàm giờ của DB trong mã của `appointments/` (không quét cả `src/`: entity có `default: () => 'CURRENT_TIMESTAMP'`). */
export function findClockViolations(files: readonly SourceFile[]): string[] {
  return files
    .filter((file) => file.path.startsWith(OWN_DIR))
    .flatMap((file) => {
      const code = stripComments(file.source);
      return CLOCK_RULES.filter((rule) =>
        rule.patterns.some((pattern) => pattern.test(code)),
      ).map(
        (rule) =>
          `${file.path}: ${rule.name} — dùng \`nowVN()\` rồi \`toSecond()\` và truyền :now vào SQL (H8)`,
      );
    });
}

// AR-05 (doctor M10, M12; PLAN 5.3 quy tắc 7).
const DATE_AROUND_TIME =
  /\bDATE\s*\(\s*(?:`?\w+`?\s*\.\s*)?`?thoi_gian`?\s*\)/i;
const STRING_LITERAL =
  /`(?:[^`\\]|\\[\s\S])*`|'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"/g;
const LOCKING_CLAUSE = /\bFOR\s+(?:UPDATE|SHARE)\b/i;
const READS_LICH_HEN = /\b(?:FROM|JOIN)\s+`?lich_hen`?(?!\w)/i;

/**
 * AR-05: (i) `DATE(` bao quanh cột `thoi_gian` (mất chỉ mục `(bac_si_id, thoi_gian)`: dùng khoảng nửa mở); (ii) câu SQL có mệnh đề khoá đọc `lich_hen` mà ĐIỀU KIỆN
 * (sau `WHERE`) dùng `khung_gio_id` hay `khung_gio_dang_giu` (quy tắc 7: chỉ khoá bằng `lich_hen_id` hoặc `ma_lich_hen`; doctor M12: deadlock 1213). Câu khoá
 * `khung_gio` theo `khung_gio_id` (khoá chính của khung giờ) là HỢP LỆ. Quét MỌI file nguồn của `src/`, vì nguy cơ M12 đến cả từ doctor.
 */
export function findIndexAndLockViolations(
  files: readonly SourceFile[],
): string[] {
  const found: string[] = [];
  for (const file of files) {
    const code = stripComments(file.source);
    if (DATE_AROUND_TIME.test(code))
      found.push(
        `${file.path}: DATE(thoi_gian) — bọc cột chỉ mục làm mất chỉ mục; dùng khoảng nửa mở trên thoi_gian (doctor M10)`,
      );
    for (const literal of code.match(STRING_LITERAL) ?? []) {
      if (!LOCKING_CLAUSE.test(literal) || !READS_LICH_HEN.test(literal))
        continue;
      const where = literal
        .split(/\bWHERE\b/i)
        .slice(1)
        .join(' ');
      for (const column of LICH_HEN_FORBIDDEN_LOCK_COLUMNS) {
        if (new RegExp(`\\b${column}\\b`, 'i').test(where))
          found.push(
            `${file.path}: khoá lich_hen theo ${column} — chỉ khoá bằng lich_hen_id hoặc ma_lich_hen (PLAN 5.3 quy tắc 7, doctor M12)`,
          );
      }
    }
  }
  return found;
}

// AR-08 (task B4; TRACKING 3.33 B4-E, câu (f)): bảng `nhat_ky_hanh_dong` thuộc `audit/` (module của Trung). Trong `appointments/` mã sản xuất chỉ được ĐỌC nó (`FROM`/`JOIN`) ở MỘT file, `lists/appointment-history.reader.ts`
// (panel "Lịch sử trạng thái" của Quản trị viên), và KHÔNG có câu ghi nào: mọi ghi đi qua `AuditService.record`. AR-01 và AR-06 chỉ cấm GHI `lich_hen`, `khung_gio`, `benh_nhan`; AR-04 chỉ cấm hàm giờ của DB; nên chưa
// luật nào chặn việc đọc bảng của module khác từ rải rác nhiều file. Chỉ bắt câu SQL, không bắt tên bảng đứng một mình (`locking/lock-order.ts` liệt kê tên bảng trong danh sách thứ tự khoá).
export const AUDIT_TABLE_READER =
  'appointments/lists/appointment-history.reader.ts';

const AUDIT_TABLE = 'nhat_ky_hanh_dong';
// Tên bảng khớp theo ranh giới từ (`nhat_ky_hanh_dong_id`, `nhat_ky_hanh_dong_cu` KHÔNG bị bắt nhầm)
const AUDIT_READ = /\b(?:FROM|JOIN)\s+`?nhat_ky_hanh_dong`?(?!\w)/i;
const AUDIT_WRITES: readonly Rule[] = [
  {
    name: `INSERT INTO ${AUDIT_TABLE}`,
    patterns: [
      /\b(?:INSERT|REPLACE)\s+(?:IGNORE\s+)?INTO\s+`?nhat_ky_hanh_dong`?(?!\w)/i,
    ],
  },
  {
    name: `UPDATE ${AUDIT_TABLE}`,
    patterns: [/\bUPDATE\s+(?:IGNORE\s+)?`?nhat_ky_hanh_dong`?(?!\w)/i],
  },
  {
    name: `DELETE FROM ${AUDIT_TABLE}`,
    patterns: [/\bDELETE\s+(?:IGNORE\s+)?FROM\s+`?nhat_ky_hanh_dong`?(?!\w)/i],
  },
  {
    name: `TRUNCATE ${AUDIT_TABLE}`,
    patterns: [/\bTRUNCATE\s+(?:TABLE\s+)?`?nhat_ky_hanh_dong`?(?!\w)/i],
  },
  {
    name: 'ghi thực thể NhatKyHanhDong',
    patterns: [
      new RegExp(
        String.raw`\.\s*(?:${ENTITY_WRITE_METHODS})\s*\(\s*NhatKyHanhDong\b`,
      ),
      new RegExp(
        String.raw`getRepository\s*(?:<[^>]*>)?\s*\(\s*NhatKyHanhDong\s*\)\s*\.\s*(?:${ENTITY_WRITE_METHODS})\b`,
      ),
    ],
  },
];

/**
 * AR-08: câu ghi `nhat_ky_hanh_dong` ở BẤT KỲ đâu trong `appointments/`, và câu ĐỌC (`FROM`/`JOIN`) ngoài `readerPath`. Trả danh sách thông điệp (rỗng = đạt). Cùng giới hạn đã biết của AR-01 (văn bản,
 * không bắt SQL ghép chuỗi từ nhiều biến). File ngoài `appointments/` không bị quét (đó là bảng của chính `audit/`).
 */
export function findAuditTableViolations(
  files: readonly SourceFile[],
  readerPath: string = AUDIT_TABLE_READER,
): string[] {
  const found: string[] = [];
  for (const file of files) {
    if (!file.path.startsWith(OWN_DIR)) continue;
    const code = stripComments(file.source);
    for (const rule of AUDIT_WRITES) {
      if (rule.patterns.some((pattern) => pattern.test(code)))
        found.push(
          `${file.path}: ${rule.name} — booking không ghi nhật ký hành động bằng SQL: ghi qua AuditService.record (audit/)`,
        );
    }
    if (file.path !== readerPath && AUDIT_READ.test(code))
      found.push(
        `${file.path}: đọc ${AUDIT_TABLE} — chỉ ${readerPath} được đọc bảng này (bảng của audit/); dùng AppointmentHistoryReader`,
      );
  }
  return found;
}

// AR-09 (task B3 của doctor-exam; TRACKING doctor-exam 17): bảng `ho_so_kham` thuộc `doctor/examination/` (dữ liệu SỨC KHOẺ, PLAN H3, H10). Trong `appointments/` mã sản xuất chỉ được ĐỌC nó (`FROM`/`JOIN`) ở MỘT file,
// `lists/doctor-appointments.repository.ts` (trả hồ sơ và cờ cho Bác sĩ phụ trách), và KHÔNG có câu ghi nào: mọi ghi đi qua `doctor/examination/exam-record`. Nhờ đó Lễ tân, Quản trị viên, Bệnh nhân không có đường nào đọc nội dung
// hồ sơ chỉ vì ai đó thêm một `JOIN` vào câu SQL dùng chung. Cùng giới hạn đã biết của AR-08 (văn bản, không bắt SQL ghép chuỗi; chỉ bắt câu SQL, không bắt tên bảng đứng một mình ở `locking/lock-order.ts`).
export const HEALTH_RECORD_READER =
  'appointments/lists/doctor-appointments.repository.ts';

const HEALTH_TABLE = 'ho_so_kham';
// Tên bảng khớp theo ranh giới từ (`ho_so_kham_id`, `ho_so_kham_cu` KHÔNG bị bắt nhầm)
const HEALTH_READ = /\b(?:FROM|JOIN)\s+`?ho_so_kham`?(?!\w)/i;
const HEALTH_WRITES: readonly Rule[] = [
  {
    name: `INSERT INTO ${HEALTH_TABLE}`,
    patterns: [
      /\b(?:INSERT|REPLACE)\s+(?:IGNORE\s+)?INTO\s+`?ho_so_kham`?(?!\w)/i,
    ],
  },
  {
    name: `UPDATE ${HEALTH_TABLE}`,
    patterns: [/\bUPDATE\s+(?:IGNORE\s+)?`?ho_so_kham`?(?!\w)/i],
  },
  {
    name: `DELETE FROM ${HEALTH_TABLE}`,
    patterns: [/\bDELETE\s+(?:IGNORE\s+)?FROM\s+`?ho_so_kham`?(?!\w)/i],
  },
  {
    name: `TRUNCATE ${HEALTH_TABLE}`,
    patterns: [/\bTRUNCATE\s+(?:TABLE\s+)?`?ho_so_kham`?(?!\w)/i],
  },
  {
    name: 'ghi thực thể HoSoKham',
    patterns: [
      new RegExp(
        String.raw`\.\s*(?:${ENTITY_WRITE_METHODS})\s*\(\s*HoSoKham\b`,
      ),
      new RegExp(
        String.raw`getRepository\s*(?:<[^>]*>)?\s*\(\s*HoSoKham\s*\)\s*\.\s*(?:${ENTITY_WRITE_METHODS})\b`,
      ),
    ],
  },
];

/**
 * AR-09: câu ghi `ho_so_kham` ở BẤT KỲ đâu trong `appointments/`, và câu ĐỌC (`FROM`/`JOIN`) ngoài `readerPath`. Trả danh sách thông điệp (rỗng = đạt). Cùng giới hạn đã biết của AR-01 (văn bản, không bắt SQL ghép
 * chuỗi từ nhiều biến). File ngoài `appointments/` không bị quét (đó là bảng của chính `doctor/examination/`).
 */
export function findHealthRecordTableViolations(
  files: readonly SourceFile[],
  readerPath: string = HEALTH_RECORD_READER,
): string[] {
  const found: string[] = [];
  for (const file of files) {
    if (!file.path.startsWith(OWN_DIR)) continue;
    const code = stripComments(file.source);
    for (const rule of HEALTH_WRITES) {
      if (rule.patterns.some((pattern) => pattern.test(code)))
        found.push(
          `${file.path}: ${rule.name} — booking không ghi hồ sơ khám: mọi ghi đi qua doctor/examination (exam-record)`,
        );
    }
    if (file.path !== readerPath && HEALTH_READ.test(code))
      found.push(
        `${file.path}: đọc ${HEALTH_TABLE} — chỉ ${readerPath} được đọc bảng này (dữ liệu sức khoẻ của doctor/examination); Lễ tân, Quản trị viên, Bệnh nhân không được đọc nội dung hồ sơ`,
      );
  }
  return found;
}

// AR-10 (góp ý khảo sát 18/12/2026, G5 mục 3b; Đại chọn phương án A cùng ngày): bảng `danh_gia_bac_si` thuộc `doctor/` (doctor-exam; Bệnh nhân đánh giá bác sĩ sau lịch `HoanThanh`). Trong `appointments/` mã sản xuất chỉ được ĐỌC
// nó (`FROM`/`JOIN`) ở MỘT file, `lists/patient-appointments.repository.ts` (cột cờ `daDanhGia` của danh sách Bệnh nhân: chỉ "có hay chưa", không lộ số sao hay nội dung), và KHÔNG có câu ghi nào: mọi ghi đi qua
// `doctor/` (rating). Nhờ đó nội dung đánh giá không lọt vào các câu SQL dùng chung của danh sách chỉ vì ai đó thêm một `JOIN`. Cùng giới hạn đã biết của AR-08, AR-09 (văn bản, không bắt SQL ghép chuỗi; chỉ bắt câu SQL,
// không bắt tên bảng đứng một mình ở `locking/lock-order.ts`).
export const RATING_TABLE_READER =
  'appointments/lists/patient-appointments.repository.ts';

const RATING_TABLE = 'danh_gia_bac_si';
// Tên bảng khớp theo ranh giới từ (`danh_gia_bac_si_id`, `danh_gia_bac_si_cu` KHÔNG bị bắt nhầm); không phân biệt hoa thường như AR-08, AR-09
const RATING_READ = /\b(?:FROM|JOIN)\s+`?danh_gia_bac_si`?(?!\w)/i;
const RATING_WRITES: readonly Rule[] = [
  {
    name: `INSERT INTO ${RATING_TABLE}`,
    patterns: [
      /\b(?:INSERT|REPLACE)\s+(?:IGNORE\s+)?INTO\s+`?danh_gia_bac_si`?(?!\w)/i,
    ],
  },
  {
    name: `UPDATE ${RATING_TABLE}`,
    patterns: [/\bUPDATE\s+(?:IGNORE\s+)?`?danh_gia_bac_si`?(?!\w)/i],
  },
  {
    name: `DELETE FROM ${RATING_TABLE}`,
    patterns: [/\bDELETE\s+(?:IGNORE\s+)?FROM\s+`?danh_gia_bac_si`?(?!\w)/i],
  },
  {
    name: `TRUNCATE ${RATING_TABLE}`,
    patterns: [/\bTRUNCATE\s+(?:TABLE\s+)?`?danh_gia_bac_si`?(?!\w)/i],
  },
  {
    name: 'ghi thực thể DanhGiaBacSi',
    patterns: [
      new RegExp(
        String.raw`\.\s*(?:${ENTITY_WRITE_METHODS})\s*\(\s*DanhGiaBacSi\b`,
      ),
      new RegExp(
        String.raw`getRepository\s*(?:<[^>]*>)?\s*\(\s*DanhGiaBacSi\s*\)\s*\.\s*(?:${ENTITY_WRITE_METHODS})\b`,
      ),
    ],
  },
];

/**
 * AR-10: câu ghi `danh_gia_bac_si` ở BẤT KỲ đâu trong `appointments/`, và câu ĐỌC (`FROM`/`JOIN`) ngoài `readerPath`. Trả danh sách thông điệp (rỗng = đạt). Cùng giới hạn đã biết của AR-01 (văn bản, không bắt SQL ghép
 * chuỗi từ nhiều biến). File ngoài `appointments/` không bị quét (đó là bảng của chính `doctor/`).
 */
export function findRatingTableViolations(
  files: readonly SourceFile[],
  readerPath: string = RATING_TABLE_READER,
): string[] {
  const found: string[] = [];
  for (const file of files) {
    if (!file.path.startsWith(OWN_DIR)) continue;
    const code = stripComments(file.source);
    for (const rule of RATING_WRITES) {
      if (rule.patterns.some((pattern) => pattern.test(code)))
        found.push(
          `${file.path}: ${rule.name} — booking không ghi đánh giá bác sĩ: mọi ghi đi qua doctor/ (đánh giá của doctor-exam)`,
        );
    }
    if (file.path !== readerPath && RATING_READ.test(code))
      found.push(
        `${file.path}: đọc ${RATING_TABLE} — chỉ ${readerPath} được đọc bảng này (bảng của doctor/, chỉ để tính cờ daDanhGia của danh sách Bệnh nhân); nội dung đánh giá không được lọt vào câu SQL dùng chung`,
      );
  }
  return found;
}

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  normalizeStatement,
  officialStatementsFor,
} from './testing/official-schema.js';

// MDL-10 (reschedule P1): clinix.dbml không có test nào đọc nó (schema-parity và audit-enum-parity chỉ đọc clinix_mysql.sql), nên bản vẽ ERD có thể lệch file SQL mà không ai biết.
// Test này so TÊN và THỨ TỰ cột của các bảng P1 chạm tới, khối Enum `hanh_dong_nhay_cam_enum` và các UNIQUE của `thong_bao` giữa clinix.dbml và clinix_mysql.sql (cố ý hẹp: không so kiểu,
// ghi chú hay ràng buộc khác; mở rộng sang bảng khác khi có lý do).
const DBML_PATH = fileURLToPath(
  new URL('../../../../docs/database/clinix.dbml', import.meta.url),
);
const dbml = readFileSync(DBML_PATH, 'utf8').replace(/\r\n/g, '\n');

/** Các dòng bên trong khối `Table x {` hoặc `Enum x {` (khối kết thúc ở dòng `}` đầu tiên sau nó). */
function dbmlBlock(source: string, header: string): string[] {
  const lines = source.split('\n');
  const start = lines.indexOf(`${header} {`);
  if (start < 0) throw new Error(`Không thấy khối "${header}" trong dbml`);
  const end = lines.indexOf('}', start);
  return lines.slice(start + 1, end);
}

/** Tên cột của khối Table: dòng thụt 2 ký tự dạng `ten kieu [...]` (bỏ `indexes {`, bỏ dòng thụt sâu hơn và dòng `Note:`). */
function dbmlColumns(source: string, table: string): string[] {
  return dbmlBlock(source, `Table ${table}`).flatMap((line) => {
    const name = /^ {2}(\w+) \S/.exec(line)?.[1];
    return name === undefined || name === 'indexes' ? [] : [name];
  });
}

function dbmlEnumValues(source: string, name: string): string[] {
  return dbmlBlock(source, `Enum ${name}`).flatMap((line) => {
    const value = /^ {2}(\w+)$/.exec(line)?.[1];
    return value === undefined ? [] : [value];
  });
}

/** Các bộ cột UNIQUE khai trong khối `indexes` của Table (dòng dạng `(a, b, c) [unique]`). */
function dbmlUniqueIndexes(source: string, table: string): string[] {
  return dbmlBlock(source, `Table ${table}`).flatMap((line) => {
    const columns = /^ {4}\(([^)]*)\) \[unique\]$/.exec(line)?.[1];
    return columns === undefined ? [] : [columns];
  });
}

const sqlColumns = (table: string): string[] => {
  const create =
    officialStatementsFor([table])
      .map(normalizeStatement)
      .find((sql) => sql.startsWith(`CREATE TABLE \`${table}\` (`)) ?? '';
  return create
    .split('\n')
    .flatMap((line) => /^ {2}`(\w+)`/.exec(line)?.[1] ?? []);
};

const sqlUniqueIndexes = (table: string): string[] =>
  officialStatementsFor([table])
    .map(normalizeStatement)
    .flatMap(
      (sql) =>
        new RegExp(
          `^CREATE UNIQUE INDEX \`\\w+\` ON \`${table}\` \\(([^)]*)\\)$`,
        )
          .exec(sql)?.[1]
          ?.replaceAll('`', '') ?? [],
    );

describe('clinix.dbml khớp clinix_mysql.sql ở các phần reschedule P1 chạm tới', () => {
  it.each([
    'lich_hen',
    'thong_bao',
    'yeu_cau_doi_lich_ngoai_chinh_sach',
    'nhat_ky_hanh_dong',
  ])(
    'MDL-10: bảng %s có cùng tên cột, cùng thứ tự, ở dbml và SQL chính thức',
    (table) => {
      const columns = sqlColumns(table);
      expect(columns.length, table).toBeGreaterThan(5);
      expect(dbmlColumns(dbml, table)).toEqual(columns);
    },
  );

  it('MDL-10: cột mới của P1 có mặt ở dbml, đúng chỗ (so_lan_tu_doi_lich sau lich_hen_truoc_id; yeu_cau_doi_lich_ngoai_chinh_sach_id sau lich_hen_id)', () => {
    const lichHen = dbmlColumns(dbml, 'lich_hen');
    expect(lichHen.indexOf('so_lan_tu_doi_lich')).toBe(
      lichHen.indexOf('lich_hen_truoc_id') + 1,
    );
    const thongBao = dbmlColumns(dbml, 'thong_bao');
    expect(thongBao.indexOf('yeu_cau_doi_lich_ngoai_chinh_sach_id')).toBe(
      thongBao.indexOf('lich_hen_id') + 1,
    );
    expect(dbml).toMatch(
      /^ {2}so_lan_tu_doi_lich int \[not null, default: 0, note: /m,
    );
  });

  it('MDL-10: khối Enum hanh_dong_nhay_cam_enum có đúng 27 giá trị theo thứ tự của ENUM hanh_dong ở SQL, DoiLichHo cuối', () => {
    const create =
      officialStatementsFor(['nhat_ky_hanh_dong'])
        .map(normalizeStatement)
        .find((sql) => sql.startsWith('CREATE TABLE')) ?? '';
    const sqlValues = [
      ...(/`hanh_dong` ENUM \(([^)]*)\)/.exec(create)?.[1] ?? '').matchAll(
        /'([^']+)'/g,
      ),
    ].map((match) => match[1]);
    const dbmlValues = dbmlEnumValues(dbml, 'hanh_dong_nhay_cam_enum');
    expect(dbmlValues).toHaveLength(27);
    expect(dbmlValues).toEqual(sqlValues);
    expect(dbmlValues.at(-1)).toBe('DoiLichHo');
  });

  it('MDL-10: các bộ cột UNIQUE của thong_bao ở dbml trùng các CREATE UNIQUE INDEX ở SQL (kể cả thong_bao_index_yeu_cau_doi_lich)', () => {
    const fromSql = sqlUniqueIndexes('thong_bao');
    expect(fromSql).toContain(
      'yeu_cau_doi_lich_ngoai_chinh_sach_id, tai_khoan_id, loai_su_kien',
    );
    expect([...dbmlUniqueIndexes(dbml, 'thong_bao')].sort()).toEqual(
      [...fromSql].sort(),
    );
  });

  it('MDL-10 (ca âm): bỏ một dòng cột hay một giá trị Enum khỏi dbml thì phép so không còn trùng; tên khối không có thì báo lỗi', () => {
    const lines = dbml.split('\n');
    const withoutColumn = lines
      .filter((line) => !line.startsWith('  so_lan_tu_doi_lich int '))
      .join('\n');
    expect(withoutColumn).not.toBe(dbml);
    expect(dbmlColumns(withoutColumn, 'lich_hen')).not.toEqual(
      sqlColumns('lich_hen'),
    );
    const withoutValue = lines
      .map((line, index) => (line === '  DoiLichHo' && index > 0 ? '' : line))
      .join('\n');
    expect(
      dbmlEnumValues(withoutValue, 'hanh_dong_nhay_cam_enum'),
    ).toHaveLength(26);
    expect(() => dbmlColumns(dbml, 'khong_co_bang_nay')).toThrow(
      /Không thấy khối/,
    );
  });
});

/** Bộ cột của chỉ mục có `name: '<tên>'` trong khối indexes của Table (dòng dạng `(a, b) [name: '...']`). Dùng chung cho notification P2 và chat P2. */
// String.raw giữ nguyên dấu `\` để regex khớp dấu ngoặc thật (template literal thường bỏ `\(` thành `(`)
function dbmlNamedIndex(source: string, table: string, name: string): string[] {
  return dbmlBlock(source, `Table ${table}`).flatMap(
    (line) =>
      new RegExp(String.raw`^ {4}\(([^)]*)\) \[name: '${name}'\]$`).exec(
        line,
      )?.[1] ?? [],
  );
}

/** Bộ cột (bỏ dấu `) của câu `CREATE INDEX <tên> ON <bảng> (...)` trong clinix_mysql.sql. */
function sqlIndexColumns(table: string, name: string): string[] {
  return officialStatementsFor([table])
    .map(normalizeStatement)
    .flatMap(
      (sql) =>
        new RegExp(
          String.raw`^CREATE INDEX ${'`'}${name}${'`'} ON ${'`'}${table}${'`'} \(([^)]*)\)$`,
        )
          .exec(sql)?.[1]
          ?.replaceAll('`', '') ?? [],
    );
}

/** Bản dbml đã bỏ dòng chỉ mục `name` (ca âm). */
function dbmlWithout(name: string): string {
  return dbml
    .split('\n')
    .filter((line) => !line.includes(`[name: '${name}']`))
    .join('\n');
}

// notification P2 (#657) — MTB-10: chỉ mục thường thong_bao_index_tai_khoan_thoi_diem có ở dbml với đúng tên và đúng bộ cột như câu CREATE INDEX của SQL.
// chat P2 (đổi): ba hàm đọc chỉ mục chuyển ra ngoài describe để khối chat P2 dùng lại; nội dung kiểm không đổi.
describe('clinix.dbml khớp clinix_mysql.sql ở chỉ mục notification P2', () => {
  const NAME = 'thong_bao_index_tai_khoan_thoi_diem';

  it('MTB-10: cùng tên và cùng ba cột theo thứ tự ở dbml và SQL; ca âm: bỏ dòng khỏi dbml thì không còn thấy', () => {
    const fromSql = sqlIndexColumns('thong_bao', NAME);
    expect(fromSql).toEqual(['tai_khoan_id, thoi_diem_tao, thong_bao_id']);
    expect(dbmlNamedIndex(dbml, 'thong_bao', NAME)).toEqual(fromSql);
    expect(dbmlNamedIndex(dbmlWithout(NAME), 'thong_bao', NAME)).toEqual([]);
  });
});

// chat P2 (#707) — MCH-12: chỉ mục thường tin_nhan_index_nguoi_gui_thoi_diem có ở dbml với đúng tên và đúng bộ cột như câu CREATE INDEX của SQL.
describe('clinix.dbml khớp clinix_mysql.sql ở chỉ mục chat P2', () => {
  const NAME = 'tin_nhan_index_nguoi_gui_thoi_diem';

  it('MCH-12: cùng tên và cùng hai cột theo thứ tự ở dbml và SQL; ca âm: bỏ dòng khỏi dbml thì không còn thấy', () => {
    const fromSql = sqlIndexColumns('tin_nhan', NAME);
    expect(fromSql).toEqual(['nguoi_gui_id, thoi_diem_gui']);
    expect(dbmlNamedIndex(dbml, 'tin_nhan', NAME)).toEqual(fromSql);
    expect(dbmlNamedIndex(dbmlWithout(NAME), 'tin_nhan', NAME)).toEqual([]);
  });
});

// search B1-01, B2-01 — MOTA-07: cột `mo_ta` ở dbml đứng CUỐI hai bảng (như ADD COLUMN thật), kiểu varchar(255), cho phép NULL; SQL có đúng câu ADD COLUMN tương ứng. Kèm so cả bộ cột
// (cột của CREATE TABLE rồi `mo_ta`) để một cột lạ ở dbml hay SQL cũng bị bắt.
describe('clinix.dbml khớp clinix_mysql.sql ở mô tả nhóm dịch vụ và dịch vụ khám', () => {
  const columnLine = (source: string, table: string): string | undefined =>
    dbmlBlock(source, `Table ${table}`).find((line) =>
      line.startsWith('  mo_ta '),
    );

  it.each(['nhom_dich_vu', 'dich_vu_kham'])(
    'MOTA-07: %s khai mo_ta varchar(255) cho phép NULL ở cuối bảng, khớp câu ADD COLUMN của SQL; ca âm: bỏ dòng khỏi dbml thì không còn thấy',
    (table) => {
      const line = columnLine(dbml, table);
      expect(line).toBeDefined();
      expect(line).toContain('varchar(255)');
      expect(line).not.toContain('not null');
      // `dich_vu_kham` còn cột `chuyen_khoa_id` thêm SAU `mo_ta` (DVCK-11)
      expect(dbmlColumns(dbml, table)).toEqual([
        ...sqlColumns(table),
        'mo_ta',
        ...(table === 'dich_vu_kham' ? ['chuyen_khoa_id'] : []),
      ]);
      expect(
        officialStatementsFor([table])
          .map(normalizeStatement)
          .filter((sql) =>
            sql.startsWith(`ALTER TABLE \`${table}\` ADD COLUMN \`mo_ta\` `),
          ),
      ).toHaveLength(1);
      const withoutLine = dbml.replace(`${line}\n`, '');
      expect(withoutLine).not.toBe(dbml);
      expect(columnLine(withoutLine, table)).toBeUndefined();
    },
  );
});

// article B4 (#801) — ABI-01 phần dbml: cột bai_viet.anh_tai_len_id ở dbml (unique, ref tới anh_tai_len, cuối bảng như cột ADD COLUMN thật) khớp năm câu ALTER của clinix_mysql.sql;
// Note của anh_tai_len nêu CHECK nhận cả ChuyenKhoa và BaiViet; cột cũ anh_dai_dien còn. (Cố ý hẹp như các ca trên: không so kiểu hay ghi chú dài.)
describe('clinix.dbml khớp clinix_mysql.sql ở ảnh đại diện bài viết (article B4)', () => {
  const COLUMN = 'anh_tai_len_id';
  const articleColumnLine = (source: string): string | undefined =>
    dbmlBlock(source, 'Table bai_viet').find((line) =>
      line.startsWith(`  ${COLUMN} `),
    );

  it('ABI-01: dbml khai bai_viet.anh_tai_len_id unique và ref tới anh_tai_len.anh_tai_len_id, đứng CUỐI bảng; SQL có đúng ADD COLUMN, UNIQUE, khóa ngoại tương ứng; ca âm: bỏ dòng khỏi dbml thì không còn thấy', () => {
    const line = articleColumnLine(dbml);
    expect(line).toBeDefined();
    expect(line).toContain('char(36)');
    expect(line).toContain('unique');
    expect(line).toContain('ref: > anh_tai_len.anh_tai_len_id');
    const columns = dbmlColumns(dbml, 'bai_viet');
    expect(columns.at(-1)).toBe(COLUMN);
    expect(columns).toContain('anh_dai_dien');
    const alters = officialStatementsFor(['bai_viet']).map(normalizeStatement);
    expect(
      alters.filter((sql) => sql.startsWith('ALTER TABLE `bai_viet` ADD ')),
    ).toEqual(
      expect.arrayContaining([
        'ALTER TABLE `bai_viet` ADD COLUMN `anh_tai_len_id` char(36) CHARACTER SET ascii COLLATE ascii_bin NULL',
        'ALTER TABLE `bai_viet` ADD UNIQUE KEY `uq_bai_viet_anh` (`anh_tai_len_id`)',
      ]),
    );
    const withoutLine = dbml.replace(`${line}\n`, '');
    expect(withoutLine).not.toBe(dbml);
    expect(articleColumnLine(withoutLine)).toBeUndefined();
  });

  it('ABI-01: Note của anh_tai_len nêu CHECK muc_dich nhận ChuyenKhoa và BaiViet, khớp CHECK ở câu ALTER cuối của SQL', () => {
    const note = dbmlBlock(dbml, 'Table anh_tai_len').find((line) =>
      line.startsWith('  Note:'),
    );
    expect(note).toContain('CHECK muc_dich IN (ChuyenKhoa, BaiViet');
    expect(note).not.toContain('muc_dich=ChuyenKhoa');
    // ảnh đại diện người dùng (đổi): sau B4 còn một câu mở CHECK nữa nên đọc câu CUỐI, không phải câu đầu
    const check = officialStatementsFor(['anh_tai_len'])
      .map(normalizeStatement)
      .filter((sql) => sql.includes('ADD CONSTRAINT `chk_anh_muc_dich`'))
      .at(-1);
    expect(check).toContain("IN ('ChuyenKhoa','BaiViet','AnhDaiDien')");
  });
});

// Ảnh đại diện người dùng — AVD-01 phần dbml: cột tai_khoan.anh_tai_len_id ở dbml (unique, ref tới anh_tai_len, cuối bảng như cột ADD COLUMN thật) khớp các câu ALTER của clinix_mysql.sql.
describe('clinix.dbml khớp clinix_mysql.sql ở ảnh đại diện người dùng', () => {
  const avatarColumnLine = (source: string): string | undefined =>
    dbmlBlock(source, 'Table tai_khoan').find((line) =>
      line.startsWith('  anh_tai_len_id '),
    );

  it('AVD-01: dbml khai tai_khoan.anh_tai_len_id unique, ref tới anh_tai_len, đứng CUỐI bảng; Note của anh_tai_len nêu AnhDaiDien; SQL có đúng ba ALTER của tai_khoan; ca âm: bỏ dòng khỏi dbml thì không còn thấy', () => {
    const line = avatarColumnLine(dbml);
    expect(line).toBeDefined();
    expect(line).toContain('char(36)');
    expect(line).toContain('unique');
    expect(line).toContain('ref: > anh_tai_len.anh_tai_len_id');
    expect(dbmlColumns(dbml, 'tai_khoan')).toEqual([
      ...sqlColumns('tai_khoan'),
      'anh_tai_len_id',
    ]);
    expect(
      dbmlBlock(dbml, 'Table anh_tai_len').find((row) =>
        row.startsWith('  Note:'),
      ),
    ).toContain('CHECK muc_dich IN (ChuyenKhoa, BaiViet, AnhDaiDien');
    expect(
      officialStatementsFor(['tai_khoan'])
        .map(normalizeStatement)
        .filter(
          (sql) =>
            sql.startsWith('ALTER TABLE `tai_khoan` ADD ') &&
            sql.includes('`anh_tai_len_id`'),
        ),
    ).toHaveLength(3);
    const withoutLine = dbml.replace(
      `${line}
`,
      '',
    );
    expect(withoutLine).not.toBe(dbml);
    expect(avatarColumnLine(withoutLine)).toBeUndefined();
  });
});

describe('clinix.dbml khớp clinix_mysql.sql ở chuyên khoa của dịch vụ khám', () => {
  it('DVCK-11: dich_vu_kham khai chuyen_khoa_id cho phép NULL, trỏ tới chuyen_khoa, khớp câu ADD COLUMN của SQL', () => {
    const line = dbmlBlock(dbml, 'Table dich_vu_kham').find((item) =>
      item.startsWith('  chuyen_khoa_id '),
    );
    expect(line).toContain('ref: > chuyen_khoa.chuyen_khoa_id');
    expect(line).not.toContain('not null');
    expect(
      officialStatementsFor(['dich_vu_kham'])
        .map(normalizeStatement)
        .filter((sql) =>
          sql.startsWith(
            'ALTER TABLE `dich_vu_kham` ADD COLUMN `chuyen_khoa_id` bigint NULL ',
          ),
        ),
    ).toHaveLength(1);
  });
});

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Đọc schema CHÍNH THỨC (docs/database/clinix_mysql.sql) để test so sánh với migration.
export const OFFICIAL_SQL_PATH = fileURLToPath(
  new URL('../../../../../docs/database/clinix_mysql.sql', import.meta.url),
);

/** Cắt file SQL thành từng câu lệnh: bỏ comment `--` đầu dòng, không cắt nhầm dấu `;` nằm trong chuỗi '...' hoặc `...`. */
export function splitSqlStatements(source: string): string[] {
  const text = source.replace(/\r\n/g, '\n');
  const statements: string[] = [];
  let current = '';
  let quote: "'" | '`' | null = null;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i] as string;
    if (quote === null) {
      if (
        ch === '-' &&
        text.startsWith('--', i) &&
        (i === 0 || text[i - 1] === '\n')
      ) {
        const end = text.indexOf('\n', i);
        i = end < 0 ? text.length : end;
        continue;
      }
      if (ch === "'" || ch === '`') quote = ch;
      if (ch === ';') {
        if (current.trim()) statements.push(current.trim());
        current = '';
        continue;
      }
    } else if (ch === '\\' && quote === "'") {
      current += ch + (text[i + 1] ?? '');
      i++;
      continue;
    } else if (ch === quote) {
      if (quote === "'" && text[i + 1] === "'") {
        current += "''";
        i++;
        continue;
      }
      quote = null;
    }
    current += ch;
  }
  if (current.trim()) statements.push(current.trim());
  return statements;
}

/** Bảng mà câu lệnh tác động (CREATE TABLE / CREATE INDEX ... ON / ALTER TABLE), hoặc null nếu không thuộc ba loại đó. */
export function targetTable(statement: string): string | null {
  const match =
    /^CREATE TABLE `(\w+)`/.exec(statement) ??
    /^CREATE (?:UNIQUE )?INDEX `\w+` ON `(\w+)`/.exec(statement) ??
    /^ALTER TABLE `(\w+)`/.exec(statement);
  return match?.[1] ?? null;
}

export function referencedTables(statement: string): string[] {
  return [...statement.matchAll(/REFERENCES `(\w+)`/g)].map(
    (match) => match[1] as string,
  );
}

/** Các câu lệnh DDL của những bảng đã cho, theo đúng thứ tự trong file chính thức. */
export function officialStatementsFor(tables: readonly string[]): string[] {
  const wanted = new Set(tables);
  return splitSqlStatements(readFileSync(OFFICIAL_SQL_PATH, 'utf8')).filter(
    (statement) => {
      const table = targetTable(statement);
      return table !== null && wanted.has(table);
    },
  );
}

/** So sánh văn bản câu lệnh không phụ thuộc kiểu xuống dòng. */
export function normalizeStatement(statement: string): string {
  return statement.replace(/\r\n/g, '\n').trim();
}

/**
 * Che hai danh sách ENUM của nhat_ky_hanh_dong. Migration vận hành (P3) giữ danh sách cũ vì enum được mở
 * rộng bằng migration P4 về sau; trạng thái cuối được so bằng SHOW CREATE TABLE và MG-08.
 */
export function maskAuditEnums(statement: string): string {
  return statement.replace(
    /`(hanh_dong|loai_doi_tuong)` ENUM \([^)]*\)/g,
    '`$1` ENUM (...)',
  );
}

const THONG_BAO_LICH_HEN_COLUMN_LINE =
  /\n {2}`lich_hen_id` bigint COMMENT '[^']*',(?=\n)/;
const THONG_BAO_LICH_HEN_INDEX =
  /^CREATE UNIQUE INDEX `thong_bao_index_lich_hen` ON `thong_bao` /;
const THONG_BAO_LICH_HEN_FOREIGN_KEY =
  /^ALTER TABLE `thong_bao` ADD FOREIGN KEY \(`lich_hen_id`\) /;

const LICH_HEN_MOC_COLUMN_LINES =
  /\n {2}`thoi_diem_(?:xac_nhan|tiep_don|hoan_thanh)` datetime COMMENT '[^']*',(?=\n)/g;

/**
 * Che phần booking B19 (ba cột mốc thoi_diem_xac_nhan, thoi_diem_tiep_don, thoi_diem_hoan_thanh) khỏi các câu CHÍNH THỨC của bảng `lich_hen`. Migration nhân sự (P2) tạo
 * `lich_hen` trước khi ba cột này có; migration B19 thêm bằng ALTER ... ADD COLUMN nên không thể trùng chữ với CREATE TABLE. Chỉ bỏ ba dòng cột trong CREATE TABLE `lich_hen`
 * (không đụng bảng khác, không đụng cột khác); trạng thái cuối được so bằng SHOW CREATE TABLE (MOC-03). Nhận câu ĐÃ chuẩn hóa xuống dòng (normalizeStatement).
 */
export function maskLichHenMoc(statements: readonly string[]): string[] {
  return statements.map((statement) =>
    statement.startsWith('CREATE TABLE `lich_hen` (')
      ? statement.replace(LICH_HEN_MOC_COLUMN_LINES, '')
      : statement,
  );
}

const LICH_HEN_DOI_LICH_COLUMN_LINE =
  /\n {2}`so_lan_tu_doi_lich` int NOT NULL DEFAULT 0 COMMENT '[^']*',(?=\n)/;
const LICH_HEN_DOI_LICH_CHECK =
  /^ALTER TABLE `lich_hen` ADD CONSTRAINT `chk_lich_hen_so_lan_tu_doi` /;

/**
 * Che phần reschedule P1 (bộ đếm `so_lan_tu_doi_lich`) khỏi các câu CHÍNH THỨC của bảng `lich_hen`. Migration nhân sự (P2) tạo `lich_hen` trước khi cột này có; migration reschedule P1
 * thêm bằng ALTER ... ADD COLUMN nên không thể trùng chữ với CREATE TABLE. Bỏ đúng hai thứ: dòng cột `so_lan_tu_doi_lich` trong CREATE TABLE `lich_hen` và câu ADD CONSTRAINT
 * `chk_lich_hen_so_lan_tu_doi`. Trạng thái cuối được so bằng SHOW CREATE TABLE (schema-parity.int-spec.ts). Nhận câu ĐÃ chuẩn hóa xuống dòng (normalizeStatement).
 */
export function maskLichHenDoiLich(statements: readonly string[]): string[] {
  return statements
    .filter((statement) => !LICH_HEN_DOI_LICH_CHECK.test(statement))
    .map((statement) =>
      statement.startsWith('CREATE TABLE `lich_hen` (')
        ? statement.replace(LICH_HEN_DOI_LICH_COLUMN_LINE, '')
        : statement,
    );
}

const THONG_BAO_DOI_LICH_COLUMN_LINE =
  /\n {2}`yeu_cau_doi_lich_ngoai_chinh_sach_id` bigint COMMENT '[^']*',(?=\n)/;
const THONG_BAO_DOI_LICH_INDEX =
  /^CREATE UNIQUE INDEX `thong_bao_index_yeu_cau_doi_lich` ON `thong_bao` /;
const THONG_BAO_DOI_LICH_FOREIGN_KEY =
  /^ALTER TABLE `thong_bao` ADD FOREIGN KEY \(`yeu_cau_doi_lich_ngoai_chinh_sach_id`\) /;

/**
 * Che phần reschedule P1 (thong_bao.yeu_cau_doi_lich_ngoai_chinh_sach_id) khỏi các câu CHÍNH THỨC của bảng vận hành. Migration vận hành (P3) tạo `thong_bao` trước khi cột này có; migration
 * reschedule P1 thêm bằng ALTER nên không thể trùng chữ với CREATE TABLE. Bỏ đúng ba thứ: dòng cột trong CREATE TABLE `thong_bao`, câu CREATE UNIQUE INDEX `thong_bao_index_yeu_cau_doi_lich`
 * và câu ADD FOREIGN KEY (`yeu_cau_doi_lich_ngoai_chinh_sach_id`) của thong_bao. Trạng thái cuối được so bằng SHOW CREATE TABLE. Nhận câu ĐÃ chuẩn hóa xuống dòng (normalizeStatement).
 */
export function maskThongBaoDoiLich(statements: readonly string[]): string[] {
  return statements
    .filter(
      (statement) =>
        !THONG_BAO_DOI_LICH_INDEX.test(statement) &&
        !THONG_BAO_DOI_LICH_FOREIGN_KEY.test(statement),
    )
    .map((statement) =>
      statement.startsWith('CREATE TABLE `thong_bao` (')
        ? statement.replace(THONG_BAO_DOI_LICH_COLUMN_LINE, '')
        : statement,
    );
}

const THONG_BAO_CHI_MUC_TAI_KHOAN =
  /^CREATE INDEX `thong_bao_index_tai_khoan_thoi_diem` ON `thong_bao` /;

/**
 * Che phần notification P2 (chỉ mục `thong_bao_index_tai_khoan_thoi_diem`) khỏi các câu CHÍNH THỨC của bảng vận hành. Migration vận hành (P3) tạo `thong_bao` trước khi chỉ mục này có;
 * migration notification P2 thêm sau. Bỏ đúng MỘT câu CREATE INDEX đó, không đụng chỉ mục hay bảng khác. Trạng thái cuối được so bằng SHOW CREATE TABLE (schema-parity.int-spec.ts).
 */
export function maskThongBaoChiMucTaiKhoan(
  statements: readonly string[],
): string[] {
  return statements.filter(
    (statement) => !THONG_BAO_CHI_MUC_TAI_KHOAN.test(statement),
  );
}

const TIN_NHAN_CHI_MUC_NGUOI_GUI =
  /^CREATE INDEX `tin_nhan_index_nguoi_gui_thoi_diem` ON `tin_nhan` /;

/**
 * Che phần chat P2 (chỉ mục `tin_nhan_index_nguoi_gui_thoi_diem`) khỏi các câu CHÍNH THỨC của ba bảng chat. Migration chat P1 tạo `tin_nhan` trước khi chỉ mục này có;
 * migration chat P2 thêm sau. Bỏ đúng MỘT câu CREATE INDEX đó, không đụng chỉ mục hay bảng khác. Trạng thái cuối được so bằng SHOW CREATE TABLE (schema-parity.int-spec.ts).
 */
export function maskTinNhanChiMucNguoiGui(
  statements: readonly string[],
): string[] {
  return statements.filter(
    (statement) => !TIN_NHAN_CHI_MUC_NGUOI_GUI.test(statement),
  );
}

const NGHI_PHEP_NEW_COMMENT_TAIL =
  'TheoCa: bắt buộc có ca, ngày bắt đầu <= ngày kết thúc (được nghỉ nhiều ngày, một ca).';
const NGHI_PHEP_OLD_COMMENT_TAIL = 'TheoCa: bắt buộc có ca, chỉ nghỉ 1 ngày.';
const NGHI_PHEP_NEW_THEO_CA =
  "'TheoCa' AND `ca` IS NOT NULL AND `ngay_bat_dau` <= `ngay_ket_thuc`";
const NGHI_PHEP_OLD_THEO_CA =
  "'TheoCa' AND `ca` IS NOT NULL AND `ngay_bat_dau` = `ngay_ket_thuc`";

/**
 * Đưa phần doctor UX7 (nghỉ theo ca nhiều ngày) của bảng `yeu_cau_nghi_phep` về CHỮ CŨ trong các câu CHÍNH THỨC. Migration nghỉ phép gốc (1793275200000, không được sửa) tạo bảng
 * với CHECK `chk_nghi_phep_hinh_thuc` nhánh `TheoCa` = một ngày và COMMENT cũ; migration UX7 đổi hai thứ đó bằng ALTER nên không thể trùng chữ với file SQL chính thức đã sửa.
 * Chỉ đổi đúng hai câu của bảng `yeu_cau_nghi_phep`: câu COMMENT (đoạn nói về TheoCa) và câu ADD CONSTRAINT của `chk_nghi_phep_hinh_thuc` (nhánh TheoCa). Trạng thái cuối được so bằng
 * SHOW CREATE TABLE (schema-parity.int-spec.ts). Nhận câu ĐÃ chuẩn hóa xuống dòng (normalizeStatement).
 */
export function maskNghiTheoCaNhieuNgay(
  statements: readonly string[],
): string[] {
  return statements.map((statement) => {
    if (targetTable(statement) !== 'yeu_cau_nghi_phep') return statement;
    if (statement.startsWith('ALTER TABLE `yeu_cau_nghi_phep` COMMENT = ')) {
      return statement.replace(
        NGHI_PHEP_NEW_COMMENT_TAIL,
        NGHI_PHEP_OLD_COMMENT_TAIL,
      );
    }
    return statement.includes('ADD CONSTRAINT `chk_nghi_phep_hinh_thuc`')
      ? statement.replace(NGHI_PHEP_NEW_THEO_CA, NGHI_PHEP_OLD_THEO_CA)
      : statement;
  });
}

/**
 * Che phần booking P7 (thong_bao.lich_hen_id) khỏi các câu CHÍNH THỨC của bảng vận hành. Migration vận hành (P3) tạo
 * `thong_bao` trước khi cột này có; migration P7 thêm bằng ALTER nên không thể trùng chữ với CREATE TABLE. Bỏ đúng ba thứ:
 * dòng cột `lich_hen_id` trong CREATE TABLE `thong_bao`, câu CREATE UNIQUE INDEX `thong_bao_index_lich_hen` và câu
 * ADD FOREIGN KEY (`lich_hen_id`) của thong_bao. Trạng thái cuối được so bằng SHOW CREATE TABLE (TBLH-10).
 * Nhận câu ĐÃ chuẩn hóa xuống dòng (normalizeStatement).
 */
export function maskThongBaoLichHen(statements: readonly string[]): string[] {
  return statements
    .filter(
      (statement) =>
        !THONG_BAO_LICH_HEN_INDEX.test(statement) &&
        !THONG_BAO_LICH_HEN_FOREIGN_KEY.test(statement),
    )
    .map((statement) =>
      statement.startsWith('CREATE TABLE `thong_bao` (')
        ? statement.replace(THONG_BAO_LICH_HEN_COLUMN_LINE, '')
        : statement,
    );
}

// article B4: năm câu ALTER ở CUỐI file chính thức (bai_viet: cột `anh_tai_len_id`, UNIQUE `uq_bai_viet_anh`, khóa ngoại `fk_bai_viet_anh`; anh_tai_len: DROP CHECK rồi ADD CONSTRAINT `chk_anh_muc_dich`).
// Mỗi regex neo đầu câu VÀ đúng tên bảng, nên câu `ALTER TABLE `chuyen_khoa` ADD COLUMN `anh_tai_len_id` …` của P7 (cùng hình dạng, khác bảng) KHÔNG bị che.
const ANH_DAI_DIEN_BAI_VIET_PATTERNS: readonly RegExp[] = [
  /^ALTER TABLE `bai_viet` ADD COLUMN `anh_tai_len_id` /,
  /^ALTER TABLE `bai_viet` ADD UNIQUE KEY `uq_bai_viet_anh` /,
  /^ALTER TABLE `bai_viet` ADD CONSTRAINT `fk_bai_viet_anh` /,
  /^ALTER TABLE `anh_tai_len` DROP CHECK `chk_anh_muc_dich`$/,
  /^ALTER TABLE `anh_tai_len` ADD CONSTRAINT `chk_anh_muc_dich` /,
];

/** `true` nếu câu là một trong năm câu ALTER của article B4 (nhận câu đã `trim`). */
export function isAnhDaiDienBaiVietStatement(statement: string): boolean {
  return ANH_DAI_DIEN_BAI_VIET_PATTERNS.some((pattern) =>
    pattern.test(statement),
  );
}

/**
 * Che phần article B4 khỏi các câu CHÍNH THỨC của `bai_viet` và `anh_tai_len`. Migration bài viết (B1) và migration ảnh (P7) tạo bảng TRƯỚC khi cột `anh_tai_len_id` của `bai_viet` và CHECK
 * `chk_anh_muc_dich` mở cho 'BaiViet' có; migration B4 thêm bằng ALTER (cùng nếp P7 với chuyen_khoa: ALTER ở cuối file chính thức) nên năm câu đó không thể trùng chữ với hai bản sao cũ.
 * Bỏ đúng NĂM câu trên, không đụng câu nào khác. Trạng thái cuối được so bằng SHOW CREATE TABLE (schema-parity.int-spec.ts) và bằng ca ABI-01 của migration-source.spec.ts.
 */
export function maskAnhDaiDienBaiViet(statements: readonly string[]): string[] {
  return statements.filter(
    (statement) => !isAnhDaiDienBaiVietStatement(statement.trim()),
  );
}

// search B1-01, B2-01: hai câu ALTER ... ADD COLUMN `mo_ta` ở CUỐI file chính thức. Regex neo đầu câu, đúng một trong hai bảng và đúng tên cột, nên `chuyen_khoa.mo_ta`
// (nằm trong CREATE TABLE) và câu thêm cột khác của hai bảng KHÔNG bị che.
const MO_TA_DANH_MUC_PATTERN =
  /^ALTER TABLE `(?:nhom_dich_vu|dich_vu_kham)` ADD COLUMN `mo_ta` /;

/** `true` nếu câu là một trong hai câu ALTER thêm `mo_ta` (nhận câu đã `trim`). */
export function isMoTaDanhMucStatement(statement: string): boolean {
  return MO_TA_DANH_MUC_PATTERN.test(statement);
}

/**
 * Che phần mô tả (search B1-01, B2-01) khỏi các câu CHÍNH THỨC của `nhom_dich_vu` và `dich_vu_kham`. Migration danh mục (P1) tạo hai bảng TRƯỚC khi cột `mo_ta` có; migration mô tả thêm bằng
 * ALTER ở cuối file chính thức nên hai câu đó không thể trùng chữ với bản sao cũ. Bỏ đúng HAI câu, không đụng câu nào khác. Trạng thái cuối được so bằng SHOW CREATE TABLE
 * (schema-parity.int-spec.ts) và bằng ca MOTA-06 của migration-source.spec.ts.
 */
export function maskMoTaDanhMuc(statements: readonly string[]): string[] {
  return statements.filter(
    (statement) => !isMoTaDanhMucStatement(statement.trim()),
  );
}

// Ảnh đại diện người dùng: năm câu ALTER ở CUỐI file chính thức (tai_khoan: cột `anh_tai_len_id`, UNIQUE `uq_tai_khoan_anh`, khóa ngoại `fk_tai_khoan_anh`; anh_tai_len: DROP CHECK
// rồi ADD CONSTRAINT mở thêm 'AnhDaiDien'). Câu DROP CHECK TRÙNG NGUYÊN VĂN câu của article B4 nên không nhận ra được bằng chữ: chỉ bỏ câu DROP CHECK đứng NGAY TRƯỚC câu mở
// 'AnhDaiDien'. Vì vậy phải gọi mặt nạ này TRƯỚC `maskAnhDaiDienBaiViet`/`isAnhDaiDienBaiVietStatement`.
const ANH_DAI_DIEN_NGUOI_DUNG_PATTERNS: readonly RegExp[] = [
  /^ALTER TABLE `tai_khoan` ADD COLUMN `anh_tai_len_id` /,
  /^ALTER TABLE `tai_khoan` ADD UNIQUE KEY `uq_tai_khoan_anh` /,
  /^ALTER TABLE `tai_khoan` ADD CONSTRAINT `fk_tai_khoan_anh` /,
];
const MO_MUC_DICH_ANH_DAI_DIEN_PATTERN =
  /^ALTER TABLE `anh_tai_len` ADD CONSTRAINT `chk_anh_muc_dich` .*'AnhDaiDien'/;
const BO_CHECK_MUC_DICH =
  'ALTER TABLE `anh_tai_len` DROP CHECK `chk_anh_muc_dich`';

/**
 * Che phần ảnh đại diện người dùng khỏi các câu CHÍNH THỨC của `tai_khoan` và `anh_tai_len`: migration auth và migration ảnh (P7, B4) tạo bảng trước khi các câu này có.
 * Trạng thái cuối được so bằng SHOW CREATE TABLE (schema-parity.int-spec.ts) và bằng ca AVD-01 của migration-source.spec.ts.
 */
export function maskAnhDaiDienNguoiDung(
  statements: readonly string[],
): string[] {
  const opensAvatar = (statement: string | undefined): boolean =>
    MO_MUC_DICH_ANH_DAI_DIEN_PATTERN.test(statement?.trim() ?? '');
  return statements.filter((statement, index) => {
    const sql = statement.trim();
    if (ANH_DAI_DIEN_NGUOI_DUNG_PATTERNS.some((pattern) => pattern.test(sql)))
      return false;
    if (opensAvatar(sql)) return false;
    return !(sql === BO_CHECK_MUC_DICH && opensAvatar(statements[index + 1]));
  });
}

// Dịch vụ khám theo chuyên khoa: hai câu ALTER ở CUỐI file chính thức (cột `chuyen_khoa_id` và khóa ngoại của `dich_vu_kham`). Neo đúng bảng, đúng tên cột và tên khóa nên
// `bac_si.chuyen_khoa_id` hay khóa ngoại khác của `dich_vu_kham` KHÔNG bị che.
const DICH_VU_CHUYEN_KHOA_PATTERN =
  /^ALTER TABLE `dich_vu_kham` ADD (?:COLUMN `chuyen_khoa_id` |CONSTRAINT `fk_dich_vu_kham_chuyen_khoa` )/;

/** `true` nếu câu là một trong hai câu thêm chuyên khoa cho dịch vụ khám (nhận câu đã `trim`). */
export function isDichVuChuyenKhoaStatement(statement: string): boolean {
  return DICH_VU_CHUYEN_KHOA_PATTERN.test(statement);
}

/** Che phần chuyên khoa của dịch vụ khám khỏi các câu CHÍNH THỨC: migration danh mục (P1) tạo bảng trước khi cột này có. Trạng thái cuối được so bằng SHOW CREATE TABLE. */
export function maskDichVuChuyenKhoa(statements: readonly string[]): string[] {
  return statements.filter(
    (statement) => !isDichVuChuyenKhoaStatement(statement.trim()),
  );
}

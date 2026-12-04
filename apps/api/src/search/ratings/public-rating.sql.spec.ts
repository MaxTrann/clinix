import { vi } from 'vitest';
import type { DataSource } from 'typeorm';
import {
  PUBLIC_DOCTOR_CONDITION,
  PUBLIC_DOCTOR_FROM,
} from '../common/public-doctor.sql.js';
import {
  PUBLIC_RATING_DOCTOR_SQL,
  PUBLIC_RATING_PAGE_SQL,
  PUBLIC_RATING_SUMMARY_SQL,
  PublicRatingRepository,
  type RatingSummaryRow,
} from './public-rating.repository.js';

// search BS-02 — API công khai danh sách nhận xét (đảo phần nhận xét của Q16). DGC-02 `[đề xuất]`: DANH SÁCH TRẮNG cột đọc của hai câu mới.
// DTB-11 (doctor-rating.reader.spec.ts) vẫn khoá riêng câu ĐIỂM (không đọc nhận xét hay họ tên). Phần MySQL thật: public-rating.int-spec.ts.
const DATA_SQL = [PUBLIC_RATING_SUMMARY_SQL, PUBLIC_RATING_PAGE_SQL];

/** Mọi tên cột viết dạng `bí_danh.cột` trong câu (ba bí danh của hai câu dữ liệu). */
const columnsOf = (sql: string): string[] =>
  [...sql.matchAll(/\b(?:dg|lh|nd)\.([a-z_]+)/g)].map(
    (match) => match[1] ?? '',
  );

describe('DGC-02 `[đề xuất]` hai câu dữ liệu chỉ đọc đúng cột cần', () => {
  it('tập cột đọc là đúng danh sách trắng (thêm bất kỳ cột nào thì ca này đỏ)', () => {
    const columns = new Set(DATA_SQL.flatMap(columnsOf));
    expect([...columns].sort()).toEqual(
      [
        'bac_si_id',
        'benh_nhan_id',
        'bi_an',
        'danh_gia_bac_si_id',
        'ho_ten',
        'lich_hen_id',
        'nhan_xet',
        'so_sao',
        'tai_khoan_id',
        'thoi_diem_tao',
      ].sort(),
    );
  });

  it('KHÔNG đọc lý do ẩn, cột định danh, hồ sơ người thân hay thông tin khám; không SELECT *', () => {
    for (const sql of DATA_SQL) {
      expect(sql).not.toMatch(
        /ly_do_an|email|so_dien_thoai|ngay_sinh|gioi_tinh|dia_chi|anh_dai_dien|mat_khau|ma_lich_hen|ly_do_kham|ho_so_nguoi_than|ghi_chu|ho_so_kham|benh_nhan\b/i,
      );
      expect(sql).not.toMatch(/SELECT\s+\*|\.\*/i);
    }
  });

  it('chỉ đụng ba bảng đánh giá, lịch hẹn, tài khoản; câu tổng hợp không đụng tài khoản', () => {
    const tablesOf = (sql: string) =>
      [...sql.matchAll(/\b(?:FROM|JOIN)\s+([a-z_]+)/g)].map((m) => m[1]);
    expect(tablesOf(PUBLIC_RATING_SUMMARY_SQL)).toEqual([
      'danh_gia_bac_si',
      'lich_hen',
    ]);
    expect(tablesOf(PUBLIC_RATING_PAGE_SQL)).toEqual([
      'danh_gia_bac_si',
      'lich_hen',
      'tai_khoan',
    ]);
    // Người đánh giá là CHỦ TÀI KHOẢN đặt lịch, không phải bác sĩ
    expect(PUBLIC_RATING_PAGE_SQL).toContain(
      'nd.tai_khoan_id = lh.benh_nhan_id',
    );
  });

  it('cả hai câu loại đánh giá ẩn, lọc theo bác sĩ của lịch, chỉ đọc và tham số hoá', () => {
    for (const sql of DATA_SQL) {
      expect(sql).toContain('WHERE dg.bi_an = 0 AND lh.bac_si_id = ?');
      expect(sql.match(/\bSELECT\b/gi)).toHaveLength(1);
      expect(sql).not.toMatch(
        /\b(FOR\s+(SHARE|UPDATE)|INSERT|UPDATE|DELETE|REPLACE|TRUNCATE|DROP|ALTER)\b/i,
      );
    }
    expect(PUBLIC_RATING_SUMMARY_SQL.match(/\?/g)).toHaveLength(1);
    expect(PUBLIC_RATING_PAGE_SQL.match(/\?/g)).toHaveLength(3);
  });

  it('câu trang: đúng bốn cột ra, chỉ đánh giá có nhận xét, mới nhất trước (trùng giờ theo id)', () => {
    const selected = PUBLIC_RATING_PAGE_SQL.slice(
      0,
      PUBLIC_RATING_PAGE_SQL.indexOf('FROM danh_gia_bac_si'),
    );
    expect(
      [...selected.matchAll(/\bAS (\w+)/g)].map((match) => match[1]),
    ).toEqual(['hoTen', 'soSao', 'ngay', 'nhanXet']);
    // Ngày lấy thẳng từ DATETIME giờ Việt Nam, không đi qua Date của Node (không phụ thuộc TZ)
    expect(selected).toContain("DATE_FORMAT(dg.thoi_diem_tao, '%Y-%m-%d')");
    expect(PUBLIC_RATING_PAGE_SQL).toContain(
      "AND dg.nhan_xet IS NOT NULL AND dg.nhan_xet <> ''",
    );
    expect(PUBLIC_RATING_PAGE_SQL).toContain(
      'ORDER BY dg.thoi_diem_tao DESC, dg.danh_gia_bac_si_id DESC LIMIT ? OFFSET ?',
    );
  });

  it('bác sĩ công khai dùng ĐÚNG điều kiện chung của danh sách và chi tiết', () => {
    expect(PUBLIC_RATING_DOCTOR_SQL).toContain(PUBLIC_DOCTOR_FROM);
    expect(PUBLIC_RATING_DOCTOR_SQL).toContain(PUBLIC_DOCTOR_CONDITION);
    expect(PUBLIC_RATING_DOCTOR_SQL).toContain('AND b.tai_khoan_id = ?');
    expect(PUBLIC_RATING_DOCTOR_SQL.match(/\?/g)).toHaveLength(1);
  });
});

const summary = (soNhanXet: string | null): RatingSummaryRow => ({
  diem: '4.0',
  soDanhGia: '9',
  sao5: '4',
  sao4: '2',
  sao3: '1',
  sao2: '1',
  sao1: '1',
  soNhanXet,
});

/** `DataSource` giả đủ cho `runReadOnly`: câu dữ liệu trả lần lượt theo `answers`. */
function fakeDb(...answers: unknown[][]) {
  const query = vi.fn();
  for (const answer of answers) query.mockResolvedValueOnce(answer);
  const runner = {
    connect: vi.fn(),
    query: vi.fn(),
    startTransaction: vi.fn(),
    commitTransaction: vi.fn(),
    rollbackTransaction: vi.fn(),
    release: vi.fn(),
    manager: { query },
  };
  const repository = new PublicRatingRepository({
    createQueryRunner: () => runner,
  } as unknown as DataSource);
  return { repository, query, runner };
}

describe('DGC-03 `[đề xuất]` repository: ba câu trong một giao dịch chỉ đọc', () => {
  it('bác sĩ không công khai ⇒ null, không đọc đánh giá nào', async () => {
    const { repository, query } = fakeDb([]);
    expect(await repository.read('7', 5, 0)).toBeNull();
    expect(query).toHaveBeenCalledTimes(1);
    expect(query).toHaveBeenCalledWith(PUBLIC_RATING_DOCTOR_SQL, ['7']);
  });

  it('còn trong phạm vi ⇒ chạy câu trang với [bác sĩ, limit, offset] trong giao dịch READ ONLY', async () => {
    const rows = [{ hoTen: 'A B', soSao: 5, ngay: '2026-11-10', nhanXet: 'x' }];
    const { repository, query, runner } = fakeDb(
      [{ co: 1 }],
      [summary('6')],
      rows,
    );
    expect(await repository.read('7', 5, 5)).toEqual({
      summary: summary('6'),
      rows,
    });
    expect(query).toHaveBeenNthCalledWith(2, PUBLIC_RATING_SUMMARY_SQL, ['7']);
    expect(query).toHaveBeenNthCalledWith(3, PUBLIC_RATING_PAGE_SQL, [
      '7',
      5,
      5,
    ]);
    expect(runner.query).toHaveBeenCalledWith('SET TRANSACTION READ ONLY');
    expect(runner.startTransaction).toHaveBeenCalledWith('REPEATABLE READ');
    expect(runner.release).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['đúng bằng số nhận xét', '6', 6],
    ['vượt xa (OFFSET khổng lồ làm MySQL báo lỗi)', '6', 5e300],
    ['chưa có nhận xét nào (SUM trả NULL)', null, 0],
  ])(
    'offset %s ⇒ KHÔNG chạy câu trang, rows rỗng',
    async (_label, soNhanXet, offset) => {
      const { repository, query } = fakeDb([{ co: 1 }], [summary(soNhanXet)]);
      expect(await repository.read('7', 5, offset)).toEqual({
        summary: summary(soNhanXet),
        rows: [],
      });
      expect(query).toHaveBeenCalledTimes(2);
    },
  );
});

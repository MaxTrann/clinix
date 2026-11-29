import { freemem } from 'node:os';
import type { DataSource } from 'typeorm';
import { AdminFixtures } from '../../admin/testing/admin-fixtures.js';
import { assertTestDatabaseName } from '../../database/testing/test-database.js';

// Bộ nạp dữ liệu LỚN cho phép đo thật article X1 (PLAN article 5.16, M1 đến M7). CHỈ chạy trên DB tạm `clinix_article_x1_test` (không phải `clinix`,
// `clinix_test` hay DB của task khác), do `vitest.config.article-perf.ts` gọi; không thuộc `test:int` hay CI. Dữ liệu giả, không gọi Cloudinary.
//  - Mọi thứ TÍNH ĐƯỢC từ chỉ số: trạng thái, thẻ, ảnh, thời điểm, phiếu; số ngẫu nhiên có hạt cố định nên mỗi lần nạp ra đúng cùng một bộ dữ liệu.
//  - Bảng lớn chèn theo lô với id TỰ TÍNH (DB mới, bảng rỗng) để nối các bảng với nhau mà không phải đọc lại id.
//  - Mọi giờ là giờ Việt Nam dạng chuỗi `YYYY-MM-DD HH:MM:SS` tính bằng mili giây "ngây thơ" (`Date.UTC` của các trường giờ), nên không phụ thuộc múi giờ máy.
// SAO CHÉP có chủ ý `mulberry32` và nếp chèn theo lô từ `dashboard/testing/perf-dataset.ts` (không import chéo module); nợ lặp ghi ở TRACKING mục 3.12.

export const PERF_DB_NAME = 'clinix_article_x1_test';

/** Cỡ dữ liệu của PLAN 5.16 (`[đề xuất]`, đặt TRƯỚC khi đo). */
export const PERF_TARGET = {
  published: 5_000,
  drafts: 1_000,
  archived: 500,
  hashtags: 400,
  inactiveHashtags: 10,
  tagsPerArticle: 3,
  /** Bài đã xuất bản gắn thẻ phổ biến (thẻ số 1) */
  popularPublished: 500,
  /** Bài chưa xuất bản cũng gắn thẻ phổ biến, để M2 và M6 thật sự phải lọc trạng thái */
  popularOthers: 60,
  patients: 2_000,
  ratings: 20_000,
  /** Số phiếu của "bài nóng" (mỗi Bệnh nhân một phiếu) */
  hotRatings: 2_000,
  /** Bài đã xuất bản có ảnh (60 phần trăm) */
  imagedPublished: 3_000,
} as const;

export const PERF_ARTICLES =
  PERF_TARGET.published + PERF_TARGET.drafts + PERF_TARGET.archived;
/** Số dòng nối bài và thẻ: mỗi bài đúng 3 thẻ khác nhau */
export const PERF_JUNCTION_ROWS = PERF_ARTICLES * PERF_TARGET.tagsPerArticle;

/** Thẻ phổ biến (id 1) và từ khoá M3 (khớp 100 đến 400 tiêu đề đã xuất bản; spec đếm và khẳng định). */
export const POPULAR_TAG = 'dinh-dưỡng';
export const TITLE_KEYWORD = 'huyết';
/** Thứ tự (0 đến 4.999) của "bài nóng" trong các bài đã xuất bản: có ảnh (2.501 mod 5 < 3), không gắn thẻ phổ biến */
const HOT_ORDINAL = 2_501;

const POPULAR_TAG_ID = 1;
const FIRST_INACTIVE_TAG_ID =
  PERF_TARGET.hashtags - PERF_TARGET.inactiveHashtags + 1;
// Các thẻ hoạt động còn lại có id từ 2 đến FIRST_INACTIVE_TAG_ID - 1
const OTHER_ACTIVE_TAGS = FIRST_INACTIVE_TAG_ID - 2;

const ARTICLE_BATCH = 200;
const BATCH = 1_000;
const MS_MINUTE = 60_000;
const BASE_PUBLISHED = Date.UTC(2025, 0, 1, 8, 0, 0);
const BASE_CREATED = Date.UTC(2024, 11, 1, 8, 0, 0);
const BASE_UPDATED = Date.UTC(2025, 0, 15, 8, 0, 0);
const CONTENT_BYTES = 6_000;
// Gần cuối ngày kiểm: mọi thời điểm của bộ dữ liệu đều đã qua
const IMAGE_TIME = '2026-11-01 08:00:00';
const PATIENT_TIME = '2026-01-05 08:00:00';
const FAKE_PASSWORD_HASH = '$argon2id$v=19$m=19456,p=1,t=2$gia$gia';

export type PerfStatus = 'DaXuatBan' | 'BanNhap' | 'LuuTruAn';

/** mulberry32: bộ sinh số giả ngẫu nhiên 32 bit, đủ đều cho dữ liệu mẫu, có hạt cố định. */
function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

const stamp = (ms: number) =>
  new Date(ms).toISOString().slice(0, 19).replace('T', ' ');

// --- Hàm thuần: mọi thuộc tính của bài thứ `i` (0 đến 6.499) tính từ chỉ số, nên spec kiểm lại được bằng SQL ---

/** Mỗi khối 13 bài: 10 đã xuất bản, 2 bản nháp, 1 lưu trữ ⇒ 5.000, 1.000, 500. */
export function statusOf(index: number): PerfStatus {
  const r = index % 13;
  if (r < 10) return 'DaXuatBan';
  return r < 12 ? 'BanNhap' : 'LuuTruAn';
}

/** Mã bài (1 đến 6.500) của bài đã xuất bản thứ `ordinal` (0 đến 4.999). */
export const publishedId = (ordinal: number): number =>
  Math.floor(ordinal / 10) * 13 + (ordinal % 10) + 1;

/** Mã bài của bài lưu trữ thứ `ordinal` (0 đến 499). */
export const archivedId = (ordinal: number): number => ordinal * 13 + 13;

/** Mã của bài nóng (có đúng `hotRatings` phiếu). */
export const HOT_ARTICLE_ID = publishedId(HOT_ORDINAL);

/** Thứ tự của bài trong nhóm cùng trạng thái đã xuất bản hoặc chưa xuất bản. */
function ordinalOf(index: number): { published: boolean; ordinal: number } {
  const block = Math.floor(index / 13);
  const r = index % 13;
  return r < 10
    ? { published: true, ordinal: block * 10 + r }
    : { published: false, ordinal: block * 3 + (r - 10) };
}

function isPopular(index: number): boolean {
  const { published, ordinal } = ordinalOf(index);
  return published ? ordinal % 10 === 0 : ordinal % 25 === 0;
}

/** Bài đã xuất bản có ảnh khi thứ tự mod 5 < 3; trả số thứ tự ảnh (0 đến 2.999) hay `null`. */
function imageOrdinalOf(index: number): number | null {
  const { published, ordinal } = ordinalOf(index);
  if (!published || ordinal % 5 >= 3) return null;
  return Math.floor(ordinal / 5) * 3 + (ordinal % 5);
}

const imageUuid = (n: number): string =>
  `00000000-0000-4000-8000-${n.toString(16).padStart(12, '0')}`;

/** Đúng 3 thẻ khác nhau của bài: thẻ phổ biến (nếu có), thẻ hoạt động ngẫu nhiên, thỉnh thoảng một thẻ đã tắt ở ô cuối. */
export function tagIdsOf(index: number): number[] {
  const random = seededRandom(777_000 + index);
  const chosen: number[] = [];
  if (isPopular(index)) chosen.push(POPULAR_TAG_ID);
  while (chosen.length < PERF_TARGET.tagsPerArticle) {
    const lastSlot = chosen.length === PERF_TARGET.tagsPerArticle - 1;
    const id =
      lastSlot && index % 97 === 0
        ? FIRST_INACTIVE_TAG_ID + (index % PERF_TARGET.inactiveHashtags)
        : 2 + Math.floor(random() * OTHER_ACTIVE_TAGS);
    if (!chosen.includes(id)) chosen.push(id);
  }
  return chosen;
}

function tagName(id: number): string {
  return id === POPULAR_TAG_ID
    ? POPULAR_TAG
    : `chủ-đề-${String(id).padStart(3, '0')}`;
}

// --- Nội dung chữ giả (tiếng Việt, NFC): tiêu đề, mô tả, thân bài ~6 KB có `##` và `-` ---

// 50 chủ đề; ba chủ đề chứa "huyết" (Cao huyết áp, Sốt xuất huyết, Xuất huyết tiêu hóa) ⇒ khoảng 6 phần trăm tiêu đề khớp từ khoá M3
const TOPICS = [
  'Cao huyết áp',
  'Tiểu đường',
  'Sốt xuất huyết',
  'Viêm họng',
  'Đau dạ dày',
  'Mất ngủ',
  'Dị ứng thời tiết',
  'Hen suyễn',
  'Thoái hóa khớp',
  'Loãng xương',
  'Rối loạn mỡ máu',
  'Viêm gan B',
  'Sỏi thận',
  'Trào ngược dạ dày',
  'Đau đầu căng thẳng',
  'Thiếu sắt',
  'Cảm cúm mùa',
  'Tăng cân ở trẻ',
  'Ngộ độc thực phẩm',
  'Viêm xoang',
  'Suy giáp',
  'Trầm cảm nhẹ',
  'Tiêm chủng cho trẻ',
  'Chăm sóc răng miệng',
  'Cận thị học đường',
  'Bệnh gout',
  'Suy tim',
  'Đột quỵ',
  'Ung thư da',
  'Viêm da cơ địa',
  'Táo bón',
  'Tiêu chảy cấp',
  'Xuất huyết tiêu hóa',
  'Thiếu vitamin D',
  'Đau lưng',
  'Hội chứng ruột kích thích',
  'Viêm phổi',
  'Lao phổi',
  'Bệnh tay chân miệng',
  'Thủy đậu',
  'Dinh dưỡng thai kỳ',
  'Chăm sóc sau sinh',
  'Khám sức khỏe định kỳ',
  'Sơ cứu bỏng',
  'Sơ cứu ngạt thở',
  'Vận động cho người cao tuổi',
  'Giảm căng thẳng',
  'Ăn uống lành mạnh',
  'Uống đủ nước',
  'Ngủ đúng giờ',
];
const AUDIENCES = [
  'ở người cao tuổi',
  'ở trẻ nhỏ',
  'ở phụ nữ mang thai',
  'ở người trưởng thành',
  'ở học sinh',
  'ở người làm văn phòng',
  'ở người hay vận động',
  'trong mùa lạnh',
  'trong mùa nắng nóng',
  'tại nhà',
];
const WORDS = [
  'sức khỏe',
  'bệnh nhân',
  'triệu chứng',
  'điều trị',
  'phòng ngừa',
  'bác sĩ',
  'thói quen',
  'dinh dưỡng',
  'vận động',
  'nghỉ ngơi',
  'thuốc',
  'khám',
  'xét nghiệm',
  'theo dõi',
  'tái khám',
  'cơ thể',
  'miễn dịch',
  'viêm',
  'đau',
  'sốt',
  'hô hấp',
  'tiêu hóa',
  'tim mạch',
  'huyết áp',
  'đường huyết',
  'giấc ngủ',
  'căng thẳng',
  'tinh thần',
  'trẻ em',
  'người lớn',
  'chế độ ăn',
  'rau xanh',
  'trái cây',
  'nước',
  'muối',
  'chất béo',
  'vitamin',
  'khoáng chất',
  'vệ sinh',
  'tiêm chủng',
  'nên',
  'cần',
  'tránh',
  'thường xuyên',
  'mỗi ngày',
  'đúng cách',
  'kịp thời',
  'an toàn',
  'hiệu quả',
  'lâu dài',
  'nhẹ nhàng',
  'rõ ràng',
  'đầy đủ',
  'cân đối',
  'hợp lý',
  'cẩn thận',
];

const pick = <T>(random: () => number, list: readonly T[]): T =>
  list[Math.floor(random() * list.length)] as T;

function sentence(random: () => number): string {
  const count = 8 + Math.floor(random() * 7);
  const words = Array.from({ length: count }, () => pick(random, WORDS));
  const text = words.join(' ');
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}.`;
}

function block(random: () => number): string {
  const r = random();
  if (r < 0.15) return `## ${sentence(random).slice(0, -1)}`;
  if (r < 0.35) {
    const lines = 3 + Math.floor(random() * 3);
    return Array.from({ length: lines }, () => `- ${sentence(random)}`).join(
      '\n',
    );
  }
  const sentences = 3 + Math.floor(random() * 3);
  return Array.from({ length: sentences }, () => sentence(random)).join(' ');
}

/** Thân bài khoảng `CONTENT_BYTES` byte UTF-8 (cột `text` chứa tối đa 65.535 byte; quy tắc nội dung tối đa 60.000 byte). */
export function buildContent(index: number): string {
  const random = seededRandom(31_000 + index);
  const blocks: string[] = [];
  let bytes = 0;
  while (bytes < CONTENT_BYTES) {
    const next = block(random);
    blocks.push(next);
    bytes += Buffer.byteLength(next, 'utf8') + 2;
  }
  return blocks.join('\n\n').normalize('NFC');
}

export function buildTitle(index: number): string {
  const topic = TOPICS[index % TOPICS.length] as string;
  const audience = AUDIENCES[
    Math.floor(index / TOPICS.length) % AUDIENCES.length
  ] as string;
  return `${topic} ${audience} (kỳ ${index + 1})`.normalize('NFC');
}

const buildSummary = (index: number): string =>
  sentence(seededRandom(55_000 + index)).normalize('NFC');

// --- Chèn dữ liệu ---

/** Chèn `total` dòng vào `table` theo lô; `rowAt(i)` dựng dòng thứ i. Tên bảng và cột là HẰNG của file này, giá trị luôn đi qua tham số. */
async function insertRows(
  db: DataSource,
  table: string,
  columns: readonly string[],
  total: number,
  batch: number,
  rowAt: (index: number) => unknown[],
): Promise<void> {
  const one = `(${columns.map(() => '?').join(', ')})`;
  for (let start = 0; start < total; start += batch) {
    const size = Math.min(batch, total - start);
    const params: unknown[] = [];
    for (let i = start; i < start + size; i += 1) params.push(...rowAt(i));
    await db.query(
      `INSERT INTO ${table} (${columns.join(', ')}) VALUES ${Array.from({ length: size }, () => one).join(', ')}`,
      params,
    );
  }
}

/**
 * Chờ RAM trống ≥ `minGb` trước mỗi giai đoạn (quy ước phiên kiểm: ≥ 2,8 GB, dừng khi hai mẫu cách 5 giây đều dưới 1,6 GB).
 * `os.freemem()` là RAM vật lý của máy chủ Windows, không phải bộ nhớ trong máy ảo của Docker.
 */
export async function waitForFreeMemory(
  minGb = 2.8,
  floorGb = 1.6,
  maxWaitMs = 180_000,
): Promise<number> {
  const gb = () => freemem() / 1024 ** 3;
  const deadline = Date.now() + maxWaitMs;
  let before = gb();
  while (before < minGb) {
    await new Promise((resolve) => setTimeout(resolve, 5_000));
    const after = gb();
    if (before < floorGb && after < floorGb)
      throw new Error(
        `RAM trống thấp (${before.toFixed(2)} và ${after.toFixed(2)} GB, dưới ${floorGb} GB): dừng nạp`,
      );
    if (Date.now() > deadline)
      throw new Error(`Chờ RAM ≥ ${minGb} GB quá ${maxWaitMs / 1000} giây`);
    before = after;
  }
  return before;
}

export interface LoadStage {
  stage: string;
  ms: number;
  freeGbBefore: number;
}

/** Số dòng từng bảng (chuỗi số của MySQL đổi sang số). */
export async function countPerfTables(
  db: DataSource,
): Promise<Record<string, number>> {
  const [row]: Record<string, string | number>[] = await db.query(
    `SELECT (SELECT COUNT(*) FROM bai_viet) AS baiViet, (SELECT COUNT(*) FROM hashtag) AS hashtag,
            (SELECT COUNT(*) FROM bai_viet_hashtag) AS baiVietHashtag, (SELECT COUNT(*) FROM benh_nhan_danh_gia_bai_viet) AS danhGia,
            (SELECT COUNT(*) FROM anh_tai_len) AS anhTaiLen, (SELECT COUNT(*) FROM benh_nhan) AS benhNhan,
            (SELECT COUNT(*) FROM tai_khoan) AS taiKhoan`,
  );
  return Object.fromEntries(
    Object.entries(row ?? {}).map(([key, value]) => [key, Number(value)]),
  );
}

/** Đã nạp đủ cỡ chưa (để lần chạy sau dùng lại DB, không nạp lại). */
export async function isPerfDatasetLoaded(db: DataSource): Promise<boolean> {
  try {
    const counts = await countPerfTables(db);
    return (
      counts.baiViet === PERF_ARTICLES &&
      counts.hashtag === PERF_TARGET.hashtags &&
      counts.baiVietHashtag === PERF_JUNCTION_ROWS &&
      counts.danhGia === PERF_TARGET.ratings &&
      counts.anhTaiLen === PERF_TARGET.imagedPublished &&
      counts.benhNhan === PERF_TARGET.patients
    );
  } catch {
    return false; // bảng chưa có (DB chưa migrate)
  }
}

/** Nạp toàn bộ bộ dữ liệu vào DB MỚI đã migrate (bảng rỗng). Trả thời gian từng giai đoạn. Từ chối nếu không phải DB đo hay bảng đã có dữ liệu. */
export async function loadPerfDataset(db: DataSource): Promise<LoadStage[]> {
  const name = String(db.options.database);
  assertTestDatabaseName(name);
  if (name !== PERF_DB_NAME)
    throw new Error(`Chỉ nạp vào ${PERF_DB_NAME}, không nạp vào ${name}`);
  if ((await countPerfTables(db)).baiViet !== 0)
    throw new Error(
      'DB đo đã có bài viết: đặt ARTICLE_PERF_RELOAD=1 để dựng lại từ đầu',
    );

  const stages: LoadStage[] = [];
  const run = async (stage: string, work: () => Promise<void>) => {
    const freeGbBefore = await waitForFreeMemory();
    const started = Date.now();
    await work();
    stages.push({ stage, ms: Date.now() - started, freeGbBefore });
  };

  // Tác giả Toàn hệ thống (cũng là người tải ảnh): qua fixture của admin (BỌC, không chép) để đủ cột bắt buộc
  let authorId = '';
  await run('tác giả', async () => {
    authorId = (await new AdminFixtures(db).admin()).account.taiKhoanId;
  });

  let firstPatientId = 0;
  await run(`${PERF_TARGET.patients} Bệnh nhân`, async () => {
    const [last]: { id: string | number | null }[] = await db.query(
      'SELECT MAX(tai_khoan_id) AS id FROM tai_khoan',
    );
    firstPatientId = Number(last?.id ?? 0) + 1;
    await insertRows(
      db,
      'tai_khoan',
      [
        'tai_khoan_id',
        'ho_ten',
        'so_dien_thoai',
        'email',
        'mat_khau_bam',
        'trang_thai',
        'da_xac_minh_email',
        'loai_tai_khoan',
        'thoi_diem_tao',
      ],
      PERF_TARGET.patients,
      BATCH,
      (i) => [
        firstPatientId + i,
        `Bệnh nhân mẫu ${i + 1}`,
        `09${String(i).padStart(8, '0')}`,
        `benh.nhan.x1.${i + 1}@example.test`,
        FAKE_PASSWORD_HASH,
        'DangHoatDong',
        1,
        'BenhNhan',
        PATIENT_TIME,
      ],
    );
    await insertRows(
      db,
      'benh_nhan',
      ['tai_khoan_id'],
      PERF_TARGET.patients,
      BATCH,
      (i) => [firstPatientId + i],
    );
  });

  await run(`${PERF_TARGET.imagedPublished} ảnh đã gắn`, async () => {
    await insertRows(
      db,
      'anh_tai_len',
      [
        'anh_tai_len_id',
        'public_id',
        'secure_url',
        'nguoi_tai_len_id',
        'muc_dich',
        'trang_thai',
        'tao_luc',
        'het_han_gan_luc',
        'upload_xac_nhan_luc',
      ],
      PERF_TARGET.imagedPublished,
      BATCH,
      (n) => [
        imageUuid(n),
        `x1/bai-viet/${n}`,
        `https://example.test/x1/bai-viet/${n}.webp`,
        authorId,
        'BaiViet',
        'DaGan',
        IMAGE_TIME,
        IMAGE_TIME,
        IMAGE_TIME,
      ],
    );
  });

  await run(
    `${PERF_ARTICLES} bài viết (~${CONTENT_BYTES} byte mỗi nội dung)`,
    async () => {
      await insertRows(
        db,
        'bai_viet',
        [
          'bai_viet_id',
          'tac_gia_id',
          'tieu_de',
          'mo_ta_ngan',
          'noi_dung',
          'trang_thai',
          'thoi_diem_xuat_ban',
          'thoi_diem_tao',
          'cap_nhat_lan_cuoi',
          'anh_tai_len_id',
        ],
        PERF_ARTICLES,
        ARTICLE_BATCH,
        (i) => {
          const status = statusOf(i);
          const image = imageOrdinalOf(i);
          // Thời điểm xuất bản rải KHÁC thứ tự mã bài (nhân với số nguyên tố): danh sách phải sắp thật, không tình cờ đã đúng thứ tự
          const published =
            status === 'BanNhap'
              ? null
              : stamp(BASE_PUBLISHED + ((i * 7_919) % 5_000) * 190 * MS_MINUTE);
          return [
            i + 1,
            authorId,
            buildTitle(i),
            buildSummary(i),
            buildContent(i),
            status,
            published,
            stamp(BASE_CREATED + i * 100 * MS_MINUTE),
            // `cap_nhat_lan_cuoi` rải theo thứ tự khác nữa, để M5 (sắp theo cột này) cũng phải sắp thật
            stamp(
              BASE_UPDATED + ((i * 104_729) % PERF_ARTICLES) * 140 * MS_MINUTE,
            ),
            image === null ? null : imageUuid(image),
          ];
        },
      );
    },
  );

  await run(`${PERF_TARGET.hashtags} thẻ`, async () => {
    await insertRows(
      db,
      'hashtag',
      ['hashtag_id', 'ten', 'trang_thai_hoat_dong'],
      PERF_TARGET.hashtags,
      BATCH,
      (i) => [i + 1, tagName(i + 1), i + 1 < FIRST_INACTIVE_TAG_ID ? 1 : 0],
    );
  });

  await run(`${PERF_JUNCTION_ROWS} dòng nối bài và thẻ`, async () => {
    await insertRows(
      db,
      'bai_viet_hashtag',
      ['bai_viet_id', 'hashtag_id'],
      PERF_JUNCTION_ROWS,
      BATCH,
      (row) => [
        Math.floor(row / PERF_TARGET.tagsPerArticle) + 1,
        tagIdsOf(Math.floor(row / PERF_TARGET.tagsPerArticle))[
          row % PERF_TARGET.tagsPerArticle
        ] as number,
      ],
    );
  });

  await run(`${PERF_TARGET.ratings} phiếu đánh giá`, async () => {
    const rows: unknown[][] = [];
    const kind = (k: number, j: number) =>
      (k + j) % 3 === 0 ? 'KhongThich' : 'Thich';
    // Bài nóng: mỗi Bệnh nhân một phiếu
    for (let k = 0; k < PERF_TARGET.patients; k += 1)
      rows.push([firstPatientId + k, HOT_ARTICLE_ID, kind(k, 0)]);
    // Mỗi Bệnh nhân thêm 9 phiếu: 8 bài đã xuất bản khác nhau (không phải bài nóng) và 1 bài lưu trữ (phiếu giữ khi ẩn bài)
    for (let k = 0; k < PERF_TARGET.patients; k += 1) {
      const used = new Set<number>([HOT_ORDINAL]);
      for (let j = 0; j < 8; j += 1) {
        let ordinal = (k * 37 + j * 541) % PERF_TARGET.published;
        while (used.has(ordinal))
          ordinal = (ordinal + 1) % PERF_TARGET.published;
        used.add(ordinal);
        rows.push([firstPatientId + k, publishedId(ordinal), kind(k, j + 1)]);
      }
      rows.push([
        firstPatientId + k,
        archivedId((k * 13 + 5) % PERF_TARGET.archived),
        kind(k, 9),
      ]);
    }
    await insertRows(
      db,
      'benh_nhan_danh_gia_bai_viet',
      ['benh_nhan_id', 'bai_viet_id', 'loai'],
      rows.length,
      BATCH,
      (i) => rows[i] as unknown[],
    );
  });

  // Thống kê chỉ mục cho bộ tối ưu (PLAN 5.16: ANALYZE TABLE trước khi đo)
  await run('ANALYZE TABLE', async () => {
    await db.query(
      'ANALYZE TABLE bai_viet, hashtag, bai_viet_hashtag, benh_nhan_danh_gia_bai_viet, anh_tai_len, tai_khoan, benh_nhan',
    );
  });
  return stages;
}

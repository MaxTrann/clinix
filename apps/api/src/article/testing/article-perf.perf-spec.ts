import 'reflect-metadata';
import { mkdirSync, writeFileSync } from 'node:fs';
import { cpus, freemem, platform, release, tmpdir, totalmem } from 'node:os';
import { join } from 'node:path';
import { performance } from 'node:perf_hooks';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import type { AddressInfo } from 'node:net';
import { EntityManager, type DataSource } from 'typeorm';
import { AppModule } from '../../app.module.js';
import { configureApp } from '../../app.setup.js';
import { SessionService } from '../../auth/session/session.service.js';
import {
  createMigratedTestDatabase,
  createTestDataSource,
  readTestDbSettings,
} from '../../database/testing/test-database.js';
import {
  countPerfTables,
  HOT_ARTICLE_ID,
  isPerfDatasetLoaded,
  loadPerfDataset,
  PERF_ARTICLES,
  PERF_DB_NAME,
  PERF_JUNCTION_ROWS,
  PERF_TARGET,
  POPULAR_TAG,
  TITLE_KEYWORD,
  type LoadStage,
} from './article-perf-dataset.js';
import {
  measure,
  MEASURED_RUNS,
  summarize,
  WARMUP_RUNS,
  type TimingSummary,
} from './article-perf-stats.js';

// article X1 — ĐO THẬT M1 đến M7 (PLAN article 5.16) trên 6.500 bài, 19.500 dòng nối thẻ, 20.000 phiếu. Đo ở tầng HTTP TRONG TIẾN TRÌNH (Đại chọn 29/11/2026): dựng `AppModule` thật qua
// `configureApp` (cùng DTO, pipe, middleware `no-cache` và bộ lọc lỗi như `main.ts`), `app.listen(0)` rồi `fetch` qua loopback. Đường dẫn KHÔNG có `/api` (tiền tố đó chỉ là của proxy Vite hay nginx).
// KHÔNG thuộc `test`, `test:int` hay CI: chạy bằng `npm run perf:article` (cấu hình `vitest.config.article-perf.ts`). DB tạm `clinix_article_x1_test` được GIỮ giữa các lần chạy;
// `ARTICLE_PERF_RELOAD=1` thì dựng lại từ đầu. Chạy riêng từng nhóm bằng `-t`: "nạp:" (dựng và nạp), "M1:" … "M6:", "EXPLAIN", "M7:".
// Tiêu chí (cột `limit`) chép NGUYÊN từ `docs/features/article/TRACKING.md` mục 6, đặt TRƯỚC khi đo, KHÔNG sửa sau khi thấy số. Vượt tiêu chí ⇒ `expect.soft` báo đỏ nhưng vẫn đo hết, để bảng số đầy đủ;
// số chính thức là lần chạy ĐẦU của mỗi phép đo ở trạng thái máy rảnh. Báo cáo ghi ra thư mục `ARTICLE_PERF_OUT` (mặc định thư mục tạm của hệ điều hành), không ghi vào repo.

const LIMIT = {
  m1: 100,
  m2: 100,
  m3: 150,
  m4: 60,
  m5: 150,
  m6: 150,
  m7: 1_000,
};
const PARALLEL_CALLS = 20;
// Mỗi vòng M7: 8 lời gọi kiểu M1, 6 kiểu M2, 6 kiểu M3 (Đại duyệt 29/11/2026)
const M7_MIX = { m1: 8, m2: 6, m3: 6 };
const M7_ROUNDS = { warmup: WARMUP_RUNS, measured: MEASURED_RUNS };

const PATH = {
  m1: '/public/articles?page=1&pageSize=9',
  m2: `/public/articles?page=1&pageSize=9&the=${encodeURIComponent(POPULAR_TAG)}`,
  m3: `/public/articles?page=1&pageSize=9&q=${encodeURIComponent(TITLE_KEYWORD)}`,
  m5: '/admin/articles?page=1&pageSize=20',
  m6: '/public/article-tags',
  detail: (id: string) => `/public/articles/${id}`,
};

interface ResultRow {
  ma: string;
  doiTuong: string;
  path: string;
  summary: TimingSummary;
  limit: number;
  loi?: number;
  ghiChu?: string;
}

interface PlanRow {
  route: string;
  sql: string;
  ms: number | null;
  plan: string;
}

interface Facts {
  keywordMatches: number;
  popularPublished: number;
  popularOthers: number;
  typicalId: string;
  typicalRatings: number;
  hotId: string;
  hotRatings: number;
}

interface ListBody {
  items: { baiVietId: string }[];
  total: number;
}

interface DetailBody {
  noiDung: string;
  anhDaiDien: string | null;
  luotThich: number;
  luotKhongThich: number;
}

interface AdminListBody extends ListBody {
  demTheoTrangThai: Record<string, number>;
}

interface TagsBody {
  items: { ten: string; soBai: number }[];
}

/** Dừng cả file nếu môi trường sai (trước khi chạm DB): NODE_ENV, DB đo, Cloudinary rỗng (nên tác vụ dọn ảnh là no-op). */
function assertPerfEnvironment(): void {
  const problems: string[] = [];
  if (process.env.NODE_ENV !== 'test') problems.push('NODE_ENV phải là "test"');
  if (process.env.TEST_DB_NAME !== PERF_DB_NAME)
    problems.push(`TEST_DB_NAME phải là ${PERF_DB_NAME}`);
  if (process.env.MYSQL_DATABASE !== PERF_DB_NAME)
    problems.push(`MYSQL_DATABASE (DB của AppModule) phải là ${PERF_DB_NAME}`);
  if (process.env.CLOUDINARY_CLOUD_NAME !== '')
    problems.push('CLOUDINARY_CLOUD_NAME phải rỗng (không gọi Cloudinary)');
  if (process.env.TZ !== 'Asia/Ho_Chi_Minh')
    problems.push('TZ phải là Asia/Ho_Chi_Minh');
  if (problems.length > 0)
    throw new Error(`Môi trường đo không đúng, DỪNG: ${problems.join('; ')}`);
}

const rangeLabel = (limit: number) => `p95 ≤ ${limit} ms`;

describe('article X1 — đo thật M1 đến M7', () => {
  const settings = readTestDbSettings(process.env, PERF_DB_NAME);
  const results: ResultRow[] = [];
  const plans: PlanRow[] = [];
  const environment: string[] = [];
  let loadStages: LoadStage[] = [];
  let db: DataSource | undefined;
  let loaded = false;
  let app: NestExpressApplication | undefined;
  let baseUrl = '';
  let factsMemo: Facts | undefined;
  let tokenMemo: string | undefined;

  beforeAll(async () => {
    assertPerfEnvironment();
    environment.push(
      `Bắt đầu: RAM trống ${(freemem() / 1024 ** 3).toFixed(2)} GB`,
    );
    try {
      db = await createTestDataSource(settings);
      loaded = await isPerfDatasetLoaded(db);
    } catch {
      db = undefined; // DB đo chưa có: chỉ ca "nạp:" mới tạo
    }
  }, 600_000);

  afterAll(async () => {
    if (results.length + plans.length + loadStages.length > 0) {
      await describeMachine();
      writeReport();
    }
    await app?.close();
    await db?.destroy();
  }, 120_000);

  /** Dữ liệu đã nạp đủ cỡ chưa ⇒ dựng `AppModule` một lần (sau đó mọi ca dùng chung). */
  async function ensureServer(): Promise<void> {
    if (!db || !loaded)
      throw new Error('Chưa nạp dữ liệu đo: chạy ca "nạp:" (-t "nạp:") trước');
    if (app) return;
    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    const created = module.createNestApplication<NestExpressApplication>();
    configureApp(created);
    await created.init();
    await created.listen(0, '127.0.0.1');
    const address = created.getHttpServer().address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${address.port}`;
    app = created;
  }

  async function call(path: string, token?: string) {
    const started = performance.now();
    const response = await fetch(`${baseUrl}${path}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    const body = await response.text();
    return {
      status: response.status,
      ms: performance.now() - started,
      body,
      headers: response.headers,
    };
  }

  const connection = (): DataSource => {
    if (!db) throw new Error('Chưa có kết nối DB đo');
    return db;
  };

  async function adminToken(): Promise<string> {
    if (tokenMemo) return tokenMemo;
    const [author]: { id: string }[] = await connection().query(
      'SELECT CAST(MIN(tai_khoan_id) AS CHAR) AS id FROM quan_tri_vien',
    );
    const session = await (app as NestExpressApplication)
      .get(SessionService)
      .create(String(author?.id));
    tokenMemo = session.accessToken;
    return tokenMemo;
  }

  /** Những con số của bộ dữ liệu mà các phép đo dựa vào (đo từ DB, không tin chỉ số tính sẵn). */
  async function facts(): Promise<Facts> {
    if (factsMemo) return factsMemo;
    const conn = connection();
    const [keyword]: { n: string }[] = await conn.query(
      "SELECT COUNT(*) AS n FROM bai_viet WHERE trang_thai = 'DaXuatBan' AND tieu_de LIKE ? ESCAPE '!'",
      [`%${TITLE_KEYWORD}%`],
    );
    const popular: { dang: string; n: string }[] = await conn.query(
      `SELECT b.trang_thai = 'DaXuatBan' AS dang, COUNT(*) AS n FROM bai_viet_hashtag bh JOIN hashtag h ON h.hashtag_id = bh.hashtag_id
         JOIN bai_viet b ON b.bai_viet_id = bh.bai_viet_id WHERE h.ten = ? GROUP BY dang`,
      [POPULAR_TAG],
    );
    const [typical]: { id: string; n: string }[] = await conn.query(
      `SELECT CAST(b.bai_viet_id AS CHAR) AS id, COUNT(*) AS n FROM bai_viet b JOIN benh_nhan_danh_gia_bai_viet d ON d.bai_viet_id = b.bai_viet_id
        WHERE b.trang_thai = 'DaXuatBan' AND b.anh_tai_len_id IS NOT NULL GROUP BY b.bai_viet_id HAVING COUNT(*) BETWEEN 3 AND 4
        ORDER BY b.bai_viet_id LIMIT 1 OFFSET 400`,
    );
    const [hot]: { id: string; n: string }[] = await conn.query(
      `SELECT CAST(bai_viet_id AS CHAR) AS id, COUNT(*) AS n FROM benh_nhan_danh_gia_bai_viet GROUP BY bai_viet_id ORDER BY n DESC LIMIT 1`,
    );
    if (!typical || !hot)
      throw new Error(
        'Không tìm được bài thường (3 đến 4 phiếu, có ảnh) hay bài nóng: dữ liệu đo không đúng thiết kế',
      );
    factsMemo = {
      keywordMatches: Number(keyword?.n),
      popularPublished: Number(
        popular.find((row) => Number(row.dang) === 1)?.n,
      ),
      popularOthers: Number(popular.find((row) => Number(row.dang) === 0)?.n),
      typicalId: String(typical?.id),
      typicalRatings: Number(typical?.n),
      hotId: String(hot?.id),
      hotRatings: Number(hot?.n),
    };
    return factsMemo;
  }

  /** Gọi một lần, kiểm thân (không tính giờ) rồi đo 5 làm nóng + 30 lần. Mã khác 200 là lỗi, làm ca đỏ. */
  async function measureRoute<T>(
    path: string,
    verify: (body: T) => void,
    token?: string,
  ): Promise<TimingSummary> {
    await ensureServer();
    const first = await call(path, token);
    expect(first.status, `${path}: mã trả về`).toBe(200);
    verify(JSON.parse(first.body) as T);
    return measure(async () => {
      const reply = await call(path, token);
      if (reply.status !== 200)
        throw new Error(`HTTP ${reply.status} ở ${path}`);
    });
  }

  function record(row: ResultRow): void {
    results.push(row);
    expect
      .soft(row.summary.p95, `${row.ma} ${row.doiTuong}`)
      .toBeLessThanOrEqual(row.limit);
  }

  it('nạp: dựng DB đo và nạp dữ liệu (bỏ qua nếu đã đủ cỡ; ARTICLE_PERF_RELOAD=1 để dựng lại)', async () => {
    const reload = process.env.ARTICLE_PERF_RELOAD === '1';
    if (db && loaded && !reload) {
      environment.push('Dùng lại DB đo đã nạp (không nạp lại)');
    } else {
      await db?.destroy();
      db = await createMigratedTestDatabase(settings);
      loadStages = await loadPerfDataset(db);
      loaded = await isPerfDatasetLoaded(db);
      factsMemo = undefined;
    }
    expect(loaded).toBe(true);
    const counts = await countPerfTables(connection());
    environment.push(`Số dòng: ${JSON.stringify(counts)}`);
    expect(counts).toMatchObject({
      baiViet: PERF_ARTICLES,
      hashtag: PERF_TARGET.hashtags,
      baiVietHashtag: PERF_JUNCTION_ROWS,
      danhGia: PERF_TARGET.ratings,
      anhTaiLen: PERF_TARGET.imagedPublished,
      benhNhan: PERF_TARGET.patients,
    });
  }, 1_800_000);

  it('ENV: môi trường đúng (NODE_ENV, DB đo, Cloudinary rỗng), đúng cỡ dữ liệu, và HTTP trong tiến trình chạy qua configureApp (200, Cache-Control no-cache)', async () => {
    assertPerfEnvironment();
    await ensureServer();
    const known = await facts();
    const states: { trangThai: string; n: string }[] = await connection().query(
      'SELECT trang_thai AS trangThai, COUNT(*) AS n FROM bai_viet GROUP BY trang_thai',
    );
    const byState = Object.fromEntries(
      states.map((row) => [row.trangThai, Number(row.n)]),
    );
    expect(byState).toEqual({
      DaXuatBan: PERF_TARGET.published,
      BanNhap: PERF_TARGET.drafts,
      LuuTruAn: PERF_TARGET.archived,
    });
    expect(known.popularPublished).toBe(PERF_TARGET.popularPublished);
    expect(known.popularOthers).toBe(PERF_TARGET.popularOthers);
    expect(known.hotId).toBe(String(HOT_ARTICLE_ID));
    expect(known.hotRatings).toBe(PERF_TARGET.hotRatings);
    expect(known.keywordMatches).toBeGreaterThanOrEqual(100);
    expect(known.keywordMatches).toBeLessThanOrEqual(400);
    environment.push(
      `Từ khoá M3 "${TITLE_KEYWORD}" khớp ${known.keywordMatches} tiêu đề đã xuất bản; thẻ phổ biến "${POPULAR_TAG}": ${known.popularPublished} bài đã xuất bản và ${known.popularOthers} bài khác; bài thường (M4a) mã ${known.typicalId} có ${known.typicalRatings} phiếu; bài nóng (M4b) mã ${known.hotId} có ${known.hotRatings} phiếu`,
    );
    const reply = await call(PATH.m1);
    expect(reply.status).toBe(200);
    expect(reply.headers.get('cache-control')).toBe('no-cache');
    // `configureApp` (ValidationPipe) chạy thật: tham số lạ bị từ chối 400 chứ không bị bỏ qua
    const rejected = await call('/public/articles?khongCoTrongDto=1');
    expect(rejected.status).toBe(400);
  }, 300_000);

  it(`M1: GET ${PATH.m1}: ${rangeLabel(LIMIT.m1)}`, async () => {
    const summary = await measureRoute<ListBody>(PATH.m1, (body) => {
      expect(body.total).toBe(PERF_TARGET.published);
      expect(body.items).toHaveLength(9);
    });
    record({
      ma: 'M1',
      doiTuong: 'Danh sách công khai, trang 1, không lọc',
      path: PATH.m1,
      summary,
      limit: LIMIT.m1,
    });
  }, 1_800_000);

  it(`M2: danh sách công khai lọc thẻ phổ biến: ${rangeLabel(LIMIT.m2)}`, async () => {
    const summary = await measureRoute<ListBody>(PATH.m2, (body) => {
      expect(body.total).toBe(PERF_TARGET.popularPublished);
    });
    record({
      ma: 'M2',
      doiTuong: `Danh sách công khai, thẻ "${POPULAR_TAG}" (${PERF_TARGET.popularPublished} bài)`,
      path: PATH.m2,
      summary,
      limit: LIMIT.m2,
    });
  }, 1_800_000);

  it(`M3: danh sách công khai tìm một từ trong tiêu đề: ${rangeLabel(LIMIT.m3)}`, async () => {
    await ensureServer();
    const known = await facts();
    const summary = await measureRoute<ListBody>(PATH.m3, (body) => {
      expect(body.total).toBe(known.keywordMatches);
    });
    record({
      ma: 'M3',
      doiTuong: `Danh sách công khai, q="${TITLE_KEYWORD}" (${known.keywordMatches} bài khớp)`,
      path: PATH.m3,
      summary,
      limit: LIMIT.m3,
    });
  }, 1_800_000);

  for (const [ma, label, pick] of [
    [
      'M4a',
      'bài thường (có ảnh, vài phiếu)',
      (known: Facts) => ({
        id: known.typicalId,
        ratings: known.typicalRatings,
      }),
    ],
    [
      'M4b',
      'bài nóng (có ảnh, 2.000 phiếu)',
      (known: Facts) => ({ id: known.hotId, ratings: known.hotRatings }),
    ],
  ] as const)
    it(`${ma}: chi tiết công khai ${label}: ${rangeLabel(LIMIT.m4)}`, async () => {
      await ensureServer();
      const target = pick(await facts());
      const path = PATH.detail(target.id);
      const summary = await measureRoute<DetailBody>(path, (body) => {
        expect(body.luotThich + body.luotKhongThich).toBe(target.ratings);
        expect(body.anhDaiDien?.startsWith('https://')).toBe(true);
        expect(body.noiDung.length).toBeGreaterThan(1_000);
      });
      record({
        ma,
        doiTuong: `Chi tiết công khai, ${label}`,
        path,
        summary,
        limit: LIMIT.m4,
        ghiChu: `${target.ratings} phiếu`,
      });
    }, 1_800_000);

  it(`M5: GET ${PATH.m5} kèm demTheoTrangThai: ${rangeLabel(LIMIT.m5)}`, async () => {
    await ensureServer();
    const token = await adminToken();
    const summary = await measureRoute<AdminListBody>(
      PATH.m5,
      (body) => {
        expect(body.total).toBe(PERF_ARTICLES);
        expect(body.items).toHaveLength(20);
        expect(body.demTheoTrangThai).toEqual({
          BanNhap: PERF_TARGET.drafts,
          DaXuatBan: PERF_TARGET.published,
          LuuTruAn: PERF_TARGET.archived,
        });
      },
      token,
    );
    record({
      ma: 'M5',
      doiTuong: 'Danh sách quản trị kèm số bài theo trạng thái',
      path: PATH.m5,
      summary,
      limit: LIMIT.m5,
    });
  }, 1_800_000);

  it(`M6: GET ${PATH.m6}: ${rangeLabel(LIMIT.m6)}`, async () => {
    const summary = await measureRoute<TagsBody>(PATH.m6, (body) => {
      expect(body.items).toHaveLength(20);
      expect(body.items[0]).toEqual({
        ten: POPULAR_TAG,
        soBai: PERF_TARGET.popularPublished,
      });
    });
    record({
      ma: 'M6',
      doiTuong: 'Thẻ phổ biến công khai (20 thẻ)',
      path: PATH.m6,
      summary,
      limit: LIMIT.m6,
    });
  }, 1_800_000);

  it('EXPLAIN: EXPLAIN ANALYZE từng câu SELECT của mỗi route (để ghi kế hoạch thực thi và tìm câu chậm nhất)', async () => {
    await ensureServer();
    const known = await facts();
    const token = await adminToken();
    const routes: [string, string, string | undefined][] = [
      ['M1', PATH.m1, undefined],
      ['M2', PATH.m2, undefined],
      ['M3', PATH.m3, undefined],
      ['M4a', PATH.detail(known.typicalId), undefined],
      ['M4b', PATH.detail(known.hotId), undefined],
      ['M5', PATH.m5, token],
      ['M6', PATH.m6, undefined],
    ];
    for (const [ma, path, bearer] of routes) {
      const statements = await captureStatements(path, bearer);
      expect(
        statements.length,
        `${ma}: không bắt được câu SQL nào`,
      ).toBeGreaterThan(0);
      for (const statement of statements) {
        if (!/^\s*SELECT/i.test(statement.sql)) continue;
        const rows: Record<string, string>[] = await connection().query(
          `EXPLAIN ANALYZE ${statement.sql}`,
          statement.params,
        );
        const plan = Object.values(rows[0] ?? {}).join('\n');
        const total = /actual time=[\d.]+\.\.([\d.]+)/.exec(
          plan.split('\n')[0] ?? '',
        )?.[1];
        plans.push({
          route: ma,
          sql: statement.sql.replace(/\s+/g, ' ').trim(),
          ms: total === undefined ? null : Number(total),
          plan,
        });
      }
    }
    expect(plans.length).toBeGreaterThan(0);
  }, 600_000);

  it(`M7: ${PARALLEL_CALLS} lời gọi danh sách song song (${M7_MIX.m1} kiểu M1, ${M7_MIX.m2} kiểu M2, ${M7_MIX.m3} kiểu M3), pool mặc định 10 kết nối: 0 lỗi, ${rangeLabel(LIMIT.m7)}`, async () => {
    await ensureServer();
    const mix = [
      ...Array<string>(M7_MIX.m1).fill(PATH.m1),
      ...Array<string>(M7_MIX.m2).fill(PATH.m2),
      ...Array<string>(M7_MIX.m3).fill(PATH.m3),
    ];
    expect(mix).toHaveLength(PARALLEL_CALLS);
    const statuses = new Map<string, number>();
    const issue = async (path: string): Promise<number | null> => {
      try {
        const reply = await call(path);
        statuses.set(
          String(reply.status),
          (statuses.get(String(reply.status)) ?? 0) + 1,
        );
        return reply.status === 200 ? reply.ms : null;
      } catch {
        statuses.set('lỗi mạng', (statuses.get('lỗi mạng') ?? 0) + 1);
        return null;
      }
    };
    const round = () => Promise.all(mix.map((path) => issue(path)));
    for (let i = 0; i < M7_ROUNDS.warmup; i += 1) await round();
    statuses.clear();
    const samples: number[] = [];
    const rounds: number[] = [];
    let errors = 0;
    for (let i = 0; i < M7_ROUNDS.measured; i += 1) {
      const started = performance.now();
      for (const ms of await round())
        if (ms === null) errors += 1;
        else samples.push(ms);
      rounds.push(performance.now() - started);
    }
    const summary = summarize(samples);
    const wall = summarize(rounds);
    results.push({
      ma: 'M7',
      doiTuong: `${PARALLEL_CALLS} lời gọi song song × ${M7_ROUNDS.measured} vòng (${samples.length + errors} lời gọi đo)`,
      path: `${M7_MIX.m1}×M1 + ${M7_MIX.m2}×M2 + ${M7_MIX.m3}×M3`,
      summary,
      limit: LIMIT.m7,
      loi: errors,
      ghiChu: `mã trả về: ${JSON.stringify(Object.fromEntries(statuses))}; thời gian cả vòng p50 ${wall.p50.toFixed(1)} ms, p95 ${wall.p95.toFixed(1)} ms`,
    });
    expect
      .soft(errors, 'M7 số lời gọi lỗi (kể cả 429; không thử lại cho đẹp)')
      .toBe(0);
    expect.soft(summary.p95, 'M7 p95').toBeLessThanOrEqual(LIMIT.m7);
  }, 1_800_000);

  /** Ghi lại các câu SQL mà MỘT lời gọi route chạy qua `EntityManager.query` (nếp `captureSql` của article-fixtures, thêm tham số). */
  async function captureStatements(path: string, token?: string) {
    const log: { sql: string; params: unknown[] }[] = [];
    // Giữ bản gốc để gọi lại bên trong bản giả (luôn gọi bằng `.call(this, …)`), nên việc tham chiếu hàm chưa gắn `this` là chủ ý
    // oxlint-disable-next-line typescript/unbound-method
    const real = EntityManager.prototype.query;
    const spy = vi
      .spyOn(EntityManager.prototype, 'query')
      .mockImplementation(async function (
        this: EntityManager,
        sql: string,
        parameters?: unknown[],
      ) {
        log.push({ sql, params: parameters ?? [] });
        return real.call(this, sql, parameters);
      } as never);
    try {
      expect((await call(path, token)).status).toBe(200);
    } finally {
      spy.mockRestore();
    }
    return log;
  }

  /** Cấu hình máy và MySQL, kích thước bảng: ghi vào báo cáo (không có mật khẩu hay khoá). */
  async function describeMachine(): Promise<void> {
    environment.push(
      `Máy: ${cpus()[0]?.model ?? '?'} × ${cpus().length} luồng, RAM ${(totalmem() / 1024 ** 3).toFixed(1)} GB (trống lúc kết thúc ${(freemem() / 1024 ** 3).toFixed(2)} GB), ${platform()} ${release()}, Node ${process.version}`,
    );
    if (!db) return;
    try {
      const [server]: {
        v: string;
        pool: string;
        packet: string;
        binlog: number | string;
      }[] = await db.query(
        'SELECT VERSION() AS v, CAST(@@innodb_buffer_pool_size AS CHAR) AS pool, CAST(@@max_allowed_packet AS CHAR) AS packet, @@log_bin AS binlog',
      );
      environment.push(
        `MySQL ${server?.v}, innodb_buffer_pool_size ${(Number(server?.pool) / 1024 / 1024).toFixed(0)} MB, max_allowed_packet ${(Number(server?.packet) / 1024 / 1024).toFixed(0)} MB, log_bin ${Number(server?.binlog) === 1 ? 'bật' : 'tắt'}`,
      );
      const sizes: {
        ten: string;
        dong: string;
        du_lieu: string;
        chi_muc: string;
      }[] = await db.query(
        `SELECT table_name AS ten, CAST(table_rows AS CHAR) AS dong, CAST(data_length AS CHAR) AS du_lieu, CAST(index_length AS CHAR) AS chi_muc
           FROM information_schema.tables WHERE table_schema = DATABASE()
            AND table_name IN ('bai_viet', 'hashtag', 'bai_viet_hashtag', 'benh_nhan_danh_gia_bai_viet', 'anh_tai_len', 'tai_khoan', 'benh_nhan') ORDER BY table_name`,
      );
      for (const row of sizes)
        environment.push(
          `Bảng ${row.ten}: ~${row.dong} dòng (ước của MySQL), dữ liệu ${(Number(row.du_lieu) / 1024 / 1024).toFixed(1)} MB, chỉ mục ${(Number(row.chi_muc) / 1024 / 1024).toFixed(1)} MB`,
        );
    } catch (error) {
      environment.push(`Không đọc được cấu hình MySQL: ${String(error)}`);
    }
  }

  function writeReport(): void {
    const dir =
      process.env.ARTICLE_PERF_OUT ?? join(tmpdir(), 'clinix-article-perf');
    mkdirSync(dir, { recursive: true });
    const label = `${new Date().toISOString().replace(/[:.]/g, '-')}-${process.env.ARTICLE_PERF_LABEL ?? 'chay'}`;
    const slowest = new Map<string, PlanRow>();
    for (const plan of plans) {
      const current = slowest.get(plan.route);
      if ((plan.ms ?? -1) > (current?.ms ?? -1) || !current)
        slowest.set(plan.route, plan);
    }
    const f = (value: number) => value.toFixed(1);
    const lines = [
      '# article X1 — kết quả đo',
      '',
      ...environment.map((line) => `- ${line}`),
      ...loadStages.map(
        (stage) =>
          `- Nạp "${stage.stage}": ${(stage.ms / 1000).toFixed(1)} giây (RAM trống trước giai đoạn ${stage.freeGbBefore.toFixed(2)} GB)`,
      ),
      '',
      '| Mã | Đối tượng | n | p50 (ms) | p95 (ms) | p99 (ms) | max (ms) | Tiêu chí p95 | Đạt | Ghi chú |',
      '|---|---|---|---|---|---|---|---|---|---|',
      ...results.map(
        (r) =>
          `| ${r.ma} | ${r.doiTuong} | ${r.summary.n} | ${f(r.summary.p50)} | ${f(r.summary.p95)} | ${f(r.summary.p99)} | ${f(r.summary.max)} | ≤ ${r.limit}${r.loi === undefined ? '' : `, lỗi ${r.loi}`} | ${r.summary.p95 <= r.limit && !r.loi ? 'Đạt' : '**KHÔNG**'} | ${r.ghiChu ?? ''} |`,
      ),
      '',
      'Ghi chú thống kê: p99 với n = 30 BẰNG max (hạng ⌈0,99·30⌉ = 30); chỉ M7 (n = 600) có p99 riêng.',
      '',
      '## EXPLAIN ANALYZE',
      '',
      ...[...slowest.values()].flatMap((plan) => [
        `### ${plan.route}: câu chậm nhất (${plan.ms ?? '?'} ms ở EXPLAIN ANALYZE)`,
        '',
        `\`${plan.sql}\``,
        '',
        '```',
        plan.plan,
        '```',
        '',
      ]),
      '## Mọi câu đã bắt',
      '',
      ...plans.map(
        (plan) =>
          `- ${plan.route}: ${plan.ms ?? '?'} ms: \`${plan.sql.slice(0, 160)}\``,
      ),
    ];
    writeFileSync(join(dir, `${label}.md`), `${lines.join('\n')}\n`, 'utf8');
    writeFileSync(
      join(dir, `${label}.json`),
      JSON.stringify({ environment, loadStages, results, plans }, null, 2),
      'utf8',
    );
    console.log(
      `Báo cáo đo: ${join(dir, `${label}.md`)}\n${lines.slice(0, results.length + environment.length + loadStages.length + 4).join('\n')}`,
    );
  }
});

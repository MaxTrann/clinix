import { defineConfig } from 'vitest/config';
import { applyTestEnv } from './vitest.test-env.js';

// article X1: phép đo thật M1 đến M7 (PLAN article 5.16). KHÔNG thuộc `test`, `test:int` hay CI; chạy tay bằng `npm run perf:article` (thêm `-- -t "nạp:"`, `-t "M1:"`… để chạy riêng từng nhóm).
// Không có globalSetup: KHÔNG đụng `clinix_test`. Spec tự tạo (hoặc dùng lại) DB tạm riêng `clinix_article_x1_test`.
// Ghim TRƯỚC `applyTestEnv`: `process.env` thắng file `.env` ở gốc repo, nên dù `.env` đặt TEST_DB_NAME khác (ví dụ `clinix_test`) thì phép đo vẫn chỉ chạm DB đo (ca ENV của spec khẳng định lại).
// Tên DB phải trùng `PERF_DB_NAME` của `src/article/testing/article-perf-dataset.ts` (không import ở đây để cấu hình không kéo cả TypeORM vào). `TZ` do `AppModule` (`validateEnv`) bắt buộc.
process.env.TEST_DB_NAME = 'clinix_article_x1_test';
process.env.TZ = 'Asia/Ho_Chi_Minh';
applyTestEnv();
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['src/article/testing/*.perf-spec.ts'],
    fileParallelism: false,
    testTimeout: 1_800_000,
    hookTimeout: 1_800_000,
  },
});

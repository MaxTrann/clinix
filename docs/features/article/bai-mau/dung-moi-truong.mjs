#!/usr/bin/env node
// Dựng THƯ MỤC cho môi trường kiểm tay RIÊNG của scope `article` (article X1): compose project riêng, DB TRẮNG, cổng riêng, không đụng `clinix-app-db-1` và DB `clinix` dùng chung.
// Script CHỈ ghi vào thư mục `--out` (phải nằm NGOÀI repo) và KHÔNG chạy docker: nó in ra danh sách lệnh để người (hay phiên kiểm) chạy theo bậc, vì mỗi bậc cần chờ.
//
//   node docs/features/article/bai-mau/dung-moi-truong.mjs --out D:\qa\clinixqa-article [--ref origin/main] [--db-port 3317 --api-port 3010 --web-port 5183]
//
// Nó làm: (1) `git archive` bản mã ở `--ref` (chỉ đọc git) vào `<out>\code`; (2) sinh `<out>\code\.env` từ `.env.example` với mật khẩu và khoá NGẪU NHIÊN (không in ra);
// (3) sinh `<out>\code\compose.qa.yml` (chỉ đổi cổng, cách chạy API và không đặt địa chỉ tuyệt đối: web gọi API qua proxy cùng origin, API không bật CORS);
// (4) ghi `<out>\.qa-credentials.json` (mật khẩu 5 tài khoản demo cho `dung-bai-mau.mjs` và phiên kiểm; ĐỪNG dán vào chat, PR hay log).
// Cloudinary và SMTP để TRỐNG. Muốn kiểm ảnh thật (ABK-07): Đại tự điền ba dòng CLOUDINARY_* vào `<out>\code\.env`, rồi `up -d --force-recreate api` (xem KIEM_TAY.md).

import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const { values } = parseArgs({
  options: {
    out: { type: 'string' },
    ref: { type: 'string', default: 'origin/main' },
    project: { type: 'string', default: 'clinixqa-article' },
    'db-port': { type: 'string', default: '3317' },
    'api-port': { type: 'string', default: '3010' },
    'web-port': { type: 'string', default: '5183' },
  },
});

function fail(message) {
  console.error(`LỖI: ${message}`);
  process.exit(1);
}

// docs/features/article/bai-mau ⇒ lên bốn cấp là gốc repo
const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');
if (!values.out) fail('thiếu --out <thư mục ngoài repo>');
const out = resolve(values.out);
const fromRepo = relative(repoRoot, out);
// Ngoài repo: đường đi từ gốc repo ra `out` bắt đầu bằng `..` (hay là đường tuyệt đối khi khác ổ đĩa)
const insideRepo = !fromRepo.startsWith('..') && !isAbsolute(fromRepo);
if (insideRepo) fail(`--out (${out}) nằm TRONG repo (${repoRoot}): chọn thư mục ngoài repo`);
if (existsSync(out) && readdirSync(out).length > 0) fail(`${out} đã có nội dung: chọn thư mục mới hay trống`);
for (const key of ['db-port', 'api-port', 'web-port'])
  if (!/^\d{4,5}$/.test(values[key])) fail(`--${key} phải là số cổng`);

const hex = (bytes) => randomBytes(bytes).toString('hex');
// Chính sách mật khẩu: 8 đến 64 ký tự ASCII in được, có chữ số và ký tự đặc biệt. Tránh `$` (nội suy của compose) và `#` (chú thích trong .env)
const seedPassword = `Qa!${hex(12)}_9`;
const secrets = {
  // DB riêng của compose project này (volume riêng), tên khác `clinix` để không nhầm với DB dùng chung
  MYSQL_DATABASE: 'clinixqa',
  MYSQL_ROOT_PASSWORD: hex(16),
  MYSQL_PASSWORD: hex(16),
  JWT_ACCESS_SECRET: hex(32),
  JWT_REFRESH_SECRET: hex(32),
  SEED_DEV_PASSWORD: seedPassword,
  WEB_ORIGIN: `http://localhost:${values['web-port']}`,
};

mkdirSync(join(out, 'code'), { recursive: true });
console.log(`1/4 git archive ${values.ref} (chỉ đọc) ...`);
execFileSync('git', ['-C', repoRoot, 'archive', '--format=tar', '-o', join(out, 'code.tar'), values.ref], { stdio: 'inherit' });
// Đường dẫn TƯƠNG ĐỐI với cwd: tar của Git (GNU) hiểu `C:/...` là tên máy từ xa
execFileSync('tar', ['-xf', 'code.tar', '-C', 'code'], { cwd: out, stdio: 'inherit' });

console.log('2/4 sinh .env từ .env.example (giá trị mới ngẫu nhiên, không in ra) ...');
const example = readFileSync(join(out, 'code', '.env.example'), 'utf8').split(/\r?\n/);
const used = new Set();
const envLines = example.map((line) => {
  const match = /^([A-Z0-9_]+)=/.exec(line);
  if (!match || !(match[1] in secrets)) return line;
  used.add(match[1]);
  return `${match[1]}=${secrets[match[1]]}`;
});
for (const key of Object.keys(secrets)) if (!used.has(key)) envLines.push(`${key}=${secrets[key]}`);
writeFileSync(join(out, 'code', '.env'), `${envLines.join('\n')}\n`, 'utf8');

console.log('3/4 sinh compose.qa.yml ...');
writeFileSync(
  join(out, 'code', 'compose.qa.yml'),
  [
    '# Chỉ đổi cổng và cách chạy API (build một lần rồi `node dist/main.js`, không `--watch`, để đỡ RAM). KHÔNG đặt địa chỉ tuyệt đối:',
    '# web gọi API qua proxy cùng origin (`VITE_API_URL=/api`, docker-compose.yml tự đặt đích proxy `http://api:3000`); API không bật CORS.',
    'services:',
    '  db:',
    '    ports: !override',
    `      - "${values['db-port']}:3306"`,
    '  api:',
    '    command: ["sh", "-c", "npx nest build && node dist/main.js"]',
    '    ports: !override',
    `      - "${values['api-port']}:3000"`,
    '  web:',
    '    ports: !override',
    `      - "${values['web-port']}:5173"`,
    '',
  ].join('\n'),
  'utf8',
);

console.log('4/4 ghi .qa-credentials.json ...');
const webUrl = `http://localhost:${values['web-port']}`;
writeFileSync(
  join(out, '.qa-credentials.json'),
  JSON.stringify(
    {
      note: 'Môi trường kiểm tay riêng của article X1. KHÔNG dán nội dung tệp này vào chat, PR hay log.',
      seedPassword,
      webUrl,
      apiUrl: `http://localhost:${values['api-port']}`,
      accounts: {
        adminSystem: 'admin.system@example.invalid',
        adminBranch: 'admin.branch@example.invalid',
        doctor: 'doctor@example.invalid',
        receptionist: 'receptionist@example.invalid',
        patient: 'patient@example.invalid',
      },
    },
    null,
    2,
  ),
  'utf8',
);

const compose = `docker compose -p ${values.project} -f docker-compose.yml -f compose.qa.yml`;
console.log(`
XONG. Thư mục: ${out}
Chạy THEO BẬC (cwd = ${join(out, 'code')}); mỗi bậc chờ xong rồi mới sang bậc sau (tiết kiệm RAM):
  1. ${compose} up -d db
     chờ: docker inspect -f "{{.State.Health.Status}}" ${values.project}-db-1   (healthy)
  2. ${compose} up -d api            (build lần đầu vài phút; chờ ${`http://localhost:${values['api-port']}/health`} trả 200)
  3. ${compose} exec api npm run seed:catalog
  4. ${compose} exec api npm run seed:dev-accounts
  5. ${compose} up -d web            (mở ${webUrl})
  6. node ${join(repoRoot, 'docs', 'features', 'article', 'bai-mau', 'dung-bai-mau.mjs')} --creds ${join(out, '.qa-credentials.json')}
Dọn khi xong (HỎI Đại trước): ${compose} down -v   rồi xoá thư mục ${out}
`);

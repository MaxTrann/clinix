#!/usr/bin/env node
// Dựng bộ bài mẫu cho kiểm tay và bảo vệ scope `article` (article X1; PLAN article R11) CHỈ BẰNG API quản trị và API đánh giá, như người dùng thật:
// KHÔNG chạy `seed:*`, KHÔNG ghi thẳng vào MySQL. Chỉ chạy trên DB TRẮNG của môi trường kiểm tay riêng (xem KIEM_TAY.md mục 1), KHÔNG chạy lên `clinix` dùng chung.
//
//   node docs/features/article/bai-mau/dung-bai-mau.mjs --creds <thư mục riêng>/.qa-credentials.json [--base http://localhost:3010] [--out <tệp kết quả>] [--voi-anh]
//
// `--base` là API gọi TRỰC TIẾP (cổng 3010 của compose riêng): đường dẫn KHÔNG có `/api` (tiền tố đó chỉ là của proxy Vite hay nginx). Gọi qua web thì `--base http://localhost:5183/api`.
// `--voi-anh` tải thêm sáu ảnh đại diện (ảnh nhân tạo 320×180 sinh bằng mã, không có ảnh thật) lên Cloudinary qua `POST /admin/uploads/article-image`: chỉ chạy khi `.env` của môi trường
// riêng đã có khoá Cloudinary dev (do Đại đặt, không qua chat); thiếu khoá thì API trả lỗi và script bỏ qua ảnh, vẫn dựng xong bài.
// Mật khẩu đọc từ tệp `--creds`, KHÔNG in ra màn hình; không in access token. Cần Node 20 trở lên (dùng `fetch` có sẵn, không thêm phụ thuộc).

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { parseArgs } from 'node:util';
import { deflateSync } from 'node:zlib';
import {
  ARCHIVED_ARTICLES,
  buildLongArticle,
  DESIGNATED_ARTICLES,
  DRAFT_ARTICLES,
  MALICIOUS_ARTICLE,
  NORMAL_ARTICLES,
  SAMPLE_RATINGS,
} from './bai-mau-du-lieu.mjs';

const { values } = parseArgs({
  options: {
    base: { type: 'string' },
    creds: { type: 'string' },
    out: { type: 'string' },
    'voi-anh': { type: 'boolean', default: false },
  },
});

function fail(message) {
  console.error(`LỖI: ${message}`);
  process.exit(1);
}

if (!values.creds) fail('thiếu --creds <tệp .qa-credentials.json>');
const creds = JSON.parse(readFileSync(values.creds, 'utf8'));
const base = String(values.base ?? creds.apiUrl ?? '').replace(/\/+$/, '');
if (!base) fail('thiếu --base (hoặc apiUrl trong tệp --creds)');
const webOrigin = String(creds.webUrl ?? '');
const outPath = values.out ?? join(dirname(values.creds), 'bai-mau-ket-qua.json');

/** Gọi API; lỗi chỉ mang mã và mã trạng thái (không bao giờ in thân phản hồi, có thể chứa dữ liệu nhạy cảm). */
async function api(method, path, { token, json, form } = {}) {
  const headers = { Accept: 'application/json' };
  // Các route có OriginGuard chỉ nhận Origin đúng bằng WEB_ORIGIN; gửi luôn cho chắc (trình duyệt thật luôn gửi)
  if (webOrigin) headers.Origin = webOrigin;
  if (token) headers.Authorization = `Bearer ${token}`;
  let body;
  if (json !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(json);
  } else if (form) body = form;
  const response = await fetch(`${base}${path}`, { method, headers, body });
  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!response.ok) {
    const error = new Error(`${method} ${path} → HTTP ${response.status}${data?.maLoi ? ` ${data.maLoi}` : ''}`);
    error.status = response.status;
    error.maLoi = data?.maLoi;
    throw error;
  }
  return data;
}

async function login(email) {
  const result = await api('POST', '/auth/login', { json: { email, matKhau: creds.seedPassword } });
  if (!result?.accessToken) fail(`đăng nhập ${email} không trả accessToken`);
  return result.accessToken;
}

// --- Ảnh nhân tạo (PNG hợp lệ sinh bằng mã, không cần thư viện) ---
const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buffer) {
  let c = 0xffffffff;
  for (const byte of buffer) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function pngChunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, checksum]);
}
function makePng(width, height, [red, green, blue]) {
  const row = width * 3 + 1;
  const raw = Buffer.alloc(row * height);
  for (let y = 0; y < height; y += 1)
    for (let x = 0; x < width; x += 1) {
      const at = y * row + 1 + x * 3;
      raw[at] = (red + x) & 255;
      raw[at + 1] = (green + y) & 255;
      raw[at + 2] = blue;
    }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8; // 8 bit
  header[9] = 2; // RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', header),
    pngChunk('IDAT', deflateSync(raw)),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

const created = [];

async function createArticle(admin, data, finalStatus = 'DaXuatBan', key = null) {
  const draft = finalStatus === 'BanNhap';
  const result = await api('POST', '/admin/articles', {
    token: admin,
    json: {
      tieuDe: data.tieuDe,
      moTaNgan: data.moTaNgan,
      noiDung: data.noiDung,
      hashtag: data.hashtag,
      trangThai: draft ? 'BanNhap' : 'DaXuatBan',
    },
  });
  const id = String(result?.baiVietId ?? '');
  if (!/^[1-9]\d*$/.test(id)) fail(`tạo bài "${data.tieuDe.slice(0, 40)}" không trả baiVietId`);
  // Tạo thẳng `LuuTruAn` bị từ chối (B1): xuất bản rồi chuyển sang Lưu trữ
  if (finalStatus === 'LuuTruAn')
    await api('PATCH', `/admin/articles/${id}`, { token: admin, json: { trangThai: 'LuuTruAn' } });
  created.push({ key, id, trangThai: finalStatus, tieuDe: data.tieuDe });
  return id;
}

async function main() {
  const admin = await login(creds.accounts.adminSystem);

  // Chỉ DB trắng: có bài viết rồi thì dừng (không đè, không dọn)
  const existing = await api('GET', '/admin/articles?page=1&pageSize=1', { token: admin });
  if (existing.total > 0)
    fail(`DB đã có ${existing.total} bài viết: script chỉ chạy trên DB TRẮNG của môi trường kiểm tay riêng`);

  const long = buildLongArticle();
  // Thứ tự tạo quyết định thứ tự hiện ở công khai (mới nhất trước, hoà thì mã lớn trước): bài độc hại nằm trong bốn bài mới nhất để hiện ở khối trang chủ
  for (const data of ARCHIVED_ARTICLES) await createArticle(admin, data, 'LuuTruAn', 'archived');
  for (const data of DRAFT_ARTICLES) await createArticle(admin, data, 'BanNhap', 'draft');
  await createArticle(admin, long, 'DaXuatBan', 'long');
  const designated = {};
  for (const data of DESIGNATED_ARTICLES) designated[data.key] = await createArticle(admin, data, 'DaXuatBan', data.key);
  const normalIds = [];
  const beforeMalicious = NORMAL_ARTICLES.length - 2;
  for (let i = 0; i < beforeMalicious; i += 1)
    normalIds.push(await createArticle(admin, NORMAL_ARTICLES[i], 'DaXuatBan', `normal-${i}`));
  await createArticle(admin, MALICIOUS_ARTICLE, 'DaXuatBan', 'malicious');
  for (let i = beforeMalicious; i < NORMAL_ARTICLES.length; i += 1)
    normalIds.push(await createArticle(admin, NORMAL_ARTICLES[i], 'DaXuatBan', `normal-${i}`));

  // Phiếu của Bệnh nhân mẫu (một tài khoản duy nhất: SMTP trống nên không đăng ký thêm được)
  const patient = await login(creds.accounts.patient);
  for (const [index, loai] of SAMPLE_RATINGS)
    await api('PUT', `/patient/articles/${normalIds[index]}/rating`, { token: patient, json: { loai } });

  // Ảnh (tuỳ chọn, cần khoá Cloudinary dev)
  let images = 0;
  if (values['voi-anh']) {
    try {
      for (let i = 0; i < 6; i += 1) {
        const form = new FormData();
        form.append('file', new Blob([makePng(320, 180, [40 + i * 30, 90, 160 - i * 20])], { type: 'image/png' }), `anh-mau-${i + 1}.png`);
        const uploaded = await api('POST', '/admin/uploads/article-image', { token: admin, form });
        await api('PATCH', `/admin/articles/${normalIds[i]}`, { token: admin, json: { imageUploadId: uploaded.uploadId } });
        images += 1;
      }
    } catch (error) {
      console.warn(`CẢNH BÁO: dừng ở ảnh thứ ${images + 1} (${error.message}); bài vẫn đủ, phần còn lại dùng khung dự phòng`);
    }
  }

  // Kiểm lại bằng chính API công khai (không tin kết quả tạo)
  const published = created.filter((item) => item.trangThai === 'DaXuatBan').length;
  const publicPage = await api('GET', '/public/articles?page=1&pageSize=30');
  if (publicPage.total !== published) fail(`công khai thấy ${publicPage.total} bài, mong đợi ${published}`);
  const tags = await api('GET', '/public/article-tags');
  const adminPage = await api('GET', '/admin/articles?page=1&pageSize=1', { token: admin });

  writeFileSync(
    outPath,
    JSON.stringify({ created, designated, images, adminCounts: adminPage.demTheoTrangThai, publicTotal: publicPage.total, tags: tags.items }, null, 2),
    'utf8',
  );
  console.log(`Đã dựng ${created.length} bài (${published} đã xuất bản), ${SAMPLE_RATINGS.length} phiếu, ${images} ảnh.`);
  console.log(`Số bài theo trạng thái (quản trị): ${JSON.stringify(adminPage.demTheoTrangThai)}; công khai thấy ${publicPage.total}; ${tags.items.length} thẻ phổ biến.`);
  console.log(`Bài ĐƯỢC PHÉP ghi khi kiểm tay: ABK-06 mã ${designated.abk06}, ABK-02 mã ${designated.abk02}.`);
  console.log(`Chi tiết (mã, trạng thái, tiêu đề): ${outPath}`);
}

main().catch((error) => fail(error.message));

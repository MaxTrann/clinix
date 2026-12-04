export interface UploadConfig {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
  /** Thư mục ảnh chuyên khoa (`CLOUDINARY_UPLOAD_PREFIX`). */
  prefix: string;
  /** Thư mục RIÊNG của ảnh đại diện bài viết (`CLOUDINARY_UPLOAD_PREFIX_ARTICLES`; article B4). */
  articlePrefix: string;
  /** Thư mục RIÊNG của ảnh đại diện người dùng (`CLOUDINARY_UPLOAD_PREFIX_AVATARS`). */
  avatarPrefix: string;
}

type Env = Record<string, unknown>;
const credentialNames = [
  'CLOUDINARY_CLOUD_NAME',
  'CLOUDINARY_API_KEY',
  'CLOUDINARY_API_SECRET',
] as const;

const PREFIX_PATTERN = /^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*$/;

// Đọc một thư mục ảnh: trống = mặc định theo môi trường; sai hình thức thì lỗi chỉ nêu TÊN biến (không in giá trị).
function readPrefix(env: Env, name: string, fallback: string): string {
  const value = env[name];
  const prefix = typeof value === 'string' && value !== '' ? value : fallback;
  if (!PREFIX_PATTERN.test(prefix) || prefix.length > 180) {
    throw new Error(`${name} không hợp lệ`);
  }
  return prefix;
}

// Không bao giờ đưa giá trị cấu hình vào lỗi; ConfigModule gọi cả khi chưa có consumer.
export function readUploadConfig(env: Env): UploadConfig | null {
  const values = credentialNames.map((key) =>
    typeof env[key] === 'string' ? (env[key] as string).trim() : '',
  );
  const missing = credentialNames.filter((_, index) => !values[index]);
  const required = env.NODE_ENV === 'production' || env.NODE_ENV === 'staging';
  if (
    missing.length &&
    (required || missing.length !== credentialNames.length)
  ) {
    throw new Error(`Thiếu cấu hình upload: ${missing.join(', ')}`);
  }
  const stage = typeof env.NODE_ENV === 'string' ? env.NODE_ENV : 'development';
  const prefix = readPrefix(
    env,
    'CLOUDINARY_UPLOAD_PREFIX',
    `clinix/${stage}/specialties`,
  );
  const articlePrefix = readPrefix(
    env,
    'CLOUDINARY_UPLOAD_PREFIX_ARTICLES',
    `clinix/${stage}/articles`,
  );
  const avatarPrefix = readPrefix(
    env,
    'CLOUDINARY_UPLOAD_PREFIX_AVATARS',
    `clinix/${stage}/avatars`,
  );
  if (missing.length) return null;
  if (
    !/^[a-zA-Z0-9_-]+$/.test(values[0] ?? '') ||
    values.some((value) =>
      Array.from(value).some((character) => character.charCodeAt(0) <= 32),
    )
  ) {
    throw new Error('Cấu hình CLOUDINARY_* không hợp lệ');
  }
  return {
    cloudName: values[0]!,
    apiKey: values[1]!,
    apiSecret: values[2]!,
    prefix,
    articlePrefix,
    avatarPrefix,
  };
}

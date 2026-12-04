import { fakeSecretValue } from '../../testing/sample-secrets.js';
import { readUploadConfig } from '../upload-config.js';

const valid = {
  CLOUDINARY_CLOUD_NAME: 'clinix-test',
  CLOUDINARY_API_KEY: 'test-key',
  CLOUDINARY_API_SECRET: fakeSecretValue('cloudinary'),
};

describe('SE-A7 — cấu hình Cloudinary', () => {
  it.each(['development', 'test'])(
    '%s cho phép không đặt credential',
    (NODE_ENV) => {
      expect(readUploadConfig({ NODE_ENV })).toBeNull();
      expect(
        readUploadConfig({ NODE_ENV, CLOUDINARY_API_SECRET: '' }),
      ).toBeNull();
    },
  );
  it.each(['production', 'staging'])(
    '%s yêu cầu đủ và thông báo không in giá trị',
    (NODE_ENV) => {
      expect(() =>
        readUploadConfig({
          NODE_ENV,
          CLOUDINARY_API_SECRET: valid.CLOUDINARY_API_SECRET,
        }),
      ).toThrow('CLOUDINARY_CLOUD_NAME');
      try {
        readUploadConfig({ NODE_ENV });
      } catch (error) {
        expect(String(error)).not.toContain(valid.CLOUDINARY_API_SECRET);
      }
      expect(readUploadConfig({ NODE_ENV, ...valid })?.prefix).toBe(
        `clinix/${NODE_ENV}/specialties`,
      );
    },
  );
  it('cấm cấu hình dở dang hoặc prefix traversal', () => {
    expect(() => readUploadConfig({ CLOUDINARY_CLOUD_NAME: 'test' })).toThrow(
      'CLOUDINARY_API_KEY',
    );
    expect(() =>
      readUploadConfig({ ...valid, CLOUDINARY_UPLOAD_PREFIX: '../anh' }),
    ).toThrow('CLOUDINARY_UPLOAD_PREFIX');
  });
});

// article B4 (ABI-02): thư mục RIÊNG của ảnh đại diện bài viết, độc lập với thư mục chuyên khoa
describe('ABI-02 — thư mục Cloudinary của ảnh đại diện bài viết', () => {
  it.each(['development', 'test', 'staging', 'production'])(
    '%s: mặc định clinix/<NODE_ENV>/articles, khác thư mục chuyên khoa',
    (NODE_ENV) => {
      const config = readUploadConfig({ NODE_ENV, ...valid });
      expect(config?.articlePrefix).toBe(`clinix/${NODE_ENV}/articles`);
      expect(config?.prefix).toBe(`clinix/${NODE_ENV}/specialties`);
      expect(config?.articlePrefix).not.toBe(config?.prefix);
    },
  );
  it('biến trống = mặc định; đặt riêng thì dùng đúng giá trị và KHÔNG đổi thư mục chuyên khoa (hai biến độc lập)', () => {
    expect(
      readUploadConfig({
        NODE_ENV: 'test',
        ...valid,
        CLOUDINARY_UPLOAD_PREFIX_ARTICLES: '',
      })?.articlePrefix,
    ).toBe('clinix/test/articles');
    const config = readUploadConfig({
      NODE_ENV: 'test',
      ...valid,
      CLOUDINARY_UPLOAD_PREFIX_ARTICLES: 'nhom/bai-viet',
    });
    expect(config?.articlePrefix).toBe('nhom/bai-viet');
    expect(config?.prefix).toBe('clinix/test/specialties');
    expect(
      readUploadConfig({
        NODE_ENV: 'test',
        ...valid,
        CLOUDINARY_UPLOAD_PREFIX: 'nhom/chuyen-khoa',
      })?.articlePrefix,
    ).toBe('clinix/test/articles');
  });
  it('prefix sai hình thức bị từ chối và thông báo chỉ nêu TÊN biến, không in giá trị (kể cả khi chưa có credential)', () => {
    for (const bad of ['../anh', 'a//b', '/a', 'a b', 'a'.repeat(181)]) {
      let message = '';
      try {
        readUploadConfig({ CLOUDINARY_UPLOAD_PREFIX_ARTICLES: bad });
      } catch (error) {
        message = String(error);
      }
      expect(message, bad).toContain('CLOUDINARY_UPLOAD_PREFIX_ARTICLES');
      expect(message, bad).not.toContain(bad);
    }
    // biến chuyên khoa sai vẫn báo đúng tên biến CŨ (không bị nhầm sang biến mới)
    expect(() =>
      readUploadConfig({ CLOUDINARY_UPLOAD_PREFIX: '../anh' }),
    ).toThrow('CLOUDINARY_UPLOAD_PREFIX không hợp lệ');
  });
  it('biên: đúng 180 ký tự được chấp nhận; hợp lệ dạng a/b/c', () => {
    const edge = 'a'.repeat(180);
    expect(
      readUploadConfig({
        ...valid,
        CLOUDINARY_UPLOAD_PREFIX_ARTICLES: edge,
      })?.articlePrefix,
    ).toBe(edge);
    expect(
      readUploadConfig({
        ...valid,
        CLOUDINARY_UPLOAD_PREFIX_ARTICLES: 'a/b_c/d-1',
      })?.articlePrefix,
    ).toBe('a/b_c/d-1');
  });
});

// Ảnh đại diện người dùng: thư mục riêng, độc lập với thư mục chuyên khoa và bài viết
describe('AVA-04 — thư mục Cloudinary của ảnh đại diện người dùng', () => {
  it.each(['development', 'test', 'staging', 'production'])(
    '%s: mặc định clinix/<NODE_ENV>/avatars, khác hai thư mục kia',
    (NODE_ENV) => {
      const config = readUploadConfig({ NODE_ENV, ...valid });
      expect(config?.avatarPrefix).toBe(`clinix/${NODE_ENV}/avatars`);
      expect(
        new Set([config?.prefix, config?.articlePrefix, config?.avatarPrefix])
          .size,
      ).toBe(3);
    },
  );

  it('đặt riêng thì dùng đúng giá trị, không đổi hai thư mục kia', () => {
    const config = readUploadConfig({
      NODE_ENV: 'test',
      ...valid,
      CLOUDINARY_UPLOAD_PREFIX_AVATARS: 'nhom/anh-nguoi-dung',
    });
    expect([
      config?.avatarPrefix,
      config?.prefix,
      config?.articlePrefix,
    ]).toEqual([
      'nhom/anh-nguoi-dung',
      'clinix/test/specialties',
      'clinix/test/articles',
    ]);
  });

  it.each(['../anh', 'a//b', 'a'.repeat(181)])(
    'giá trị sai %s ⇒ lỗi chỉ nêu tên biến, kể cả khi chưa cấu hình khoá',
    (bad) => {
      expect(() =>
        readUploadConfig({ CLOUDINARY_UPLOAD_PREFIX_AVATARS: bad }),
      ).toThrow('CLOUDINARY_UPLOAD_PREFIX_AVATARS không hợp lệ');
    },
  );
});

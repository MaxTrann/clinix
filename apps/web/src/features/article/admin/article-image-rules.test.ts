import {
  checkImageFile,
  IMAGE_ACCEPT,
  IMAGE_MAX_BYTES,
  IMAGE_TYPES,
} from './article-image-rules';

// article F4, ABI-12 (phần luật tệp): kiểm LOẠI và DUNG LƯỢNG ngay ở máy trước khi gửi (PLAN 5.14, T17). Máy chủ vẫn kiểm lại nội dung thật.
const file = (type: string, size: number) => ({ type, size });
const WRONG_TYPE = 'Chỉ nhận ảnh JPG, PNG hoặc WebP.';
const TOO_BIG = 'Ảnh không được vượt quá 10 MB.';

describe('hằng ảnh (ABI-12)', () => {
  it('ABI-12 chỉ ba loại JPEG, PNG, WebP và trần đúng 10 MiB; `accept` của ô tệp là ba loại đó', () => {
    expect([...IMAGE_TYPES]).toEqual(['image/jpeg', 'image/png', 'image/webp']);
    expect(IMAGE_MAX_BYTES).toBe(10 * 1024 * 1024);
    expect(IMAGE_ACCEPT).toBe('image/jpeg,image/png,image/webp');
  });
});

describe('checkImageFile (ABI-12)', () => {
  it.each(['image/jpeg', 'image/png', 'image/webp'])(
    'ABI-12 %s dung lượng 1 byte và đúng 10 MiB đều qua',
    (type) => {
      expect(checkImageFile(file(type, 1))).toBeNull();
      expect(checkImageFile(file(type, IMAGE_MAX_BYTES))).toBeNull();
    },
  );

  it('ABI-12 biên: 10 MiB + 1 byte bị chặn (chữ "quá 10 MB"), 10 MiB - 1 byte qua', () => {
    expect(checkImageFile(file('image/png', IMAGE_MAX_BYTES + 1))).toBe(
      TOO_BIG,
    );
    expect(checkImageFile(file('image/png', IMAGE_MAX_BYTES - 1))).toBeNull();
  });

  it.each([
    'image/gif',
    'image/svg+xml',
    'image/bmp',
    'image/jpg',
    'IMAGE/PNG',
    'application/pdf',
    'text/plain',
    '',
  ])('ABI-12 loại %j bị chặn (chữ "chỉ nhận JPG, PNG, WebP")', (type) => {
    expect(checkImageFile(file(type, 100))).toBe(WRONG_TYPE);
  });

  it('ABI-12 vừa sai loại vừa quá lớn ⇒ báo sai loại trước', () => {
    expect(checkImageFile(file('image/gif', IMAGE_MAX_BYTES + 1))).toBe(
      WRONG_TYPE,
    );
  });

  it('ABI-12 tệp 0 byte đúng loại qua kiểm tại chỗ (máy chủ từ chối bằng 400 ANH_KHONG_HOP_LE, web không đoán nội dung)', () => {
    expect(checkImageFile(file('image/png', 0))).toBeNull();
  });
});

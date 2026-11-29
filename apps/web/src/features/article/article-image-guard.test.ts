// article F4, ABI-13: quét tĩnh mã chạy thật của `features/article/`: mọi thẻ `<img` (ảnh đại diện) CHỈ nằm ở `common/article-image.tsx`, nơi kiểm `https://` và rơi về khung
// dự phòng khi ảnh lỗi; không đường nào lách được. Không dùng `URL.createObjectURL` (xem trước là ảnh máy chủ trả về). Nếp `architecture.test.ts`: `?raw`, BỎ CHÚ THÍCH
// rồi mới đếm (câu giải thích nhắc `<img` ở `article-content.tsx` không được tính), bỏ file `*.test.*`, kèm đối chứng ÂM và DƯƠNG chứng minh bộ quét có tác dụng thật.
const SOURCES = import.meta.glob(['./**/*.{ts,tsx}', '!./**/*.test.{ts,tsx}'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const ALL_FILES = import.meta.glob('./**/*.{ts,tsx}', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

// Bỏ chú thích khối và chú thích dòng (không nuốt `https://` trong chuỗi: bỏ qua `//` đứng ngay sau dấu hai chấm hay dấu nháy)
const strip = (source: string) =>
  source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');

// Phần tử `<img` thật: `<img` rồi khoảng trắng, `/`, `>` hay xuống dòng (không khớp `<imgx` hay `<image`)
const IMG_TAG = /<img(?=[\s/>])/;
const isTest = (file: string) => /\.test\.tsx?$/.test(file);
const IMAGE_FILE = './common/article-image.tsx';

function filesWithImg(sources: Record<string, string>): string[] {
  return Object.entries(sources)
    .filter(([, source]) => IMG_TAG.test(strip(source)))
    .map(([file]) => file)
    .sort();
}

describe('article F4: ảnh chỉ đi qua một thành phần (ABI-13)', () => {
  it('ABI-13 có đủ file mã để phép quét có nghĩa, và bộ lọc loại ĐÚNG file `*.test.*`', () => {
    const files = Object.keys(SOURCES);
    expect(files.length).toBeGreaterThan(50);
    expect(files).toContain(IMAGE_FILE);
    expect(files.some(isTest)).toBe(false);
    // mọi file mã đều có trong tập đầy đủ; tập đầy đủ có thêm file test
    for (const file of files) expect(ALL_FILES[file]).toBeDefined();
    expect(Object.keys(ALL_FILES).some(isTest)).toBe(true);
  });

  it('ABI-13 thẻ `<img` thật ở mã chạy thật chỉ nằm ở `common/article-image.tsx` (và file đó CÓ một thẻ)', () => {
    expect(filesWithImg(SOURCES)).toEqual([IMAGE_FILE]);
  });

  it('ABI-13 `common/article-image.tsx` kiểm `https://`, có `onError`, `loading="lazy"` và khung 16:9 (bản mã, không chỉ test hành vi)', () => {
    const code = strip(SOURCES[IMAGE_FILE]!);
    expect(code).toContain("'https://'");
    expect(code).toContain('onError');
    expect(code).toContain('loading="lazy"');
    expect(code).toContain('aspect-video');
  });

  it('ABI-13 không file mã nào dùng `URL.createObjectURL` hay `FileReader` (xem trước là ảnh máy chủ trả về, không có URL tạm cần thu hồi)', () => {
    const offenders = Object.entries(SOURCES)
      .filter(([, source]) =>
        /createObjectURL|FileReader|revokeObjectURL/.test(strip(source)),
      )
      .map(([file]) => file);
    expect(offenders).toEqual([]);
  });

  it('ABI-13 bộ quét có tác dụng (đối chứng ÂM và DƯƠNG): thấy `<img` thật ở file khác, bỏ qua `<img` trong chú thích, không báo nhầm `<image`, `<imgx`', () => {
    const fake = {
      'a.tsx': 'export const A = () => <img src="x" alt="" />;',
      'b.tsx': 'export const B = () => <img\n  src="x"\n/>;',
      'c.tsx': 'export const C = () => <img/>;',
      // chú thích khối và chú thích dòng nhắc `<img`: KHÔNG tính
      'd.tsx':
        '/* nhắc <img src=x onerror> trong chú thích */\nexport const D = 1;',
      'e.tsx': '// dòng <img src="x" />\nexport const E = 1;',
      'f.tsx':
        '/**\n * `<img onerror>` hiện thành chữ\n */\nexport const F = 1;',
      // chữ gần giống
      'g.tsx': 'export const G = () => <image href="x" />;',
      'h.tsx': 'export const H = () => <imgx />;',
      'i.tsx':
        "export const I = 'chuỗi https://x.test chứa // nhưng không phải chú thích';",
    };
    expect(filesWithImg(fake)).toEqual(['a.tsx', 'b.tsx', 'c.tsx']);
    // một file mã thật có `<img` ngoài `article-image.tsx` sẽ bị thấy (điều kiện để ca ở trên có giá trị)
    expect(
      filesWithImg({ ...SOURCES, './public/lach.tsx': fake['a.tsx'] }),
    ).toEqual([IMAGE_FILE, './public/lach.tsx']);
  });

  it('ABI-13 nhắc `<img` trong CHÚ THÍCH của file thật (`common/article-content.tsx`) không bị tính là ảnh', () => {
    const source = SOURCES['./common/article-content.tsx']!;
    expect(source).toContain('<img');
    expect(IMG_TAG.test(strip(source))).toBe(false);
  });
});

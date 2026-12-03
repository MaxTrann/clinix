import sharp from 'sharp';
import { ImageProcessor } from '../image-processor.js';
import { AVATAR_IMAGE_POLICY as A } from '../upload-policy.js';

// Ảnh đại diện người dùng (đảo Q4 của PLAN patient): xử lý ảnh THẬT bằng sharp, không giả lập.
const processor = new ImageProcessor();

function solid(width: number, height: number) {
  return sharp({
    create: {
      width,
      height,
      channels: 3,
      background: { r: 20, g: 140, b: 220 },
    },
  });
}

/** Ảnh nhiễu giả ngẫu nhiên (khó nén), lặp lại được vì dùng hạt cố định. */
async function noisyPng(size: number, channels: 3 | 4): Promise<Buffer> {
  const pixels = Buffer.alloc(size * size * channels);
  let seed = 11;
  for (let i = 0; i < pixels.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    pixels[i] = seed >>> 24;
  }
  return sharp(pixels, { raw: { width: size, height: size, channels } })
    .png()
    .toBuffer();
}

describe('AVA-01 — đầu ra của ảnh đại diện', () => {
  it('trần chính sách: vào 5 MB, 25 megapixel; ra cạnh dài 512 px, 300 KB', () => {
    expect([A.inputBytes, A.maxPixels, A.longEdge, A.outputBytes]).toEqual([
      5 * 1024 * 1024,
      25_000_000,
      512,
      300 * 1024,
    ]);
  });

  it.each(['png', 'jpeg', 'webp'] as const)(
    'ảnh %s lớn: luôn ra WebP, cạnh dài 512 px, giữ tỷ lệ, không cắt',
    async (format) => {
      const source = await solid(2000, 1000).toFormat(format).toBuffer();
      const result = await processor.processAvatar(source, `anh.${format}`);
      const meta = await sharp(result).metadata();
      expect([meta.format, meta.width, meta.height]).toEqual([
        'webp',
        512,
        256,
      ]);
    },
  );

  it('ảnh nhỏ hơn 512 px không bị phóng to nhưng VẪN được mã hoá lại (không giữ byte gốc)', async () => {
    const source = await solid(100, 80).webp().toBuffer();
    const result = await processor.processAvatar(source, 'nho.webp');
    const meta = await sharp(result).metadata();
    expect([meta.format, meta.width, meta.height]).toEqual(['webp', 100, 80]);
    const png = await solid(100, 80).png().toBuffer();
    expect(await processor.processAvatar(png, 'nho.png')).not.toEqual(png);
  });

  it('ảnh khó nén có kênh trong suốt vẫn xuống không quá 300 KB, giữ 512 px', async () => {
    const result = await processor.processAvatar(
      await noisyPng(900, 4),
      'nhieu.png',
    );
    expect(result.length).toBeLessThanOrEqual(A.outputBytes);
    const meta = await sharp(result).metadata();
    expect([meta.width, meta.height]).toEqual([512, 512]);
  }, 20_000);
});

describe('AVA-02 — bỏ metadata và xoay đúng chiều', () => {
  const MARKERS = ['may-anh-rieng-tu', 'xmp-rieng-tu'];

  async function withPrivateMetadata(): Promise<Buffer> {
    return solid(80, 40)
      .jpeg()
      .withExif({
        IFD0: { Copyright: MARKERS[0]! },
        IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '10/1 46/1 0/1' },
      })
      .withIccProfile('p3')
      .withXmp(
        `<?xml version="1.0"?><x:xmpmeta xmlns:x="adobe:ns:meta/"><ghi>${MARKERS[1]!}</ghi></x:xmpmeta>`,
      )
      .withMetadata({ orientation: 6 })
      .toBuffer();
  }

  it('EXIF (kể cả GPS), XMP, ICC bị bỏ; hướng ảnh được áp vào điểm ảnh', async () => {
    const source = await withPrivateMetadata();
    const before = await sharp(source).metadata();
    // đối chứng: nguồn thật sự có metadata riêng tư, kẻo ca đạt vì không có gì để bỏ
    expect(before.orientation).toBe(6);
    expect(before.exif?.includes(Buffer.from(MARKERS[0]!))).toBe(true);
    expect(before.xmp?.toString()).toContain(MARKERS[1]);
    expect(before.icc).toBeDefined();

    const result = await processor.processAvatar(source, 'rieng-tu.jpg');
    const meta = await sharp(result).metadata();
    expect([meta.width, meta.height]).toEqual([40, 80]);
    expect([
      meta.exif,
      meta.xmp,
      meta.icc,
      meta.iptc,
      meta.orientation,
    ]).toEqual([undefined, undefined, undefined, undefined, undefined]);
    for (const marker of MARKERS)
      expect(result.includes(Buffer.from(marker))).toBe(false);
  });
});

describe('AVA-03 — ca âm và ca biên của đầu vào', () => {
  const code = (data: Buffer, name = 'anh.png') =>
    expect(processor.processAvatar(data, name)).rejects;

  it.each([
    ['tệp rỗng', Buffer.alloc(0)],
    ['SVG', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>')],
    ['GIF', Buffer.from('GIF89a\x01\x00\x01\x00')],
    ['magic bytes JPEG giả', Buffer.from([255, 216, 255, 0, 1, 2])],
  ])('%s ⇒ 400 ANH_KHONG_HOP_LE, câu báo nêu trần 5 MB', async (_, data) => {
    await code(data).toMatchObject({
      status: 400,
      maLoi: 'ANH_KHONG_HOP_LE',
      response: { thongBao: expect.stringContaining('5 MB') },
    });
  });

  it.each(['../a.png', 'x\\a.png', 'a\0.png'])(
    'tên tệp traversal %s ⇒ từ chối',
    async (name) => {
      await code(await solid(10, 10).png().toBuffer(), name).toMatchObject({
        maLoi: 'ANH_KHONG_HOP_LE',
      });
    },
  );

  it('đúng 5 MB không bị coi là quá dung lượng; hơn 1 byte thì 413 ANH_QUA_DUNG_LUONG', async () => {
    await code(Buffer.alloc(A.inputBytes)).toMatchObject({
      maLoi: 'ANH_KHONG_HOP_LE',
    });
    await code(Buffer.alloc(A.inputBytes + 1)).toMatchObject({
      status: 413,
      maLoi: 'ANH_QUA_DUNG_LUONG',
      response: { thongBao: expect.stringContaining('5 MB') },
    });
  });

  it('hơn 25 megapixel ⇒ từ chối', async () => {
    await code(await solid(5001, 5000).png().toBuffer()).toMatchObject({
      maLoi: 'ANH_KHONG_HOP_LE',
    });
  }, 20_000);

  it('WebP động ⇒ từ chối', async () => {
    const source = await sharp(Buffer.from([255, 0, 0, 0, 255, 0]), {
      raw: { width: 1, height: 2, channels: 3, pageHeight: 1 },
    })
      .webp({ loop: 0, delay: [100, 100] })
      .toBuffer();
    await code(source, 'dong.webp').toMatchObject({
      maLoi: 'ANH_KHONG_HOP_LE',
    });
  });
});

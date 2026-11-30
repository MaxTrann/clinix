import sharp from 'sharp';
import { AppException } from '../../common/errors/app.exception.js';
import { ImageProcessor } from '../../common/upload/image-processor.js';
import { CHAT_FILE_MAX_BYTES } from '../chat.constants.js';
import {
  animatedWebp,
  brokenJpeg,
  doc,
  docx,
  fakePdf,
  hugePng,
  imageWithGps,
  noisyPng,
  pdf,
  oleWith,
  windowsExecutable,
  zipWith,
} from '../testing/chat-files.js';
import {
  ChatAttachmentInspector,
  isDoc,
  isDocx,
  isPdf,
} from './chat-attachment.inspector.js';
import { DOC_MIME, DOCX_MIME } from './chat-file-key.js';

// chat B4 — kiểm tệp theo nội dung với sharp THẬT (PLAN chat 7.7): TEP-01…TEP-04 phần xử lý tệp. Phần "không tệp, không tin" qua lõi gửi và DB thật ở
// rest/chat-attachment.int-spec.ts; 10 MB + 1 byte qua multer (413) ở test/chat-attachment.e2e-spec.ts.

const inspector = new ChatAttachmentInspector(new ImageProcessor());
const TWO_MB = 2 * 1024 * 1024;

async function errorOf(call: Promise<unknown>) {
  try {
    await call;
  } catch (error) {
    if (error instanceof AppException)
      return { status: error.getStatus(), maLoi: error.maLoi };
    throw error;
  }
  throw new Error('mong lỗi, nhận thành công');
}

describe('chat B4 — kiểm và xử lý tệp theo nội dung', () => {
  it.each([
    ['jpeg', 'jpg', 'image/jpeg'],
    ['png', 'png', 'image/png'],
    ['webp', 'webp', 'image/webp'],
  ] as const)(
    'TEP-01: %s có EXIF toạ độ GPS ⇒ tệp ra không còn EXIF hay metadata, ≤ 2 MB, loại %s',
    async (format, kind, mime) => {
      const source = await imageWithGps(format);
      // Đối chứng: ảnh vào thật sự có EXIF (chuỗi bản quyền giả nằm trong byte)
      expect((await sharp(source).metadata()).exif).toBeDefined();
      expect(source.includes(Buffer.from('clinix-test-exif'))).toBe(true);
      const out = await inspector.prepare(source, `anh.${kind}`);
      const meta = await sharp(out.data).metadata();
      expect(meta.exif).toBeUndefined();
      expect(meta.xmp).toBeUndefined();
      expect(meta.iptc).toBeUndefined();
      expect(out.data.includes(Buffer.from('clinix-test-exif'))).toBe(false);
      expect(out.data.length).toBeLessThanOrEqual(TWO_MB);
      expect([out.kind, out.mime, out.tenGoc]).toEqual([
        kind,
        mime,
        `anh.${kind}`,
      ]);
    },
  );

  it('TEP-02: ảnh trên 2 MB ⇒ nén ≤ 2 MB; nén sang WebP thì loại và đuôi tên theo WebP', async () => {
    const source = await noisyPng();
    expect(source.length).toBeGreaterThan(TWO_MB);
    expect(source.length).toBeLessThanOrEqual(CHAT_FILE_MAX_BYTES);
    const out = await inspector.prepare(source, 'chup-man-hinh.png');
    expect(out.data.length).toBeLessThanOrEqual(TWO_MB);
    expect((await sharp(out.data).metadata()).format).toBe('webp');
    expect([out.kind, out.mime, out.tenGoc]).toEqual([
      'webp',
      'image/webp',
      'chup-man-hinh.webp',
    ]);
  }, 30_000);

  it('TEP-02: ảnh trên 25 megapixel ⇒ 400 CHAT_TEP_KHONG_HOP_LE (mã ANH_… của ImageProcessor đã đổi sang mã chat)', async () => {
    expect(
      await errorOf(inspector.prepare(await hugePng(), 'lon.png')),
    ).toEqual({ status: 400, maLoi: 'CHAT_TEP_KHONG_HOP_LE' });
  }, 30_000);

  it.each([
    [
      'tệp thực thi đổi đuôi .jpg',
      () => Promise.resolve(windowsExecutable()),
      'anh.jpg',
    ],
    ['WebP động', animatedWebp, 'dong.webp'],
    ['JPEG hỏng', () => Promise.resolve(brokenJpeg()), 'hong.jpg'],
    [
      'GIF',
      () => Promise.resolve(Buffer.from('GIF89a\x01\x00\x01\x00')),
      'a.gif',
    ],
    [
      'văn bản thuần đặt tên .pdf',
      () => Promise.resolve(Buffer.from('xin chao')),
      'a.pdf',
    ],
    ['tệp rỗng', () => Promise.resolve(Buffer.alloc(0)), 'a.png'],
  ])('TEP-03: %s ⇒ 400 CHAT_TEP_KHONG_HOP_LE', async (_case, make, name) => {
    expect(await errorOf(inspector.prepare(await make(), name))).toEqual({
      status: 400,
      maLoi: 'CHAT_TEP_KHONG_HOP_LE',
    });
  });

  it('TEP-04: PDF đúng ⇒ nhận, giữ NGUYÊN byte; PDF giả (thiếu %%EOF ở 1024 byte cuối) ⇒ 400', async () => {
    const source = pdf(5000);
    const out = await inspector.prepare(source, 'don-thuoc.pdf');
    expect(out.data).toBe(source);
    expect([out.kind, out.mime, out.tenGoc]).toEqual([
      'pdf',
      'application/pdf',
      'don-thuoc.pdf',
    ]);
    expect(await errorOf(inspector.prepare(fakePdf(), 'gia.pdf'))).toEqual({
      status: 400,
      maLoi: 'CHAT_TEP_KHONG_HOP_LE',
    });
  });

  // 30/11/2026: nới luật PDF (PDF thật bị từ chối): `%PDF-` trong 1024 byte đầu, `%%EOF` ở bất cứ đâu SAU phần đầu
  it('TEP-04: luật PDF ở biên: `%PDF-` ở byte 1023 (cuối cửa sổ 1024 byte) thì nhận, ở byte 1024 thì không; dữ liệu thừa sau `%%EOF` vẫn nhận', () => {
    const body = Buffer.from('%PDF-1.4\n%%EOF');
    const at = (offset: number) =>
      Buffer.concat([Buffer.alloc(offset, 0x20), body]);
    // Phần đầu bắt đầu ở byte 1019 thì `%PDF-` nằm trọn trong 1024 byte đầu
    expect(isPdf(at(1024 - '%PDF-'.length))).toBe(true);
    expect(isPdf(at(1024 - '%PDF-'.length + 1))).toBe(false);
    expect(isPdf(Buffer.from(' %PDF-1.4 %%EOF'))).toBe(true);
    expect(isPdf(Buffer.from('%PDF-%%EOF'))).toBe(true);
    // Dữ liệu thừa dài sau `%%EOF` (trước đây bị từ chối vì `%%EOF` nằm ngoài 1024 byte cuối)
    expect(isPdf(Buffer.concat([body, Buffer.alloc(50_000, 0x20)]))).toBe(true);
  });

  it('TEP-04: ca âm của PDF: không `%%EOF`, `%%EOF` đứng TRƯỚC `%PDF-`, chỉ có `%%EOF`', () => {
    expect(isPdf(fakePdf())).toBe(false);
    expect(isPdf(Buffer.from('%%EOF %PDF-1.4'))).toBe(false);
    expect(isPdf(Buffer.from('%%EOF'))).toBe(false);
    expect(isPdf(Buffer.alloc(0))).toBe(false);
  });

  // 30/11/2026 (Trung yêu cầu; KHÁC Q6 ban đầu, cần Đại duyệt). Mã ca TEP-W1…W4 là [đề xuất].
  it('TEP-W1: .docx và .doc đúng ⇒ nhận, giữ NGUYÊN byte, đúng loại, MIME và đuôi tên', async () => {
    const x = docx();
    const outX = await inspector.prepare(x, 'ket-qua.docx');
    expect(outX.data).toBe(x);
    expect([outX.kind, outX.mime, outX.tenGoc]).toEqual([
      'docx',
      DOCX_MIME,
      'ket-qua.docx',
    ]);
    const d = doc();
    const outD = await inspector.prepare(d, 'cu.doc');
    expect(outD.data).toBe(d);
    expect([outD.kind, outD.mime, outD.tenGoc]).toEqual([
      'doc',
      DOC_MIME,
      'cu.doc',
    ]);
  });

  it('TEP-W2: đuôi theo NỘI DUNG, không theo tên client: .docx đặt tên "a.pdf" ⇒ "a.docx"', async () => {
    const out = await inspector.prepare(docx(), 'a.pdf');
    expect([out.kind, out.tenGoc]).toEqual(['docx', 'a.docx']);
  });

  it('TEP-W3: ca âm: Word có macro (.docm đổi đuôi, .doc có kho Macros hay _VBA_PROJECT) ⇒ 400', async () => {
    const withMacro = [
      zipWith([
        '[Content_Types].xml',
        'word/document.xml',
        'word/vbaProject.bin',
      ]),
      oleWith(['Root Entry', 'WordDocument', 'Macros']),
      oleWith(['Root Entry', 'WordDocument', '_VBA_PROJECT']),
    ];
    for (const data of withMacro) {
      expect(await errorOf(inspector.prepare(data, 'x.docx'))).toEqual({
        status: 400,
        maLoi: 'CHAT_TEP_KHONG_HOP_LE',
      });
    }
  });

  it('TEP-W4: ca âm: zip hay OLE không phải Word (.xlsx, .xls, zip thường), tên mục Word mà không có đầu zip ⇒ không nhận', async () => {
    expect(isDocx(zipWith(['[Content_Types].xml', 'xl/workbook.xml']))).toBe(
      false,
    );
    expect(isDocx(zipWith(['word/document.xml']))).toBe(false);
    expect(isDoc(oleWith(['Root Entry', 'Workbook']))).toBe(false);
    expect(
      isDocx(Buffer.from('[Content_Types].xml word/document.xml', 'ascii')),
    ).toBe(false);
    // Tên luồng phải là UTF-16LE như thư mục OLE thật; bản ASCII không tính
    const asciiName = Buffer.concat([
      oleWith(['Root Entry'], 16),
      Buffer.from('WordDocument', 'ascii'),
    ]);
    expect(isDoc(asciiName)).toBe(false);
    expect(
      await errorOf(inspector.prepare(zipWith(['a.txt', 'b.txt']), 'nen.docx')),
    ).toEqual({ status: 400, maLoi: 'CHAT_TEP_KHONG_HOP_LE' });
  });

  it('TEP-04: đúng 10 MB ⇒ nhận; 10 MB + 1 byte ⇒ 413 CHAT_TEP_QUA_LON (lớp kiểm thứ hai sau multer)', async () => {
    const exact = pdf(CHAT_FILE_MAX_BYTES);
    expect(exact.length).toBe(CHAT_FILE_MAX_BYTES);
    expect((await inspector.prepare(exact, 'a.pdf')).data.length).toBe(
      CHAT_FILE_MAX_BYTES,
    );
    expect(
      await errorOf(inspector.prepare(pdf(CHAT_FILE_MAX_BYTES + 1), 'a.pdf')),
    ).toEqual({ status: 413, maLoi: 'CHAT_TEP_QUA_LON' });
  });
});

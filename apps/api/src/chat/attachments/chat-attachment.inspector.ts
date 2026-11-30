import { Inject, Injectable } from '@nestjs/common';
import { AppException } from '../../common/errors/app.exception.js';
import {
  ImageProcessor,
  imageFormat,
} from '../../common/upload/image-processor.js';
import {
  CHAT_FILE_MAX_BYTES,
  chatFileInvalid,
  chatFileTooLarge,
} from '../chat.constants.js';
import { DOC_MIME, DOCX_MIME, type ChatFileKind } from './chat-file-key.js';
import { cleanFileName } from './chat-file-name.js';

// Kiểm và xử lý tệp đính kèm THEO NỘI DUNG (chat B4; PLAN chat 5.8, Q6): không tin tên tệp hay `Content-Type` của client.
//  - Ảnh JPEG, PNG, WebP: qua `ImageProcessor` dùng chung (tĩnh, ≤ 25 megapixel, ra ≤ 2 MB, bỏ EXIF và metadata). Loại lưu lấy từ byte ĐẦU RA (ảnh lớn bị nén sang WebP).
//  - PDF: có `%PDF-` trong 1024 byte đầu và có `%%EOF` ở sau đó; giữ nguyên byte. (30/11/2026 nới so với bản đầu "đúng byte 0, `%%EOF` trong 1024 byte cuối":
//    nhiều PDF thật có vài byte trước phần đầu hay dữ liệu thừa sau `%%EOF`, trình đọc PDF vẫn mở được, như mục 7.3.1 của chuẩn PDF cho phép.)
//  - Word (30/11/2026, Trung yêu cầu; KHÁC Q6 ban đầu, cần Đại duyệt): giữ nguyên byte, người nhận chỉ tải xuống (không mở trong trang).
//    · `.docx`: tệp zip (`PK\x03\x04`) có mục `[Content_Types].xml` và `word/document.xml`; có `vbaProject.bin` (macro, tức `.docm` đổi đuôi) ⇒ từ chối.
//    · `.doc` kiểu cũ: tệp OLE (`D0 CF 11 E0 A1 B1 1A E1`) có luồng `WordDocument`; có kho `Macros` hay `_VBA_PROJECT` (macro VBA) ⇒ từ chối.
//    Tên mục zip và tên luồng OLE nằm ở dạng byte thô (không nén) nên tìm thẳng trong byte được. Đây là kiểm dạng tệp, KHÔNG phải quét virus (Q6, ghi nợ).
//  - Còn lại (tệp thực thi đổi đuôi, GIF, ảnh hỏng…) ⇒ 400 `CHAT_TEP_KHONG_HOP_LE`. Mã lỗi `ANH_…` của `ImageProcessor` được đổi sang mã `CHAT_TEP_…` ở đây.

export interface PreparedFile {
  kind: ChatFileKind;
  /** MIME ghi vào `tep_loai` và header `Content-Type` khi tải. */
  mime: string;
  data: Buffer;
  /** Tên hiển thị đã làm sạch, đuôi theo `kind`. */
  tenGoc: string;
}

const PDF_HEAD = Buffer.from('%PDF-', 'ascii');
const PDF_EOF = Buffer.from('%%EOF', 'ascii');

const PDF_HEAD_WINDOW = 1024;

const ZIP_HEAD = Buffer.from([0x50, 0x4b, 0x03, 0x04]);
const OLE_HEAD = Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
const ascii = (text: string) => Buffer.from(text, 'ascii');
// Tên trong thư mục của tệp OLE ghi bằng UTF-16LE
const utf16 = (text: string) => Buffer.from(text, 'utf16le');

const IMAGE_KIND = {
  jpeg: { kind: 'jpg', mime: 'image/jpeg' },
  png: { kind: 'png', mime: 'image/png' },
  webp: { kind: 'webp', mime: 'image/webp' },
} as const;

/** PDF đúng dạng tối thiểu. Không phân tích cấu trúc bên trong (không quét virus, Q6). */
export function isPdf(data: Buffer): boolean {
  const head = data.subarray(0, PDF_HEAD_WINDOW).indexOf(PDF_HEAD);
  if (head < 0) return false;
  return data.includes(PDF_EOF, head + PDF_HEAD.length);
}

/** `.docx` không macro. */
export function isDocx(data: Buffer): boolean {
  return (
    data.subarray(0, ZIP_HEAD.length).equals(ZIP_HEAD) &&
    data.includes(ascii('[Content_Types].xml')) &&
    data.includes(ascii('word/document.xml')) &&
    !data.includes(ascii('vbaProject.bin'))
  );
}

/** `.doc` (Word 97–2003) không macro VBA. */
export function isDoc(data: Buffer): boolean {
  return (
    data.subarray(0, OLE_HEAD.length).equals(OLE_HEAD) &&
    data.includes(utf16('WordDocument')) &&
    !data.includes(utf16('Macros')) &&
    !data.includes(utf16('_VBA_PROJECT'))
  );
}

@Injectable()
export class ChatAttachmentInspector {
  constructor(
    @Inject(ImageProcessor) private readonly images: ImageProcessor,
  ) {}

  async prepare(data: Buffer, originalName: string): Promise<PreparedFile> {
    if (data.length === 0) throw chatFileInvalid();
    if (data.length > CHAT_FILE_MAX_BYTES) throw chatFileTooLarge();
    if (isPdf(data))
      return {
        kind: 'pdf',
        mime: 'application/pdf',
        data,
        tenGoc: cleanFileName(originalName, 'pdf'),
      };
    if (isDocx(data))
      return {
        kind: 'docx',
        mime: DOCX_MIME,
        data,
        tenGoc: cleanFileName(originalName, 'docx'),
      };
    if (isDoc(data))
      return {
        kind: 'doc',
        mime: DOC_MIME,
        data,
        tenGoc: cleanFileName(originalName, 'doc'),
      };
    // Không phải PDF hay Word ⇒ phải là ảnh: ImageProcessor tự kiểm magic bytes JPEG, PNG, WebP rồi giải mã thật (sai ⇒ lỗi, đổi sang 400 ở processImage)
    const output = await this.processImage(data);
    // Đầu ra của ImageProcessor luôn là một trong ba định dạng; kiểm lại cho chắc trước khi đặt đuôi
    const format = imageFormat(output);
    if (format === null) throw chatFileInvalid();
    const { kind, mime } = IMAGE_KIND[format];
    return {
      kind,
      mime,
      data: output,
      tenGoc: cleanFileName(originalName, kind),
    };
  }

  private async processImage(data: Buffer): Promise<Buffer> {
    try {
      // Tên truyền vào chỉ để qua phép kiểm tên của ImageProcessor (dành cho ảnh chuyên khoa); tên thật đã được làm sạch riêng ở trên
      return await this.images.process(data, 'tep');
    } catch (error) {
      if (error instanceof AppException && error.getStatus() === 413)
        throw chatFileTooLarge();
      // Ảnh hỏng, ảnh động, quá 25 megapixel, không nén được xuống 2 MB, xử lý quá lâu: cùng một lỗi cho người gửi
      if (error instanceof AppException) throw chatFileInvalid();
      throw error;
    }
  }
}

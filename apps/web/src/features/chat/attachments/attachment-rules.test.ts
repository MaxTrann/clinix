import { describe, expect, it } from 'vitest';
import {
  CHAT_FILE_ACCEPT,
  CHAT_FILE_MAX_BYTES,
  attachmentError,
  formatFileSize,
  isImageType,
} from './attachment-rules';

// chat F6 — luật tệp ở web (PLAN chat 5.8, Q6; WCH-14): chặn sớm loại và cỡ, cách đọc dung lượng. Mã ca CAR-nn là [đề xuất].
// 30/11/2026: thêm Word (`.docx`, `.doc`) và nhận theo đuôi tên khi trình duyệt báo MIME rỗng hay lạ.
const TYPE_MESSAGE = 'Chỉ gửi được ảnh JPEG, PNG, WebP, tệp PDF hoặc Word.';
const DOCX =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

describe('chat F6 — luật tệp đính kèm (WCH-14)', () => {
  it('WCH-14 CAR-01 nhận JPEG, PNG, WebP, PDF, Word tới đúng 10 MB; sai loại, rỗng ⇒ câu loại tệp; hơn 10 MB ⇒ câu cỡ', () => {
    for (const type of [
      'image/jpeg',
      'image/png',
      'image/webp',
      'application/pdf',
      DOCX,
      'application/msword',
    ])
      expect(
        attachmentError({ type, size: CHAT_FILE_MAX_BYTES }),
        type,
      ).toBeNull();
    for (const type of ['image/gif', 'image/svg+xml', 'text/html', ''])
      expect(attachmentError({ type, size: 10 }), type).toBe(TYPE_MESSAGE);
    expect(attachmentError({ type: 'image/png', size: 0 })).toBe(TYPE_MESSAGE);
    expect(
      attachmentError({
        type: 'application/pdf',
        size: CHAT_FILE_MAX_BYTES + 1,
      }),
    ).toBe('Tệp tối đa 10 MB.');
    expect(CHAT_FILE_ACCEPT.split(',')).toEqual([
      'image/jpeg',
      'image/png',
      'image/webp',
      'application/pdf',
      DOCX,
      'application/msword',
      '.jpg',
      '.jpeg',
      '.png',
      '.webp',
      '.pdf',
      '.docx',
      '.doc',
    ]);
  });

  it('CAR-03 MIME rỗng hay lạ nhưng đuôi đúng (kể cả chữ hoa) ⇒ nhận; đuôi sai, không đuôi, đuôi giả dạng ⇒ câu loại tệp', () => {
    for (const name of ['don.pdf', 'KQ.DOCX', 'cu.doc', 'anh.JPeG'])
      for (const type of ['', 'application/octet-stream'])
        expect(attachmentError({ type, size: 10, name }), name).toBeNull();
    for (const name of ['a.exe', 'pdf', 'a.pdf.exe', 'a.docm', 'a.xlsx', ''])
      expect(
        attachmentError({ type: 'application/octet-stream', size: 10, name }),
        name,
      ).toBe(TYPE_MESSAGE);
    // Đuôi đúng vẫn bị chặn khi tệp rỗng hay quá cỡ
    expect(attachmentError({ type: '', size: 0, name: 'a.pdf' })).toBe(
      TYPE_MESSAGE,
    );
    expect(
      attachmentError({
        type: '',
        size: CHAT_FILE_MAX_BYTES + 1,
        name: 'a.pdf',
      }),
    ).toBe('Tệp tối đa 10 MB.');
  });

  it('WCH-14 CAR-02 ảnh là ba loại ảnh (PDF, Word tải xuống); dung lượng "B", "KB", "MB" có dấu phẩy', () => {
    expect(isImageType('image/webp')).toBe(true);
    expect(isImageType('application/pdf')).toBe(false);
    expect(isImageType(DOCX)).toBe(false);
    expect(formatFileSize(512)).toBe('512 B');
    expect(formatFileSize(350 * 1024)).toBe('350 KB');
    expect(formatFileSize(1.25 * 1024 * 1024)).toBe('1,3 MB');
  });
});

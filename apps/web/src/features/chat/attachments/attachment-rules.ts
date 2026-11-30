import {
  FILE_TOO_LARGE_MESSAGE,
  FILE_TYPE_MESSAGE,
} from '../workspace/chat-format';

// Luật tệp đính kèm ở web (chat F6; PLAN chat 5.8, Q6): một tệp mỗi tin, JPEG, PNG, WebP, PDF hay Word (`.docx`, `.doc`; thêm 30/11/2026), tối đa 10 MB.
// Đây chỉ là CHẶN SỚM cho đỡ tải lên vô ích: máy chủ mới là nơi kiểm thật (theo nội dung, B4) và web luôn hiện câu theo `maLoi` máy chủ trả.
// Cách hiện một tệp đã gửi (ảnh, hay tệp tải xuống) lấy từ `tep.loai` do MÁY CHỦ trả, không từ tệp ở máy người dùng.

export const CHAT_FILE_MAX_BYTES = 10 * 1024 * 1024;
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const PDF_TYPE = 'application/pdf';
export const WORD_TYPES = [
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/msword',
] as const;
const ALLOWED_EXTENSIONS = [
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.pdf',
  '.docx',
  '.doc',
] as const;

const ALLOWED_TYPES: ReadonlySet<string> = new Set([
  ...IMAGE_TYPES,
  PDF_TYPE,
  ...WORD_TYPES,
]);

/** Giá trị `accept` của ô chọn tệp (gợi ý cho hộp chọn của hệ điều hành): cả MIME lẫn đuôi, vì có máy không biết MIME của Word. */
export const CHAT_FILE_ACCEPT = [...ALLOWED_TYPES, ...ALLOWED_EXTENSIONS].join(
  ',',
);

export function isImageType(loai: string): boolean {
  return (IMAGE_TYPES as readonly string[]).includes(loai);
}

function extensionOf(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot < 0 ? '' : name.slice(dot).toLowerCase();
}

/**
 * Câu lỗi khi chọn tệp, hoặc `null` nếu được gửi. Nhận khi MIME trình duyệt báo nằm trong danh sách HOẶC đuôi tên đúng: trình duyệt đoán MIME theo đuôi
 * và theo cấu hình máy (Windows thiếu Office thì `.docx` có thể là chuỗi rỗng), nên chỉ dựa MIME sẽ chặn nhầm tệp hợp lệ (lỗi PDF báo ngày 30/11/2026).
 * Tệp rỗng coi như sai loại (máy chủ cũng từ chối).
 */
export function attachmentError(file: {
  type: string;
  size: number;
  name?: string;
}): string | null {
  const known =
    ALLOWED_TYPES.has(file.type) ||
    (ALLOWED_EXTENSIONS as readonly string[]).includes(
      extensionOf(file.name ?? ''),
    );
  if (!known || file.size === 0) return FILE_TYPE_MESSAGE;
  if (file.size > CHAT_FILE_MAX_BYTES) return FILE_TOO_LARGE_MESSAGE;
  return null;
}

/** Dung lượng dễ đọc: "512 B", "350 KB", "1,2 MB" (dấu phẩy thập phân kiểu Việt Nam). */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
}

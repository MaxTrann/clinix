// P7: policy của ảnh chuyên khoa; article B4 dùng chung cho ảnh đại diện bài viết (cùng giới hạn). Ảnh đại diện người dùng có policy riêng ở cuối file.
export const SPECIALTY_IMAGE_POLICY = Object.freeze({
  inputBytes: 10 * 1024 * 1024,
  outputBytes: 2 * 1024 * 1024,
  maxPixels: 25_000_000,
  qualities: [85, 80] as const,
  resizeRatio: 0.85,
  resizeSteps: 6,
  minLongEdge: 1600,
  processingMs: 15_000,
  providerMs: 20_000,
  requestMs: 45_000,
  concurrent: 2,
  pendingMs: 24 * 60 * 60 * 1000,
  cleanupBatch: 50,
  cleanupLeaseMs: 5 * 60 * 1000,
  maxDeleteAttempts: 5,
});

// Ảnh đại diện người dùng: đầu vào chặt hơn (5 MB, Đại duyệt 03/12/2026), đầu ra LUÔN là WebP nhỏ.
// Số lượt xử lý đồng thời, hạn xử lý, hạn gọi Cloudinary và hạn dọn ảnh dùng chung với SPECIALTY_IMAGE_POLICY.
export const AVATAR_IMAGE_POLICY = Object.freeze({
  inputBytes: 5 * 1024 * 1024,
  outputBytes: 300 * 1024,
  maxPixels: 25_000_000,
  longEdge: 512,
  qualities: [85, 70, 55] as const, // [đề xuất]: hạ dần tới khi đầu ra không quá 300 KB
  downloadBytes: 400 * 1024, // [đề xuất]: trần khi máy chủ tải ảnh về trả cho chủ tài khoản
  downloadMs: 10_000, // [đề xuất]
});

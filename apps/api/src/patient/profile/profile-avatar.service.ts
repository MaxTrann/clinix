import {
  Inject,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
// Bộ cửa sổ trượt trong bộ nhớ viết cho Trợ lý AI nhưng không biết khoá là gì: dùng lại, không chép (đã có đồng hồ tiêm, trần số khoá, dọn mục quá hạn).
import { SlidingWindowLimiter } from '../../chatbot/limit/sliding-window-limiter.js';
import { AppException } from '../../common/errors/app.exception.js';
import { nowVN } from '../../common/time/time.js';
import { imageFormat } from '../../common/upload/image-processor.js';
import { ImageProvider } from '../../common/upload/image-provider.js';
import { UploadRepository } from '../../common/upload/upload.repository.js';
import { UploadService } from '../../common/upload/upload.service.js';
import { AVATAR_PATH } from './profile.dto.js';

const UPLOADS_PER_WINDOW = 5; // [đề xuất]
const WINDOW_MS = 10 * 60 * 1000; // [đề xuất]
const IN_FLIGHT_RETRY_SECONDS = 5; // [đề xuất]
const MAX_TRACKED_ACCOUNTS = 10_000; // [đề xuất]
const CACHED_IMAGES = 50; // [đề xuất]: mỗi ảnh tối đa 400 KB nên bộ đệm tối đa khoảng 20 MB

/** 429 của việc đổi ảnh. `retryAfterSeconds` là số giây nguyên ≥ 1; controller đặt header `Retry-After`, thân mang `chiTiet.soGiayCho`. */
export class AvatarRateLimitedError extends AppException {
  constructor(readonly retryAfterSeconds: number) {
    super(429, 'TAI_ANH_QUA_NHIEU', {
      thongBao: 'Bạn đã đổi ảnh quá nhiều lần. Vui lòng thử lại sau ít phút.',
      chiTiet: { soGiayCho: retryAfterSeconds },
    });
  }
}

export interface AvatarImage {
  data: Buffer;
  contentType: string;
}

/**
 * Ảnh đại diện của CHÍNH người đang đăng nhập (cả bốn vai trò; đảo Q4 của PLAN patient). `accountId` luôn đến từ access token.
 * Không ghi nhật ký quản trị. Không trả URL Cloudinary hay mã ảnh ra ngoài: ảnh chỉ đi qua `read`.
 * Giới hạn và bộ đệm nằm trong bộ nhớ của TIẾN TRÌNH (khởi động lại thì mất; chạy nhiều tiến trình thì mỗi tiến trình đếm riêng).
 */
@Injectable()
export class ProfileAvatarService {
  private readonly uploadsInWindow = new SlidingWindowLimiter<'AVATAR'>({
    rules: [
      { windowMs: WINDOW_MS, limit: UPLOADS_PER_WINDOW, reason: 'AVATAR' },
    ],
    maxKeys: MAX_TRACKED_ACCOUNTS,
    now: () => Date.now(),
  });
  private readonly running = new Set<string>();
  // Khoá là mã ảnh (đổi ảnh thì mã đổi, nên không bao giờ trả ảnh cũ); thứ tự của Map là thứ tự dùng gần đây nhất
  private readonly cache = new Map<string, AvatarImage>();

  constructor(
    @Inject(DataSource) private readonly dataSource: DataSource,
    @Inject(UploadService) private readonly uploads: UploadService,
    @Inject(UploadRepository) private readonly images: UploadRepository,
    @Inject(ImageProvider) private readonly provider: ImageProvider,
  ) {}

  // Tải lên Cloudinary NGOÀI giao dịch (có mạng), rồi gắn trong một giao dịch ngắn. Gắn lỗi thì ảnh còn `ChuaGan` và job dọn xoá sau.
  async replace(
    accountId: string,
    data: Buffer,
    filename: string,
  ): Promise<{ anhDaiDien: typeof AVATAR_PATH }> {
    this.admit(accountId);
    try {
      const { uploadId } = await this.uploads.uploadAvatar(
        accountId,
        data,
        filename,
      );
      await this.assign(accountId, uploadId);
      return { anhDaiDien: AVATAR_PATH };
    } finally {
      this.running.delete(accountId);
    }
  }

  // Gỡ khi không có ảnh vẫn thành công. Ảnh cũ chuyển `ChoXoa`, job dọn xoá trên Cloudinary.
  async remove(accountId: string): Promise<void> {
    await this.assign(accountId, null);
  }

  async read(accountId: string): Promise<AvatarImage | null> {
    const found = await this.images.findAccountAvatar(accountId);
    if (!found) return null;
    const cached = this.cache.get(found.id);
    if (cached) {
      this.remember(found.id, cached);
      return cached;
    }
    const data = await this.provider.download(found.url);
    const format = imageFormat(data);
    if (!format) throw new ServiceUnavailableException();
    const image = { data, contentType: `image/${format}` };
    this.remember(found.id, image);
    return image;
  }

  // Mỗi tài khoản một lượt đang chạy và tối đa 5 lượt trong 10 phút; lượt lỗi cũng tính vì vẫn tốn công xử lý ảnh.
  // Kiểm và ghi nhận trong MỘT đoạn đồng bộ nên hai request cùng lúc không cùng lọt.
  private admit(accountId: string): void {
    if (this.running.has(accountId))
      throw new AvatarRateLimitedError(IN_FLIGHT_RETRY_SECONDS);
    const decision = this.uploadsInWindow.tryConsume(accountId);
    if (!decision.allowed)
      throw new AvatarRateLimitedError(decision.retryAfterSeconds);
    this.running.add(accountId);
  }

  private assign(accountId: string, imageId: string | null): Promise<void> {
    return this.dataSource.transaction((manager) =>
      this.images.assignAccountAvatar(manager, accountId, imageId, nowVN()),
    );
  }

  private remember(id: string, image: AvatarImage): void {
    this.cache.delete(id);
    this.cache.set(id, image);
    const oldest = this.cache.keys().next().value;
    if (this.cache.size > CACHED_IMAGES && oldest !== undefined)
      this.cache.delete(oldest);
  }
}

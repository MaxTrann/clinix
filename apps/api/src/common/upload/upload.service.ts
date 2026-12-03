import {
  ForbiddenException,
  Inject,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { UploadPurpose } from './anh-tai-len.entity.js';
import { ImageProvider } from './image-provider.js';
import { ImageProcessor } from './image-processor.js';
import { UploadRepository } from './upload.repository.js';
import { SPECIALTY_IMAGE_POLICY as P } from './upload-policy.js';

@Injectable()
export class UploadService {
  constructor(
    @Inject(UploadRepository) private readonly images: UploadRepository,
    @Inject(ImageProcessor) private readonly processor: ImageProcessor,
    @Inject(ImageProvider) private readonly provider: ImageProvider,
  ) {}

  async assertSystemAdmin(accountId: string): Promise<void> {
    if (!(await this.images.isSystemAdmin(accountId)))
      throw new ForbiddenException('KHONG_DU_QUYEN');
  }

  // `purpose` do route quyết định (không bao giờ từ client): mặc định ảnh chuyên khoa; ảnh bài viết đi thư mục riêng.
  async upload(
    accountId: string,
    data: Buffer,
    filename: string,
    purpose: UploadPurpose = 'ChuyenKhoa',
  ): Promise<{ uploadId: string; url: string; expiresAt: string }> {
    await this.assertSystemAdmin(accountId);
    if (!this.provider.configured) throw new ServiceUnavailableException();
    const processed = await this.processor.process(data, filename);
    const folder =
      purpose === 'BaiViet'
        ? this.provider.articlePrefix
        : this.provider.prefix;
    return this.store(accountId, processed, folder, purpose);
  }

  // Ảnh đại diện: mọi vai trò tự tải ảnh CỦA MÌNH nên không kiểm quyền quản trị; `accountId` luôn lấy từ access token ở tầng gọi.
  async uploadAvatar(
    accountId: string,
    data: Buffer,
    filename: string,
  ): Promise<{ uploadId: string; url: string; expiresAt: string }> {
    if (!this.provider.configured) throw new ServiceUnavailableException();
    const processed = await this.processor.processAvatar(data, filename);
    return this.store(
      accountId,
      processed,
      this.provider.avatarPrefix,
      'AnhDaiDien',
    );
  }

  // Ghi sổ cái TRƯỚC khi gọi Cloudinary, chỉ trả thành công sau khi xác nhận vào DB.
  private async store(
    accountId: string,
    processed: Buffer,
    folder: string,
    purpose: UploadPurpose,
  ): Promise<{ uploadId: string; url: string; expiresAt: string }> {
    const uploadId = randomUUID();
    const publicId = `${folder}/${uploadId}`;
    const now = new Date(Math.floor(Date.now() / 1000) * 1000);
    const expires = new Date(now.getTime() + P.pendingMs);
    await this.images.createPending(
      uploadId,
      publicId,
      accountId,
      now,
      expires,
      purpose,
    );
    let url: string;
    try {
      url = await this.provider.upload(processed, publicId);
    } catch (error) {
      await this.images.markUnknown(uploadId);
      throw error;
    }
    await this.images.confirm(
      uploadId,
      url,
      new Date(Math.floor(Date.now() / 1000) * 1000),
    );
    return { uploadId, url, expiresAt: expires.toISOString() };
  }
}

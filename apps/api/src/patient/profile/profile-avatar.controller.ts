import {
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Inject,
  Put,
  Res,
  StreamableFile,
  UploadedFile,
} from '@nestjs/common';
import type { Response } from 'express';
import {
  CurrentUser,
  type AuthenticatedUser,
} from '../../auth/decorators/current-user.decorator.js';
import { Roles } from '../../auth/decorators/roles.decorator.js';
import { AppException } from '../../common/errors/app.exception.js';
import { ImageUpload } from '../../common/upload/upload.controller.js';
import { AVATAR_IMAGE_POLICY } from '../../common/upload/upload-policy.js';
import {
  AvatarRateLimitedError,
  ProfileAvatarService,
} from './profile-avatar.service.js';

// Ảnh đại diện của chính mình (đảo Q4 của PLAN patient): PUT tải lên hoặc thay, DELETE bỏ, GET xem. Cả bốn vai trò, `@Roles` ghi rõ trên từng route (QP-08).
// Tài khoản CHỈ lấy từ access token: không khai @Query/@Param/@Body, multipart không nhận trường nào ngoài tệp `file`.
// Ảnh không công khai: không có route nào nhận mã tài khoản hay mã ảnh, nên không xem được ảnh của người khác.
@Controller('profile/avatar')
export class ProfileAvatarController {
  constructor(
    @Inject(ProfileAvatarService)
    private readonly avatars: ProfileAvatarService,
  ) {}

  @Put()
  @Roles('BenhNhan', 'BacSi', 'LeTan', 'QuanTriVien')
  @Header('Cache-Control', 'no-store')
  @ImageUpload(AVATAR_IMAGE_POLICY.inputBytes)
  async replace(
    @CurrentUser() user: AuthenticatedUser,
    @UploadedFile() file: { buffer: Buffer; originalname: string } | undefined,
    @Res({ passthrough: true }) res: Response,
  ) {
    if (!file) throw new AppException(400, 'ANH_KHONG_HOP_LE');
    try {
      return await this.avatars.replace(
        user.accountId,
        file.buffer,
        file.originalname,
      );
    } catch (error) {
      if (error instanceof AvatarRateLimitedError)
        res.setHeader('Retry-After', String(error.retryAfterSeconds));
      throw error;
    }
  }

  @Delete()
  @HttpCode(204)
  @Roles('BenhNhan', 'BacSi', 'LeTan', 'QuanTriVien')
  async remove(@CurrentUser() user: AuthenticatedUser): Promise<void> {
    await this.avatars.remove(user.accountId);
  }

  // 204 khi chưa có ảnh (không phải 404): trang hỏi ảnh ở mọi lần mở nên "chưa có" là trường hợp bình thường.
  @Get()
  @Roles('BenhNhan', 'BacSi', 'LeTan', 'QuanTriVien')
  async read(
    @CurrentUser() user: AuthenticatedUser,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile | undefined> {
    // Dữ liệu cá nhân: đặt trước khi gọi service để nhánh lỗi cũng có
    res.setHeader('Cache-Control', 'private, no-store');
    const image = await this.avatars.read(user.accountId);
    if (!image) {
      res.status(204);
      return undefined;
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return new StreamableFile(image.data, {
      type: image.contentType,
      length: image.data.length,
    });
  }
}

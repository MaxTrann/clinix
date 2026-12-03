import {
  applyDecorators,
  CallHandler,
  Controller,
  ExecutionContext,
  GatewayTimeoutException,
  Inject,
  Injectable,
  NestInterceptor,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Observable, catchError, finalize, throwError, timeout } from 'rxjs';
import {
  CurrentUser,
  type AuthenticatedUser,
} from '../../auth/decorators/current-user.decorator.js';
import { Roles } from '../../auth/decorators/roles.decorator.js';
import { RequireAdminScope } from '../../rbac/decorators/require-admin-scope.decorator.js';
import { AppException } from '../errors/app.exception.js';
import type { UploadPurpose } from './anh-tai-len.entity.js';
import { UploadCapacity } from './upload-capacity.js';
import { SPECIALTY_IMAGE_POLICY as P } from './upload-policy.js';
import { UploadService } from './upload.service.js';

@Injectable()
export class UploadCapacityInterceptor implements NestInterceptor {
  constructor(
    @Inject(UploadCapacity) private readonly capacity: UploadCapacity,
  ) {}

  intercept(
    _context: ExecutionContext,
    next: CallHandler,
  ): Observable<unknown> {
    const release = this.capacity.acquire();
    return next.handle().pipe(finalize(release));
  }
}

@Injectable()
export class UploadDeadlineInterceptor implements NestInterceptor {
  intercept(
    _context: ExecutionContext,
    next: CallHandler,
  ): Observable<unknown> {
    // Đặt sau FileInterceptor: deadline xử lý tính từ lúc nhận xong multipart.
    return next.handle().pipe(
      timeout({ first: P.requestMs }),
      catchError((error: unknown) =>
        throwError(() =>
          error instanceof Error && error.name === 'TimeoutError'
            ? new GatewayTimeoutException()
            : error,
        ),
      ),
    );
  }
}

interface ImageFile {
  buffer: Buffer;
  originalname: string;
}

// Mọi route nhận ảnh dùng CHUNG ba interceptor: đếm đồng thời toàn app (tối đa 2, qua `UploadCapacity`), multipart đúng một tệp ≤ `inputBytes`, hạn xử lý.
// Ảnh chuyên khoa và ảnh bài viết giữ trần mặc định 10 MB; ảnh đại diện người dùng truyền trần 5 MB.
export const ImageUpload = (inputBytes: number = P.inputBytes) =>
  applyDecorators(
    UseInterceptors(
      UploadCapacityInterceptor,
      FileInterceptor('file', {
        limits: {
          fileSize: inputBytes,
          files: 1,
          fields: 0,
          parts: 1,
          headerPairs: 32,
        },
      }),
      UploadDeadlineInterceptor,
    ),
  );

@Controller('admin/uploads')
@Roles('QuanTriVien')
@RequireAdminScope('ToanHeThong')
export class UploadController {
  constructor(@Inject(UploadService) private readonly uploads: UploadService) {}

  @Post('specialty-image')
  @ImageUpload()
  async upload(
    @CurrentUser() user: AuthenticatedUser,
    @UploadedFile() file: ImageFile | undefined,
  ) {
    return this.accept(user, file);
  }

  // article B4: ảnh đại diện bài viết; cùng quyền (Toàn hệ thống), cùng giới hạn, thư mục Cloudinary riêng và mục đích `BaiViet`.
  @Post('article-image')
  @ImageUpload()
  async uploadArticleImage(
    @CurrentUser() user: AuthenticatedUser,
    @UploadedFile() file: ImageFile | undefined,
  ) {
    return this.accept(user, file, 'BaiViet');
  }

  // Route chuyên khoa vẫn gọi `upload` với đúng ba đối số (mục đích mặc định `ChuyenKhoa`).
  private accept(
    user: AuthenticatedUser,
    file: ImageFile | undefined,
    purpose?: UploadPurpose,
  ) {
    if (!file) throw new AppException(400, 'ANH_KHONG_HOP_LE');
    return purpose === undefined
      ? this.uploads.upload(user.accountId, file.buffer, file.originalname)
      : this.uploads.upload(
          user.accountId,
          file.buffer,
          file.originalname,
          purpose,
        );
  }
}

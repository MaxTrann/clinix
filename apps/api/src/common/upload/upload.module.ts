import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { RbacModule } from '../../rbac/rbac.module.js';
import { CloudinaryImageProvider } from './cloudinary-image.provider.js';
import { ImageProvider } from './image-provider.js';
import { ImageProcessor } from './image-processor.js';
import { UploadCapacityModule } from './upload-capacity.js';
import { readUploadConfig } from './upload-config.js';
import { UploadCleanupService } from './upload-cleanup.service.js';
import {
  UploadCapacityInterceptor,
  UploadController,
  UploadDeadlineInterceptor,
} from './upload.controller.js';
import { UploadRepository } from './upload.repository.js';
import { UploadService } from './upload.service.js';

@Module({
  imports: [RbacModule, UploadCapacityModule],
  controllers: [UploadController],
  providers: [
    ImageProcessor,
    UploadRepository,
    UploadService,
    UploadCleanupService,
    UploadCapacityInterceptor,
    UploadDeadlineInterceptor,
    {
      provide: ImageProvider,
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        new CloudinaryImageProvider(
          readUploadConfig({
            NODE_ENV: config.get<string>('NODE_ENV'),
            CLOUDINARY_CLOUD_NAME: config.get<string>('CLOUDINARY_CLOUD_NAME'),
            CLOUDINARY_API_KEY: config.get<string>('CLOUDINARY_API_KEY'),
            CLOUDINARY_API_SECRET: config.get<string>('CLOUDINARY_API_SECRET'),
            CLOUDINARY_UPLOAD_PREFIX: config.get<string>(
              'CLOUDINARY_UPLOAD_PREFIX',
            ),
            CLOUDINARY_UPLOAD_PREFIX_ARTICLES: config.get<string>(
              'CLOUDINARY_UPLOAD_PREFIX_ARTICLES',
            ),
            CLOUDINARY_UPLOAD_PREFIX_AVATARS: config.get<string>(
              'CLOUDINARY_UPLOAD_PREFIX_AVATARS',
            ),
          }),
        ),
    },
  ],
  // ImageProcessor: chat B4 dùng lại để xử lý ảnh đính kèm (cùng policy ảnh: tĩnh, ≤ 25 megapixel, ra ≤ 2 MB, bỏ metadata)
  // UploadCapacityModule và ImageProvider: module patient dùng lại cho ảnh đại diện (cùng bộ đếm đồng thời, cùng nhà cung cấp)
  exports: [
    UploadService,
    UploadRepository,
    ImageProcessor,
    ImageProvider,
    UploadCapacityModule,
  ],
})
export class UploadModule {}

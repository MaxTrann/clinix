export abstract class ImageProvider {
  abstract readonly configured: boolean;
  /** Thư mục Cloudinary của ảnh chuyên khoa (`CLOUDINARY_UPLOAD_PREFIX`). */
  abstract readonly prefix: string;
  /** Thư mục RIÊNG của ảnh đại diện bài viết (`CLOUDINARY_UPLOAD_PREFIX_ARTICLES`; article B4). */
  abstract readonly articlePrefix: string;
  abstract upload(data: Buffer, publicId: string): Promise<string>;
  abstract delete(publicId: string): Promise<void>;
}

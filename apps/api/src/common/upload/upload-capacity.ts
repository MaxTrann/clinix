import {
  Injectable,
  Module,
  ServiceUnavailableException,
} from '@nestjs/common';
import { SPECIALTY_IMAGE_POLICY as P } from './upload-policy.js';

// Số lượt xử lý ảnh đang chạy của CẢ ỨNG DỤNG (tối đa `concurrent`). Phải nằm trong một provider dùng chung, không nằm trong interceptor:
// Nest tạo một bản interceptor cho MỖI module dùng nó, nên đếm trong interceptor thì route ở module khác (ảnh đại diện) có bộ đếm riêng (AVA-08).
@Injectable()
export class UploadCapacity {
  private active = 0;

  /** Giữ một chỗ; hết chỗ thì 503. Trả về hàm trả chỗ, gọi đúng một lần. */
  acquire(): () => void {
    if (this.active >= P.concurrent) throw new ServiceUnavailableException();
    this.active++;
    return () => {
      this.active--;
    };
  }
}

@Module({ providers: [UploadCapacity], exports: [UploadCapacity] })
export class UploadCapacityModule {}

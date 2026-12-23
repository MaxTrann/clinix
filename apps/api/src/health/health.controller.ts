import {
  Controller,
  Get,
  Inject,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { Public } from '../auth/decorators/public.decorator.js';

// Hạn chót cho `SELECT 1`. HEALTHCHECK của Docker chờ 5 giây (apps/api/Dockerfile), nên API phải tự trả 503 sớm hơn;
// nếu không, truy vấn treo sẽ kéo dài tới khi mysql2 tự hết hạn và Docker/CD chỉ thấy "không phản hồi".
export const HEALTH_DB_TIMEOUT_MS = 3000;

export const HEALTH_DB_TIMEOUT_CODE = 'HEALTH_DB_TIMEOUT';

class HealthTimeoutError extends Error {
  readonly code = HEALTH_DB_TIMEOUT_CODE;
}

// Chạy promise kèm hạn chót. Bộ hẹn giờ luôn được dọn (finally) và `unref` để không giữ tiến trình/test sống.
async function withDeadline<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new HealthTimeoutError()), ms);
    timer.unref();
  });
  try {
    return await Promise.race([promise, deadline]);
  } finally {
    clearTimeout(timer);
  }
}

// Chỉ lấy MÃ lỗi (ví dụ ECONNREFUSED) để ghi log. Thông điệp của MySQL có thể chứa tên máy hoặc tên người dùng nên không bao giờ
// được ghi; mã lạ (không đúng dạng chữ hoa/số/gạch dưới) cũng bị bỏ để không chèn chữ tùy ý vào log.
function errorCodeOf(err: unknown): string {
  const code: unknown =
    typeof err === 'object' && err !== null
      ? Reflect.get(err, 'code')
      : undefined;
  return typeof code === 'string' && /^[A-Z0-9_]{1,64}$/.test(code)
    ? code
    : 'UNKNOWN';
}

// @Public: guard đăng nhập toàn cục (task A4) mặc định chặn mọi route, mà HEALTHCHECK của Docker và bước kiểm sau deploy
// gọi /health không có token.
@Public()
@Controller('health')
export class HealthController {
  private readonly logger = new Logger(HealthController.name);

  constructor(@Inject(DataSource) private readonly dataSource: DataSource) {}

  // Dockerfile (HEALTHCHECK), bước kiểm tra sau deploy (CD) và UptimeRobot đều gọi GET /health và chỉ nhìn mã HTTP:
  // 200 khi MySQL trả lời `SELECT 1`, 503 khi lỗi hoặc quá hạn. Khoá `status` giữ nguyên để nơi đọc cũ không vỡ.
  @Get()
  async check(): Promise<{ status: 'ok'; db: 'up' }> {
    try {
      await withDeadline(
        this.dataSource.query('SELECT 1'),
        HEALTH_DB_TIMEOUT_MS,
      );
    } catch (err) {
      this.logger.warn(`Kiểm tra CSDL thất bại, mã lỗi: ${errorCodeOf(err)}`);
      // Không kèm thông điệp gốc: AllExceptionsFilter đổi mọi 5xx thành thân chuẩn, không lộ chi tiết.
      throw new ServiceUnavailableException();
    }
    return { status: 'ok', db: 'up' };
  }
}

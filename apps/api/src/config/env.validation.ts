import { readUploadConfig } from '../common/upload/upload-config.js';
import 'reflect-metadata'; // class-transformer cần Reflect.getMetadata, kể cả khi chạy ngoài Nest (ví dụ test)
import { Transform, plainToInstance } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  Min,
  MinLength,
  validateSync,
} from 'class-validator';
import { isSafeMailAddress } from '../mail/mail-safety.js';
import {
  AI_API_KEY_PATTERN,
  AI_DEFAULTS,
  AI_LAYER_TIMEOUT_RANGE,
  AI_MODEL_PATTERN,
  AI_TOTAL_TIMEOUT_MAX_MS,
  MIN_ATTEMPT_MS,
} from '../chatbot/chatbot.constants.js';
import { chatbotProblems } from '../chatbot/config/chatbot-env-problems.js';

// Biến môi trường mà API đọc. Biến của các task sau (JWT, SMTP…) được thêm khi task đó cần.
export class EnvironmentVariables {
  @IsIn(['development', 'test', 'staging', 'production'])
  NODE_ENV: string = 'development';

  @IsIn(['Asia/Ho_Chi_Minh'], {
    message: 'TZ phải là Asia/Ho_Chi_Minh',
  })
  TZ: string = 'Asia/Ho_Chi_Minh';

  @IsInt()
  @Min(1)
  @Max(65535)
  API_PORT: number = 3000;

  // --- Kết nối MySQL. Tái dùng tên biến của container db trong .env để không nhân đôi mật khẩu.
  @IsString()
  @IsNotEmpty()
  DB_HOST: string = '127.0.0.1';

  @IsInt()
  @Min(1)
  @Max(65535)
  DB_PORT: number = 3306;

  @IsString()
  @IsNotEmpty()
  MYSQL_DATABASE!: string;

  @IsString()
  @IsNotEmpty()
  MYSQL_USER!: string;

  @IsString()
  @IsNotEmpty()
  MYSQL_PASSWORD!: string;

  // Múi giờ của driver VÀ của session MySQL (Q43 của module admin): giờ Việt Nam
  @Matches(/^[+-]\d{2}:\d{2}$/, { message: 'DB_TIMEZONE phải có dạng +07:00' })
  DB_TIMEZONE: string = '+07:00';

  // true thì API tự chạy các migration chưa áp dụng khi khởi động (tiện cho dev/demo, xem docs/TECH_DEBT.md)
  // Lấy giá trị gốc (obj[key]) vì chuyển kiểu ngầm sẽ biến chuỗi 'false' thành true.
  @Transform(
    ({ obj, key }: { obj: Record<string, unknown>; key: string }) =>
      obj[key] === true || obj[key] === 'true',
  )
  @IsBoolean()
  DB_MIGRATIONS_RUN: boolean = false;

  // --- Xác thực (task A3). Mỗi loại token một khoá riêng (SE-06); ràng buộc "khác nhau" nằm ở crossFieldProblems.
  // Ký access token (JWT, HS256). Tối thiểu 32 ký tự để không dùng nhầm chuỗi quá ngắn.
  @IsString()
  @MinLength(32)
  JWT_ACCESS_SECRET!: string;

  // Ký (HMAC) refresh token, không dùng cho JWT
  @IsString()
  @MinLength(32)
  JWT_REFRESH_SECRET!: string;

  // Cookie refresh token có thuộc tính Secure hay không. Mặc định BẬT; chỉ tắt được khi NODE_ENV=development (N5, SE-09).
  // Chỉ nhận đúng 'true'/'false': gõ nhầm thì báo lỗi chứ không lặng lẽ thành giá trị khác.
  @Transform(({ obj, key }: { obj: Record<string, unknown>; key: string }) => {
    const raw = obj[key];
    if (raw === undefined || raw === '' || raw === true || raw === 'true')
      return true;
    if (raw === false || raw === 'false') return false;
    return raw;
  })
  @IsBoolean()
  COOKIE_SECURE: boolean = true;

  // Origin của web, ví dụ http://localhost:5173. /auth/refresh và /auth/logout chỉ nhận request có header Origin đúng bằng giá trị này.
  @IsString()
  @IsNotEmpty()
  WEB_ORIGIN!: string;

  // --- Mã OTP (task A2, quyết định S3). Khoá HMAC của mã OTP, RIÊNG với khoá JWT (SE-06). Bắt buộc khi NODE_ENV khác development;
  // ở development bỏ trống thì OtpService dùng khoá ngẫu nhiên cho từng lần khởi động (khởi động lại làm mã OTP đang chờ mất hiệu lực).
  // Khi đặt: tối thiểu 32 ký tự và khác hai khoá JWT (kiểm ở crossFieldProblems). Tên biến khớp quy tắc của collectSecretValues (P5)
  // nên giá trị bị che khỏi log.
  @Transform(emptyToUndefined)
  @IsOptional()
  @IsString()
  @MinLength(32)
  OTP_HMAC_SECRET?: string;

  // --- Quên mật khẩu (task A11, quyết định S2). Khoá ký resetToken, RIÊNG với hai khoá JWT và khoá HMAC của OTP (SE-06). Cùng quy tắc OTP_HMAC_SECRET:
  // bắt buộc khi NODE_ENV khác development; ở development bỏ trống thì ResetTokenService dùng khoá ngẫu nhiên cho từng lần khởi động (khởi động lại thì
  // resetToken đang giữ mất hiệu lực, tối đa 10 phút). Khi đặt: tối thiểu 32 ký tự và khác ba khoá kia (kiểm ở crossFieldProblems). Tên biến khớp
  // quy tắc của collectSecretValues (P5) nên giá trị bị che khỏi log.
  @Transform(emptyToUndefined)
  @IsOptional()
  @IsString()
  @MinLength(32)
  JWT_RESET_SECRET?: string;

  // --- Gửi email (task P4). Dev/test: bỏ trống cả ba SMTP_HOST/SMTP_USER/SMTP_PASS thì MailService báo NOT_CONFIGURED khi gửi.
  // Staging/production: bắt buộc (kiểm ở crossFieldProblems), thiếu thì API không khởi động. Biến để trống ('') coi như không đặt.
  @Transform(emptyToUndefined)
  @IsOptional()
  @IsString()
  @Matches(/^[A-Za-z0-9.-]+$/, {
    message:
      'SMTP_HOST phải là tên máy chủ (chữ, số, dấu chấm, gạch ngang), không kèm cổng hay đường dẫn',
  })
  SMTP_HOST?: string;

  // 465 = TLS ngay từ đầu; cổng khác (587…) bắt buộc STARTTLS. Không có chế độ không mã hoá (mail/mail-config.ts)
  @Transform(({ obj, key }: { obj: Record<string, unknown>; key: string }) => {
    const raw = obj[key];
    return raw === undefined || raw === '' ? 465 : Number(raw);
  })
  @IsInt()
  @Min(1)
  @Max(65535)
  SMTP_PORT: number = 465;

  @Transform(emptyToUndefined)
  @IsOptional()
  @IsString()
  @Matches(/^[^\r\n\0]+$/, {
    message: 'SMTP_USER không được chứa ký tự xuống dòng',
  })
  SMTP_USER?: string;

  // Mật khẩu ứng dụng Gmail (App Password). Tên biến khớp quy tắc của logger P5 (collectSecretValues) nên được che khỏi log.
  @Transform(emptyToUndefined)
  @IsOptional()
  @IsString()
  @Matches(/^[^\r\n\0]+$/, {
    message: 'SMTP_PASS không được chứa ký tự xuống dòng',
  })
  SMTP_PASS?: string;

  @Transform(({ obj, key }: { obj: Record<string, unknown>; key: string }) => {
    const raw = obj[key];
    return raw === undefined || raw === '' ? 'CLINIX' : raw;
  })
  @IsString()
  @Length(1, 100)
  @Matches(/^[^\p{Cc}\p{Zl}\p{Zp}]+$/u, {
    message: 'MAIL_FROM_NAME không được chứa ký tự điều khiển',
  })
  MAIL_FROM_NAME: string = 'CLINIX';

  // Mặc định bằng SMTP_USER (Gmail gửi bằng đúng tài khoản đã đăng nhập). Kiểm ở crossFieldProblems.
  @Transform(emptyToUndefined)
  @IsOptional()
  @IsString()
  MAIL_FROM_ADDRESS?: string;

  // Địa chỉ hỗ trợ in trong thư (N8, G4). Không đặt thì mẫu thư bỏ dòng hỗ trợ.
  @Transform(emptyToUndefined)
  @IsOptional()
  @IsString()
  MAIL_SUPPORT_ADDRESS?: string;

  @Transform(emptyToUndefined)
  @IsOptional()
  @IsString()
  CLOUDINARY_CLOUD_NAME?: string;
  @Transform(emptyToUndefined)
  @IsOptional()
  @IsString()
  CLOUDINARY_API_KEY?: string;
  @Transform(emptyToUndefined)
  @IsOptional()
  @IsString()
  CLOUDINARY_API_SECRET?: string;
  @Transform(emptyToUndefined)
  @IsOptional()
  @IsString()
  CLOUDINARY_UPLOAD_PREFIX?: string;
  // article B4: thư mục riêng của ảnh đại diện bài viết; trống = clinix/<NODE_ENV>/articles (hình thức kiểm ở readUploadConfig).
  @Transform(emptyToUndefined)
  @IsOptional()
  @IsString()
  CLOUDINARY_UPLOAD_PREFIX_ARTICLES?: string;

  // --- Liên kết kích hoạt nhân sự (task B14 của module admin; PLAN admin 5.1; quyết định Q22, Q23). Giá trị sai (không phải số nguyên,
  // ngoài miền, hay để trống) thì API KHÔNG khởi động; thông báo chỉ nêu tên biến. Miền [đề xuất].
  // Hạn của liên kết (giờ) tính từ lúc tạo; liên kết đã tạo giữ hạn cũ khi đổi giá trị (hạn nằm ở ma_xac_thuc.het_han_luc).
  @IsInt()
  @Min(1)
  @Max(168)
  STAFF_ACTIVATION_TTL_HOURS: number = 24;

  // Gửi lại: hàng mới phải cách hàng mới nhất ít nhất chừng này giây (đúng bằng thì được).
  @IsInt()
  @Min(1)
  @Max(3600)
  STAFF_ACTIVATION_RESEND_MIN_SECONDS: number = 60;

  // Gửi lại: tối đa chừng này liên kết trong 1 giờ, tính cả lần gửi đầu và lần gửi lỗi.
  @IsInt()
  @Min(1)
  @Max(60)
  STAFF_ACTIVATION_RESEND_MAX_PER_HOUR: number = 5;

  // --- Kho tệp đính kèm của chat (chat P3; PLAN chat 5.8, Q5). Thư mục gốc, đường dẫn TUYỆT ĐỐI; trong container là `/data/chat` (volume `chat-files`,
  // hai file compose đặt sẵn). Development/test bỏ trống ⇒ `.chat-files` trong thư mục chạy API (đã có trong .gitignore). Staging/production bắt buộc.
  // Luật bắt buộc và tuyệt đối nằm ở `chat/attachments/chat-files-dir.ts`, kiểm khi dựng kho lúc khởi động (cùng lúc kiểm ghi được).
  @Transform(emptyToUndefined)
  @IsOptional()
  @IsString()
  CHAT_FILES_DIR?: string;

  // --- Trợ lý AI (chatbot P1; PLAN chatbot 5.13). TẤT CẢ tuỳ chọn và để trống = mặc định, kể cả biến số (khác STAFF_ACTIVATION_*): staging tự triển khai
  // từ main khi .env chưa có biến AI nào mà API vẫn phải khởi động. Giá trị sai thì API KHÔNG khởi động; thông báo chỉ nêu TÊN biến, không in giá trị.
  // Tên GROQ_API_KEY, GEMINI_API_KEY khớp quy tắc của collectSecretValues (P5) nên giá trị bị che khỏi log. KHÔNG đặt tiền tố VITE_ cho biến khoá.
  // Luật cần nhiều biến hay NODE_ENV (địa chỉ, trần mỗi phút so với mỗi ngày) nằm ở chatbot/config/chatbot-env-problems.ts.
  @Transform(booleanDefaultTrue)
  @IsBoolean()
  AI_ENABLED: boolean = AI_DEFAULTS.enabled;

  @Transform(emptyToUndefined)
  @IsOptional()
  @IsString()
  @Matches(AI_API_KEY_PATTERN, {
    message:
      'GROQ_API_KEY chỉ gồm ký tự ASCII in được, không khoảng trắng, tối đa 512 ký tự',
  })
  GROQ_API_KEY?: string;

  @Transform(emptyToUndefined)
  @IsOptional()
  @IsString()
  @Matches(AI_API_KEY_PATTERN, {
    message:
      'GEMINI_API_KEY chỉ gồm ký tự ASCII in được, không khoảng trắng, tối đa 512 ký tự',
  })
  GEMINI_API_KEY?: string;

  // Model đã ngừng (gemini-2.0-flash, llama-3.1-8b-instant) KHÔNG làm API dừng: chỉ có cảnh báo lúc khởi động (T4, ChatbotModule)
  @Transform(stringOrDefault(AI_DEFAULTS.groqModel))
  @IsString()
  @Matches(AI_MODEL_PATTERN, {
    message: 'GROQ_MODEL chỉ gồm chữ, số và . _ / : - (tối đa 100 ký tự)',
  })
  GROQ_MODEL: string = AI_DEFAULTS.groqModel;

  @Transform(stringOrDefault(AI_DEFAULTS.geminiModel))
  @IsString()
  @Matches(AI_MODEL_PATTERN, {
    message: 'GEMINI_MODEL chỉ gồm chữ, số và . _ / : - (tối đa 100 ký tự)',
  })
  GEMINI_MODEL: string = AI_DEFAULTS.geminiModel;

  // Địa chỉ GỐC (chưa gồm /chat/completions hay /interactions). Hình dạng được kiểm ở chatbotProblems.
  @Transform(stringOrDefault(AI_DEFAULTS.groqBaseUrl))
  @IsString()
  GROQ_BASE_URL: string = AI_DEFAULTS.groqBaseUrl;

  @Transform(stringOrDefault(AI_DEFAULTS.geminiBaseUrl))
  @IsString()
  GEMINI_BASE_URL: string = AI_DEFAULTS.geminiBaseUrl;

  // Thời gian chờ MỘT lần thử của từng lớp (mili giây)
  @Transform(numberOrDefault(AI_DEFAULTS.groqTimeoutMs))
  @IsInt()
  @Min(AI_LAYER_TIMEOUT_RANGE.min)
  @Max(AI_LAYER_TIMEOUT_RANGE.max)
  AI_GROQ_TIMEOUT_MS: number = AI_DEFAULTS.groqTimeoutMs;

  @Transform(numberOrDefault(AI_DEFAULTS.geminiTimeoutMs))
  @IsInt()
  @Min(AI_LAYER_TIMEOUT_RANGE.min)
  @Max(AI_LAYER_TIMEOUT_RANGE.max)
  AI_GEMINI_TIMEOUT_MS: number = AI_DEFAULTS.geminiTimeoutMs;

  // Hạn chót tổng của cả chuỗi (Q8). Phải nhỏ hơn 45 giây của web (T3) và đủ cho ít nhất một lần thử (MIN_ATTEMPT_MS).
  @Transform(numberOrDefault(AI_DEFAULTS.totalTimeoutMs))
  @IsInt()
  @Min(MIN_ATTEMPT_MS)
  @Max(AI_TOTAL_TIMEOUT_MAX_MS)
  AI_TOTAL_TIMEOUT_MS: number = AI_DEFAULTS.totalTimeoutMs;

  @Transform(numberOrDefault(AI_DEFAULTS.cooldownSeconds))
  @IsInt()
  @Min(1)
  @Max(3600)
  AI_COOLDOWN_SECONDS: number = AI_DEFAULTS.cooldownSeconds;

  // Q7: khai ở P1, dùng ở chatbot B1
  @Transform(numberOrDefault(AI_DEFAULTS.ipPerMinute))
  @IsInt()
  @Min(1)
  @Max(60)
  AI_IP_PER_MINUTE: number = AI_DEFAULTS.ipPerMinute;

  @Transform(numberOrDefault(AI_DEFAULTS.ipPerDay))
  @IsInt()
  @Min(1)
  @Max(10_000)
  AI_IP_PER_DAY: number = AI_DEFAULTS.ipPerDay;

  @Transform(numberOrDefault(AI_DEFAULTS.maxConcurrent))
  @IsInt()
  @Min(1)
  @Max(50)
  AI_MAX_CONCURRENT: number = AI_DEFAULTS.maxConcurrent;

  // Trần lời gọi mỗi phút của từng nhà cung cấp (PLAN 5.10); chỉnh theo hạn mức đo được ở X1 (M7)
  @Transform(numberOrDefault(AI_DEFAULTS.groqPerMinute))
  @IsInt()
  @Min(1)
  @Max(600)
  AI_GROQ_PER_MINUTE: number = AI_DEFAULTS.groqPerMinute;

  @Transform(numberOrDefault(AI_DEFAULTS.geminiPerMinute))
  @IsInt()
  @Min(1)
  @Max(600)
  AI_GEMINI_PER_MINUTE: number = AI_DEFAULTS.geminiPerMinute;
}

// Biến môi trường để trống (SMTP_HOST=) là "không đặt", không phải chuỗi rỗng
function emptyToUndefined({
  obj,
  key,
}: {
  obj: Record<string, unknown>;
  key: string;
}): unknown {
  return obj[key] === '' ? undefined : obj[key];
}

// Biến số của khối AI_… : không đặt hay để trống là giá trị mặc định (số sai thì để nguyên `Number(raw)` cho @IsInt báo lỗi theo TÊN biến)
function numberOrDefault(fallback: number) {
  return ({ obj, key }: { obj: Record<string, unknown>; key: string }) => {
    const raw = obj[key];
    return raw === undefined || raw === '' ? fallback : Number(raw);
  };
}

function stringOrDefault(fallback: string) {
  return ({ obj, key }: { obj: Record<string, unknown>; key: string }) => {
    const raw = obj[key];
    return raw === undefined || raw === '' ? fallback : raw;
  };
}

// AI_ENABLED: chỉ nhận đúng 'true'/'false' (gõ nhầm thì báo lỗi); lấy giá trị gốc vì chuyển kiểu ngầm biến 'false' thành true
function booleanDefaultTrue({
  obj,
  key,
}: {
  obj: Record<string, unknown>;
  key: string;
}): unknown {
  const raw = obj[key];
  if (raw === undefined || raw === '') return AI_DEFAULTS.enabled;
  if (raw === true || raw === 'true') return true;
  if (raw === false || raw === 'false') return false;
  return raw;
}

// Một origin chuẩn: http(s)://host[:port], không đường dẫn, không dấu / ở cuối
function isOrigin(value: string): boolean {
  try {
    const url = new URL(value);
    return (
      (url.protocol === 'http:' || url.protocol === 'https:') &&
      url.origin === value
    );
  } catch {
    return false;
  }
}

// Các ràng buộc liên quan nhiều biến, chỉ kiểm khi các biến đó đã đúng kiểu (lỗi từng biến đã được báo riêng)
function crossFieldProblems(env: EnvironmentVariables): string[] {
  const problems: string[] = [];
  const { JWT_ACCESS_SECRET: access, JWT_REFRESH_SECRET: refresh } = env;
  if (typeof access === 'string' && access !== '' && access === refresh) {
    problems.push(
      'JWT_REFRESH_SECRET: phải khác JWT_ACCESS_SECRET (mỗi loại token một khoá riêng)',
    );
  }
  if (env.COOKIE_SECURE === false && env.NODE_ENV !== 'development') {
    problems.push(
      'COOKIE_SECURE: chỉ được đặt false khi NODE_ENV=development (cookie đăng nhập phải Secure ở môi trường khác)',
    );
  }
  if (
    typeof env.WEB_ORIGIN === 'string' &&
    env.WEB_ORIGIN !== '' &&
    !isOrigin(env.WEB_ORIGIN)
  ) {
    problems.push(
      'WEB_ORIGIN: phải là một origin dạng http(s)://host[:port], không có đường dẫn hay dấu / ở cuối',
    );
  }
  problems.push(...otpProblems(env));
  problems.push(...resetProblems(env));
  problems.push(...mailProblems(env));
  problems.push(...chatbotProblems(env));
  return problems;
}

// Khoá HMAC của OTP (task A2). Thông báo chỉ nêu TÊN biến, không bao giờ in giá trị.
function otpProblems(env: EnvironmentVariables): string[] {
  const problems: string[] = [];
  const secret = env.OTP_HMAC_SECRET;
  if (typeof secret !== 'string' || secret === '') {
    // Chỉ development mới được bỏ trống (khi đó OtpService dùng khoá ngẫu nhiên theo từng lần khởi động).
    // test dùng khoá cố định từ TEST_AUTH_ENV; staging/production bắt buộc đặt.
    if (env.NODE_ENV !== 'development') {
      problems.push(
        `OTP_HMAC_SECRET: bắt buộc khi NODE_ENV=${env.NODE_ENV} (khoá HMAC của mã OTP)`,
      );
    }
    return problems;
  }
  if (secret === env.JWT_ACCESS_SECRET || secret === env.JWT_REFRESH_SECRET) {
    problems.push(
      'OTP_HMAC_SECRET: phải khác JWT_ACCESS_SECRET và JWT_REFRESH_SECRET (mỗi loại bí mật một khoá riêng)',
    );
  }
  return problems;
}

// Khoá ký resetToken (task A11). Thông báo chỉ nêu TÊN biến, không bao giờ in giá trị. Thông báo của otpProblems giữ nguyên (không nhắc khoá reset),
// nên ràng buộc "khác nhau" với ba khoá kia nằm hết ở đây.
function resetProblems(env: EnvironmentVariables): string[] {
  const secret = env.JWT_RESET_SECRET;
  if (typeof secret !== 'string' || secret === '') {
    // Chỉ development mới được bỏ trống (khi đó ResetTokenService dùng khoá ngẫu nhiên theo từng lần khởi động)
    return env.NODE_ENV === 'development'
      ? []
      : [
          `JWT_RESET_SECRET: bắt buộc khi NODE_ENV=${env.NODE_ENV} (khoá ký resetToken của quên mật khẩu)`,
        ];
  }
  const others = [
    env.JWT_ACCESS_SECRET,
    env.JWT_REFRESH_SECRET,
    env.OTP_HMAC_SECRET,
  ];
  return others.includes(secret)
    ? [
        'JWT_RESET_SECRET: phải khác JWT_ACCESS_SECRET, JWT_REFRESH_SECRET và OTP_HMAC_SECRET (mỗi loại bí mật một khoá riêng)',
      ]
    : [];
}

// Cấu hình gửi email (task P4). Thông báo chỉ nêu TÊN biến, không bao giờ in giá trị (SMTP_PASS là mật khẩu ứng dụng).
function mailProblems(env: EnvironmentVariables): string[] {
  const problems: string[] = [];
  const credentials = {
    SMTP_HOST: env.SMTP_HOST,
    SMTP_USER: env.SMTP_USER,
    SMTP_PASS: env.SMTP_PASS,
  };
  const missing = Object.entries(credentials)
    .filter(([, value]) => typeof value !== 'string' || value === '')
    .map(([name]) => name);

  if (env.NODE_ENV === 'staging' || env.NODE_ENV === 'production') {
    // Thiếu thì OTP không bao giờ gửi được: dừng ngay lúc khởi động thay vì chờ tới lần đăng ký đầu tiên
    for (const name of missing) {
      problems.push(
        `${name}: bắt buộc khi NODE_ENV=${env.NODE_ENV} (cần để gửi email OTP)`,
      );
    }
  } else if (missing.length > 0 && missing.length < 3) {
    problems.push(
      `${missing.join(', ')}: SMTP_HOST, SMTP_USER và SMTP_PASS phải đặt đủ cả ba hoặc bỏ trống cả ba`,
    );
  }

  // Địa chỉ gửi: đặt tường minh thì luôn phải hợp lệ; không đặt thì dùng SMTP_USER nên SMTP_USER phải là địa chỉ email
  if (env.MAIL_FROM_ADDRESS !== undefined) {
    if (!isSafeMailAddress(env.MAIL_FROM_ADDRESS)) {
      problems.push('MAIL_FROM_ADDRESS: phải là một địa chỉ email hợp lệ');
    }
  } else if (missing.length === 0 && !isSafeMailAddress(env.SMTP_USER)) {
    problems.push(
      'MAIL_FROM_ADDRESS: bắt buộc khi SMTP_USER không phải địa chỉ email (mặc định địa chỉ gửi là SMTP_USER)',
    );
  }
  if (
    env.MAIL_SUPPORT_ADDRESS !== undefined &&
    !isSafeMailAddress(env.MAIL_SUPPORT_ADDRESS)
  ) {
    problems.push('MAIL_SUPPORT_ADDRESS: phải là một địa chỉ email hợp lệ');
  }
  return problems;
}

// Kiểm tra lúc khởi động: cấu hình sai thì dừng ngay thay vì chạy với giá trị bậy.
// Chỉ in tên biến và lý do, không in giá trị (đây là chỗ chứa mật khẩu DB và khoá ký token).
export function validateEnv(
  config: Record<string, unknown>,
): EnvironmentVariables {
  const parsed = plainToInstance(EnvironmentVariables, config, {
    enableImplicitConversion: true,
  });
  const problems = validateSync(parsed).map(
    (e) => `${e.property}: ${Object.values(e.constraints ?? {}).join('; ')}`,
  );
  problems.push(...crossFieldProblems(parsed));
  if (problems.length > 0) {
    throw new Error(
      `Cấu hình môi trường không hợp lệ — ${problems.join(' | ')}`,
    );
  }
  readUploadConfig(parsed as unknown as Record<string, unknown>);
  return parsed;
}

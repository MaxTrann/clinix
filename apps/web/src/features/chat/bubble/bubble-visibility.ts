import {
  FORGOT_PASSWORD_PATH,
  LOGIN_PATH,
  REGISTER_PATH,
  ROLE_HOME_PATHS,
  type AuthStatus,
  type VaiTro,
} from '../../auth';

// Trang kích hoạt tài khoản nhân sự (công khai). Chat không import `features/staff-activation` (chỉ `shared/` và `auth`), nên chép giá trị;
// `chat-bubble-route.test.tsx` khoá hằng này bằng `STAFF_ACTIVATION_PATH` thật (nếp `chatbot/widget/visibility.ts`).
export const STAFF_ACTIVATION_PATH_COPY = '/kich-hoat';

// Bong bóng KHÔNG hiện ở các trang này `[đề xuất]`:
// - trang đăng nhập, đăng ký (cả xác minh email), quên mật khẩu, kích hoạt nhân sự: đang làm việc với tài khoản, bảng mời đăng nhập là thừa;
// - cổng của MỌI vai trò (gốc trong `ROLE_HOME_PATHS`): cổng Bệnh nhân đã có mục "Tin nhắn" ở menu, và Figma chỉ vẽ bong bóng ở trang công khai và các bước
//   đặt lịch; Bệnh nhân gõ nhầm đường của cổng nhân sự thì thấy trang 404, không hiện bong bóng và không thăm dò số tin nhắn (WCH-02, CSR-05).
export const BUBBLE_HIDDEN_PREFIXES: readonly string[] = [
  LOGIN_PATH,
  REGISTER_PATH,
  FORGOT_PASSWORD_PATH,
  STAFF_ACTIVATION_PATH_COPY,
  ...Object.values(ROLE_HOME_PATHS),
];

export interface BubbleVisibilityInput {
  status: AuthStatus;
  vaiTro: VaiTro | undefined;
  pathname: string;
}

/**
 * Bong bóng Tin nhắn hiện cho khách (bấm vào thì mời đăng nhập, MH7) và Bệnh nhân. Nhắn tin chỉ dành cho Bệnh nhân đã đăng nhập (2.4.20, 2.4.21 TĐK),
 * nên Bác sĩ, Lễ tân, Quản trị viên không thấy (T12); chưa biết vai (`checking`, `error`) cũng ẩn để nhân sự không thấy nút nhấp nháy lúc tải trang.
 * Chỉ ẩn giao diện: mọi API chat vẫn do máy chủ kiểm vai trò.
 * Hàm này chỉ quyết có VẼ nút hay không; việc ẩn dưới 640 px từ Bước 4 của đặt lịch là CSS (`floatingLauncherNarrowClass`, A-04).
 */
export function isBubbleVisible({
  status,
  vaiTro,
  pathname,
}: BubbleVisibilityInput): boolean {
  // Bộ định tuyến khớp đường dẫn không phân biệt hoa thường
  const path = pathname.toLowerCase();
  const hidden = BUBBLE_HIDDEN_PREFIXES.some(
    (prefix) => path === prefix || path.startsWith(`${prefix}/`),
  );
  if (hidden) return false;
  if (status === 'unauthenticated') return true;
  return status === 'authenticated' && vaiTro === 'BenhNhan';
}

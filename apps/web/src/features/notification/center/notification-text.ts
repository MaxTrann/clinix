import {
  ApiError,
  NetworkError,
  TimeoutError,
} from '../../../shared/api/errors';
import type { VaiTro } from '../../auth';
import type {
  LinkKind,
  NotificationGroup,
  ReadFilter,
} from '../api/notification-types';

// Câu chữ của trang Trung tâm thông báo (notification F2; PLAN 5.11, Đại đồng ý ở Q15, nhóm duyệt khi review). Chọn câu lỗi theo `maLoi`, không theo câu của máy chủ.

export const CENTER_TEXT = {
  // Tiêu đề trang theo Figma 412:2 (mục menu và chuông vẫn là "Thông báo")
  title: 'Trung tâm thông báo',
  tabsLabel: 'Lọc thông báo',
  markAll: 'Đánh dấu tất cả đã đọc',
  markAllPending: 'Đang đánh dấu…',
  markAllFailed: 'Chưa đánh dấu được tất cả. Thử lại sau.',
  markOneFailed: 'Chưa đánh dấu được là đã đọc. Thử lại sau.',
  loading: 'Đang tải thông báo',
  retry: 'Thử lại',
  back: 'Quay lại',
  listLabel: 'Danh sách thông báo',
  detailLabel: 'Chi tiết thông báo',
  unreadMark: 'Chưa đọc',
  pastEnd: 'Trang này không còn thông báo.',
  toLastPage: 'Về trang cuối',
  paginationLabel: 'Phân trang thông báo',
  previousPage: 'Trang trước',
  nextPage: 'Trang sau',
  pageOf: (page: number, count: number) => `Trang ${page}/${count}`,
  chooseHint: 'Chọn một thông báo để xem nội dung đầy đủ',
} as const;

/** Câu chữ của hộp thả xuống ở chuông (Q14 đổi 15/12/2026; theo `NotificationPanel` của Figma Make, câu chữ `[đề xuất]`). */
export const BELL_TEXT = {
  heading: 'Thông báo',
  panelLabel: 'Thông báo mới nhất',
  viewAll: 'Xem tất cả',
  unreadCount: (count: number) => `${count} chưa đọc`,
  announce: 'Bạn có thông báo mới',
} as const;

export const FILTER_LABELS: Record<ReadFilter, string> = {
  'tat-ca': 'Tất cả',
  'chua-doc': 'Chưa đọc',
  'da-doc': 'Đã đọc',
};

export const EMPTY_TEXT: Record<ReadFilter, string> = {
  'tat-ca': 'Bạn chưa có thông báo nào.',
  'chua-doc': 'Bạn không có thông báo chưa đọc.',
  'da-doc': 'Bạn chưa có thông báo đã đọc.',
};

/** Nhãn nhóm trong panel chi tiết; mã lạ (`nhom: null`) ghi "Khác" `[đề xuất]`. */
export const GROUP_LABELS: Record<NotificationGroup | 'Khac', string> = {
  LichHen: 'Lịch hẹn',
  DoiLich: 'Đổi lịch',
  NghiPhep: 'Nghỉ phép',
  LichLamViec: 'Lịch làm việc',
  Vi: 'Ví',
  ChiNhanh: 'Chi nhánh',
  // chat F1
  TinNhan: 'Tin nhắn',
  Khac: 'Khác',
};

/** Chữ mặc định của nút liên kết trong panel, theo kiểu `[đề xuất]`. */
export const LINK_LABELS = {
  LichHen: 'Xem lịch hẹn',
  // 17/12/2026 `[đề xuất]`
  YeuCauDoiLich: 'Xem yêu cầu',
  Vi: 'Xem ví',
  NghiPhep: 'Xem nghỉ phép',
  LichLamViec: 'Xem lịch làm việc',
  ThayDoiChiNhanh: 'Xem trang liên quan',
  // chat F1 `[đề xuất]`
  HoiThoai: 'Mở hội thoại',
} as const;

/**
 * Chữ của nút theo kiểu, vai trò và loại thông báo (Đại chốt 17/12/2026): Quản trị viên cần biết nút dẫn tới VIỆC nào, không chỉ "Xem ví".
 * Nhánh `Vi` phải đi cùng đích ở `notification-links.ts`. Vai trò khác dùng chữ mặc định theo kiểu.
 */
export function linkLabelFor(
  kieu: LinkKind,
  vaiTro: VaiTro,
  loai: string,
): string {
  if (vaiTro === 'QuanTriVien') {
    if (kieu === 'Vi')
      return loai === 'RutTienChoDuyet'
        ? 'Xem yêu cầu rút'
        : 'Xem giao dịch nạp';
    if (kieu === 'ThayDoiChiNhanh') return 'Xem chi nhánh';
  }
  return LINK_LABELS[kieu];
}

export const LOAD_ERROR_TEXT = {
  invalid: 'Bộ lọc không hợp lệ. Vui lòng tải lại trang.',
  notFound: 'Không tìm thấy thông báo này.',
  server: 'Hệ thống đang gặp sự cố. Vui lòng thử lại sau.',
  network: 'Không tải được thông báo. Kiểm tra kết nối rồi thử lại.',
} as const;

/** Câu lỗi khi tải danh sách (PLAN 5.11). */
export function loadErrorMessage(error: unknown): string {
  if (error instanceof NetworkError || error instanceof TimeoutError)
    return LOAD_ERROR_TEXT.network;
  if (error instanceof ApiError) {
    if (error.maLoi === 'DU_LIEU_KHONG_HOP_LE') return LOAD_ERROR_TEXT.invalid;
    if (error.maLoi === 'KHONG_TIM_THAY') return LOAD_ERROR_TEXT.notFound;
  }
  return LOAD_ERROR_TEXT.server;
}

import { COMMON_LIST_TEXT } from '../common/list-text';

// Chữ của trang "Quản lý lịch hẹn" của Lễ tân (booking F8). Chữ của Figma `479:2`, `494:2` khi có (tiêu đề, phụ đề, chữ mờ của ô tìm, chip, tiêu đề
// cột); còn lại là [đề xuất], chờ nhóm duyệt (Figma chưa có frame cho rỗng, lỗi, đang tải, phân trang: PLAN 4.5). Chữ dùng chung với "Lịch hẹn của tôi" ở `common/list-text.ts`.
export const LIST_TEXT = {
  ...COMMON_LIST_TEXT,
  title: 'Quản lý lịch hẹn',
  subtitle: 'Tra cứu, theo dõi và xử lý lịch hẹn của bệnh nhân',
  // Tên truy cập của ô là chữ của Figma `479:2`; chữ mờ rút ngắn để không bị cắt trong ô hẹp (Đại duyệt hình 11/12/2026, lệch có chủ ý)
  searchLabel: 'Tìm theo mã lịch, tên bệnh nhân, số điện thoại, bác sĩ...',
  searchPlaceholder: 'Mã lịch, tên bệnh nhân, SĐT, bác sĩ...',
  // Nhãn nhìn thấy của ba ô chọn (Đại duyệt hình 11/12/2026; Figma để chữ trong ô); mục đầu mỗi ô là `Tất cả`
  specialtyLabel: 'Chuyên khoa',
  doctorLabel: 'Bác sĩ',
  statusLabel: 'Trạng thái lịch',
  loading: 'Đang tải lịch hẹn...',
  noInRange: 'Không có lịch hẹn nào trong khoảng ngày đã chọn.',
  noMatch: 'Không có lịch hẹn nào khớp bộ lọc.',
  resultsRegion: 'Kết quả lịch hẹn',
  tableCaption: 'Danh sách lịch hẹn',
  columns: {
    code: 'Mã lịch',
    dateTime: 'Ngày & Giờ',
    patient: 'Bệnh nhân',
    doctor: 'Bác sĩ / Chuyên khoa',
    status: 'Trạng thái',
    // Figma không có chữ cho cột cuối; giữ tiêu đề ẩn để bảng đủ tiêu đề cột
    actions: 'Thao tác',
  },
  detail: 'Chi tiết',
} as const;

// Dòng đếm ở góc phải tiêu đề (Figma "8 lịch hẹn"): LUÔN là `total` của API, không đếm lại `items`
export const countLabel = (total: number) => `${total} lịch hẹn`;

// Dòng phụ của cột `Bệnh nhân` khi người đặt khác người khám (Figma chỉ có họ tên và SĐT; API có hai người) [đề xuất]
export const bookedByLabel = (name: string) => `Đặt bởi ${name}`;

// Chữ ẩn sau `Chi tiết`: "Chi tiết lịch hẹn CP…", để người dùng trình đọc màn hình phân biệt các nút cùng tên trong bảng
export const detailButtonSuffix = (maLichHen: string) =>
  ` lịch hẹn ${maLichHen}`;

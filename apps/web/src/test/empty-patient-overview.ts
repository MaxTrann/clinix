import { screen, waitFor } from '@testing-library/react';

// Phản hồi "chưa có gì" của các nguồn trang Tổng quan Bệnh nhân cho bộ API giả dùng chung (dashboard F5). Từ F5, mở `/benh-nhan` là mở trang Tổng quan, nên
// mọi test của khung Bệnh nhân (khung, menu, đăng nhập, quay lại sau đăng nhập) gọi hai đường dẫn này; trả thân đúng hình dạng để trang không báo lỗi giữa các
// ca không liên quan (nếp F1, F3). Test của chính trang Tổng quan dùng `failNext` để trả số liệu riêng. Dữ liệu giả.
export const EMPTY_PATIENT_UPCOMING = {
  items: [],
  total: 0,
  page: 1,
  pageSize: 3,
  demTheoTrangThai: {
    ChoThanhToan: 0,
    DaXacNhan: 0,
    DaTiepDon: 0,
    HoanThanh: 0,
    DaHuy: 0,
    VangMat: 0,
  },
} as const;

export const EMPTY_PATIENT_WALLET = {
  soDuKhaDung: '0.00',
  soTienDangGiu: '0.00',
  soDu: '0.00',
  napChoXacNhan: '0.00',
  yeuCauRutGanNhat: null,
  hanMucNap: { toiThieu: '10000.00', toiDa: '50000000.00' },
  congThanhToan: [],
} as const;

export const EMPTY_PATIENT_RELATIVES = { items: [] } as const;

/**
 * Đợi trang Tổng quan Bệnh nhân (route nạp lười) tải xong CÁC nguồn (lịch sắp tới, lịch sử, ví, người thân) với phản hồi mặc định ở trên. Gọi trước khi ca kết thúc, để hai lời gọi xong khi
 * `fetch` giả còn gắn; nếu không, ca kết thúc, gỡ `fetch` giả rồi lời gọi đi ra localhost thật (thay cho bước đợi nút "Chỉnh sửa" của Hồ sơ người khám).
 */
export async function findEmptyPatientOverview(): Promise<void> {
  await screen.findByText('Bạn chưa có lịch hẹn sắp tới');
  // Lối tắt (ví, người thân, lịch sử) hiện "…" khi nguồn của nó còn đang tải
  const shortcuts = await screen.findByRole('region', { name: 'Lối tắt' });
  await waitFor(() => {
    if (shortcuts.textContent?.includes('…'))
      throw new Error('Lối tắt còn đang tải');
  });
}

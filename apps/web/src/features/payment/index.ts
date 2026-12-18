// Bề mặt công khai DUY NHẤT của module payment (phần web): `router/` và module khác chỉ import từ đây. Mỗi task web sau (F2, F3, F4) thêm một dòng.
// F5: route "Đặt cọc & Hoàn tiền" của Quản trị viên (đã bọc `AdminScopeGuard`), ghép vào khối `QuanTriVien` ở `router/role-routes.tsx`.
export { ADMIN_DEPOSIT_POLICY_ROUTES } from './policy/policy-routes';
// F2: nội dung tab "Nạp tiền" (trang ví của `features/wallet` gắn vào) và trang kết quả nạp (route nằm trong `PATIENT_WALLET_ROUTES`). Ngoại lệ có kiểm soát của luật
// "features không import chéo": `wallet` chỉ được import `payment` QUA file này (khoá bằng `features/wallet/architecture.test.ts`; Trung chọn 18/11/2026).
export { TopupPanel, type TopupPanelProps } from './topup/topup-panel';
export { TopupResultPage } from './topup/topup-result-page';
// F3: thành phần thanh toán cọc bằng ví; trang Bước Thanh toán của booking F6 (Đại) gắn vào và nhận `onPaid` qua props. Booking chỉ import qua file này (BWZ-08, Q19).
export {
  DepositPaymentPanel,
  type DepositPaymentPanelProps,
} from './deposit/deposit-payment-panel';
export type { DepositPaymentResult } from './deposit/deposit-api';
// Câu "vì sao phải có ví" dùng chung với hộp "Ví còn thiếu" của Bước 5 đặt lịch (18/12/2026)
export { WALLET_REASON_TEXT } from './deposit/deposit-text';
// TT-07 và đường quay lại đặt lịch (13/12/2026): hai khối ở trang ví của `features/wallet` (qua file này, như hai thành phần nạp ví ở trên): dải "quay lại đặt lịch" (trên tiêu đề, khi không có lịch giữ chỗ)
// và liên kết quay lại thanh toán lịch đang giữ chỗ (dưới tiêu đề); `useWalletResume` hỏi MỘT lần cho cả hai. `ResumePaymentLink` không còn xuất ra ngoài: chỉ trang ví (qua `WalletHeldLink`)
// và trang kết quả nạp dùng nó.
export {
  WalletHeldLink,
  WalletReturnBanner,
} from './return/wallet-resume-notice';
export { useWalletResume } from './return/use-wallet-resume';
// Nơi quay lại đặt lịch sau khi nạp ví (13/12/2026; `sessionStorage`, ngoại lệ có chủ ý, xem chú thích đầu `return/booking-return.ts`): Bước 5 ghi khi bấm "Nạp tiền vào ví" (khung giờ, nhóm, dịch vụ,
// hồ sơ người khám, lý do khám và nhãn tài khoản), tự ĐỌC để khôi phục bản nháp khi người dùng quay lại Bước 5 rồi xoá ngay, và xoá khi tạo lịch thành công. Booking chỉ import qua file này (BWZ-08, WTT-06).
export {
  clearBookingReturn,
  isSameOwner,
  readBookingReturn,
  rememberBookingReturn,
  type BookingReturnRead,
  type SavedBookingReturn,
} from './return/booking-return';
// F4: hộp "Thu tiền & tiếp đón" của Lễ tân; trang chi tiết Lễ tân của booking mở hộp và tải lại chi tiết qua `onChanged`. Booking chỉ import qua file này (BWZ-08, Q19).
export {
  CashCollectDialog,
  type CashCollectDialogProps,
} from './cash/cash-collect-dialog';

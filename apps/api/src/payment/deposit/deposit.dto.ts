// Thân và kết quả của hai route thanh toán cọc bằng ví (payment B5; PLAN 5.5, 5.11 #6, #7; Q14).

/**
 * Thân của `POST /patient/appointments/:maLichHen/payment` PHẢI RỖNG: lớp không có trường nào nên `ValidationPipe` (`whitelist` + `forbidNonWhitelisted`) từ chối mọi khoá gửi lên
 * (`benhNhanId`, `viNoiBoId`, `soTien`…) bằng 400 `TRUONG_KHONG_DUOC_PHEP`. Chủ lịch chỉ lấy từ access token; số tiền chỉ lấy từ `tien_coc_snapshot` của lịch (QTT-03, TLK-15).
 */
export class PayDepositDto {}

/**
 * `GET …/payment-preview`: số do MÁY CHỦ tính (client không tự trừ tiền). `soDuSauThanhToan` là `null` khi `duSoDu = false` `[đề xuất]` (không có "số dư âm" để hiện).
 * `soTienThieu` (TT-06, 02/12/2026) là phần còn lại: chuỗi decimal DƯƠNG khi `duSoDu = false`, `null` khi đủ; đúng một trong hai khoá `soDuSauThanhToan` và `soTienThieu` khác `null`.
 * Cùng hàm `shortfallMoney` với `POST /booking/checks` nên Bước 5 và trang thanh toán nêu cùng một số. Ví không có hàng ví tính như số dư 0 (cũ), nên thiếu cả số cọc.
 * `hanThanhToan` và `thoiGianMayChu` là ISO 8601 UTC; `hanThanhToan` `null` khi lịch không có hạn.
 */
export interface DepositPreview {
  soTienCan: string;
  soDuKhaDung: string;
  soDuSauThanhToan: string | null;
  duSoDu: boolean;
  soTienThieu: string | null;
  hanThanhToan: string | null;
  thoiGianMayChu: string;
}

/**
 * `POST …/payment` 200: `daXuLyTruocDo = true` khi lịch đã được xác nhận từ trước (bấm đúp, hai tab, thử lại sau lỗi mạng): KHÔNG trừ lần hai. `soTien` là cọc của lịch;
 * `soDuKhaDung` là số khả dụng của ví SAU lần thanh toán này (hay hiện tại nếu đã xử lý trước đó).
 */
export interface DepositPaymentResult {
  maLichHen: string;
  trangThai: 'DaXacNhan';
  soTien: string;
  soDuKhaDung: string;
  daXuLyTruocDo: boolean;
}

// Tách nội dung thông báo thành các mảnh để panel chi tiết in đậm mã lịch hẹn, giờ, ngày, số tiền (sửa UI trước demo, 17/12/2026).
// Chỉ TÁCH chuỗi, không dựng HTML: nơi vẽ đặt từng mảnh vào phần tử React nên nội dung vẫn là chữ thường (WTB-12).
// Dạng chữ theo API đang gửi: mã như `APPOINTMENT_CODE_PATTERN`, giờ "HH:mm dd/MM/yyyy" hay "HH:mm ngày dd/MM/yyyy", tiền "350.000đ" (`formatVnd`).

export interface NotificationPart {
  text: string;
  strong: boolean;
}

// Hai đầu mỗi mẫu không được dính chữ hay số, để không in đậm một khúc của chuỗi dài hơn
const CODE = String.raw`(?<![\p{L}\p{N}-])CLX-\d{8}-[0-9A-HJKMNP-TV-Z]{5}(?![\p{L}\p{N}])`;
const DATE = String.raw`\d{2}/\d{2}/\d{4}`;
const DATE_OR_TIME = String.raw`(?<![\p{N}/:.])(?:\d{2}:\d{2}(?: ngày)? ${DATE}|${DATE}|\d{2}:\d{2})(?![\p{N}/:])`;
const MONEY = String.raw`(?<![\p{L}\p{N}.,])\d{1,3}(?:\.\d{3})*(?:,\d{2})?đ(?!\p{L})`;

// Một nhóm bắt bao cả biểu thức: `split` trả xen kẽ [thường, đậm, thường, …]
const EMPHASIS = new RegExp(`(${CODE}|${DATE_OR_TIME}|${MONEY})`, 'u');

export function splitEmphasis(content: string): NotificationPart[] {
  return content
    .split(EMPHASIS)
    .map((text, index) => ({ text, strong: index % 2 === 1 }))
    .filter((part) => part.text !== '');
}

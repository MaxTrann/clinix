// Đường dẫn luồng đặt lịch dưới `/dat-lich` (TCBS b1–b3); một chỗ định nghĩa để `search` và `booking` dùng chung, link không lệch nhau.
// File này chỉ có hằng và hàm thuần, không import gì: `shared/` không được phụ thuộc `features/` (tránh vòng phụ thuộc).
export const BOOKING_PATH = '/dat-lich';
export const serviceListPath = (groupId: string) =>
  `${BOOKING_PATH}/nhom/${encodeURIComponent(groupId)}`;
export const doctorListPath = (groupId: string, serviceId: string) =>
  `${serviceListPath(groupId)}/dich-vu/${encodeURIComponent(serviceId)}`;

// Bước 4–6 (booking F3, PLAN booking 5.13; tên đường dẫn là [đề xuất]). Bước 4 và 5 nhận khung giờ qua query `khungGioId`; Thanh toán và
// Hoàn tất nhận mã lịch hẹn trên đường dẫn. Hằng `*_ROUTE` là mẫu cho route, hàm `booking*Path` dựng liên kết: cùng một file để không lệch nhau.
export const BOOKING_SLOT_PARAM = 'khungGioId';
export const BOOKING_INFO_PATH = `${BOOKING_PATH}/thong-tin`;
export const BOOKING_CONFIRM_PATH = `${BOOKING_PATH}/xac-nhan`;
export const BOOKING_PAYMENT_ROUTE = `${BOOKING_PATH}/thanh-toan/:maLichHen`;
export const BOOKING_DONE_ROUTE = `${BOOKING_PATH}/hoan-tat/:maLichHen`;

// Nhóm và dịch vụ đã chọn, đi cùng khung giờ từ Bước 3 sang Bước 4 và 5 (B4-01, B5-01; Đại chốt 01/12/2026): chỉ để dựng lại liên kết về
// Bước 2 và 3, kể cả sau khi tải lại trang. API KHÔNG nhận hai khoá này: máy chủ suy bác sĩ, dịch vụ, chi nhánh từ khung giờ. Lối vào không qua
// Bước 3 (trang chuyên khoa, Đội ngũ bác sĩ, thẻ của Trợ lý AI) không có chúng.
export const BOOKING_GROUP_PARAM = 'nhomId';
export const BOOKING_SERVICE_PARAM = 'dichVuId';
export interface BookingChoice {
  groupId: string;
  serviceId: string;
}

const slotQuery = (khungGioId: string, choice?: BookingChoice | null) =>
  `?${BOOKING_SLOT_PARAM}=${encodeURIComponent(khungGioId)}${
    choice
      ? `&${BOOKING_GROUP_PARAM}=${encodeURIComponent(choice.groupId)}&${BOOKING_SERVICE_PARAM}=${encodeURIComponent(choice.serviceId)}`
      : ''
  }`;
export const bookingInfoPath = (
  khungGioId: string,
  choice?: BookingChoice | null,
) => `${BOOKING_INFO_PATH}${slotQuery(khungGioId, choice)}`;
export const bookingConfirmPath = (
  khungGioId: string,
  choice?: BookingChoice | null,
) => `${BOOKING_CONFIRM_PATH}${slotQuery(khungGioId, choice)}`;
export const bookingPaymentPath = (maLichHen: string) =>
  BOOKING_PAYMENT_ROUTE.replace(':maLichHen', encodeURIComponent(maLichHen));
export const bookingDonePath = (maLichHen: string) =>
  BOOKING_DONE_ROUTE.replace(':maLichHen', encodeURIComponent(maLichHen));

// Từ Bước 4 trở đi (Bước 4, 5, Thanh toán, 6): các bước nhập và xác nhận, nơi hai nút nổi ẩn trên điện thoại (A-04, Đại chốt 01/12/2026).
// So đúng cả đoạn đường (`thong-tin-x` không tính) và không phân biệt hoa thường như bộ định tuyến. Tiền tố của Thanh toán và Hoàn tất
// suy từ chính mẫu route để không viết lại đường dẫn.
const INFO_OR_LATER_PREFIXES = [
  BOOKING_INFO_PATH,
  BOOKING_CONFIRM_PATH,
  BOOKING_PAYMENT_ROUTE.replace('/:maLichHen', ''),
  BOOKING_DONE_ROUTE.replace('/:maLichHen', ''),
];
export function isBookingInfoOrLaterPath(pathname: string): boolean {
  const path = pathname.toLowerCase();
  return INFO_OR_LATER_PREFIXES.some(
    (prefix) => path === prefix || path.startsWith(`${prefix}/`),
  );
}

// "Lịch hẹn của tôi" của Bệnh nhân (booking F1, PLAN booking 5.13; tên đường dẫn là [đề xuất]). Đặt cùng file để `router/` (menu, route) và
// `features/patient` (F2 nối liên kết "Lịch hẹn của tôi" ở relative-errors.ts) dùng chung mà không import chéo `features/`. File này không
// import gì nên gốc khu Bệnh nhân viết thẳng `/benh-nhan`; ca BP-09 khoá nó khớp `ROLE_HOME_PATHS.BenhNhan`. Đoạn đường là nhãn menu
// không dấu, như `ho-so-nguoi-kham` của patient.
export const PATIENT_APPOINTMENTS_SEGMENT = 'lich-hen-cua-toi';
export const PATIENT_APPOINTMENTS_PATH = `/benh-nhan/${PATIENT_APPOINTMENTS_SEGMENT}`;

// Chi tiết một lịch hẹn của Bệnh nhân (booking F2, BP-10; tên đường dẫn là [đề xuất]). `*_SEGMENT` là mẫu TƯƠNG ĐỐI với `/benh-nhan` cho route con
// của khung Bệnh nhân (`PATIENT_APPOINTMENT_ROUTES`), `*_ROUTE` là mẫu đầy đủ, hàm `patientAppointmentDetailPath` dựng liên kết: cùng một file để không lệch
// nhau. Mã lịch hẹn nằm trên đường dẫn là chấp nhận được (đã nằm ở đường dẫn API); `encodeURIComponent` để mã có ký tự đặc biệt không làm vỡ URL.
export const PATIENT_APPOINTMENT_DETAIL_SEGMENT = `${PATIENT_APPOINTMENTS_SEGMENT}/:maLichHen`;
export const PATIENT_APPOINTMENT_DETAIL_ROUTE = `/benh-nhan/${PATIENT_APPOINTMENT_DETAIL_SEGMENT}`;
export const patientAppointmentDetailPath = (maLichHen: string) =>
  PATIENT_APPOINTMENT_DETAIL_ROUTE.replace(
    ':maLichHen',
    encodeURIComponent(maLichHen),
  );

// Đổi lịch hẹn của Bệnh nhân (reschedule F1, WDH-25; tên đường dẫn là [đề xuất]). Hai route nằm DƯỚI chi tiết lịch hẹn nên cùng mảng `PATIENT_APPOINTMENT_ROUTES` (không chạm `router/`):
// `doi-lich` là trang chọn khung giờ mới, `doi-lich/xac-nhan` là màn xác nhận (thân do reschedule F2). Màn xác nhận nhận khung giờ qua query `khungGioId` (cùng tên khoá với luồng đặt lịch,
// `BOOKING_SLOT_PARAM`): id là BIGINT dạng chuỗi, không lưu ở trình duyệt, tải lại trang vẫn chạy. Mã lịch và id đều qua `encodeURIComponent`.
export const PATIENT_APPOINTMENT_RESCHEDULE_SEGMENT = `${PATIENT_APPOINTMENT_DETAIL_SEGMENT}/doi-lich`;
export const PATIENT_APPOINTMENT_RESCHEDULE_ROUTE = `/benh-nhan/${PATIENT_APPOINTMENT_RESCHEDULE_SEGMENT}`;
export const PATIENT_APPOINTMENT_RESCHEDULE_CONFIRM_SEGMENT = `${PATIENT_APPOINTMENT_RESCHEDULE_SEGMENT}/xac-nhan`;
export const PATIENT_APPOINTMENT_RESCHEDULE_CONFIRM_ROUTE = `/benh-nhan/${PATIENT_APPOINTMENT_RESCHEDULE_CONFIRM_SEGMENT}`;
export const patientAppointmentReschedulePath = (maLichHen: string) =>
  PATIENT_APPOINTMENT_RESCHEDULE_ROUTE.replace(
    ':maLichHen',
    encodeURIComponent(maLichHen),
  );
export const patientAppointmentRescheduleConfirmPath = (
  maLichHen: string,
  khungGioId: string,
) =>
  `${PATIENT_APPOINTMENT_RESCHEDULE_CONFIRM_ROUTE.replace(
    ':maLichHen',
    encodeURIComponent(maLichHen),
  )}?${BOOKING_SLOT_PARAM}=${encodeURIComponent(khungGioId)}`;

// "Quản lý lịch hẹn" của Lễ tân (booking F8, BP-11; tên đường dẫn là [đề xuất], Đại duyệt 12/11/2026). `*_SEGMENT` là mẫu TƯƠNG ĐỐI với `/le-tan` cho route con của
// khung Lễ tân (`RECEPTION_APPOINTMENT_ROUTES`), `*_PATH` là đường dẫn đầy đủ cho mục menu. File này không import gì nên gốc khu Lễ tân viết thẳng `/le-tan`; ca BP-11 khoá
// nó khớp `ROLE_HOME_PATHS.LeTan`. Đoạn đường là nhãn menu không dấu (như `tra-cuu-benh-nhan` của patient). Chi tiết một lịch là NGĂN KÉO ở F8 và F9; từ F12b (BP-15; Đại duyệt
// 14/11/2026, câu (h) của TRACKING 3.42) là TRANG như ba vai trò còn lại: `*_DETAIL_*` theo đúng nếp BP-13, BP-14 (mã lịch nằm trên đường dẫn như ở đường dẫn API, `encodeURIComponent`).
export const RECEPTION_APPOINTMENTS_SEGMENT = 'quan-ly-lich-hen';
export const RECEPTION_APPOINTMENTS_PATH = `/le-tan/${RECEPTION_APPOINTMENTS_SEGMENT}`;
export const RECEPTION_APPOINTMENT_DETAIL_SEGMENT = `${RECEPTION_APPOINTMENTS_SEGMENT}/:maLichHen`;
export const RECEPTION_APPOINTMENT_DETAIL_ROUTE = `/le-tan/${RECEPTION_APPOINTMENT_DETAIL_SEGMENT}`;
export const receptionAppointmentDetailPath = (maLichHen: string) =>
  RECEPTION_APPOINTMENT_DETAIL_ROUTE.replace(
    ':maLichHen',
    encodeURIComponent(maLichHen),
  );

// Trang hồ sơ và người thân của Bệnh nhân (booking F4, BP-12; Đại duyệt 13/11/2026): đích của hàng "Thêm hồ sơ người thân mới" trong hộp chọn hồ sơ ở Bước 4, mở ở TAB MỚI.
// `features/booking` không import `features/patient` nên đường dẫn của patient (`PATIENT_PATHS.profile`) viết chữ ở đây; file này không import gì nên gốc khu Bệnh nhân viết
// thẳng `/benh-nhan`; ca BP-12 khoá nó khớp `PATIENT_PATHS.profile` (đổi một nơi mà quên nơi kia thì ca đỏ).
export const PATIENT_PROFILE_PATH = '/benh-nhan/ho-so-nguoi-kham';

// "Lịch hẹn" của Quản trị viên (booking F10, BP-13; tên đường dẫn là [đề xuất], Đại duyệt 13/11/2026). `*_SEGMENT` là mẫu TƯƠNG ĐỐI với `/admin` cho route con của khung Admin
// (`ADMIN_APPOINTMENT_ROUTES`), `*_PATH` và `*_ROUTE` là đường dẫn đầy đủ (mục menu, liên kết). File này không import gì nên gốc khu Quản trị viên viết thẳng `/admin`; ca BP-13 khoá nó khớp
// `ROLE_HOME_PATHS.QuanTriVien`. Mục menu `Lịch hẹn` ở `features/admin/components/admin-sidebar.tsx` ghi đường dẫn này bằng chữ (không import chéo). Chi tiết một lịch là TRANG
// (Figma `512:2`), mã lịch nằm trên đường dẫn như ở đường dẫn API; `encodeURIComponent` để mã có ký tự đặc biệt không làm vỡ URL.
export const ADMIN_APPOINTMENTS_SEGMENT = 'lich-hen';
export const ADMIN_APPOINTMENTS_PATH = `/admin/${ADMIN_APPOINTMENTS_SEGMENT}`;
export const ADMIN_APPOINTMENT_DETAIL_SEGMENT = `${ADMIN_APPOINTMENTS_SEGMENT}/:maLichHen`;
export const ADMIN_APPOINTMENT_DETAIL_ROUTE = `/admin/${ADMIN_APPOINTMENT_DETAIL_SEGMENT}`;
export const adminAppointmentDetailPath = (maLichHen: string) =>
  ADMIN_APPOINTMENT_DETAIL_ROUTE.replace(
    ':maLichHen',
    encodeURIComponent(maLichHen),
  );

// "Lịch hẹn" của Bác sĩ (booking F11, BP-14; tên đường dẫn là [đề xuất], Đại duyệt 14/11/2026). `*_SEGMENT` là mẫu TƯƠNG ĐỐI với `/bac-si-portal` cho route con của khung Bác sĩ
// (`DOCTOR_APPOINTMENT_ROUTES`), `*_PATH` và `*_ROUTE` là đường dẫn đầy đủ (mục menu, liên kết). File này không import gì nên gốc khu Bác sĩ viết thẳng `/bac-si-portal`; ca BP-14 khoá nó khớp
// `ROLE_HOME_PATHS.BacSi`. Chi tiết một lịch là TRANG (Figma `458:2`), mã lịch nằm trên đường dẫn như ở đường dẫn API; `encodeURIComponent` để mã có ký tự đặc biệt không làm vỡ URL.
export const DOCTOR_APPOINTMENTS_SEGMENT = 'lich-hen';
export const DOCTOR_APPOINTMENTS_PATH = `/bac-si-portal/${DOCTOR_APPOINTMENTS_SEGMENT}`;
export const DOCTOR_APPOINTMENT_DETAIL_SEGMENT = `${DOCTOR_APPOINTMENTS_SEGMENT}/:maLichHen`;
export const DOCTOR_APPOINTMENT_DETAIL_ROUTE = `/bac-si-portal/${DOCTOR_APPOINTMENT_DETAIL_SEGMENT}`;
export const doctorAppointmentDetailPath = (maLichHen: string) =>
  DOCTOR_APPOINTMENT_DETAIL_ROUTE.replace(
    ':maLichHen',
    encodeURIComponent(maLichHen),
  );

// Lễ tân đổi lịch hộ bệnh nhân (reschedule F3, WDO-15; tên đường dẫn là [đề xuất]; MỘT khối liền ở cuối file để các task sau thêm khối của mình mà không xung đột). Hai route nằm DƯỚI chi tiết lịch của Lễ tân nên
// cùng mảng `RECEPTION_APPOINTMENT_ROUTES` (không chạm `router/`), đúng nếp của Bệnh nhân: `doi-lich` là trang chọn khung giờ mới, `doi-lich/xac-nhan` là màn xác nhận. Màn xác nhận nhận khung giờ qua query
// `khungGioId` (cùng tên khoá với luồng đặt lịch, `BOOKING_SLOT_PARAM`): id là BIGINT dạng chuỗi, không lưu ở trình duyệt, tải lại trang vẫn chạy. Mã lịch và id đều qua `encodeURIComponent`.
export const RECEPTION_APPOINTMENT_RESCHEDULE_SEGMENT = `${RECEPTION_APPOINTMENT_DETAIL_SEGMENT}/doi-lich`;
export const RECEPTION_APPOINTMENT_RESCHEDULE_ROUTE = `/le-tan/${RECEPTION_APPOINTMENT_RESCHEDULE_SEGMENT}`;
export const RECEPTION_APPOINTMENT_RESCHEDULE_CONFIRM_SEGMENT = `${RECEPTION_APPOINTMENT_RESCHEDULE_SEGMENT}/xac-nhan`;
export const RECEPTION_APPOINTMENT_RESCHEDULE_CONFIRM_ROUTE = `/le-tan/${RECEPTION_APPOINTMENT_RESCHEDULE_CONFIRM_SEGMENT}`;
export const receptionAppointmentReschedulePath = (maLichHen: string) =>
  RECEPTION_APPOINTMENT_RESCHEDULE_ROUTE.replace(
    ':maLichHen',
    encodeURIComponent(maLichHen),
  );
export const receptionAppointmentRescheduleConfirmPath = (
  maLichHen: string,
  khungGioId: string,
) =>
  `${RECEPTION_APPOINTMENT_RESCHEDULE_CONFIRM_ROUTE.replace(
    ':maLichHen',
    encodeURIComponent(maLichHen),
  )}?${BOOKING_SLOT_PARAM}=${encodeURIComponent(khungGioId)}`;

// "Yêu cầu đổi lịch" của Lễ tân (reschedule F4; tên đường dẫn là [đề xuất], phiên kiểm duyệt 25/11/2026). `*_SEGMENT` là mẫu TƯƠNG ĐỐI với `/le-tan` cho route con của khung Lễ tân
// (`RECEPTION_RESCHEDULE_REQUEST_ROUTES`, cắm vào `RECEPTION_APPOINTMENT_ROUTES`), `*_PATH` và `*_ROUTE` là đường dẫn đầy đủ (mục menu, liên kết). Đoạn đường là nhãn menu không dấu. Chi tiết một yêu cầu là
// TRANG con (tải lại được), id yêu cầu là BIGINT dạng chuỗi nằm trên đường dẫn, `encodeURIComponent`. Đặt ở CUỐI file để không chạm chỗ F3 (Lễ tân đổi hộ) thêm tên.
export const RECEPTION_RESCHEDULE_REQUESTS_SEGMENT = 'yeu-cau-doi-lich';
export const RECEPTION_RESCHEDULE_REQUESTS_PATH = `/le-tan/${RECEPTION_RESCHEDULE_REQUESTS_SEGMENT}`;
export const RECEPTION_RESCHEDULE_REQUEST_DETAIL_SEGMENT = `${RECEPTION_RESCHEDULE_REQUESTS_SEGMENT}/:yeuCauId`;
export const RECEPTION_RESCHEDULE_REQUEST_DETAIL_ROUTE = `/le-tan/${RECEPTION_RESCHEDULE_REQUEST_DETAIL_SEGMENT}`;
export const receptionRescheduleRequestDetailPath = (yeuCauId: string) =>
  RECEPTION_RESCHEDULE_REQUEST_DETAIL_ROUTE.replace(
    ':yeuCauId',
    encodeURIComponent(yeuCauId),
  );

// "Yêu cầu đổi lịch" của Quản trị viên (reschedule F5; tên đường dẫn là [đề xuất]). Là route CON của trang "Duyệt yêu cầu" (`/admin/duyet-yeu-cau`, trang host của module doctor): `*_SEGMENT` là mẫu
// tương đối với trang host (`ADMIN_RESCHEDULE_REQUEST_ROUTES`), `*_PATH` và `*_ROUTE` là đường dẫn đầy đủ. File này không import gì nên đoạn `duyet-yeu-cau` viết chữ; ca WXD-101 khoá nó khớp
// `ADMIN_APPROVALS_PATH` của doctor. Doctor dùng `ADMIN_RESCHEDULE_REQUESTS_PATH` cho tab (không được import booking, WHT-10). Chi tiết một yêu cầu là TRANG con dưới đoạn này, id BIGINT dạng chuỗi.
export const ADMIN_RESCHEDULE_REQUESTS_SEGMENT = 'doi-lich';
export const ADMIN_RESCHEDULE_REQUEST_ID_SEGMENT = ':yeuCauId';
export const ADMIN_RESCHEDULE_REQUESTS_PATH = `/admin/duyet-yeu-cau/${ADMIN_RESCHEDULE_REQUESTS_SEGMENT}`;
export const ADMIN_RESCHEDULE_REQUEST_DETAIL_ROUTE = `${ADMIN_RESCHEDULE_REQUESTS_PATH}/${ADMIN_RESCHEDULE_REQUEST_ID_SEGMENT}`;
export const adminRescheduleRequestDetailPath = (yeuCauId: string) =>
  ADMIN_RESCHEDULE_REQUEST_DETAIL_ROUTE.replace(
    ADMIN_RESCHEDULE_REQUEST_ID_SEGMENT,
    encodeURIComponent(yeuCauId),
  );

import { describe, expect, it } from 'vitest';
import { ROLE_HOME_PATHS } from '../../features/auth';
import { PATIENT_PATHS, RECEPTION_PATHS } from '../../features/patient';
import {
  ADMIN_APPOINTMENT_DETAIL_ROUTE,
  ADMIN_APPOINTMENT_DETAIL_SEGMENT,
  ADMIN_APPOINTMENTS_PATH,
  ADMIN_APPOINTMENTS_SEGMENT,
  adminAppointmentDetailPath,
  BOOKING_CONFIRM_PATH,
  BOOKING_DONE_ROUTE,
  BOOKING_GROUP_PARAM,
  BOOKING_INFO_PATH,
  BOOKING_PATH,
  BOOKING_PAYMENT_ROUTE,
  BOOKING_SERVICE_PARAM,
  BOOKING_SLOT_PARAM,
  bookingConfirmPath,
  bookingDonePath,
  bookingInfoPath,
  bookingPaymentPath,
  DOCTOR_APPOINTMENT_DETAIL_ROUTE,
  DOCTOR_APPOINTMENT_DETAIL_SEGMENT,
  DOCTOR_APPOINTMENTS_PATH,
  DOCTOR_APPOINTMENTS_SEGMENT,
  doctorAppointmentDetailPath,
  doctorListPath,
  isBookingInfoOrLaterPath,
  PATIENT_APPOINTMENT_DETAIL_ROUTE,
  PATIENT_APPOINTMENT_DETAIL_SEGMENT,
  PATIENT_APPOINTMENT_RESCHEDULE_CONFIRM_ROUTE,
  PATIENT_APPOINTMENT_RESCHEDULE_CONFIRM_SEGMENT,
  PATIENT_APPOINTMENT_RESCHEDULE_ROUTE,
  PATIENT_APPOINTMENT_RESCHEDULE_SEGMENT,
  PATIENT_APPOINTMENTS_PATH,
  PATIENT_APPOINTMENTS_SEGMENT,
  PATIENT_PROFILE_PATH,
  patientAppointmentDetailPath,
  patientAppointmentRescheduleConfirmPath,
  patientAppointmentReschedulePath,
  RECEPTION_APPOINTMENT_DETAIL_ROUTE,
  RECEPTION_APPOINTMENT_DETAIL_SEGMENT,
  RECEPTION_APPOINTMENTS_PATH,
  RECEPTION_APPOINTMENTS_SEGMENT,
  receptionAppointmentDetailPath,
  serviceListPath,
} from './booking-paths';

// booking P5. Mã ca BP-01…BP-04 lấy từ PLAN booking mục 7.18. Khoá chuỗi để link (search, booking) và route không lệch nhau.
describe('booking P5 — đường dẫn luồng đặt lịch dùng chung', () => {
  it('BP-01 BOOKING_PATH là /dat-lich', () => {
    expect(BOOKING_PATH).toBe('/dat-lich');
  });

  it('BP-02 serviceListPath nối /nhom/:groupId vào gốc đặt lịch', () => {
    expect(serviceListPath('5')).toBe('/dat-lich/nhom/5');
  });

  it('BP-03 doctorListPath nối /dich-vu/:serviceId sau serviceListPath', () => {
    expect(doctorListPath('5', '20')).toBe('/dat-lich/nhom/5/dich-vu/20');
  });

  // Ca biên: id chứa ký tự đặc biệt không được làm vỡ cấu trúc đường dẫn hay chèn thêm query/hash.
  it('BP-04 mã hoá id có /, dấu cách, tiếng Việt, ?, # ở cả hai hàm', () => {
    const cases = [
      ['a/b', 'a%2Fb'],
      ['x y', 'x%20y'],
      ['tim mạch', 'tim%20m%E1%BA%A1ch'],
      ['1?x=2#y', '1%3Fx%3D2%23y'],
    ];
    for (const [id, encoded] of cases) {
      expect(serviceListPath(id)).toBe(`/dat-lich/nhom/${encoded}`);
      expect(doctorListPath(id, id)).toBe(
        `/dat-lich/nhom/${encoded}/dich-vu/${encoded}`,
      );
    }
  });
});

// booking F3. Mã ca BP-05…BP-08 là [đề xuất] (PLAN booking mục 7.18 sau khi duyệt). Bước 4–6: tên đường dẫn là [đề xuất] ở PLAN 5.13.
describe('booking F3 — đường dẫn Bước 4–6', () => {
  it('BP-05 bookingInfoPath và bookingConfirmPath mang khungGioId trên query', () => {
    expect(BOOKING_SLOT_PARAM).toBe('khungGioId');
    expect(BOOKING_INFO_PATH).toBe('/dat-lich/thong-tin');
    expect(BOOKING_CONFIRM_PATH).toBe('/dat-lich/xac-nhan');
    expect(bookingInfoPath('12')).toBe('/dat-lich/thong-tin?khungGioId=12');
    expect(bookingConfirmPath('12')).toBe('/dat-lich/xac-nhan?khungGioId=12');
  });

  it('BP-06 bookingPaymentPath và bookingDonePath mang mã lịch hẹn trên đường dẫn', () => {
    expect(bookingPaymentPath('CP20261018001')).toBe(
      '/dat-lich/thanh-toan/CP20261018001',
    );
    expect(bookingDonePath('CP20261018001')).toBe(
      '/dat-lich/hoan-tat/CP20261018001',
    );
  });

  // Ca biên: giá trị có ký tự đặc biệt không được vỡ cấu trúc, chèn query hay hash lạ
  it('BP-07 mã hoá khungGioId và maLichHen có /, ?, #, &, dấu cách, tiếng Việt', () => {
    const cases = [
      ['a/b', 'a%2Fb'],
      ['x y', 'x%20y'],
      ['1&x=2', '1%26x%3D2'],
      ['1?x=2#y', '1%3Fx%3D2%23y'],
      ['tim mạch', 'tim%20m%E1%BA%A1ch'],
    ];
    for (const [value, encoded] of cases) {
      expect(bookingInfoPath(value)).toBe(
        `/dat-lich/thong-tin?khungGioId=${encoded}`,
      );
      expect(bookingConfirmPath(value)).toBe(
        `/dat-lich/xac-nhan?khungGioId=${encoded}`,
      );
      expect(bookingPaymentPath(value)).toBe(`/dat-lich/thanh-toan/${encoded}`);
      expect(bookingDonePath(value)).toBe(`/dat-lich/hoan-tat/${encoded}`);
    }
  });

  it('BP-08 mẫu route khớp hàm dựng liên kết và nằm dưới BOOKING_PATH', () => {
    expect(BOOKING_PAYMENT_ROUTE).toBe('/dat-lich/thanh-toan/:maLichHen');
    expect(BOOKING_DONE_ROUTE).toBe('/dat-lich/hoan-tat/:maLichHen');
    for (const path of [
      BOOKING_INFO_PATH,
      BOOKING_CONFIRM_PATH,
      BOOKING_PAYMENT_ROUTE,
      BOOKING_DONE_ROUTE,
    ]) {
      expect(path.startsWith(`${BOOKING_PATH}/`)).toBe(true);
    }
    // Thay `:maLichHen` bằng đúng giá trị cho ra đường dẫn của hàm dựng
    expect(BOOKING_PAYMENT_ROUTE.replace(':maLichHen', 'X1')).toBe(
      bookingPaymentPath('X1'),
    );
    expect(BOOKING_DONE_ROUTE.replace(':maLichHen', 'X1')).toBe(
      bookingDonePath('X1'),
    );
  });
});

// booking F1. Mã ca BP-09 là [đề xuất] (PLAN booking mục 7.18 sau khi duyệt). `shared/routes` không import `features/` nên gốc `/benh-nhan` viết
// chữ ở `booking-paths.ts`; ca này giữ nó khớp `ROLE_HOME_PATHS.BenhNhan` (nếp ca `AQ-` của patient) và không trùng đường dẫn nào đã có.
describe('booking F1 — đường dẫn "Lịch hẹn của tôi"', () => {
  it('BP-09 nằm dưới gốc khu Bệnh nhân, đoạn đường là nhãn menu không dấu, khác mọi đường dẫn đã có', () => {
    expect(PATIENT_APPOINTMENTS_SEGMENT).toBe('lich-hen-cua-toi');
    expect(PATIENT_APPOINTMENTS_PATH).toBe('/benh-nhan/lich-hen-cua-toi');
    // Khớp gốc khu Bệnh nhân của auth: đổi `ROLE_HOME_PATHS.BenhNhan` mà quên file này thì ca đỏ
    expect(PATIENT_APPOINTMENTS_PATH).toBe(
      `${ROLE_HOME_PATHS.BenhNhan}/${PATIENT_APPOINTMENTS_SEGMENT}`,
    );

    // Ca âm: không trùng gốc của bốn khu, không nằm trong luồng đặt lịch, không trùng Bước 4–6
    const taken = [
      ...Object.values(ROLE_HOME_PATHS),
      BOOKING_PATH,
      BOOKING_INFO_PATH,
      BOOKING_CONFIRM_PATH,
      BOOKING_PAYMENT_ROUTE,
      BOOKING_DONE_ROUTE,
    ];
    expect(taken).not.toContain(PATIENT_APPOINTMENTS_PATH);
    expect(PATIENT_APPOINTMENTS_PATH.startsWith(`${BOOKING_PATH}/`)).toBe(
      false,
    );
  });
});

// booking F2. Mã ca BP-10 là [đề xuất] (PLAN booking mục 7.33 sau khi duyệt). Đường dẫn chi tiết nằm dưới danh sách; mẫu tương đối (cho route con) và mẫu
// đầy đủ khớp nhau, hàm dựng mã hoá ký tự đặc biệt của mã lịch hẹn và không trùng đường dẫn nào đã có.
describe('booking F2 — đường dẫn chi tiết lịch hẹn', () => {
  it('BP-10 mẫu route khớp hàm dựng, mã được mã hoá, khác mọi đường dẫn đã có', () => {
    expect(PATIENT_APPOINTMENT_DETAIL_SEGMENT).toBe(
      'lich-hen-cua-toi/:maLichHen',
    );
    expect(PATIENT_APPOINTMENT_DETAIL_ROUTE).toBe(
      `${PATIENT_APPOINTMENTS_PATH}/:maLichHen`,
    );
    // Mẫu đầy đủ = gốc khu Bệnh nhân + mẫu tương đối (cùng nếp BP-09)
    expect(PATIENT_APPOINTMENT_DETAIL_ROUTE).toBe(
      `${ROLE_HOME_PATHS.BenhNhan}/${PATIENT_APPOINTMENT_DETAIL_SEGMENT}`,
    );

    expect(patientAppointmentDetailPath('CP20261018001')).toBe(
      '/benh-nhan/lich-hen-cua-toi/CP20261018001',
    );
    // Ca âm: ký tự đặc biệt không làm vỡ URL hay thoát khỏi đoạn đường (không có `/`, `?`, `#` trần)
    const encoded = patientAppointmentDetailPath('A/B?c#d e');
    expect(encoded).toBe('/benh-nhan/lich-hen-cua-toi/A%2FB%3Fc%23d%20e');
    expect(patientAppointmentDetailPath('$&')).toBe(
      '/benh-nhan/lich-hen-cua-toi/%24%26',
    );

    // Không trùng danh sách, gốc bốn khu hay đường dẫn của luồng đặt lịch
    const taken = [
      ...Object.values(ROLE_HOME_PATHS),
      PATIENT_APPOINTMENTS_PATH,
      BOOKING_PATH,
      BOOKING_INFO_PATH,
      BOOKING_CONFIRM_PATH,
      BOOKING_PAYMENT_ROUTE,
      BOOKING_DONE_ROUTE,
    ];
    expect(taken).not.toContain(PATIENT_APPOINTMENT_DETAIL_ROUTE);
    expect(
      PATIENT_APPOINTMENT_DETAIL_ROUTE.startsWith(`${BOOKING_PATH}/`),
    ).toBe(false);
  });
});

// booking F8. Mã ca BP-11 là [đề xuất] (PLAN booking mục 7.18 và 7.34). Cùng nếp BP-09: gốc `/le-tan` viết chữ ở `booking-paths.ts` nên ca này giữ nó khớp
// `ROLE_HOME_PATHS.LeTan`, đoạn đường là nhãn menu không dấu và đường dẫn không trùng trang nào đã có của khu Lễ tân hay của luồng đặt lịch.
describe('booking F8 — đường dẫn "Quản lý lịch hẹn" của Lễ tân', () => {
  it('BP-11 nằm dưới gốc khu Lễ tân, đoạn đường là nhãn menu không dấu, khác mọi đường dẫn đã có', () => {
    expect(RECEPTION_APPOINTMENTS_SEGMENT).toBe('quan-ly-lich-hen');
    expect(RECEPTION_APPOINTMENTS_PATH).toBe('/le-tan/quan-ly-lich-hen');
    // Khớp gốc khu Lễ tân của auth: đổi `ROLE_HOME_PATHS.LeTan` mà quên file này thì ca đỏ
    expect(RECEPTION_APPOINTMENTS_PATH).toBe(
      `${ROLE_HOME_PATHS.LeTan}/${RECEPTION_APPOINTMENTS_SEGMENT}`,
    );

    // Ca âm: không trùng gốc của bốn khu, hai trang đã có của khu Lễ tân (patient), không nằm trong luồng đặt lịch, không trùng Bước 4–6
    const taken = [
      ...Object.values(ROLE_HOME_PATHS),
      RECEPTION_PATHS.lookup,
      RECEPTION_PATHS.profile,
      BOOKING_PATH,
      BOOKING_INFO_PATH,
      BOOKING_CONFIRM_PATH,
      BOOKING_PAYMENT_ROUTE,
      BOOKING_DONE_ROUTE,
    ];
    expect(taken).not.toContain(RECEPTION_APPOINTMENTS_PATH);
    expect(RECEPTION_APPOINTMENTS_PATH.startsWith(`${BOOKING_PATH}/`)).toBe(
      false,
    );
  });
});

// booking F4. Mã ca BP-12 là [đề xuất] (PLAN booking mục 7.38). Đường dẫn trang hồ sơ và người thân của Bệnh nhân viết chữ ở `booking-paths.ts` (không import `features/`);
// ca này giữ nó khớp `PATIENT_PATHS.profile` và không trùng đường dẫn nào của luồng đặt lịch.
describe('booking F4 — đường dẫn trang hồ sơ người thân', () => {
  it('BP-12 khớp `PATIENT_PATHS.profile`, nằm dưới gốc khu Bệnh nhân, khác mọi đường dẫn của luồng đặt lịch', () => {
    expect(PATIENT_PROFILE_PATH).toBe('/benh-nhan/ho-so-nguoi-kham');
    expect(PATIENT_PROFILE_PATH).toBe(PATIENT_PATHS.profile);
    expect(
      PATIENT_PROFILE_PATH.startsWith(`${ROLE_HOME_PATHS.BenhNhan}/`),
    ).toBe(true);
    const taken = [
      ...Object.values(ROLE_HOME_PATHS),
      BOOKING_PATH,
      BOOKING_INFO_PATH,
      BOOKING_CONFIRM_PATH,
      BOOKING_PAYMENT_ROUTE,
      BOOKING_DONE_ROUTE,
      PATIENT_APPOINTMENTS_PATH,
    ];
    expect(taken).not.toContain(PATIENT_PROFILE_PATH);
    expect(PATIENT_PROFILE_PATH.startsWith(`${BOOKING_PATH}/`)).toBe(false);
  });
});

// booking F10. Mã ca BP-13 là [đề xuất] (PLAN booking mục 7.18 và 7.41). Cùng nếp BP-11: gốc `/admin` viết chữ ở `booking-paths.ts` nên ca này giữ nó khớp `ROLE_HOME_PATHS.QuanTriVien`;
// mục menu `Lịch hẹn` ở `features/admin/components/admin-sidebar.tsx` ghi đường dẫn bằng chữ (không import chéo) nên AQR-01 (router thật) giữ hai nơi khớp nhau.
describe('booking F10 — đường dẫn "Lịch hẹn" của Quản trị viên', () => {
  it('BP-13 nằm dưới gốc khu Quản trị viên, đoạn đường là nhãn menu không dấu, chi tiết dùng mã lịch trên đường dẫn (có mã hoá), khác mọi đường dẫn đã có', () => {
    expect(ADMIN_APPOINTMENTS_SEGMENT).toBe('lich-hen');
    expect(ADMIN_APPOINTMENTS_PATH).toBe('/admin/lich-hen');
    // Khớp gốc khu Quản trị viên của auth: đổi `ROLE_HOME_PATHS.QuanTriVien` mà quên file này thì ca đỏ
    expect(ADMIN_APPOINTMENTS_PATH).toBe(
      `${ROLE_HOME_PATHS.QuanTriVien}/${ADMIN_APPOINTMENTS_SEGMENT}`,
    );
    expect(ADMIN_APPOINTMENT_DETAIL_SEGMENT).toBe('lich-hen/:maLichHen');
    expect(ADMIN_APPOINTMENT_DETAIL_ROUTE).toBe('/admin/lich-hen/:maLichHen');
    expect(adminAppointmentDetailPath('CP20261018001')).toBe(
      '/admin/lich-hen/CP20261018001',
    );
    expect(adminAppointmentDetailPath('a/b?c#d')).toBe(
      '/admin/lich-hen/a%2Fb%3Fc%23d',
    );

    // Ca âm: không trùng gốc của bốn khu, các mục menu Admin đã có, không nằm trong luồng đặt lịch
    const taken = [
      ...Object.values(ROLE_HOME_PATHS),
      '/admin/lich-lam-viec-bac-si',
      '/admin/duyet-yeu-cau',
      '/admin/chuyen-khoa',
      '/admin/thong-tin-phong-kham',
      '/admin/dich-vu-kham',
      '/admin/thong-tin-ca-nhan',
      BOOKING_PATH,
    ];
    expect(taken).not.toContain(ADMIN_APPOINTMENTS_PATH);
    expect(ADMIN_APPOINTMENTS_PATH.startsWith(`${BOOKING_PATH}/`)).toBe(false);
  });
});

// booking F11. Mã ca BP-14 là [đề xuất] (PLAN booking mục 7.18 và 7.44). Cùng nếp BP-11, BP-13: gốc `/bac-si-portal` viết chữ ở `booking-paths.ts` nên ca này giữ nó khớp `ROLE_HOME_PATHS.BacSi`;
// mục menu `Lịch hẹn` ở `router/role-nav.ts` import hằng này nên DAR-01 (router thật) giữ route và menu khớp nhau.
describe('booking F11 — đường dẫn "Lịch hẹn" của Bác sĩ', () => {
  it('BP-14 nằm dưới gốc khu Bác sĩ, đoạn đường là nhãn menu không dấu, chi tiết dùng mã lịch trên đường dẫn (có mã hoá), khác mọi đường dẫn đã có', () => {
    expect(DOCTOR_APPOINTMENTS_SEGMENT).toBe('lich-hen');
    expect(DOCTOR_APPOINTMENTS_PATH).toBe('/bac-si-portal/lich-hen');
    // Khớp gốc khu Bác sĩ của auth: đổi `ROLE_HOME_PATHS.BacSi` mà quên file này thì ca đỏ
    expect(DOCTOR_APPOINTMENTS_PATH).toBe(
      `${ROLE_HOME_PATHS.BacSi}/${DOCTOR_APPOINTMENTS_SEGMENT}`,
    );
    expect(DOCTOR_APPOINTMENT_DETAIL_SEGMENT).toBe('lich-hen/:maLichHen');
    expect(DOCTOR_APPOINTMENT_DETAIL_ROUTE).toBe(
      '/bac-si-portal/lich-hen/:maLichHen',
    );
    expect(doctorAppointmentDetailPath('CP20261018001')).toBe(
      '/bac-si-portal/lich-hen/CP20261018001',
    );
    expect(doctorAppointmentDetailPath('a/b?c#d')).toBe(
      '/bac-si-portal/lich-hen/a%2Fb%3Fc%23d',
    );

    // Ca âm: không trùng gốc của bốn khu, mục menu Bác sĩ đã có ("Lịch làm việc" của doctor), không nằm trong luồng đặt lịch
    const taken = [
      ...Object.values(ROLE_HOME_PATHS),
      '/bac-si-portal/lich-lam-viec',
      '/bac-si-portal/lich-lam-viec/nghi-phep',
      BOOKING_PATH,
    ];
    expect(taken).not.toContain(DOCTOR_APPOINTMENTS_PATH);
    expect(DOCTOR_APPOINTMENTS_PATH.startsWith(`${BOOKING_PATH}/`)).toBe(false);
  });
});

// booking F12b. Mã ca BP-15 là [đề xuất] (PLAN booking mục 7.18 và 7.48; Đại duyệt ba hằng ở TRACKING 3.42, câu (h)). Chi tiết lịch hẹn của Lễ tân từ NGĂN (F8, F9) thành TRANG: cùng nếp BP-13,
// BP-14. Gốc `/le-tan` viết chữ ở `booking-paths.ts` nên ca này giữ nó khớp `ROLE_HOME_PATHS.LeTan`; mục menu `Quản lý lịch hẹn` không đặt `end` nên trang con vẫn làm sáng mục (UIF-18).
describe('booking F12b — chi tiết lịch hẹn của Lễ tân là trang', () => {
  it('BP-15 chi tiết nằm dưới đường dẫn danh sách Lễ tân, mã lịch trên đường dẫn (có mã hoá), khác mọi đường dẫn đã có', () => {
    expect(RECEPTION_APPOINTMENT_DETAIL_SEGMENT).toBe(
      'quan-ly-lich-hen/:maLichHen',
    );
    expect(RECEPTION_APPOINTMENT_DETAIL_SEGMENT).toBe(
      `${RECEPTION_APPOINTMENTS_SEGMENT}/:maLichHen`,
    );
    expect(RECEPTION_APPOINTMENT_DETAIL_ROUTE).toBe(
      '/le-tan/quan-ly-lich-hen/:maLichHen',
    );
    // Khớp gốc khu Lễ tân của auth và đường dẫn danh sách: đổi một nơi mà quên nơi kia thì ca đỏ
    expect(RECEPTION_APPOINTMENT_DETAIL_ROUTE).toBe(
      `${ROLE_HOME_PATHS.LeTan}/${RECEPTION_APPOINTMENT_DETAIL_SEGMENT}`,
    );
    expect(
      RECEPTION_APPOINTMENT_DETAIL_ROUTE.startsWith(
        `${RECEPTION_APPOINTMENTS_PATH}/`,
      ),
    ).toBe(true);
    expect(receptionAppointmentDetailPath('CP20261018001')).toBe(
      '/le-tan/quan-ly-lich-hen/CP20261018001',
    );
    expect(receptionAppointmentDetailPath('a/b?c#d')).toBe(
      '/le-tan/quan-ly-lich-hen/a%2Fb%3Fc%23d',
    );
    // Ca âm: đường dẫn danh sách KHÔNG đổi (menu trỏ vào nó); chi tiết khác đường dẫn danh sách và khác mọi gốc khu
    expect(RECEPTION_APPOINTMENTS_PATH).toBe('/le-tan/quan-ly-lich-hen');
    expect(receptionAppointmentDetailPath('X')).not.toBe(
      RECEPTION_APPOINTMENTS_PATH,
    );
    expect(Object.values(ROLE_HOME_PATHS)).not.toContain(
      RECEPTION_APPOINTMENT_DETAIL_ROUTE,
    );
    expect(
      RECEPTION_APPOINTMENT_DETAIL_ROUTE.startsWith(`${BOOKING_PATH}/`),
    ).toBe(false);
  });
});

// reschedule F1. Mã ca WDH-25 là [đề xuất] (PLAN reschedule 7.11). Trang chọn khung giờ đổi lịch và màn xác nhận nằm DƯỚI chi tiết lịch hẹn của Bệnh nhân: mẫu tương đối
// (cho route con của `PATIENT_APPOINTMENT_ROUTES`) và mẫu đầy đủ khớp nhau, `khungGioId` đi trên query với tên chung của luồng đặt lịch.
describe('reschedule F1 — đường dẫn đổi lịch của Bệnh nhân', () => {
  it('WDH-25 mẫu route khớp hàm dựng, nằm dưới chi tiết, khác mọi đường dẫn đã có', () => {
    expect(PATIENT_APPOINTMENT_RESCHEDULE_SEGMENT).toBe(
      'lich-hen-cua-toi/:maLichHen/doi-lich',
    );
    expect(PATIENT_APPOINTMENT_RESCHEDULE_CONFIRM_SEGMENT).toBe(
      'lich-hen-cua-toi/:maLichHen/doi-lich/xac-nhan',
    );
    // Mẫu đầy đủ = gốc khu Bệnh nhân + mẫu tương đối (cùng nếp BP-10) và nằm dưới chi tiết
    expect(PATIENT_APPOINTMENT_RESCHEDULE_ROUTE).toBe(
      `${ROLE_HOME_PATHS.BenhNhan}/${PATIENT_APPOINTMENT_RESCHEDULE_SEGMENT}`,
    );
    expect(PATIENT_APPOINTMENT_RESCHEDULE_CONFIRM_ROUTE).toBe(
      `${ROLE_HOME_PATHS.BenhNhan}/${PATIENT_APPOINTMENT_RESCHEDULE_CONFIRM_SEGMENT}`,
    );
    expect(
      PATIENT_APPOINTMENT_RESCHEDULE_ROUTE.startsWith(
        `${PATIENT_APPOINTMENT_DETAIL_ROUTE}/`,
      ),
    ).toBe(true);
    expect(
      PATIENT_APPOINTMENT_RESCHEDULE_CONFIRM_ROUTE.startsWith(
        `${PATIENT_APPOINTMENT_RESCHEDULE_ROUTE}/`,
      ),
    ).toBe(true);

    expect(patientAppointmentReschedulePath('CP20261018001')).toBe(
      '/benh-nhan/lich-hen-cua-toi/CP20261018001/doi-lich',
    );
    // Cùng tên khoá query với luồng đặt lịch; id lớn hơn 2^53 giữ nguyên chuỗi
    expect(BOOKING_SLOT_PARAM).toBe('khungGioId');
    expect(
      patientAppointmentRescheduleConfirmPath(
        'CP20261018001',
        '9007199254740993',
      ),
    ).toBe(
      '/benh-nhan/lich-hen-cua-toi/CP20261018001/doi-lich/xac-nhan?khungGioId=9007199254740993',
    );
  });

  it('WDH-25 ca âm: mã lịch và id có ký tự đặc biệt được mã hoá ở CẢ hai hàm, không thoát khỏi đoạn đường hay query', () => {
    expect(patientAppointmentReschedulePath('A/B?c#d e')).toBe(
      '/benh-nhan/lich-hen-cua-toi/A%2FB%3Fc%23d%20e/doi-lich',
    );
    expect(patientAppointmentRescheduleConfirmPath('A/B?c#d', '1&x=2')).toBe(
      '/benh-nhan/lich-hen-cua-toi/A%2FB%3Fc%23d/doi-lich/xac-nhan?khungGioId=1%26x%3D2',
    );
  });

  it('WDH-25 đường dẫn chi tiết cũ KHÔNG đổi (nút Huỷ và danh sách trỏ vào nó)', () => {
    expect(PATIENT_APPOINTMENT_DETAIL_ROUTE).toBe(
      '/benh-nhan/lich-hen-cua-toi/:maLichHen',
    );
    expect(patientAppointmentDetailPath('X')).toBe(
      '/benh-nhan/lich-hen-cua-toi/X',
    );
    const taken = [
      ...Object.values(ROLE_HOME_PATHS),
      PATIENT_APPOINTMENT_DETAIL_ROUTE,
      BOOKING_INFO_PATH,
      BOOKING_CONFIRM_PATH,
    ];
    expect(taken).not.toContain(PATIENT_APPOINTMENT_RESCHEDULE_ROUTE);
    expect(taken).not.toContain(PATIENT_APPOINTMENT_RESCHEDULE_CONFIRM_ROUTE);
  });
});

// booking, B4-01 và B5-01 (Đại chốt 01/12/2026). Mã UI35-01 là [đề xuất] (TRACKING booking, mục sửa giao diện bước 3 đến 5).
describe('đặt lịch — nhóm và dịch vụ đi cùng khung giờ trên đường dẫn', () => {
  it('UI35-01 có lựa chọn ⇒ thêm `nhomId`, `dichVuId` sau `khungGioId` ở cả Bước 4 và 5', () => {
    expect(BOOKING_GROUP_PARAM).toBe('nhomId');
    expect(BOOKING_SERVICE_PARAM).toBe('dichVuId');
    const choice = { groupId: '1', serviceId: '20' };
    expect(bookingInfoPath('12', choice)).toBe(
      '/dat-lich/thong-tin?khungGioId=12&nhomId=1&dichVuId=20',
    );
    expect(bookingConfirmPath('12', choice)).toBe(
      '/dat-lich/xac-nhan?khungGioId=12&nhomId=1&dichVuId=20',
    );
  });

  it('UI35-01 `null` hay vắng ⇒ đường dẫn y như trước (chỉ `khungGioId`)', () => {
    for (const path of [bookingInfoPath, bookingConfirmPath]) {
      expect(path('12', null)).toBe(path('12'));
      expect(path('12', undefined)).toBe(path('12'));
      expect(path('12')).not.toContain(BOOKING_GROUP_PARAM);
    }
  });

  it('UI35-01 id có ký tự đặc biệt không chèn thêm được tham số hay hash', () => {
    const path = bookingInfoPath('12', {
      groupId: '1&khungGioId=9',
      serviceId: 'a#b',
    });
    expect(path).toBe(
      '/dat-lich/thong-tin?khungGioId=12&nhomId=1%26khungGioId%3D9&dichVuId=a%23b',
    );
  });
});

// booking, A-04 (Đại chốt 01/12/2026): hai nút nổi ẩn trên điện thoại ở Bước 4, 5, Thanh toán, 6. Mã ca NUT-nn là [đề xuất].
describe('đặt lịch — nhận biết từ Bước 4 trở đi', () => {
  it('NUT-01 Bước 4, 5, Thanh toán, 6 đều đúng, cả khi có gạch chéo cuối hay viết hoa (bộ định tuyến khớp như vậy)', () => {
    for (const path of [
      BOOKING_INFO_PATH,
      BOOKING_CONFIRM_PATH,
      bookingPaymentPath('CP1'),
      bookingDonePath('CP1'),
      `${BOOKING_INFO_PATH}/`,
      '/DAT-LICH/XAC-NHAN',
      '/Dat-Lich/Thanh-Toan/CP1',
    ]) {
      expect(isBookingInfoOrLaterPath(path), path).toBe(true);
    }
  });

  it('NUT-02 ca âm và biên: Bước 1 đến 3, đường chỉ giống tiền tố, đoạn nằm giữa đường khác, cổng Bệnh nhân, trang chủ', () => {
    for (const path of [
      BOOKING_PATH,
      serviceListPath('1'),
      doctorListPath('1', '2'),
      `${BOOKING_INFO_PATH}-x`,
      `${BOOKING_PATH}/thanh-toan-x/CP1`,
      `/x${BOOKING_CONFIRM_PATH}`,
      PATIENT_APPOINTMENTS_PATH,
      '/',
    ]) {
      expect(isBookingInfoOrLaterPath(path), path).toBe(false);
    }
  });
});

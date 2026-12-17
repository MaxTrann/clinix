import type { DataSource } from 'typeorm';
import { useIntegrationHooks } from '../../auth/testing/int-hooks.js';
import { NotificationListQueryDto } from '../../notification/center/notification-center.dto.js';
import { NotificationCenterRepository } from '../../notification/center/notification-center.repository.js';
import { NotificationCenterService } from '../../notification/center/notification-center.service.js';
import { STAFF_APPOINTMENT_NOTIFICATION_EVENTS } from '../appointments.constants.js';
import type { AppointmentEvent } from '../ports/appointment-notifier.port.js';
import { BookingFixtures } from '../testing/booking-fixtures.js';
import {
  createRealNotifierStack,
  readEmails,
  readThongBao,
} from '../testing/notification-world.js';
import {
  patientRescheduleWorld,
  VALID_REASON,
  type PatientRescheduleWorld,
} from '../testing/patient-reschedule-world.js';
import { requestRows } from '../testing/reschedule-request-world.js';
import { BookingNotifier } from './booking-notifier.js';

// Thông báo cho NHÂN SỰ về lịch hẹn (Đại chốt 17/12/2026) trên MySQL THẬT, qua đúng các dịch vụ đổi lịch và hủy lịch: TBN-01 Lễ tân nhận yêu cầu đổi lịch mới, TBN-02/TBN-03 Bác sĩ nhận lịch bị hủy (và các ca
// KHÔNG gửi), TBN-04 Bác sĩ nhận lịch đổi giờ ở cả ba đường. Mã TBN-nn là [đề xuất].

const { REQUEST_NEW, DOCTOR_CANCELLED, DOCTOR_RESCHEDULED } =
  STAFF_APPOINTMENT_NOTIFICATION_EVENTS;

let db: DataSource;
let fx: BookingFixtures;
useIntegrationHooks((d) => {
  db = d;
  fx = new BookingFixtures(d);
});

const lock = (taiKhoanId: string) =>
  db.query(
    "UPDATE tai_khoan SET trang_thai = 'NgungHoatDong' WHERE tai_khoan_id = ?",
    [taiKhoanId],
  );

/** Người nhận và id yêu cầu của mọi dòng `YeuCauDoiLichMoi` */
const requestNotices = () =>
  db.query<{ taiKhoanId: string; yeuCauId: string; lichHenId: null }[]>(
    `SELECT CAST(tai_khoan_id AS CHAR) AS taiKhoanId, CAST(yeu_cau_doi_lich_ngoai_chinh_sach_id AS CHAR) AS yeuCauId, lich_hen_id AS lichHenId
       FROM thong_bao WHERE loai_su_kien = ? ORDER BY tai_khoan_id`,
    [REQUEST_NEW],
  );

/** Lịch `DaXacNhan` ở ô 0 đã HẾT lần tự đổi, rồi gửi yêu cầu sang ô 2 (09:00) */
async function sendRequest(w: PatientRescheduleWorld) {
  const old = await w.book(0, { soLan: 2 });
  await w.reschedule(old.maLichHen, 2, VALID_REASON);
  const [request] = await requestRows(db);
  return { old, yeuCauId: request!.id };
}

describe('TBN-01 yêu cầu đổi lịch mới: Lễ tân đang hoạt động của chi nhánh có lịch', () => {
  it('mỗi Lễ tân đúng một dòng gắn yêu cầu, không thư; Lễ tân chi nhánh khác, Lễ tân ngừng hoạt động và Quản trị viên không nhận', async () => {
    const w = await patientRescheduleWorld(db, fx);
    const first = await fx.admin.receptionist(w.branch);
    const second = await fx.admin.receptionist(w.branch);
    const stopped = await fx.admin.receptionist(w.branch);
    await lock(stopped.account.taiKhoanId);
    await fx.admin.receptionist(await fx.admin.branch());
    await fx.admin.admin(w.branch);
    await fx.admin.admin();

    const { old, yeuCauId } = await sendRequest(w);

    // `w.receptionist` là Lễ tân sẵn có của chi nhánh trong thế giới test
    expect(await requestNotices()).toEqual(
      [w.receptionist, first, second].map((staff) => ({
        taiKhoanId: staff.account.taiKhoanId,
        yeuCauId,
        lichHenId: null,
      })),
    );
    const rows = await readThongBao(db, REQUEST_NEW);
    expect(rows.map((row) => row.noiDung)).toEqual(
      Array(3).fill(
        `Có yêu cầu đổi lịch mới cho lịch hẹn ${old.maLichHen} (đang hẹn 08:00 ngày 10/11/2026). Giờ mong muốn: 09:00 10/11/2026.`,
      ),
    );
    expect(JSON.stringify(rows)).not.toContain(VALID_REASON);
    // Chỉ thông báo của Bệnh nhân có thư
    const all = await readThongBao(db);
    const emails = await readEmails(db);
    expect(all).toHaveLength(4);
    expect(emails.map((email) => email.thongBaoId)).toEqual(
      all
        .filter((row) => row.taiKhoanId === w.patientId)
        .map((row) => row.thongBaoId),
    );
  });

  it('đọc qua Trung tâm thông báo: liên kết mở đúng yêu cầu, nhóm Đổi lịch (câu SQL thật lấy id yêu cầu)', async () => {
    const w = await patientRescheduleWorld(db, fx);
    const { yeuCauId } = await sendRequest(w);
    const center = new NotificationCenterService(
      db,
      new NotificationCenterRepository(),
    );
    const { items } = await center.list(
      w.receptionist.account.taiKhoanId,
      new NotificationListQueryDto(),
    );
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      loai: REQUEST_NEW,
      nhom: 'DoiLich',
      tieuDe: 'Có yêu cầu đổi lịch mới',
      lienKet: { kieu: 'YeuCauDoiLich', yeuCauId },
    });
  });

  it('gọi lại cùng sự kiện cho cùng Lễ tân và cùng yêu cầu không ghi trùng', async () => {
    const w = await patientRescheduleWorld(db, fx);
    const staff = await fx.admin.receptionist(w.branch);
    const { old, yeuCauId } = await sendRequest(w);
    await db.transaction((em) =>
      new BookingNotifier().notify(em, {
        loaiSuKien: REQUEST_NEW,
        lichHenId: old.lichHenId,
        taiKhoanId: staff.account.taiKhoanId,
        yeuCau: {
          yeuCauId,
          thoiGianMongMuon: new Date('2026-11-10T09:00:00+07:00'),
        },
      }),
    );
    expect((await requestNotices()).map((row) => row.taiKhoanId)).toEqual([
      w.receptionist.account.taiKhoanId,
      staff.account.taiKhoanId,
    ]);
  });

  it('ca âm: ghi thông báo cho Lễ tân hỏng ⇒ hoàn tác trọn, không còn yêu cầu hay thông báo nào', async () => {
    class BrokenNotifier extends BookingNotifier {
      override async notify(
        ...[em, event]: Parameters<BookingNotifier['notify']>
      ): Promise<void> {
        await super.notify(em, event);
        if ((event as AppointmentEvent).loaiSuKien === REQUEST_NEW)
          throw new Error('ghi thông báo lỗi');
      }
    }
    const w = await patientRescheduleWorld(db, fx, {
      notifier: new BrokenNotifier(),
    });
    await fx.admin.receptionist(w.branch);
    const old = await w.book(0, { soLan: 2 });
    await expect(w.reschedule(old.maLichHen, 2, VALID_REASON)).rejects.toThrow(
      'ghi thông báo lỗi',
    );
    expect(await requestRows(db)).toEqual([]);
    expect(await readThongBao(db)).toEqual([]);
  });
});

describe('TBN-02, TBN-03 lịch bị hủy: Bác sĩ phụ trách', () => {
  const doctorRows = () => readThongBao(db, DOCTOR_CANCELLED);
  const cancel = (
    w: PatientRescheduleWorld,
    maLichHen: string,
  ): ReturnType<
    ReturnType<typeof createRealNotifierStack>['cancellation']['cancel']
  > =>
    createRealNotifierStack(db).cancellation.cancel({
      maLichHen,
      actor: { kind: 'BenhNhan', accountId: w.patientId },
      reason: 'BenhNhanHuy',
      lyDo: VALID_REASON,
    });

  it('TBN-02 Bệnh nhân hủy lịch đã xác nhận ⇒ Bác sĩ nhận đúng một dòng gắn lịch, không thư, không có lý do; hủy lần hai không ghi thêm', async () => {
    const w = await patientRescheduleWorld(db, fx);
    const old = await w.book(0);
    await cancel(w, old.maLichHen);
    await cancel(w, old.maLichHen);
    const rows = await doctorRows();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      taiKhoanId: w.doctor.taiKhoanId,
      lichHenId: old.lichHenId,
      noiDung: `Lịch khám ${old.maLichHen} lúc 08:00 ngày 10/11/2026 đã bị hủy.`,
    });
    const emails = await readEmails(db);
    expect(emails.map((email) => email.thongBaoId)).not.toContain(
      rows[0]!.thongBaoId,
    );
  });

  it('TBN-03 ca âm: lịch chưa xác nhận (ChoThanhToan) ⇒ Bác sĩ không nhận', async () => {
    const w = await patientRescheduleWorld(db, fx);
    const pending = await fx.appointmentIn('ChoThanhToan', {
      doctor: w.doctor,
      khungGioId: w.slot(0),
      patientId: w.patientId,
    });
    await expect(cancel(w, pending.maLichHen)).resolves.toMatchObject({
      kind: 'Cancelled',
    });
    expect(await doctorRows()).toEqual([]);
  });

  it('TBN-03 ca âm: hủy do đơn nghỉ phép của chính Bác sĩ ⇒ Bác sĩ không nhận, Bệnh nhân vẫn nhận', async () => {
    const w = await patientRescheduleWorld(db, fx);
    const old = await w.book(0);
    await createRealNotifierStack(db).cancellation.cancel({
      maLichHen: old.maLichHen,
      actor: { kind: 'HeThong' },
      reason: 'BacSiNghiPhep',
    });
    expect(await doctorRows()).toEqual([]);
    expect(await readThongBao(db, 'LichHenDaHuy')).toHaveLength(1);
  });

  it('TBN-03 ca âm: tài khoản Bác sĩ ngừng hoạt động ⇒ không nhận, việc hủy vẫn xong', async () => {
    const w = await patientRescheduleWorld(db, fx);
    const old = await w.book(0);
    await lock(w.doctor.taiKhoanId);
    await expect(cancel(w, old.maLichHen)).resolves.toMatchObject({
      kind: 'Cancelled',
    });
    expect(await doctorRows()).toEqual([]);
  });
});

describe('TBN-04 lịch đổi giờ: Bác sĩ phụ trách, cả ba đường', () => {
  /** Đúng MỘT dòng cho Bác sĩ, gắn lịch MỚI, đúng giờ cũ, giờ mới và mã mới; không thư */
  async function expectDoctorNotified(
    w: PatientRescheduleWorld,
    old: { maLichHen: string; lichHenId: string },
    newTime: string,
  ): Promise<void> {
    const moved = await db.query<{ id: string; ma: string }[]>(
      'SELECT CAST(lich_hen_id AS CHAR) AS id, ma_lich_hen AS ma FROM lich_hen WHERE lich_hen_truoc_id = ?',
      [old.lichHenId],
    );
    const rows = await readThongBao(db, DOCTOR_RESCHEDULED);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      taiKhoanId: w.doctor.taiKhoanId,
      lichHenId: moved[0]!.id,
      noiDung: `Lịch khám ${old.maLichHen} đã đổi giờ: 08:00 10/11/2026 → ${newTime} 10/11/2026. Mã lịch mới: ${moved[0]!.ma}.`,
    });
    const emails = await readEmails(db);
    expect(emails.map((email) => email.thongBaoId)).not.toContain(
      rows[0]!.thongBaoId,
    );
  }

  it('Bệnh nhân tự đổi', async () => {
    const w = await patientRescheduleWorld(db, fx);
    const old = await w.book(0);
    await w.reschedule(old.maLichHen, 1);
    await expectDoctorNotified(w, old, '08:30');
  });

  it('Lễ tân đổi hộ: lý do đổi hộ không lọt vào thông báo của Bác sĩ', async () => {
    const w = await patientRescheduleWorld(db, fx);
    const old = await w.book(0);
    await w.core.reschedule(w.doiHo(old.maLichHen, 1, { lyDo: VALID_REASON }));
    await expectDoctorNotified(w, old, '08:30');
  });

  it('duyệt yêu cầu đổi lịch', async () => {
    const w = await patientRescheduleWorld(db, fx);
    const { old, yeuCauId } = await sendRequest(w);
    await w.core.reschedule(w.duyet(old.maLichHen, 2, yeuCauId));
    await expectDoctorNotified(w, old, '09:00');
  });

  it('ca âm: tài khoản Bác sĩ ngừng hoạt động ⇒ đổi xong nhưng không nhận', async () => {
    const w = await patientRescheduleWorld(db, fx);
    const old = await w.book(0);
    await lock(w.doctor.taiKhoanId);
    await w.core.reschedule(w.doiHo(old.maLichHen, 1));
    expect(await readThongBao(db, DOCTOR_RESCHEDULED)).toEqual([]);
  });
});

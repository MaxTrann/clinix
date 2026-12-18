import { CalendarCheck, Clock, Stethoscope, User, Wallet } from 'lucide-react';
import { Link } from 'react-router';
import { doctorNameWithTitle } from '../../../shared/format/doctor-title';
import { formatVnd } from '../../../shared/money/format-vnd';
import { appointmentBackState } from '../../../shared/routes/appointment-back';
import {
  bookingPaymentPath,
  patientAppointmentDetailPath,
} from '../../../shared/routes/booking-paths';
import type { UpcomingAppointment } from '../api/patient-overview-api';
import {
  formatVnTime,
  formatVnTimeDayMonth,
  formatVnWeekdayDate,
} from '../format';
import { PATIENT_TEXT as TEXT } from './overview-text';
import { StatusChip } from './status-chip';

// Thân của MỘT lịch sắp tới trên trang Tổng quan Bệnh nhân (Figma 408:257 AppointmentCard), dùng cho thẻ "Lịch khám gần nhất" (luôn mở, có chip trạng thái ở đầu)
// và phần mở ra của dòng "Lịch khác" (chip đã nằm trên dòng thu gọn nên không lặp, `withStatus={false}`). Hai chỗ cùng một thân để không lệch nhau
// (góp ý của Trung, 18/12/2026). Không đếm ngược hạn cọc (DBN-02); không nút "Hủy lịch" (luồng hủy ở trang chi tiết, module booking).

const OUTLINE_CLASS =
  'inline-flex min-h-11 flex-1 items-center justify-center rounded-[9px] border border-gray-300 bg-white px-3 text-[13px] font-semibold text-gray-700 hover:bg-gray-50';
const FILLED_CLASS =
  'inline-flex min-h-11 flex-1 items-center justify-center rounded-[9px] bg-brand px-3 text-[13px] font-semibold text-white hover:bg-brand-hover';

export function AppointmentBody({
  item,
  withStatus,
}: {
  item: UpcomingAppointment;
  withStatus: boolean;
}) {
  const waiting = item.trangThai === 'ChoThanhToan';
  return (
    <div className="flex flex-col">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="flex items-center gap-2 text-[15px] font-semibold text-text-primary">
            <CalendarCheck
              aria-hidden="true"
              className="size-4 text-gray-500"
            />
            {formatVnWeekdayDate(item.thoiGian)}
          </p>
          <p className="flex items-center gap-2 text-[15px] text-gray-800">
            <Clock aria-hidden="true" className="size-4 text-gray-500" />
            {formatVnTime(item.thoiGian)}
          </p>
        </div>
        {withStatus && <StatusChip state={item.trangThai} />}
      </div>
      <div className="mt-3 flex flex-col gap-1.5 text-[13px]">
        <p className="flex items-start gap-2 break-words">
          <Stethoscope
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0 text-gray-500"
          />
          <span>
            <span className="font-medium text-text-primary">
              {doctorNameWithTitle(item.chucDanhBacSi, item.bacSi)}
            </span>
            <span className="text-gray-600">{` · ${item.chuyenKhoa}`}</span>
          </span>
        </p>
        <p className="flex items-start gap-2 break-words">
          <User
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0 text-gray-500"
          />
          <span>
            <span className="font-medium text-text-primary">
              {item.nguoiKham.hoTen}
            </span>
            <span className="text-gray-600">{` · ${item.nguoiKham.laBanThan ? TEXT.self : TEXT.relative}`}</span>
          </span>
        </p>
        <p className="flex items-start gap-2">
          <Wallet
            aria-hidden="true"
            className="mt-0.5 size-4 shrink-0 text-gray-500"
          />
          <span>
            <span className="text-gray-700">{`Giá khám ${formatVnd(item.giaSnapshot)}`}</span>
            <span className="text-gray-600">{` · Cọc yêu cầu ${formatVnd(item.tienCoc)}`}</span>
          </span>
        </p>
        {waiting && item.hanThanhToan !== null && (
          <p className="font-medium text-amber-800">
            {`Chờ thanh toán trước ${formatVnTimeDayMonth(item.hanThanhToan)}`}
          </p>
        )}
      </div>
      <p className="mt-4 border-t border-gray-100 pt-3 font-mono text-[11.25px] text-gray-600">
        {item.maLichHen}
      </p>
      <div className="mt-3 flex gap-2">
        {waiting && (
          <Link
            to={bookingPaymentPath(item.maLichHen)}
            className={FILLED_CLASS}
          >
            {TEXT.payNow}
          </Link>
        )}
        {/* "Quay lại" của trang chi tiết về lại Tổng quan (góp ý của Trung, 18/12/2026) */}
        <Link
          to={patientAppointmentDetailPath(item.maLichHen)}
          state={appointmentBackState('TongQuan')}
          className={OUTLINE_CLASS}
          aria-label={`${TEXT.detail} lịch ${item.maLichHen}`}
        >
          {TEXT.detail}
        </Link>
      </div>
    </div>
  );
}

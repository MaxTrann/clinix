import {
  Calendar,
  Clock,
  Stethoscope,
  User,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { doctorNameWithTitle } from '../../../../shared/format/doctor-title';
import { patientAppointmentDetailPath } from '../../../../shared/routes/booking-paths';
import {
  formatVietnamTime,
  formatVietnamWeekdayDate,
  formatVnd,
  isPositiveAmount,
} from '../common/appointment-format';
import { StatusChip } from '../common/status-chip';
import type { PatientAppointmentListItem } from './api/patient-appointment-types';
import { RatedMark, RateDoctorLink } from './appointment-rating-action';
import { ratingActionOf } from './appointment-rating-rule';
import { cardCostLine, detailLinkSuffix, LIST_TEXT } from './list-messages';

// Một dòng của thẻ: biểu tượng trang trí đứng đầu (ẩn với trình đọc màn hình, chữ bên cạnh đã đủ nghĩa) và nội dung được phép xuống dòng
function CardLine({
  icon: Icon,
  iconTone = 'text-gray-400',
  children,
}: {
  icon: LucideIcon;
  iconTone?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex items-start gap-2">
      <Icon
        aria-hidden="true"
        className={`mt-0.5 size-4 shrink-0 ${iconTone}`}
      />
      <div className="min-w-0">{children}</div>
    </div>
  );
}

// Một lịch hẹn dạng thẻ (HD-01; Đại 02/12/2026, dáng theo Make Đại chốt 03/12/2026): ngày và giờ hai dòng cạnh chip trạng thái; bác sĩ · chuyên khoa;
// người khám với quan hệ ở dòng dưới; giá và cọc; chân thẻ gồm mã lịch và nút `Chi tiết`. Bố cục theo mã Make `PatientAppointmentsPage`; chữ giống
// bảng và trang Tổng quan. Dữ liệu dài viết liền phải xuống dòng, không đẩy tràn ngang.
function AppointmentCard({
  appointment,
  listSearch,
}: {
  appointment: PatientAppointmentListItem;
  listSearch: string;
}) {
  const { nguoiKham, tienCoc } = appointment;
  const rating = ratingActionOf(appointment);
  return (
    <li className="min-w-0 rounded-xl border border-gray-200 bg-white p-4 text-sm break-words">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <CardLine icon={Calendar} iconTone="text-gray-500">
            <p className="text-base font-semibold text-gray-900">
              {formatVietnamWeekdayDate(appointment.thoiGian)}
            </p>
          </CardLine>
          <CardLine icon={Clock} iconTone="text-gray-500">
            <p className="text-gray-700">
              {formatVietnamTime(appointment.thoiGian)}
            </p>
          </CardLine>
        </div>
        <StatusChip status={appointment.trangThai} />
      </div>
      <div className="mt-3 space-y-1.5">
        <CardLine icon={Stethoscope}>
          <p className="font-medium text-gray-900">
            {doctorNameWithTitle(appointment.chucDanhBacSi, appointment.bacSi)}
            <span className="font-normal text-gray-500">
              {' · '}
              {appointment.chuyenKhoa}
            </span>
          </p>
        </CardLine>
        <CardLine icon={User}>
          <p className="font-medium text-gray-900">{nguoiKham.hoTen}</p>
          <p className="text-[13px] text-gray-500">
            {nguoiKham.laBanThan
              ? LIST_TEXT.ownPerson
              : LIST_TEXT.relativePerson}
          </p>
        </CardLine>
        <CardLine icon={Wallet}>
          <p className="text-gray-700">
            {cardCostLine(
              formatVnd(appointment.giaSnapshot),
              isPositiveAmount(tienCoc) ? formatVnd(tienCoc) : null,
            )}
          </p>
        </CardLine>
      </div>
      {/* 18/12/2026 (G5 mục 3c): nút rộng hết thẻ, cao `min-h-11` (cùng cỡ nút "Chi tiết"), ĐỨNG TRÊN dòng chân thẻ; đã đánh giá thì chữ nhỏ và sao vàng ở đúng chỗ đó (không phải nút) */}
      {rating === 'rate' && (
        <div className="mt-3">
          <RateDoctorLink
            block
            maLichHen={appointment.maLichHen}
            listSearch={listSearch}
          />
        </div>
      )}
      {rating === 'rated' && (
        <p className="mt-3">
          <RatedMark />
        </p>
      )}
      <div className="mt-3 flex items-center justify-between gap-3 border-t border-gray-100 pt-3">
        <p className="min-w-0 font-mono text-xs break-all text-gray-700">
          {appointment.maLichHen}
        </p>
        <Link
          to={patientAppointmentDetailPath(appointment.maLichHen)}
          state={{ listSearch }}
          className="inline-flex min-h-11 shrink-0 items-center rounded-lg border border-gray-200 px-4 font-medium text-gray-700 hover:bg-gray-50"
        >
          {LIST_TEXT.detail}
          <span className="sr-only">
            {detailLinkSuffix(appointment.maLichHen)}
          </span>
        </Link>
      </div>
    </li>
  );
}

// Danh sách thẻ cho màn dưới 768 px; từ 768 px là bảng (`appointment-table.tsx`). Cùng tên vùng với bảng. Không cuộn ngang nên vùng không nhận Tab.
export function AppointmentCards({
  appointments,
  listSearch,
}: {
  appointments: readonly PatientAppointmentListItem[];
  listSearch: string;
}) {
  return (
    <div role="region" aria-label={LIST_TEXT.resultsRegion}>
      <ul className="grid grid-cols-1 gap-3">
        {appointments.map((appointment) => (
          <AppointmentCard
            key={appointment.maLichHen}
            appointment={appointment}
            listSearch={listSearch}
          />
        ))}
      </ul>
    </div>
  );
}

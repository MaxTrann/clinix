import { Link } from 'react-router';
import { doctorNameWithTitle } from '../../../../shared/format/doctor-title';
import { patientAppointmentDetailPath } from '../../../../shared/routes/booking-paths';
import {
  formatVietnamTime,
  formatVietnamWeekdayDate,
  formatVnd,
} from '../common/appointment-format';
import { StatusChip } from '../common/status-chip';
import type { PatientAppointmentListItem } from './api/patient-appointment-types';
import { RatedMark, RateDoctorLink } from './appointment-rating-action';
import { ratingActionOf } from './appointment-rating-rule';
import { detailLinkSuffix, LIST_TEXT } from './list-messages';

const HEADER_CELL = 'px-3.5 py-2.5 text-xs font-semibold text-gray-700';
const BODY_CELL = 'px-3.5 py-3 align-middle';

function AppointmentRow({
  appointment,
  listSearch,
}: {
  appointment: PatientAppointmentListItem;
  listSearch: string;
}) {
  const { nguoiKham } = appointment;
  const rating = ratingActionOf(appointment);
  return (
    <tr className="border-t border-gray-100">
      {/* F12 (UI-02, UI-03; Đại 14/11/2026): thứ, ngày và giờ CÙNG một hàng (lệch Figma `411:2` có chủ ý: Figma để giờ ở dòng riêng); dòng chính (bác sĩ, người khám) `font-medium`
          để cân với hàng ngày giờ đậm; dòng phụ `text-gray-700` (đậm hơn `gray-600`, thêm tương phản; đo ở TRACKING 3.42) */}
      <td className={BODY_CELL}>
        <p className="font-semibold text-gray-900">
          <span>{formatVietnamWeekdayDate(appointment.thoiGian)}</span>
          <span aria-hidden="true"> · </span>
          <span>{formatVietnamTime(appointment.thoiGian)}</span>
        </p>
        <p className="font-mono text-xs text-gray-700">
          {appointment.maLichHen}
        </p>
      </td>
      <td className={BODY_CELL}>
        <p className="font-medium text-gray-900">
          {doctorNameWithTitle(appointment.chucDanhBacSi, appointment.bacSi)}
        </p>
        <p className="text-gray-700">{appointment.chuyenKhoa}</p>
      </td>
      <td className={BODY_CELL}>
        <p className="font-medium text-gray-900">{nguoiKham.hoTen}</p>
        <p className="text-gray-700">
          {nguoiKham.laBanThan ? LIST_TEXT.ownPerson : LIST_TEXT.relativePerson}
        </p>
      </td>
      <td className={`${BODY_CELL} text-right whitespace-nowrap text-gray-900`}>
        {formatVnd(appointment.giaSnapshot)}
      </td>
      <td className={BODY_CELL}>
        <StatusChip status={appointment.trangThai} />
      </td>
      <td className={BODY_CELL}>
        {/* F2 bật liên kết tới trang chi tiết. Tên truy cập kèm mã lịch hẹn để các liên kết `Chi tiết` trong bảng phân biệt được với nhau. `state.listSearch` (chỉ bộ lọc đã kiểm, KHÔNG có `q`)
            để `Lịch hẹn của tôi` ở trang chi tiết khôi phục đúng bộ lọc và trang (Đại chốt 14/12/2026) */}
        {/* 18/12/2026 (G5 mục 3c): lịch hoàn thành chưa đánh giá thêm nút "Đánh giá bác sĩ" cạnh "Chi tiết" (xuống dòng khi bảng hẹp); đã đánh giá thì chữ nhỏ và sao vàng, không phải nút */}
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
          <Link
            to={patientAppointmentDetailPath(appointment.maLichHen)}
            state={{ listSearch }}
            className="inline-block rounded-lg border border-gray-200 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            {LIST_TEXT.detail}
            <span className="sr-only">
              {detailLinkSuffix(appointment.maLichHen)}
            </span>
          </Link>
          {rating === 'rate' && (
            <RateDoctorLink
              maLichHen={appointment.maLichHen}
              listSearch={listSearch}
            />
          )}
          {rating === 'rated' && <RatedMark />}
        </div>
      </td>
    </tr>
  );
}

// Bảng lịch hẹn từ 768 px (Figma `411:2`: sáu cột); dưới 768 px là thẻ (`appointment-cards.tsx`, HD-01). Nội dung dài làm bảng rộng hơn chỗ trống thì cuộn
// ngang trong vùng có tên và nhận Tab. `appointments` đã theo thứ tự API trả (mới nhất trước khi không có `nhom`).
export function AppointmentTable({
  appointments,
  listSearch,
}: {
  appointments: readonly PatientAppointmentListItem[];
  listSearch: string;
}) {
  const { columns } = LIST_TEXT;
  return (
    <div
      role="region"
      aria-label={LIST_TEXT.resultsRegion}
      tabIndex={0}
      // `relative`: chữ ẩn `sr-only` (định vị tuyệt đối) trong liên kết phải bị vùng cuộn này cắt; không có thì khi bảng cuộn ngang nó đẩy CẢ TRANG tràn theo
      className="relative overflow-x-auto rounded-xl border border-gray-200 bg-white"
    >
      <table className="w-full min-w-[46rem] text-left text-sm">
        <caption className="sr-only">{LIST_TEXT.tableCaption}</caption>
        <thead className="bg-gray-50">
          <tr>
            <th scope="col" className={HEADER_CELL}>
              {columns.appointment}
            </th>
            <th scope="col" className={HEADER_CELL}>
              {columns.doctor}
            </th>
            <th scope="col" className={HEADER_CELL}>
              {columns.person}
            </th>
            <th scope="col" className={`${HEADER_CELL} text-right`}>
              {columns.price}
            </th>
            <th scope="col" className={HEADER_CELL}>
              {columns.status}
            </th>
            <th scope="col" className={HEADER_CELL}>
              {columns.actions}
            </th>
          </tr>
        </thead>
        <tbody>
          {appointments.map((appointment) => (
            <AppointmentRow
              key={appointment.maLichHen}
              appointment={appointment}
              listSearch={listSearch}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}

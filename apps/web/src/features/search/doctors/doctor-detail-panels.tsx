import { Clock, MapPin } from 'lucide-react';
import type { DoctorDetail } from '../api/search-types';
import { groupWeeklyHours } from '../format/weekly-hours';
import { BOOKING_GUIDE_STEPS } from './doctor-detail-text';

// Tab "Đánh giá" (search BS-02) nằm ở file riêng
export { ReviewsPanel } from './doctor-reviews-panel';

export const NO_DESCRIPTION_MESSAGE = 'Bác sĩ chưa có mô tả chuyên môn.';

// Tab "Lịch khám" (search BS-01) nằm ở file riêng
export { SchedulePanel } from './doctor-schedule-panel';

export function IntroPanel({ doctor }: { doctor: DoctorDetail }) {
  return (
    <>
      <h2 className="text-xl font-semibold text-gray-900">
        Giới thiệu về bác sĩ
      </h2>
      {doctor.moTaChuyenMon ? (
        <p className="mt-3 whitespace-pre-line text-gray-700">
          {doctor.moTaChuyenMon}
        </p>
      ) : (
        <p className="mt-3 text-gray-600">{NO_DESCRIPTION_MESSAGE}</p>
      )}
    </>
  );
}

export function ClinicPanel({ doctor }: { doctor: DoctorDetail }) {
  const hours = groupWeeklyHours(doctor.chiNhanh.lichHoatDong);
  return (
    <>
      <h2 className="text-xl font-semibold text-gray-900">
        Thông tin phòng khám
      </h2>
      <div className="mt-4 flex gap-3">
        <MapPin
          className="mt-0.5 size-5 text-brand-strong"
          aria-hidden="true"
        />
        <div>
          <p className="font-medium text-gray-900">{doctor.chiNhanh.ten}</p>
          <p className="text-sm text-gray-700">{doctor.chiNhanh.diaChi}</p>
        </div>
      </div>
      <div className="mt-4 flex gap-3">
        <Clock className="mt-0.5 size-5 text-brand-strong" aria-hidden="true" />
        <div>
          <p className="font-medium text-gray-900">Giờ làm việc</p>
          <ul className="text-sm text-gray-700">
            {hours.map((group) => (
              <li key={group.label}>
                {group.label}: {group.text}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </>
  );
}

export function GuidePanel() {
  return (
    <>
      <h2 className="text-xl font-semibold text-gray-900">
        Hướng dẫn đặt khám
      </h2>
      <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm text-gray-700">
        {BOOKING_GUIDE_STEPS.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
    </>
  );
}

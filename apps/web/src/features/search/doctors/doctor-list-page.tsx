import { ChevronLeft } from 'lucide-react';
import { useEffect } from 'react';
import { Link, useParams } from 'react-router';
import { ApiError } from '../../../shared/api/errors';
import { BookingStepper } from '../../../shared/ui/booking-stepper';
import { ErrorState } from '../../../shared/ui/error-state';
import { retryFailed } from '../../../shared/ui/error-variant';
import { LoadingState } from '../../../shared/ui/loading-state';
import { getServices } from '../api/search-service';
import { BOOKING_PATH, serviceListPath } from '../search-paths';
import { useRemote } from '../../../shared/hooks/use-remote';
import { BookingSlotBanner } from '../slots/booking-slot-banner';
import { DateStrip } from '../slots/date-strip';
import { DoctorFilters } from './doctor-filters';
import {
  DOCTOR_EMPTY_HINT_WITH_SERVICE,
  DoctorResults,
} from './doctor-results';
import { useDoctorSearch } from './use-doctor-search';
import { useUrlSlotDate } from './use-url-slot-date';
import { PUBLIC_STEP_CONTAINER, STEP_LOADING_MIN_HEIGHT } from '../layout';
import { rememberChosenService } from '../services/chosen-service';

export const SERVICE_NOT_FOUND_MESSAGE = 'Không tìm thấy dịch vụ này.';

// Bước 3 "Bác sĩ" (Figma 446:2: banner, dải ngày và khung giờ của search PR-C2): bác sĩ nhận dịch vụ đã chọn + bộ lọc. Tên dịch vụ lấy từ danh sách của nhóm.
// Thanh bước nối được Bước 1 và Bước 2: đường dẫn Bước 3 mang cả id nhóm lẫn id dịch vụ.
export function DoctorListPage() {
  const { groupId = '', serviceId = '' } = useParams();
  const search = useDoctorSearch({ dichVuKhamId: serviceId });
  const slotDate = useUrlSlotDate();
  // search B2-02: ghi ở Bước 3 (không ghi lúc bấm thẻ) để cả khi mở thẳng hay tải lại Bước 3 rồi quay về, Bước 2 vẫn đánh dấu đúng dịch vụ
  useEffect(() => {
    rememberChosenService(groupId, serviceId);
  }, [groupId, serviceId]);
  // Không lọc theo chi nhánh khi tra tên: dịch vụ vẫn có tên dù chi nhánh đang chọn không cung cấp
  const services = useRemote(
    (signal) => getServices(groupId, null, signal),
    [groupId],
  );
  const service =
    services.state.status === 'ready'
      ? services.state.data.items.find((s) => s.dichVuKhamId === serviceId)
      : undefined;
  const serviceMissing =
    (services.state.status === 'ready' && !service) ||
    (services.state.status === 'error' &&
      services.state.error instanceof ApiError &&
      services.state.error.status === 404);
  const backToServices = (
    <Link to={serviceListPath(groupId)} className="underline">
      Chọn dịch vụ khác
    </Link>
  );

  return (
    <main className={PUBLIC_STEP_CONTAINER}>
      <BookingStepper
        current={3}
        links={{ 1: BOOKING_PATH, 2: serviceListPath(groupId) }}
      />
      <Link
        to={serviceListPath(groupId)}
        className="mt-8 -ml-2 inline-flex min-h-12 items-center gap-1.5 px-2 text-base font-medium text-gray-700 hover:underline"
      >
        <ChevronLeft className="size-4" aria-hidden="true" />
        Chọn lại dịch vụ khám
      </Link>
      <h1 className="mt-2 text-2xl font-bold text-gray-900">
        Chọn bác sĩ và khung giờ
      </h1>
      {service && (
        <p className="mt-1 text-gray-600">
          Dịch vụ: <strong className="text-gray-900">{service.ten}</strong>
        </p>
      )}

      {services.state.status === 'loading' && <LoadingState />}
      {services.state.status === 'error' && !serviceMissing && (
        <ErrorState error={services.state.error} onRetry={services.retry} />
      )}
      {serviceMissing ? (
        <div
          role="alert"
          className="mt-6 rounded-xl border border-gray-200 p-4"
        >
          <p>{SERVICE_NOT_FOUND_MESSAGE}</p>
          <div className="mt-2 text-sm font-medium">{backToServices}</div>
        </div>
      ) : (
        <>
          {service && <BookingSlotBanner mucDatCoc={service.mucDatCoc} />}
          <div className="mt-6">
            <DoctorFilters
              values={search.values}
              errors={search.errors}
              branches={search.branches}
              onChange={search.change}
            />
          </div>
          <div className="mt-5">
            <DateStrip
              dates={slotDate.dates}
              value={slotDate.date}
              today={slotDate.today}
              onChange={slotDate.setDate}
            />
          </div>
          {/* Đang tải danh sách bác sĩ: giữ vùng cao để chân trang không nổi lên giữa màn hình (phiếu 18/12/2026); pha tải dịch vụ chỉ là một dòng trên đầu trang nên không giữ chỗ */}
          <div
            className={
              search.doctors.state.status === 'loading'
                ? `mt-6 ${STEP_LOADING_MIN_HEIGHT}`
                : 'mt-6'
            }
          >
            <DoctorResults
              state={search.doctors.state}
              retry={() => {
                search.retryAll();
                retryFailed(services);
              }}
              main
              page={search.page}
              onPageChange={search.setPage}
              onResetFilters={search.reset}
              emptyAction={backToServices}
              emptyHint={DOCTOR_EMPTY_HINT_WITH_SERVICE}
              slotDate={slotDate}
              variant="booking"
            />
          </div>
        </>
      )}
    </main>
  );
}

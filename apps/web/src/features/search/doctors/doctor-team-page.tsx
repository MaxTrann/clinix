import { X } from 'lucide-react';
import { useSearchParams } from 'react-router';
import { getServices, getSpecialties } from '../api/search-service';
import { Breadcrumb } from '../breadcrumb';
import { useRemote } from '../../../shared/hooks/use-remote';
import { retryFailed } from '../../../shared/ui/error-variant';
import { DateStrip } from '../slots/date-strip';
import { DoctorFilters } from './doctor-filters';
import { DoctorResults } from './doctor-results';
import { useDoctorSearch } from './use-doctor-search';
import { useUrlSlotDate } from './use-url-slot-date';
import { PUBLIC_CONTAINER } from '../layout';

// Trang "Đội ngũ bác sĩ" (Figma 260:2): không bắt chọn dịch vụ (Q11). Có dải "Ngày khám" và khung giờ (search PR-C2);
// thêm lọc giá/đánh giá/sắp xếp theo Q12 (chưa có frame Figma). Nhịp dọc theo Figma 260:52 đến 260:158 (search F14, B1):
// đường dẫn → H1 18,75; H1 → dòng mô tả 5,625; mô tả → bộ lọc 22,5.
// Từ khoá `q`, mọi ô lọc, ngày và trang nằm trên URL (`doctor-query-state.ts`; Đại chốt 14/12/2026): điều hướng đến cùng trang với từ khoá hay dịch vụ khác (ô tìm trang chủ)
// thì các ô theo URL mới, còn chỉ BỎ dịch vụ thì các khoá lọc khác trên URL giữ nguyên nên bộ lọc người dùng đang chọn không mất.
const SERVICE_PARAM = 'dichVuKhamId';
const dropServiceParam = (next: URLSearchParams) => next.delete(SERVICE_PARAM);

export function DoctorTeamPage() {
  const [params, setParams] = useSearchParams();
  const serviceId = params.get(SERVICE_PARAM) ?? '';

  function removeService() {
    setParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        dropServiceParam(next);
        return next;
      },
      { replace: true },
    );
  }

  return (
    <DoctorTeamContent serviceId={serviceId} onRemoveService={removeService} />
  );
}

// Nhãn "đang lọc theo dịch vụ" (Figma chưa vẽ): trang này không có ô chọn dịch vụ, nên bộ lọc đến từ ô tìm trang chủ phải nhìn thấy
// và bỏ được. Không tìm được tên (hay tải lỗi) thì vẫn hiện nhãn chung.
function ServiceFilterChip({
  serviceId,
  onRemove,
}: {
  serviceId: string;
  onRemove: () => void;
}) {
  const services = useRemote(
    (signal) => getServices(null, null, signal),
    [serviceId],
  );
  if (services.state.status === 'loading') return null;
  const name =
    services.state.status === 'ready'
      ? services.state.data.items.find((s) => s.dichVuKhamId === serviceId)?.ten
      : undefined;
  return (
    <p className="mt-4 flex flex-wrap items-center gap-2 text-sm">
      <span className="min-w-0 break-words rounded-full bg-brand-soft px-3 py-1.5 font-medium text-gray-900">
        {name ? `Dịch vụ: ${name}` : 'Đang lọc theo dịch vụ đã chọn'}
      </span>
      <button
        type="button"
        onClick={onRemove}
        className="inline-flex items-center gap-1 py-1.5 font-medium text-brand-strong underline underline-offset-2"
      >
        <X className="size-4" aria-hidden="true" />
        Bỏ lọc dịch vụ
      </button>
    </p>
  );
}

function DoctorTeamContent({
  serviceId,
  onRemoveService,
}: {
  serviceId: string;
  onRemoveService: () => void;
}) {
  const search = useDoctorSearch({
    dichVuKhamId: serviceId,
    withSpecialty: true,
  });
  const slotDate = useUrlSlotDate();
  // Danh sách chuyên khoa cho ô chọn; lỗi tải thì ô chỉ còn "Tất cả chuyên khoa", danh sách bác sĩ vẫn dùng được
  const specialties = useRemote(
    (signal) => getSpecialties({ chiNhanhId: null }, signal),
    [],
  );

  return (
    <main className={`${PUBLIC_CONTAINER} py-8`}>
      <Breadcrumb
        items={[{ label: 'Trang chủ', to: '/' }, { label: 'Bác sĩ' }]}
      />
      <h1 className="mt-5 text-3xl font-bold text-gray-900">Đội ngũ bác sĩ</h1>
      <p className="mt-1.5 text-gray-600">
        Tìm bác sĩ phù hợp với nhu cầu thăm khám của bạn.
      </p>

      {serviceId !== '' && (
        <ServiceFilterChip serviceId={serviceId} onRemove={onRemoveService} />
      )}

      <div className="mt-6">
        <DoctorFilters
          values={search.values}
          errors={search.errors}
          branches={search.branches}
          specialties={
            specialties.state.status === 'ready'
              ? specialties.state.data.items
              : []
          }
          keywordPlaceholder="Tìm theo tên bác sĩ hoặc chuyên khoa"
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
      <div className="mt-6">
        <DoctorResults
          state={search.doctors.state}
          retry={() => {
            search.retryAll();
            retryFailed(specialties);
          }}
          main
          page={search.page}
          onPageChange={search.setPage}
          onResetFilters={() => search.resetWith(dropServiceParam)}
          slotDate={slotDate}
          variant="team"
        />
      </div>
    </main>
  );
}

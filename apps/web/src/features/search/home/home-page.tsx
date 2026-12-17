import { useRef, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Link, useSearchParams } from 'react-router';
import { useSelectedBranch } from '../../../shared/branch-selection';
import { EmptyState } from '../../../shared/ui/empty-state';
import { ErrorState } from '../../../shared/ui/error-state';
import { pageFailureOf } from '../../../shared/ui/error-variant';
import { LoadingState } from '../../../shared/ui/loading-state';
import { PageLoadError } from '../../../shared/ui/page-load-error';
import {
  getDoctors,
  getOverview,
  getServiceGroups,
  getSpecialties,
} from '../api/search-service';
import { BOOKING_PATH, DOCTOR_TEAM_PATH } from '../search-paths';
import { useRemote } from '../../../shared/hooks/use-remote';
import { HomeDoctorCard, HomeServiceCard } from './home-cards';
import { HomeProcess } from './home-process';
import { SpecialtyCard } from '../specialties/specialty-card';
import { GlobalSearch } from './global-search';
import { PUBLIC_CONTAINER } from '../layout';
import { HeroSuggestions } from './hero-suggestions';

export const HOME_PREVIEW_SIZE = 8;
const container = PUBLIC_CONTAINER;

// Nút sắp xếp "bác sĩ nổi bật" nằm trên URL (Đại chốt 14/12/2026, góp ý của người dùng thử: bấm Back từ trang bác sĩ phải về đúng lựa chọn). `kinhNghiem` là mặc định nên không ghi.
// Khoá `sapXep` trùng tên với khoá của `/bac-si` nhưng là hai trang độc lập với bộ giá trị khác nhau: liên kết đi từ Trang chủ sang `/bac-si` KHÔNG kèm khoá này. Giá trị lạ thì về mặc định.
const SORT_PARAM = 'sapXep';
type HomeSort = 'kinhNghiem' | 'danhGiaCao';
const DEFAULT_HOME_SORT: HomeSort = 'kinhNghiem';

// `handbookSlot`: khối "Cẩm nang sức khỏe" do module article cung cấp, `router/routes.tsx` truyền vào (article F2, T13): `features/*` không import chéo nhau.
// Không truyền ⇒ trang chủ không có khối nào về cẩm nang (ca `TCH-02`). Khối tự ẩn khi tải, lỗi hay rỗng.
export function HomePage({ handbookSlot }: { handbookSlot?: ReactNode } = {}) {
  const { selection } = useSelectedBranch();
  const branchId = selection?.chiNhanhId ?? null;
  const [params, setParams] = useSearchParams();
  const sort: HomeSort =
    params.get(SORT_PARAM) === 'danhGiaCao' ? 'danhGiaCao' : DEFAULT_HOME_SORT;
  // `replace`: không thêm mục lịch sử cho mỗi lần bấm; các khoá khác trên URL giữ nguyên
  const setSort = (value: HomeSort) =>
    setParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        if (value === DEFAULT_HOME_SORT) next.delete(SORT_PARAM);
        else next.set(SORT_PARAM, value);
        return next;
      },
      { replace: true },
    );
  const carousel = useRef<HTMLUListElement>(null);
  const overview = useRemote(getOverview, []);
  const groups = useRemote(
    (signal) => getServiceGroups(branchId, signal),
    [branchId],
  );
  const specialties = useRemote(
    (signal) =>
      getSpecialties(
        { chiNhanhId: branchId, pageSize: HOME_PREVIEW_SIZE },
        signal,
      ),
    [branchId],
  );
  const doctors = useRemote(
    (signal) =>
      getDoctors(
        {
          chiNhanhId: branchId ?? undefined,
          sapXep: sort,
          page: 1,
          pageSize: HOME_PREVIEW_SIZE,
        },
        signal,
      ),
    [branchId, sort],
  );

  // Cả bốn nguồn đều hỏng vì hệ thống hay kết nối ⇒ gộp thành MỘT màn lỗi lớn (chốt 16/12/2026); còn một nguồn đọc được thì mỗi khối tự báo như cũ
  const failure = pageFailureOf([
    overview.state,
    groups.state,
    specialties.state,
    doctors.state,
  ]);
  // Khối cẩm nang được gắn lại sau khi thử lại nên tự tải lại
  const retryAll = () => {
    overview.retry();
    groups.retry();
    specialties.retry();
    doctors.retry();
  };

  // Chip gợi ý của hero lấy từ nhóm dịch vụ đã tải cho khối "Chọn dịch vụ khám"; chưa tải, lỗi hoặc rỗng ⇒ không có chip nhóm.
  const heroGroups =
    groups.state.status === 'ready' ? groups.state.data.items : [];

  return (
    <main>
      {/* Nền gradient của Figma 257:2 nhưng vùng có chữ giữ `#007595` (phương án B, Đại chọn 17/11/2026; lớp `hero-gradient` ở `styles/index.css`):
          chữ trắng giữ 5,28:1, không có chữ nào nằm trên vùng sáng. `bg-brand-strong` là màu dự phòng khi trình duyệt không hiểu gradient. */}
      <section
        aria-labelledby="home-title"
        className="hero-gradient relative bg-brand-strong text-white"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          {/* Figma 257:54, 257:55: hai vòng tròn ĐẶC trắng (270 px và 180 px sát đáy). Dùng trắng 8%, không phải 10% của Figma:
              chữ trắng đè lên vòng nhỏ đạt 4,55:1 (10% chỉ 4,39:1), TRACKING search 6.3 CL-05. */}
          <div className="absolute right-20 top-10 size-72 rounded-full bg-white/8" />
          <div className="absolute bottom-0 left-10 size-48 rounded-full bg-white/8" />
        </div>
        <div className={`${container} relative py-20`}>
          <div className="max-w-168">
            <p className="text-sm font-medium">Phòng khám CLINIX</p>
            <h1
              id="home-title"
              className="mt-3 text-4xl font-bold leading-tight md:text-5xl"
            >
              Đặt lịch khám{' '}
              <span className="text-amber-300">đúng bác sĩ, đúng giờ</span>
            </h1>
            <p className="mt-4 max-w-144 text-lg">
              Tìm dịch vụ, chuyên khoa hoặc bác sĩ, rồi đặt lịch khám chỉ trong
              vài bước.
            </p>
            <GlobalSearch />
            <HeroSuggestions groups={heroGroups} />
            {/* Màn lỗi lớn đã báo một lần: không lặp hộp lỗi số liệu ở đầu trang */}
            <div
              className="mt-10"
              aria-label="Số liệu phòng khám"
              hidden={failure !== null}
            >
              {overview.state.status === 'loading' && (
                <p role="status">Đang tải số liệu...</p>
              )}
              {overview.state.status === 'error' && (
                <ErrorState
                  error={overview.state.error}
                  onRetry={overview.retry}
                />
              )}
              {overview.state.status === 'ready' && (
                <dl className="grid max-w-112 grid-cols-3 gap-4">
                  {[
                    ['Chuyên khoa', overview.state.data.soChuyenKhoa],
                    ['Bác sĩ', overview.state.data.soBacSi],
                    ['Dịch vụ khám', overview.state.data.soDichVu],
                  ].map(([label, count]) => (
                    <div key={label} className="flex flex-col">
                      <dt className="order-2 text-sm">{label}</dt>
                      {/* Số vàng `#ffd230` như Figma 257:2 (3,65:1 trên #007595; chữ lớn 28 px đậm cần 3:1), nhãn giữ trắng */}
                      <dd className="order-1 text-3xl font-bold text-amber-300">
                        {count}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
            </div>
          </div>
        </div>
      </section>

      {failure !== null ? (
        // Cả bốn nguồn đều hỏng: một màn lỗi lớn thay các khối dữ liệu; đầu trang (tìm kiếm) và khối quy trình tĩnh giữ nguyên
        <div className={container}>
          <PageLoadError error={failure.error} onRetry={retryAll} />
        </div>
      ) : (
        <>
          <section
            aria-labelledby="home-services"
            className={`${container} py-14`}
          >
            <HomeHeading
              id="home-services"
              title="Chọn dịch vụ khám"
              description="Bắt đầu từ nhóm dịch vụ phù hợp với nhu cầu của bạn"
              to={BOOKING_PATH}
            />
            <div className="mt-8">
              {groups.state.status === 'loading' && <LoadingState />}
              {groups.state.status === 'error' && (
                <ErrorState error={groups.state.error} onRetry={groups.retry} />
              )}
              {groups.state.status === 'ready' &&
                (groups.state.data.items.length ? (
                  // `grid-cols-1`: cột là `minmax(0,1fr)` nên mô tả dài không khoảng trắng không kéo cả lưới phình ra dưới 768 px
                  <ul className="grid grid-cols-1 gap-5 md:grid-cols-3">
                    {groups.state.data.items.map((item, index) => (
                      <HomeServiceCard
                        key={item.nhomDichVuId}
                        item={item}
                        index={index}
                      />
                    ))}
                  </ul>
                ) : (
                  <EmptyState message="Chưa có nhóm dịch vụ nào." />
                ))}
            </div>
          </section>

          <section
            aria-labelledby="home-specialties"
            className="bg-gray-50 py-14"
          >
            <div className={container}>
              <HomeHeading
                id="home-specialties"
                title="Chuyên khoa"
                description="Tìm bác sĩ theo lĩnh vực bạn cần thăm khám"
                to="/chuyen-khoa"
              />
              <div className="mt-8">
                {specialties.state.status === 'loading' && <LoadingState />}
                {specialties.state.status === 'error' && (
                  <ErrorState
                    error={specialties.state.error}
                    onRetry={specialties.retry}
                  />
                )}
                {specialties.state.status === 'ready' &&
                  (specialties.state.data.items.length ? (
                    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                      {specialties.state.data.items
                        .slice(0, HOME_PREVIEW_SIZE)
                        .map((item) => (
                          <SpecialtyCard key={item.chuyenKhoaId} item={item} />
                        ))}
                    </ul>
                  ) : (
                    <EmptyState message="Không tìm thấy chuyên khoa phù hợp." />
                  ))}
              </div>
            </div>
          </section>

          <section
            aria-labelledby="home-doctors"
            className={`${container} py-14`}
          >
            <HomeHeading
              id="home-doctors"
              title="Đội ngũ bác sĩ"
              description="Chọn bác sĩ theo kinh nghiệm hoặc đánh giá của bệnh nhân"
              to={DOCTOR_TEAM_PATH}
              linkLabel="Xem tất cả bác sĩ"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div
                role="group"
                aria-label="Sắp xếp bác sĩ"
                className="mt-8 flex gap-2"
              >
                {(
                  [
                    ['kinhNghiem', 'Nhiều kinh nghiệm'],
                    ['danhGiaCao', 'Được yêu thích'],
                  ] as const
                ).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={sort === value}
                    onClick={() => setSort(value)}
                    className={`h-10 rounded-full border px-4 text-sm font-medium ${sort === value ? 'border-brand-strong bg-brand-strong text-white' : 'border-gray-300 bg-white text-gray-700'}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div
                role="group"
                aria-label="Cuộn danh sách bác sĩ"
                className="mt-8 flex gap-2"
              >
                <button
                  type="button"
                  aria-label="Bác sĩ trước"
                  onClick={() =>
                    carousel.current?.scrollBy({
                      left: -carousel.current.clientWidth,
                      behavior: 'smooth',
                    })
                  }
                  className="flex size-10 items-center justify-center rounded-full border border-gray-300 bg-white text-gray-700"
                >
                  <ChevronLeft className="size-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Bác sĩ tiếp"
                  onClick={() =>
                    carousel.current?.scrollBy({
                      left: carousel.current.clientWidth,
                      behavior: 'smooth',
                    })
                  }
                  className="flex size-10 items-center justify-center rounded-full border border-gray-300 bg-white text-gray-700"
                >
                  <ChevronRight className="size-4" aria-hidden="true" />
                </button>
              </div>
            </div>
            <div className="mt-5">
              {doctors.state.status === 'loading' && <LoadingState />}
              {doctors.state.status === 'error' && (
                <ErrorState
                  error={doctors.state.error}
                  onRetry={doctors.retry}
                />
              )}
              {doctors.state.status === 'ready' &&
                (doctors.state.data.items.length ? (
                  // Figma 257:407: 4 thẻ trong một hàng; calc trừ đúng 3 khoảng gap-4 trước khi chia chiều rộng.
                  <ul
                    ref={carousel}
                    aria-label="Bác sĩ nổi bật"
                    tabIndex={0}
                    className="grid grid-flow-col auto-cols-[100%] gap-4 overflow-x-auto pb-3 sm:auto-cols-[calc((100%_-_1rem)/2)] lg:auto-cols-[calc((100%_-_3rem)/4)]"
                  >
                    {doctors.state.data.items
                      .slice(0, HOME_PREVIEW_SIZE)
                      .map((doctor) => (
                        <HomeDoctorCard key={doctor.bacSiId} doctor={doctor} />
                      ))}
                  </ul>
                ) : (
                  <EmptyState message="Không tìm thấy bác sĩ phù hợp." />
                ))}
            </div>
          </section>
          {handbookSlot}
        </>
      )}
      <HomeProcess />
    </main>
  );
}

function HomeHeading({
  id,
  title,
  description,
  to,
  linkLabel = 'Xem tất cả',
}: {
  id: string;
  title: string;
  description: string;
  to: string;
  linkLabel?: string;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 id={id} className="text-3xl font-bold text-gray-900">
          {title}
        </h2>
        <p className="mt-1.5 text-gray-600">{description}</p>
      </div>
      <Link
        to={to}
        className="inline-flex items-center gap-1 text-sm font-medium text-brand-strong hover:underline"
      >
        {linkLabel}
        <img src="/assets/search/home/arrow.svg" alt="" aria-hidden="true" />
      </Link>
    </div>
  );
}

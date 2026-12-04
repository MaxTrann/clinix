import { Star } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { ErrorState } from '../../../shared/ui/error-state';
import { LoadingState } from '../../../shared/ui/loading-state';
import type {
  DoctorDetail,
  DoctorRatings,
  DoctorReview,
} from '../api/search-types';
import { REVIEW_PAGE_SIZE, useDoctorRatings } from './use-doctor-ratings';

// Tab "Đánh giá" của chi tiết bác sĩ (search BS-02; Figma Make `DoctorDetailPage.tsx` `ReviewTab`): điểm lớn, phân bố 5 đến 1 sao,
// thẻ nhận xét, "Xem thêm". Số liệu là của máy chủ; web chỉ đổi số lượt thành bề rộng thanh.
const LOADING_MESSAGE = 'Đang tải đánh giá...';
export const NO_REVIEWS_MESSAGE = 'Chưa có đánh giá nào cho bác sĩ này.';
export const NO_COMMENTS_MESSAGE = 'Chưa có nhận xét bằng chữ.';
export const ALL_REVIEWS_SHOWN_MESSAGE = 'Đã hiển thị tất cả đánh giá';

// "2026-11-10" ⇒ "10/11/2026": tách chuỗi, không qua `Date` nên không lệch ngày theo múi giờ máy người xem
const formatDay = (ngay: string) => ngay.split('-').reverse().join('/');

function Stars({ value, size }: { value: number; size: string }) {
  return [1, 2, 3, 4, 5].map((star) => (
    <Star
      key={star}
      aria-hidden="true"
      className={`${size} ${
        star <= value
          ? 'fill-amber-400 text-amber-400'
          : 'fill-gray-200 text-gray-200'
      }`}
    />
  ));
}

function Summary({ data }: { data: DoctorRatings }) {
  const score = Number(data.diemTrungBinh);
  return (
    <div className="mt-4 flex items-center gap-4 rounded-lg bg-gray-50 p-4 sm:gap-6">
      <div className="shrink-0 text-center">
        <p className="text-5xl font-bold leading-none text-brand-strong">
          {score.toFixed(1)}
        </p>
        <div className="mt-2 flex justify-center gap-0.5">
          <Stars value={Math.round(score)} size="size-4" />
        </div>
        <p className="mt-1 text-xs text-gray-600">{data.soDanhGia} đánh giá</p>
      </div>
      {/* `subgrid`: năm hàng dùng chung cột, số lượt dài ở một hàng không làm rãnh của hàng đó ngắn hơn hàng khác */}
      <ul className="grid min-w-0 flex-1 grid-cols-[auto_auto_minmax(0,1fr)_auto] gap-x-2 gap-y-1">
        {data.phanBo.map(({ soSao, soLuot }) => (
          <li
            key={soSao}
            className="col-span-4 grid grid-cols-subgrid items-center text-xs text-gray-600"
          >
            <span className="sr-only">
              {`${soSao} sao: ${soLuot} đánh giá`}
            </span>
            <span aria-hidden="true" className="w-3 text-right">
              {soSao}
            </span>
            <Star
              aria-hidden="true"
              className="size-3 fill-amber-400 text-amber-400"
            />
            {/* Thanh là hình số liệu, tô cùng `fill-amber-400` với ngôi sao; `bg-amber-*` bị cấm ở search (UIA-06: nền cam chỉ qua token `cta` của nút) */}
            <svg
              aria-hidden="true"
              className="h-1.5 w-full rounded-full bg-gray-200"
            >
              <rect
                className="fill-amber-400"
                height="100%"
                rx="3"
                width={`${Math.round((soLuot / data.soDanhGia) * 100)}%`}
              />
            </svg>
            <span aria-hidden="true" className="min-w-7 tabular-nums">
              {soLuot}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ReviewCard({ review }: { review: DoctorReview }) {
  return (
    <li className="rounded-lg border border-gray-200 px-4 py-3.5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold wrap-anywhere text-gray-800">
            {review.tenRutGon}
          </p>
          <div
            role="img"
            aria-label={`${review.soSao} sao`}
            className="mt-1 flex gap-0.5"
          >
            <Stars value={review.soSao} size="size-3.5" />
          </div>
        </div>
        <time dateTime={review.ngay} className="shrink-0 text-xs text-gray-600">
          {formatDay(review.ngay)}
        </time>
      </div>
      {/* Chữ tự do của Bệnh nhân: React thoát sẵn; giữ xuống dòng và bẻ được chuỗi dài không dấu cách */}
      <p className="mt-2 text-sm leading-relaxed wrap-anywhere whitespace-pre-line text-gray-700">
        {review.nhanXet}
      </p>
    </li>
  );
}

function Reviews({ doctorId }: { doctorId: string }) {
  const { state, retry, data, loadMore, loadingMore, moreError } =
    useDoctorRatings(doctorId);
  const remaining = data ? data.total - data.items.length : 0;
  const allShown =
    data !== null && remaining <= 0 && data.total > REVIEW_PAGE_SIZE;

  // Tải hết thì nút "Xem thêm" biến mất: đưa tiêu điểm sang câu kết để không rơi về đầu trang
  const pressed = useRef(false);
  const endRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (allShown && pressed.current) endRef.current?.focus();
  }, [allShown]);

  if (state.status === 'error') {
    return <ErrorState error={state.error} onRetry={retry} />;
  }
  if (!data) return <LoadingState message={LOADING_MESSAGE} />;
  if (data.soDanhGia === 0) {
    return <p className="mt-3 text-gray-700">{NO_REVIEWS_MESSAGE}</p>;
  }

  return (
    <>
      <Summary data={data} />
      {data.total === 0 ? (
        <p className="mt-4 text-sm text-gray-600">{NO_COMMENTS_MESSAGE}</p>
      ) : (
        <ul className="mt-5 space-y-3">
          {data.items.map((review, index) => (
            <ReviewCard key={index} review={review} />
          ))}
        </ul>
      )}
      {moreError !== null && <ErrorState error={moreError} />}
      {remaining > 0 && (
        // `aria-disabled` (không `disabled`) để nút đang giữ tiêu điểm không mất tiêu điểm khi đang tải; hook bỏ qua lần bấm thừa
        <button
          type="button"
          aria-disabled={loadingMore || undefined}
          onClick={() => {
            pressed.current = true;
            void loadMore();
          }}
          className="mt-4 h-12 w-full rounded-lg border border-brand text-sm font-semibold text-brand-strong hover:bg-brand-soft aria-disabled:cursor-wait aria-disabled:opacity-60"
        >
          {loadingMore
            ? 'Đang tải...'
            : `Xem thêm đánh giá (${remaining} còn lại)`}
        </button>
      )}
      {allShown && (
        <p
          ref={endRef}
          tabIndex={-1}
          className="mt-3 text-center text-xs text-gray-600"
        >
          {ALL_REVIEWS_SHOWN_MESSAGE}
        </p>
      )}
    </>
  );
}

export function ReviewsPanel({ doctor }: { doctor: DoctorDetail }) {
  return (
    <>
      <h2 className="text-xl font-semibold text-gray-900">Đánh giá</h2>
      <Reviews key={doctor.bacSiId} doctorId={doctor.bacSiId} />
    </>
  );
}

import { Link } from 'react-router';
import { useMediaQuery } from '../../../../shared/hooks/use-media-query';
import { BOOKING_PATH } from '../../../../shared/routes/booking-paths';
import { LoadingState } from '../../../../shared/ui/loading-state';
import { ListFailure } from '../common/list-failure';
import { ListPagination } from '../common/list-pagination';
import { AppointmentCards } from './appointment-cards';
import { AppointmentTable } from './appointment-table';
import { LIST_TEXT, shownLabel } from './list-messages';
import { StatusTabs } from './status-tabs';
import type { AppointmentListController } from './use-appointment-list';

// Từ bề ngang này danh sách là bảng và thẻ trạng thái xuống dòng; hẹp hơn là thẻ lịch và một hàng thẻ trạng thái vuốt ngang (HD-01, HD-05)
const TABLE_QUERY = '(min-width: 768px)';

// Rỗng có hai câu khác nhau: chưa có lịch nào (kèm nút đặt lịch) và có lịch nhưng không khớp bộ lọc (kèm nút xoá bộ lọc)
function EmptyList({ list }: { list: AppointmentListController }) {
  return (
    <div className="my-2 rounded-xl border border-gray-200 bg-white px-4 py-6 text-center">
      <p className="text-sm text-gray-700">
        {list.filtersActive ? LIST_TEXT.noMatch : LIST_TEXT.noneYet}
      </p>
      {list.filtersActive ? (
        <button
          type="button"
          onClick={list.clearFilters}
          className="mt-3 inline-flex min-h-[2.4rem] items-center rounded-lg border border-gray-200 px-3 text-sm font-medium text-gray-700 hover:bg-gray-50"
        >
          {LIST_TEXT.clearFilters}
        </button>
      ) : (
        <Link
          to={BOOKING_PATH}
          className="mt-3 inline-flex min-h-[2.4rem] items-center rounded-lg bg-brand-strong px-3 text-sm font-medium text-white hover:bg-cyan-800"
        >
          {LIST_TEXT.bookButton}
        </Link>
      )}
    </div>
  );
}

// Phần dưới ô lọc: đang tải lần đầu, lỗi theo `maLoi`, hoặc thẻ lọc + dòng "Hiển thị X / Y" + bảng (hay thẻ lịch ở màn hẹp) + chuyển trang. Khi đổi trang
// hay bộ lọc, danh sách và số đếm của truy vấn trước vẫn hiện (`aria-busy`, mờ đi) tới khi truy vấn mới về, không nhấp nháy về "Đang tải".
export function AppointmentResults({
  list,
  onRetry,
}: {
  list: AppointmentListController;
  // "Thử lại" của màn lỗi lớn: trang truyền hàm gọi lại cả ô lọc đã lỗi
  onRetry: () => void;
}) {
  const asTable = useMediaQuery(TABLE_QUERY);
  const { view } = list;
  if (view.kind === 'loading') {
    return <LoadingState message={LIST_TEXT.loading} />;
  }
  if (view.kind === 'error') {
    return <ListFailure main error={view.error} onRetry={onRetry} />;
  }

  const { data, refreshing } = view;
  return (
    <div aria-busy={refreshing}>
      <div className="mt-4">
        <StatusTabs
          counts={data.demTheoTrangThai}
          selected={list.status}
          onSelect={list.setStatus}
          scrollable={!asTable}
        />
      </div>
      <div className="flex flex-wrap items-center gap-x-3 pt-3.5 pb-3">
        <p aria-live="polite" className="text-sm text-gray-900">
          {shownLabel(data.items.length, data.total)}
        </p>
        {/* HD-03: bỏ mọi bộ lọc một lần, cả khi còn kết quả. Danh sách rỗng thì khung rỗng đã có nút cùng tên nên không lặp. Ngoài vùng `aria-live`
            để không bị đọc lại cùng số; `-my-1 py-1` giữ vùng bấm ≥ 24 px mà không đẩy dòng đếm cao thêm */}
        {list.canClearFilters && data.items.length > 0 && (
          <button
            type="button"
            onClick={list.clearFilters}
            className="-my-1 py-1 text-sm font-medium text-brand-strong underline underline-offset-2 hover:text-cyan-800"
          >
            {LIST_TEXT.clearFilters}
          </button>
        )}
      </div>
      <div className={refreshing ? 'opacity-60' : undefined}>
        {data.items.length === 0 ? (
          <EmptyList list={list} />
        ) : asTable ? (
          <AppointmentTable
            appointments={data.items}
            listSearch={list.listSearch}
          />
        ) : (
          <AppointmentCards
            appointments={data.items}
            listSearch={list.listSearch}
          />
        )}
        <ListPagination
          page={list.page}
          pageSize={data.pageSize}
          total={data.total}
          onPageChange={list.setPage}
        />
      </div>
    </div>
  );
}

import {
  CalendarCheck,
  CircleCheck,
  Clock,
  RefreshCw,
  UserCheck,
  UserX,
} from 'lucide-react';
import { Link } from 'react-router';
import { useRemote } from '../../../shared/hooks/use-remote';
import {
  RECEPTION_APPOINTMENTS_PATH,
  RECEPTION_RESCHEDULE_REQUESTS_PATH,
} from '../../../shared/routes/booking-paths';
import { formatWeekdayDate } from '../../../shared/schedule/week';
import { OfflineBanner } from '../../../shared/ui/offline-banner';
import {
  getReceptionDashboard,
  type ReceptionDashboard,
} from '../api/reception-overview-api';
import { MetricCard } from '../common/metric-card';
import { RemoteBlock } from '../common/remote-block';
import { formatCount } from '../format';

// Trang Tổng quan của LỄ TÂN tại `/le-tan`, trang mở đầu của khung Lễ tân (dashboard F3; PLAN 5.16, 5.20; Q12, Q13, Q15, Q18; T20).
// MỘT nguồn (`GET /reception/dashboard`), chỉ đọc. Ngày và tên chi nhánh lấy từ MÁY CHỦ (không tự tính "hôm nay" ở trình duyệt); mọi số là của máy chủ,
// kể cả tổng "Lịch khám hôm nay" (không tự cộng lại, W1). Không tự làm mới, không `setInterval`: người dùng bấm "Tải lại".
// Lỗi (mất mạng, quá giờ, 500, 403 khi không còn chi nhánh hiệu lực) chỉ làm khối số hiện lỗi và "Thử lại"; tiêu đề, nút "Tải lại", menu vẫn còn.

export const RECEPTION_EMPTY_TEXT =
  'Hôm nay chưa có lịch khám nào tại chi nhánh.';
export const RECEPTION_NOTE_TEXT =
  'Chưa gồm lịch chờ thanh toán và lịch đã hủy';

export function ReceptionOverviewPage() {
  // `useRemote` huỷ yêu cầu cũ khi bấm "Tải lại" liên tiếp: phản hồi cũ về muộn không đè số mới (W6)
  const dashboard = useRemote((signal) => getReceptionDashboard(signal), []);
  const state = dashboard.state;

  return (
    <div className="flex flex-col gap-4">
      <OfflineBanner />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-text-primary">Tổng quan</h1>
          {state.status === 'ready' && (
            <p className="text-sm text-gray-500">
              {`Hôm nay, ${formatWeekdayDate(state.data.ngay)} · ${state.data.chiNhanh.ten}`}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={dashboard.retry}
          className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-text-primary hover:bg-gray-50"
        >
          <RefreshCw aria-hidden="true" className="size-4" />
          Tải lại
        </button>
      </div>

      <RemoteBlock
        id="reception-overview-today"
        title="Lịch khám hôm nay"
        hideTitle
        state={state}
        onRetry={dashboard.retry}
      >
        {(data) => <TodayContent data={data} />}
      </RemoteBlock>
    </div>
  );
}

function TodayContent({ data }: { data: ReceptionDashboard }) {
  return (
    <>
      {data.lichKham === 0 && (
        <p
          role="status"
          className="rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-600"
        >
          {RECEPTION_EMPTY_TEXT}
        </p>
      )}
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <MetricCard
          label="Lịch khám hôm nay"
          value={formatCount(data.lichKham)}
          icon={CalendarCheck}
          tone="cyan"
          note={RECEPTION_NOTE_TEXT}
        />
        <MetricCard
          label="Chờ tiếp đón"
          value={formatCount(data.choTiepDon)}
          icon={Clock}
          tone="orange"
        />
        <MetricCard
          label="Đã tiếp đón"
          value={formatCount(data.daTiepDon)}
          icon={UserCheck}
          tone="blue"
        />
        <MetricCard
          label="Hoàn thành"
          value={formatCount(data.hoanThanh)}
          icon={CircleCheck}
          tone="emerald"
        />
        <MetricCard
          label="Vắng mặt"
          value={formatCount(data.vangMat)}
          icon={UserX}
          tone="red"
        />
      </ul>
      <div className="flex flex-col gap-3 rounded-2xl border border-gray-100 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        {/* Số 0 vẫn hiện (PLAN 5.16) */}
        <p className="text-sm text-text-primary">
          Yêu cầu đổi lịch đang chờ:{' '}
          <span className="font-bold">
            {formatCount(data.yeuCauDoiLichChoDuyet)}
          </span>
        </p>
        <div className="flex flex-wrap gap-4 text-sm font-medium">
          <Link
            to={RECEPTION_RESCHEDULE_REQUESTS_PATH}
            className="inline-flex min-h-11 items-center text-brand-strong hover:underline"
          >
            Xem yêu cầu
          </Link>
          <Link
            to={RECEPTION_APPOINTMENTS_PATH}
            className="inline-flex min-h-11 items-center text-brand-strong hover:underline"
          >
            Quản lý lịch hẹn
          </Link>
        </div>
      </div>
    </>
  );
}

import {
  CalendarCheck,
  ChevronRight,
  CircleAlert,
  CircleCheck,
  Clock,
  RefreshCw,
  Repeat,
  Search,
  Stethoscope,
  UserCheck,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useRemote } from '../../../shared/hooks/use-remote';
import {
  RECEPTION_APPOINTMENTS_PATH,
  RECEPTION_RESCHEDULE_REQUESTS_PATH,
} from '../../../shared/routes/booking-paths';
import { formatWeekdayDate } from '../../../shared/schedule/week';
import { pageFailureOf } from '../../../shared/ui/error-variant';
import { OfflineBanner } from '../../../shared/ui/offline-banner';
import { PageLoadError } from '../../../shared/ui/page-load-error';
import { useKeywordBox } from '../../booking';
import { CashCollectDialog } from '../../payment';
import {
  getReceptionDashboard,
  getReceptionRows,
  type ReceptionDashboard,
  type ReceptionRow,
  type ReceptionRows,
  type ReceptionTab,
} from '../api/reception-overview-api';
import { MetricCard } from '../common/metric-card';
import { OverviewHeading } from '../common/overview-heading';
import { RECEPTION_SCHEDULE_PATH } from '../common/overview-paths';
import { RemoteBlock } from '../common/remote-block';
import { formatCount, formatVnDate, formatVnTime } from '../format';
import { AppointmentsCard, CheckInNoticeLine } from './appointments-card';
import { receptionNoteText } from './overview-text';
import { useCheckIn } from './use-check-in';
import { useShown } from './use-shown';

// Trang Tổng quan của LỄ TÂN tại `/le-tan`, trang mở đầu của khung Lễ tân (dashboard F3; làm lại theo phác thảo chốt 16/12/2026: tiếp đón và thu tiền ngay trên dòng).
// HAI nguồn: số từ `GET /reception/dashboard` (ngày, chi nhánh, mọi số là của MÁY CHỦ, W1) và bảng từ `GET /reception/appointments?kemThaoTac=true` theo đúng `ngay`
// máy chủ trả. Tab lên URL (`?tab=`), từ khoá KHÔNG lên URL (có thể là tên, số điện thoại). Thu tiền dùng NGUYÊN hộp của `payment`; tiếp đón dùng lời gọi của trang
// chi tiết. Không tự làm mới: sau mỗi thao tác tải lại số và bảng, còn lại người dùng bấm "Tải lại". Cả hai nguồn hỏng vì hệ thống hay mạng thì một màn lỗi lớn.

const TAB_PARAM = 'tab';

function tabOf(value: string | null): ReceptionTab {
  return value === 'da-tiep-don' || value === 'ca-ngay'
    ? value
    : 'cho-tiep-don';
}

export function ReceptionOverviewPage() {
  // `useRemote` huỷ yêu cầu cũ khi bấm "Tải lại" liên tiếp: phản hồi cũ về muộn không đè số mới (W6)
  const dashboard = useRemote((signal) => getReceptionDashboard(signal), []);
  // Tải lại sau một thao tác vẫn giữ số đang hiện (và `ngay`, nên bảng chỉ được gọi lại một lần)
  const state = useShown(dashboard.state).shown;
  const ngay = state.status === 'ready' ? state.data.ngay : null;
  const [params, setParams] = useSearchParams();
  const tab = tabOf(params.get(TAB_PARAM));
  const [keyword, setKeyword] = useState('');
  const list = useRemote(
    (signal) =>
      ngay === null
        ? new Promise<ReceptionRows>(() => {})
        : getReceptionRows(ngay, tab, keyword, signal),
    [ngay, tab, keyword],
  );
  const search = useKeywordBox({
    applied: keyword,
    apply: setKeyword,
    refresh: list.retry,
  });
  const reloadAll = () => {
    dashboard.retry();
    list.retry();
  };
  const selectTab = (next: ReceptionTab) =>
    setParams((current) => {
      const updated = new URLSearchParams(current);
      if (next === 'cho-tiep-don') updated.delete(TAB_PARAM);
      else updated.set(TAB_PARAM, next);
      return updated;
    });

  const { sending, notice, checkIn, clearNotice } = useCheckIn(reloadAll);
  const noticeRef = useRef<HTMLParagraphElement>(null);
  const [collecting, setCollecting] = useState<ReceptionRow | null>(null);
  const openerRef = useRef<HTMLButtonElement>(null);
  const activeTabRef = useRef<HTMLButtonElement>(null);
  const changedRef = useRef(false);
  const [refocus, setRefocus] = useState(0);
  // Hộp tự trả tiêu điểm về nút đã mở; dữ liệu đã đổi thì nút đó không còn, nên đưa về tab đang chọn (chạy SAU khi hộp đã đóng)
  useEffect(() => {
    if (refocus > 0) activeTabRef.current?.focus();
  }, [refocus]);
  const openCollect = (row: ReceptionRow, trigger: HTMLButtonElement) => {
    openerRef.current = trigger;
    changedRef.current = false;
    clearNotice();
    setCollecting(row);
  };
  const closeCollect = () => {
    setCollecting(null);
    // Hộp đã báo dữ liệu đổi (đã thu, hay dòng đã cũ) thì trang đã tải lại. Chưa báo vẫn tải lại: máy chủ có thể vừa từ chối trong hộp (ngoài khung giờ,
    // mất mạng giữa chừng), dòng đang hiện không còn đúng
    if (changedRef.current) setRefocus((count) => count + 1);
    else reloadAll();
  };

  // Bảng chờ số (cần `ngay` của máy chủ): số đang tải hay lỗi thì bảng theo đúng trạng thái đó
  const tableState =
    ngay !== null
      ? list.state
      : state.status === 'error'
        ? state
        : ({ status: 'loading' } as const);
  const failure = pageFailureOf([dashboard.state, tableState]);
  const failed = failure !== null;
  // Nút vừa bấm biến mất theo dòng đã tiếp đón: đưa tiêu điểm tới câu báo kết quả (chạy lại khi câu báo chuyển ra ngoài thẻ bảng vì màn lỗi)
  useEffect(() => {
    if (notice !== null) noticeRef.current?.focus();
  }, [notice, failed]);

  return (
    <div className="flex flex-col gap-5">
      <OfflineBanner />
      <OverviewHeading
        subtitle={
          state.status === 'ready'
            ? `${formatWeekdayDate(state.data.ngay)} — ${state.data.chiNhanh.ten}`
            : null
        }
        actions={
          <button
            type="button"
            onClick={reloadAll}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100"
          >
            <RefreshCw aria-hidden="true" className="size-4" />
            Tải lại
          </button>
        }
      />

      {failure ? (
        <>
          {/* Câu báo của lần tiếp đón vừa xong vẫn phải thấy: màn lỗi chỉ thay phần dữ liệu, không thì người dùng tưởng việc vừa làm bị hỏng */}
          {notice !== null && (
            <CheckInNoticeLine
              notice={notice}
              noticeRef={noticeRef}
              className="rounded-xl border"
            />
          )}
          <PageLoadError error={failure.error} onRetry={reloadAll} />
        </>
      ) : (
        <>
          <RemoteBlock
            id="reception-overview-stats"
            title="Số liệu hôm nay"
            hideTitle
            state={state}
            onRetry={dashboard.retry}
          >
            {(data) => <Stats data={data} />}
          </RemoteBlock>

          <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,300px)]">
            <AppointmentsCard
              state={tableState}
              onRetry={ngay === null ? dashboard.retry : list.retry}
              tab={tab}
              onTab={selectTab}
              counts={
                state.status === 'ready'
                  ? {
                      'cho-tiep-don': state.data.choTiepDon,
                      'da-tiep-don': state.data.daTiepDon,
                      'ca-ngay': state.data.lichKham,
                    }
                  : null
              }
              search={search}
              keyword={keyword}
              notice={notice}
              noticeRef={noticeRef}
              activeTabRef={activeTabRef}
              handlers={{
                sending,
                onCheckIn: (row) => void checkIn(row),
                onCollect: openCollect,
              }}
            />
            <div className="flex min-w-0 flex-col gap-5">
              <RemoteBlock
                id="reception-overview-tasks"
                title="Việc cần xử lý"
                variant="card"
                state={state}
                onRetry={dashboard.retry}
              >
                {(data) => <Tasks data={data} />}
              </RemoteBlock>
              <QuickActions />
            </div>
          </div>
        </>
      )}

      {collecting !== null && (
        <CashCollectDialog
          key={collecting.maLichHen}
          maLichHen={collecting.maLichHen}
          appointment={{
            nguoiKham: collecting.nguoiKham,
            thoiGian: `${formatVnDate(collecting.thoiGian)} lúc ${formatVnTime(collecting.thoiGian)}`,
            bacSi: collecting.bacSi,
          }}
          returnFocusRef={openerRef}
          onClose={closeCollect}
          onChanged={() => {
            changedRef.current = true;
            reloadAll();
          }}
        />
      )}
    </div>
  );
}

function Stats({ data }: { data: ReceptionDashboard }) {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <MetricCard
        label="Lịch còn hiệu lực hôm nay"
        value={formatCount(data.lichKham)}
        icon={CalendarCheck}
        tone="cyan"
        note={receptionNoteText(data.vangMat)}
        emphasis
      />
      <MetricCard
        label="Chờ tiếp đón"
        value={formatCount(data.choTiepDon)}
        icon={UserCheck}
        tone="orange"
        emphasis
      />
      <MetricCard
        label="Đã tiếp đón"
        value={formatCount(data.daTiepDon)}
        icon={Clock}
        tone="indigo"
        emphasis
      />
      <MetricCard
        label="Đã hoàn thành"
        value={formatCount(data.hoanThanh)}
        icon={CircleCheck}
        tone="emerald"
        emphasis
      />
    </ul>
  );
}

/** "Việc cần xử lý": mỗi mục là liên kết; mục bằng 0 không hiện. Lịch chờ và đã tiếp đón đã có ở tab của bảng nên không lặp lại ở đây. */
function Tasks({ data }: { data: ReceptionDashboard }) {
  const items = [
    {
      key: 'overdue',
      count: data.quaGioTiepDon,
      title: `${formatCount(data.quaGioTiepDon)} lịch quá giờ tiếp đón`,
      hint: 'Gọi người khám hoặc ghi vắng mặt',
      to: RECEPTION_APPOINTMENTS_PATH,
      icon: CircleAlert,
      tone: 'bg-red-50 text-red-800',
    },
    {
      key: 'reschedule',
      count: data.yeuCauDoiLichChoDuyet,
      title: `${formatCount(data.yeuCauDoiLichChoDuyet)} yêu cầu đổi lịch đang chờ`,
      hint: 'Xem và duyệt yêu cầu',
      to: RECEPTION_RESCHEDULE_REQUESTS_PATH,
      icon: Repeat,
      tone: 'bg-cyan-50 text-cyan-800',
    },
  ].filter((item) => item.count > 0);
  if (items.length === 0)
    return (
      <p role="status" className="py-2 text-center text-sm text-gray-500">
        Không có việc cần xử lý.
      </p>
    );
  return (
    <ul className="flex flex-col gap-2">
      {items.map(({ key, title, hint, to, icon: Icon, tone }) => (
        <li key={key}>
          <Link
            to={to}
            className={`flex min-h-11 items-center gap-3 rounded-xl px-3 py-2 hover:opacity-90 ${tone}`}
          >
            <Icon aria-hidden="true" className="size-4 shrink-0" />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-xs font-semibold">{title}</span>
              <span className="text-xs opacity-80">{hint}</span>
            </span>
            <ChevronRight aria-hidden="true" className="size-4 opacity-60" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

function QuickActions() {
  return (
    <section
      aria-labelledby="reception-overview-quick"
      className="flex flex-col gap-2 rounded-[15px] border border-gray-100 bg-white p-[15px] shadow-sm"
    >
      <h2
        id="reception-overview-quick"
        className="mb-1 text-[13.125px] font-semibold text-text-primary"
      >
        Thao tác nhanh
      </h2>
      <Link
        to={RECEPTION_APPOINTMENTS_PATH}
        className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-hover"
      >
        <Search aria-hidden="true" className="size-4" />
        Quản lý lịch hẹn
      </Link>
      <Link
        to={RECEPTION_SCHEDULE_PATH}
        className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 text-sm font-medium text-gray-700 hover:bg-gray-50"
      >
        <Stethoscope aria-hidden="true" className="size-4" />
        Lịch làm việc bác sĩ
      </Link>
    </section>
  );
}

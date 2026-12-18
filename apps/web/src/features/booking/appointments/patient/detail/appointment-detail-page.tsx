import { useRef, type ReactNode } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { ErrorState } from '../../../../../shared/ui/error-state';
import { MainLoadError } from '../../../../../shared/ui/page-load-error';
import { LoadingState } from '../../../../../shared/ui/loading-state';
import { PatientExamSections } from '../../../../doctor';
import {
  classifyDetailError,
  type DetailErrorKind,
} from '../../common/error-kinds';
import { LIST_TEXT } from '../list-messages';
import { useOneShotNotice } from '../../common/reschedule-notice-state';
import { RESCHEDULE_TEXT } from '../../common/reschedule-text';
import { CancelSection } from './cancel-section';
import { DetailColumns, DetailPageFrame } from '../../common/detail-frame';
import { type DetailBack, detailBackOf } from './detail-back';
import { StatusTimeline } from '../../common/status-timeline';
import { buildStepNotes } from '../../common/status-notes';
import { DetailCostCard } from './detail-cost';
import { DetailInfoCard, RecordCard } from './detail-info';
import { DETAIL_TEXT } from './detail-messages';
import { DetailSummary } from './detail-summary';
import { RescheduleRequestBanner } from './reschedule-request-banner';
import { RescheduleResultNotice } from './reschedule-result-notice';
import { RescheduleSection } from './reschedule-section';
import { useAppointmentDetail } from './use-appointment-detail';
import { useCancelBox } from './use-cancel-box';

function Notice({ children }: { children: ReactNode }) {
  return (
    <div
      role="alert"
      className="my-2 rounded-xl border border-danger-line bg-danger-soft px-3 py-2 text-sm text-danger-strong"
    >
      {children}
    </div>
  );
}

// Lỗi tải chi tiết, chọn theo `maLoi` (F2-J). `notFound`: MỘT màn cho mọi lý do không xem được, kèm liên kết quay lại (cùng đích với liên kết ở khung trang).
function LoadFailure({
  kind,
  error,
  onRetry,
  back,
  reload,
}: {
  kind: DetailErrorKind;
  error: unknown;
  onRetry: () => void;
  // Tải lại sau khi đã có dữ liệu: giữ hộp nhỏ
  reload: boolean;
  // Nơi quay về: danh sách (kèm bộ lọc và trang) hay Tổng quan, Hồ sơ khám bệnh, Thông báo, theo nơi đã bấm vào
  back: DetailBack;
}) {
  if (kind === 'notFound') {
    return (
      <Notice>
        <p>{DETAIL_TEXT.notFound}</p>
        {/* reschedule F2 (WDH-42): lịch cũ sau khi đổi là 404 cùng thân với mọi lý do khác, nên dòng gợi ý là MỘT chữ cố định cho mọi 404 (không lộ lịch có tồn tại hay không) */}
        <p>{RESCHEDULE_TEXT.replacedHint}</p>
        <Link to={back.to} className="mt-2 block font-medium underline">
          {back.label}
        </Link>
      </Notice>
    );
  }
  if (kind === 'session') return <Notice>{LIST_TEXT.sessionExpired}</Notice>;
  if (kind === 'forbidden') return <Notice>{DETAIL_TEXT.forbidden}</Notice>;
  const Fallback = reload ? ErrorState : MainLoadError;
  return <Fallback error={error} onRetry={onRetry} />;
}

function AppointmentDetail({ maLichHen }: { maLichHen: string }) {
  const { view, reload, markCancelled } = useAppointmentDetail(maLichHen);
  const box = useCancelBox({
    maLichHen,
    onCancelled: markCancelled,
    onStale: reload,
  });
  // Đóng hộp huỷ mà nút `Hủy lịch hẹn` không còn: tiêu điểm về tiêu đề trang (xem `CancelSection`)
  const headingRef = useRef<HTMLHeadingElement>(null);
  // Thông báo MỘT lần sau khi đổi lịch hay gửi yêu cầu (reschedule F2, WDH-41): đọc từ `location.state` ở lần gắn đầu rồi xoá, nên tải lại không hiện lại
  const notice = useOneShotNotice(['DaDoi', 'DaGuiYeuCau']);
  const location = useLocation();
  // "Quay lại" về đúng nơi đã bấm vào (Đại duyệt 18/12/2026, góp ý của Trung): Tổng quan, Hồ sơ khám bệnh, Thông báo gửi `state.backFrom`; đi từ danh sách thì `state.listSearch`
  // mang bộ lọc và trang về (Đại chốt 14/12/2026); mở thẳng (email, không có state) hay state lạ thì về danh sách trần
  const back = detailBackOf(location.state);

  return (
    <DetailPageFrame
      backTo={back.to}
      backLabel={back.label}
      title={DETAIL_TEXT.title}
      headingRef={headingRef}
    >
      {view.kind === 'loading' && (
        <LoadingState message={DETAIL_TEXT.loading} />
      )}
      {/* Vừa đổi lịch hay gửi yêu cầu xong mà tải trang hỏng: câu báo vẫn phải thấy, không thì người dùng tưởng chưa làm được và làm lại */}
      {view.kind === 'error' &&
        (notice === 'DaDoi' || notice === 'DaGuiYeuCau') && (
          <RescheduleResultNotice kind={notice} />
        )}
      {view.kind === 'error' && (
        <LoadFailure
          kind={classifyDetailError(view.error)}
          error={view.error}
          reload={view.reload}
          onRetry={reload}
          back={back}
        />
      )}
      {view.kind === 'ready' && (
        <div aria-busy={view.refreshing} className="mt-5 flex flex-col gap-4">
          <DetailSummary detail={view.detail} />
          {(notice === 'DaDoi' || notice === 'DaGuiYeuCau') && (
            <RescheduleResultNotice kind={notice} />
          )}
          <RescheduleRequestBanner detail={view.detail} />
          {/* doctor-exam F6 (Q20, Q21): CHỈ khi `HoanThanh` module `doctor` gọi `exam-records` và đưa hai thẻ vào đúng hai cột (hồ sơ ở trái, đánh giá ở phải: Figma `422:2`); trạng thái khác `record` và `rating` là `null` nên giữ thẻ chữ tĩnh cũ */}
          <PatientExamSections
            maLichHen={view.detail.maLichHen}
            trangThai={view.detail.trangThai}
          >
            {({ record, rating }) => (
              <DetailColumns
                main={
                  <>
                    <DetailInfoCard detail={view.detail} />
                    {record ?? <RecordCard />}
                  </>
                }
                side={
                  <>
                    <DetailCostCard detail={view.detail} />
                    <StatusTimeline
                      trangThai={view.detail.trangThai}
                      title={DETAIL_TEXT.timelineTitle}
                      unknown="upcoming"
                      notes={buildStepNotes(view.detail.moc)}
                    />
                    {rating}
                    <RescheduleSection detail={view.detail} />
                    <CancelSection
                      detail={view.detail}
                      box={box}
                      reloading={view.refreshing}
                      onReload={reload}
                      fallbackFocusRef={headingRef}
                    />
                  </>
                }
              />
            )}
          </PatientExamSections>
        </div>
      )}
    </DetailPageFrame>
  );
}

// Trang chi tiết một lịch hẹn của Bệnh nhân (booking F2; Figma `420:2`, `426:2`, `691:2`). Khối `Trạng thái lịch hẹn` là `StatusTimeline` DÙNG CHUNG với Bác sĩ và Quản trị viên (booking F13): mã trạng thái lạ thì ba bước "chưa đến" (`unknown="upcoming"`). `key={maLichHen}`: đổi mã trên URL (cùng component) thì reset MỌI state, kể
// cả hộp huỷ và kết quả huỷ của lịch trước (LCT-10). Dữ liệu chỉ ở state của trang: không kho trình duyệt, tải lại là GET lại. Chỉ GET khi xem; POST chỉ khi
// bấm `Xác nhận hủy`.
export function AppointmentDetailPage() {
  const { maLichHen = '' } = useParams();
  return <AppointmentDetail key={maLichHen} maLichHen={maLichHen} />;
}

import { useRef } from 'react';
import { useLocation, useParams } from 'react-router';
import { ADMIN_APPOINTMENTS_PATH } from '../../../../../shared/routes/booking-paths';
import { LoadingState } from '../../../../../shared/ui/loading-state';
import { ActionNotice } from '../../common/action-notice';
import {
  appointmentStateLabel,
  RESCHEDULED_STATE,
} from '../../common/appointment-status';
import { DetailColumns, DetailPageFrame } from '../../common/detail-frame';
import { DetailFailure } from '../../common/detail-failure';
import { sourceBackOf } from '../../common/source-back';
import { refundResultLine } from '../../common/refund-text';
import { StatusTimeline } from '../../common/status-timeline';
import { buildStepNotes } from '../../common/status-notes';
import { DETAIL_BACK_TARGETS, DETAIL_TEXT, doneLabel } from './detail-messages';
import {
  AdminAppointmentCard,
  AdminCostCard,
  AdminHero,
  AdminPatientCard,
} from './detail-sections';
import { HistoryPanel } from './history-panel';
import { OverrideActions } from './override-actions';
import { OverrideDialog } from './override-dialog';
import { useAdminDetail } from './use-admin-detail';
import { useOverride } from './use-override';

// Trang chi tiết một lịch hẹn của Quản trị viên (booking F10; Figma `512:2`; F12 dựng lại theo KHUNG CHUNG của Bệnh nhân, UI-11, UI-12, Đại 14/11/2026: Figma `512:2` chỉ rộng 840 px và lệch trái nên trang chưa
// đủ cả trang): `Quay lại danh sách`, h1 `Chi tiết lịch hẹn`, thẻ đầu (mã, chip, chuyên khoa, bốn ô), rồi lưới hai cột: bên trái `Thông tin lịch hẹn` và `Thông tin bệnh nhân`; bên phải `Chi phí & Thanh toán`,
// thanh `Trạng thái lịch hẹn` (`StatusTimeline` DÙNG CHUNG với Bác sĩ và Bệnh nhân, booking F13, Đại duyệt 18/11/2026: ngoài Figma `512:2`, PLAN L41), panel `Lịch sử trạng thái` và thẻ `Thao tác` (nhóm nút override theo `chuyenDuoc[]`, chỗ Figma dành cho thẻ `Thanh toán` đang ẩn: [đề xuất]). Nội dung từ MỘT nguồn là chi tiết. Hộp override là modal
// duy nhất của trang. Mã lịch hiện ngay (dưới h1) khi chi tiết chưa về; khi đã về, mã nằm ở thẻ đầu.
export function AdminDetailPage({ maLichHen }: { maLichHen: string }) {
  const location = useLocation();
  const backRef = useRef<HTMLAnchorElement>(null);
  const { view, reload } = useAdminDetail(maLichHen);
  const ready = view.kind === 'ready' ? view : null;
  const override = useOverride({
    maLichHen,
    detailRefreshing: ready?.refreshing ?? false,
    reload,
    fallbackFocusRef: backRef,
  });
  const dialog = override.dialog;
  // "Quay lại" về nơi đã bấm vào (Thông báo) hoặc danh sách kèm bộ lọc (góp ý khảo sát 18/12/2026); chặn rời trang khi đang gửi vẫn do `backDisabled` và `onBackClick` bên dưới
  const back = sourceBackOf(location.state, DETAIL_BACK_TARGETS, {
    pathname: ADMIN_APPOINTMENTS_PATH,
    label: DETAIL_TEXT.back,
  });

  return (
    <DetailPageFrame
      backRef={backRef}
      backTo={back.to}
      backLabel={back.label}
      title={DETAIL_TEXT.title}
      busy={ready?.refreshing ?? view.kind === 'loading'}
      // Đang gửi thì không rời trang: rời giữa chừng làm mất kết quả (máy chủ vẫn xử lý)
      backDisabled={override.state.kind === 'submitting'}
      onBackClick={(event) => {
        if (override.isSending()) event.preventDefault();
      }}
    >
      {ready === null && (
        <p className="font-mono text-sm text-gray-600">{maLichHen}</p>
      )}

      {view.kind === 'loading' && (
        <LoadingState message={DETAIL_TEXT.loading} />
      )}
      {view.kind === 'error' && (
        <DetailFailure
          error={view.error}
          reload={view.previous !== null}
          onRetry={reload}
          texts={DETAIL_TEXT}
        />
      )}
      {ready !== null && (
        <div className="mt-5 flex flex-col gap-4">
          {/* Kết quả hay lỗi của override sau khi hộp đã đóng; hộp mở thì lỗi hiện trong hộp */}
          {dialog === null && (
            <ActionNotice
              state={override.state}
              noticeRef={override.noticeRef}
              onReload={override.reloadFromNotice}
              renderSuccess={(result) => (
                <>
                  <p className="font-medium">
                    {doneLabel(appointmentStateLabel(result.trangThai))}
                  </p>
                  {result.trangThai === 'DaHuy' && (
                    <p className="pt-1">{refundResultLine(result.hoanCoc)}</p>
                  )}
                </>
              )}
            />
          )}
          <AdminHero detail={ready.data} />
          <DetailColumns
            main={
              <>
                <AdminAppointmentCard detail={ready.data} />
                <AdminPatientCard detail={ready.data} />
              </>
            }
            side={
              <>
                <AdminCostCard detail={ready.data} />
                {/* Lịch CŨ đã đổi không còn đi tiếp luồng khám: các bước "Chưa đến" sẽ làm tưởng còn đang chờ (Đại chốt 19/12/2026) */}
                {ready.data.trangThai !== RESCHEDULED_STATE && (
                  <StatusTimeline
                    trangThai={ready.data.trangThai}
                    title={DETAIL_TEXT.sections.timeline}
                    unknown="upcoming"
                    notes={buildStepNotes(ready.data.moc)}
                  />
                )}
                <HistoryPanel entries={ready.data.lichSuTrangThai} />
                <OverrideActions
                  detail={ready.data}
                  busy={override.busy}
                  onOpen={(target, trigger) =>
                    override.open(target, trigger, ready.data.trangThai)
                  }
                />
              </>
            }
          />
        </div>
      )}

      {/* Hộp đang mở: dựng ở cấp trang, KHÔNG phụ thuộc `ready` (chi tiết có thể đang tải lại hay lỗi 404 trong lúc hộp còn hiện câu lỗi) */}
      {dialog !== null && (
        <OverrideDialog
          maLichHen={maLichHen}
          target={dialog.target}
          fromState={dialog.fromState}
          state={override.state}
          panelRef={override.panelRef}
          onSubmit={(lyDo) =>
            void override.submit({ trangThai: dialog.target, lyDo })
          }
          onDismiss={override.closeDialog}
          onReload={override.reloadAndClose}
        />
      )}
    </DetailPageFrame>
  );
}

// Phần tử của route: đọc mã lịch từ đường dẫn và đặt `key` theo mã, nên đổi sang lịch khác thì trang dựng lại và bản cũ của lịch khác không bao giờ hiện cho lịch mới
export function AdminDetailRoute() {
  const { maLichHen = '' } = useParams();
  return <AdminDetailPage key={maLichHen} maLichHen={maLichHen} />;
}

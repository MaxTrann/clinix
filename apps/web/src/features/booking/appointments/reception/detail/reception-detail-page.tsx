import { useRef, useState } from 'react';
import { useLocation, useParams } from 'react-router';
import { CashCollectDialog } from '../../../../payment';
import { RECEPTION_APPOINTMENTS_PATH } from '../../../../../shared/routes/booking-paths';
import { LoadingState } from '../../../../../shared/ui/loading-state';
import {
  formatVietnamShortDate,
  formatVietnamTime,
} from '../../common/appointment-format';
import { RESCHEDULED_STATE } from '../../common/appointment-status';
import { DetailFailure } from '../../common/detail-failure';
import { DetailColumns, DetailPageFrame } from '../../common/detail-frame';
import { sourceBackOf } from '../../common/source-back';
import { buildStepNotes } from '../../common/status-notes';
import { StatusTimeline } from '../../common/status-timeline';
import { useOneShotNotice } from '../../common/reschedule-notice-state';
import { ActionNotice } from './action-notice';
import { CancelDialog } from './cancel-dialog';
import { DETAIL_BACK_TARGETS, DETAIL_TEXT } from './detail-messages';
import {
  ReceptionAppointmentCard,
  ReceptionCostCard,
  ReceptionHero,
  ReceptionPatientCard,
} from './detail-sections';
import { NoShowDialog } from './no-show-dialog';
import { ReceptionActions } from './reception-actions';
import { ReceptionRescheduleDoneNotice } from './reception-reschedule-done-notice';
import { ReceptionRescheduleAction } from './reception-reschedule-action';
import { showsRescheduleAction } from './reception-reschedule-visibility';
import { useReceptionActions } from './use-reception-actions';
import { useReceptionDetail } from './use-reception-detail';

// Trang chi tiết một lịch hẹn của Lễ tân (booking F12b; F8, F9 làm NGĂN kéo 420 px, Figma `488:2`; Đại đổi thành TRANG 14/11/2026, TRACKING 3.42 câu (h), lệch Figma có chủ ý, PLAN L38), cùng khung với Bệnh nhân
// và Quản trị viên (UI-12): `Quay lại danh sách` (kèm `search` của danh sách để khôi phục bộ lọc, KHÔNG có `q`), h1 `Chi tiết lịch hẹn`, thẻ đầu (mã, chip, chuyên khoa, bốn ô), rồi lưới hai cột: bên trái
// `Thông tin bệnh nhân` và `Thông tin lịch hẹn`; bên phải `Chi phí & Thanh toán` và thẻ `Thao tác` (Tiếp đón, Vắng mặt, Hủy lịch theo `chuyenDuoc[]`; `Thu tiền & tiếp đón` vô hiệu). Nội dung từ MỘT nguồn là
// chi tiết. Hộp huỷ và hộp vắng mặt là modal DUY NHẤT của trang (mỗi hộp một `useModalDialog`). Mã lịch hiện ngay (dưới h1) khi chi tiết chưa về; khi đã về, mã nằm ở thẻ đầu.
// Thông báo một lần mà trang này nhận (reschedule F3): đổi lịch hộ xong, đang ở chi tiết lịch MỚI. Hằng cấp module: danh sách không dựng lại mỗi lần vẽ.
const ACCEPTED_NOTICES = ['DaDoi'] as const;

export function ReceptionDetailPage({ maLichHen }: { maLichHen: string }) {
  const location = useLocation();
  const doneNotice = useOneShotNotice(ACCEPTED_NOTICES);
  // h1 nhận tiêu điểm bằng mã khi nút đã mở hộp biến mất (409, 404...): chỗ trả tiêu điểm cuối cùng của trang
  const headingRef = useRef<HTMLHeadingElement>(null);
  const { view, reload } = useReceptionDetail(maLichHen);
  const ready = view.kind === 'ready' ? view : null;
  // "Quay lại" về nơi đã bấm vào (Tổng quan, Thông báo) hoặc danh sách kèm bộ lọc (góp ý khảo sát 18/12/2026); chặn rời trang khi đang gửi vẫn do `backDisabled` và `onBackClick` bên dưới
  const back = sourceBackOf(location.state, DETAIL_BACK_TARGETS, {
    pathname: RECEPTION_APPOINTMENTS_PATH,
    label: DETAIL_TEXT.back,
  });
  const actions = useReceptionActions({
    maLichHen,
    patientName: ready?.data.nguoiKham.hoTen ?? '',
    detailRefreshing: ready?.refreshing ?? false,
    reload,
    fallbackFocusRef: headingRef,
  });
  const dialog = actions.dialog;
  // Hộp "Thu tiền & tiếp đón" của `payment` (payment F4, Figma `492:2`): mở bằng nút trong thẻ `Thao tác`; nút đã bấm nhận lại tiêu điểm khi hộp đóng.
  // Không chung máy trạng thái với ba thao tác của booking (hộp tự gọi API của payment); trang chỉ tải lại chi tiết khi hộp báo dữ liệu đã đổi.
  const [collecting, setCollecting] = useState(false);
  const collectTriggerRef = useRef<HTMLElement | null>(null);

  return (
    <DetailPageFrame
      headingRef={headingRef}
      backTo={back.to}
      backLabel={back.label}
      title={DETAIL_TEXT.title}
      busy={ready?.refreshing ?? view.kind === 'loading'}
      // Đang gửi thì không rời trang: rời giữa chừng làm mất kết quả (máy chủ vẫn xử lý)
      backDisabled={actions.state.kind === 'submitting'}
      onBackClick={(event) => {
        if (actions.isSending()) event.preventDefault();
      }}
    >
      {ready === null && (
        <p className="font-mono text-sm text-gray-600">{maLichHen}</p>
      )}
      {view.kind === 'loading' && (
        <LoadingState message={DETAIL_TEXT.loading} />
      )}
      {/* Vừa đổi lịch hộ xong mà tải trang hỏng: câu báo vẫn phải thấy, không thì Lễ tân tưởng chưa đổi được */}
      {view.kind === 'error' && doneNotice === 'DaDoi' && (
        <ReceptionRescheduleDoneNotice />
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
          {doneNotice === 'DaDoi' && <ReceptionRescheduleDoneNotice />}
          {/* Kết quả hay lỗi của thao tác sau khi hộp đã đóng (và của `Tiếp đón`, không có hộp); hộp mở thì lỗi hiện trong hộp */}
          {dialog === null && (
            <ActionNotice
              state={actions.state}
              noticeRef={actions.noticeRef}
              onReload={actions.reloadFromNotice}
            />
          )}
          <ReceptionHero detail={ready.data} />
          <DetailColumns
            main={
              <>
                <ReceptionPatientCard detail={ready.data} />
                <ReceptionAppointmentCard detail={ready.data} />
              </>
            }
            side={
              <>
                <ReceptionCostCard detail={ready.data} />
                {/* Lịch CŨ đã đổi không còn đi tiếp luồng khám: các bước "Chưa đến" sẽ làm tưởng còn đang chờ (Đại chốt 19/12/2026) */}
                {ready.data.trangThai !== RESCHEDULED_STATE && (
                  <StatusTimeline
                    trangThai={ready.data.trangThai}
                    title={DETAIL_TEXT.sections.timeline}
                    unknown="upcoming"
                    notes={buildStepNotes(ready.data.moc)}
                  />
                )}
                <ReceptionActions
                  detail={ready.data}
                  handlers={actions.handlers}
                  busy={actions.busy}
                  sending={actions.sendingCheckIn}
                  reschedule={
                    showsRescheduleAction(ready.data) ? (
                      <ReceptionRescheduleAction
                        detail={ready.data}
                        busy={actions.busy}
                      />
                    ) : null
                  }
                  onCollect={(trigger) => {
                    collectTriggerRef.current = trigger;
                    setCollecting(true);
                  }}
                />
              </>
            }
          />
        </div>
      )}
      {collecting && ready !== null && (
        <CashCollectDialog
          maLichHen={maLichHen}
          appointment={{
            nguoiKham: ready.data.nguoiKham.hoTen,
            // Figma `492:540`: "18/10 lúc 08:00" (giờ Việt Nam)
            thoiGian: `${formatVietnamShortDate(ready.data.thoiGian)} lúc ${formatVietnamTime(ready.data.thoiGian)}`,
            bacSi: ready.data.bacSi,
          }}
          returnFocusRef={collectTriggerRef}
          onClose={() => setCollecting(false)}
          onChanged={reload}
        />
      )}
      {/* Hộp đang mở: dựng ở cấp trang, KHÔNG phụ thuộc `ready` (chi tiết có thể đang tải lại hay lỗi 404 trong lúc hộp còn hiện câu lỗi) */}
      {dialog !== null &&
        (dialog.target === 'DaHuy' ? (
          <CancelDialog
            state={actions.state}
            panelRef={actions.dialogPanelRef}
            onSubmit={(lyDo) =>
              void actions.submit({ trangThai: 'DaHuy', lyDo })
            }
            onDismiss={actions.closeDialog}
            onReload={actions.reloadAndClose}
          />
        ) : (
          <NoShowDialog
            patientName={dialog.patientName}
            state={actions.state}
            panelRef={actions.dialogPanelRef}
            onSubmit={() => void actions.submit({ trangThai: 'VangMat' })}
            onDismiss={actions.closeDialog}
            onReload={actions.reloadAndClose}
          />
        ))}
    </DetailPageFrame>
  );
}

// Phần tử của route: đọc mã lịch từ đường dẫn và đặt `key` theo mã, nên đổi sang lịch khác thì trang dựng lại và bản cũ của lịch khác không bao giờ hiện cho lịch mới
export function ReceptionDetailRoute() {
  const { maLichHen = '' } = useParams();
  return <ReceptionDetailPage key={maLichHen} maLichHen={maLichHen} />;
}

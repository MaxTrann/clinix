import { useCallback, useState } from 'react';
import { useRemote } from '../../../../../shared/hooks/use-remote';
import { useKeepPrevious } from '../../common/use-keep-previous';
import { getPatientAppointment } from '../api/patient-appointment-detail-api';
import type { PatientAppointmentDetail } from '../api/patient-appointment-types';

// Hook của trang chi tiết (booking F2): tải bằng `useRemote` và GIỮ DỮ LIỆU CŨ khi tải lại. `useRemote` không giữ: `retry()` là `loading` ngay, mà hộp huỷ (đang
// hiện lỗi 409 hay "chưa rõ" kèm `Tải lại chi tiết`) nằm trong trang nên không được gỡ đi lúc tải lại. Phần giữ dùng chung ở `common/use-keep-previous.ts`
// (F8, trả TECH_DEBT dòng 112); ở đây còn phần riêng: sau khi huỷ xong thì đổi sang `DaHuy` ngay rồi tải lại.

// `loading`: lần tải đầu. `ready` + `refreshing`: đang tải lại, vẫn hiện bản trước (kèm `aria-busy`).
export type DetailView =
  | { kind: 'loading' }
  // `reload`: đã từng hiện lịch này rồi (tải lại sau thao tác hỏng) ⇒ nơi vẽ giữ hộp nhỏ, không ra màn lỗi lớn
  | { kind: 'error'; error: unknown; reload: boolean }
  | { kind: 'ready'; detail: PatientAppointmentDetail; refreshing: boolean };

export function useAppointmentDetail(maLichHen: string) {
  const { state, retry } = useRemote(
    (signal) => getPatientAppointment(maLichHen, signal),
    [maLichHen],
  );

  const kept = useKeepPrevious(state);

  // Vừa huỷ xong (200): trang đổi sang `DaHuy` TẠI CHỖ rồi GET lại chi tiết để thẻ chi phí có ngay dòng tiền hoàn (HH-02, Đại chốt 02/12/2026; thay cách "không
  // GET lại" duyệt 12/11/2026, lúc chưa có ví). Máy chủ chạy hoàn cọc xong mới trả 200 nên lần GET này thấy được lần hoàn. Nếu bản mới vẫn là trạng thái cũ (không
  // xảy ra với máy chủ thật) thì vẫn hiện `DaHuy`; bản mới đã là `DaHuy` thì dùng nguyên bản mới.
  const [cancelled, setCancelled] = useState(false);
  const markCancelled = useCallback(() => {
    setCancelled(true);
    retry();
  }, [retry]);

  // `kept` có thêm `previous` ở nhánh lỗi: bình thường trang không dùng, lỗi thì chỉ hiện lỗi (như trước khi nâng hook)
  let view: DetailView =
    kept.kind === 'error'
      ? { kind: 'error', error: kept.error, reload: kept.previous !== null }
      : kept.kind === 'ready'
        ? { kind: 'ready', detail: kept.data, refreshing: kept.refreshing }
        : kept;
  // RIÊNG lần GET lại sau khi huỷ xong mà lỗi: vẫn hiện bản trước. Thay trang bằng màn lỗi sẽ gỡ luôn khối kết quả huỷ, người dùng không biết đã huỷ được chưa.
  // Không báo thêm (Đại chốt 02/12/2026): tải lại trang là thấy dòng tiền hoàn.
  if (kept.kind === 'error' && cancelled && kept.previous !== null) {
    view = { kind: 'ready', detail: kept.previous, refreshing: false };
  }
  if (view.kind === 'ready' && cancelled && view.detail.trangThai !== 'DaHuy') {
    // `choPhepDoiLich: false` (reschedule F1): lịch vừa huỷ không còn đổi được, nút "Đổi lịch" biến mất cùng nút Hủy mà không phải đợi GET lại
    view = {
      ...view,
      detail: {
        ...view.detail,
        trangThai: 'DaHuy',
        choPhepHuy: false,
        choPhepDoiLich: false,
      },
    };
  }

  return { view, reload: retry, markCancelled };
}

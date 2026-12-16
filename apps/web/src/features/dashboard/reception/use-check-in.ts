import { useRef, useState } from 'react';
import { changeReceptionStatus, describeStatusFailure } from '../../booking';
import type { ReceptionRow } from '../api/reception-overview-api';
import { checkedInText } from './overview-text';

// "Tiếp đón" ngay trên dòng (lịch đã đủ tiền): cùng lời gọi đổi trạng thái và cùng câu lỗi với trang chi tiết. Mỗi lúc chỉ MỘT yêu cầu. Thành công hay bị từ
// chối đều tải lại số và bảng (bị từ chối nghĩa là dòng đang hiện đã cũ); không tự gửi lại.

export interface CheckInNotice {
  kind: 'done' | 'error';
  message: string;
}

export function useCheckIn(reload: () => void) {
  const [sending, setSending] = useState<string | null>(null);
  const [notice, setNotice] = useState<CheckInNotice | null>(null);
  // Khoá đồng bộ: hai lần bấm trong cùng một lượt render vẫn chỉ gửi một lần
  const inFlight = useRef(false);

  const checkIn = async (row: ReceptionRow) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setSending(row.maLichHen);
    setNotice(null);
    let next: CheckInNotice;
    try {
      await changeReceptionStatus(row.maLichHen, { trangThai: 'DaTiepDon' });
      next = { kind: 'done', message: checkedInText(row.nguoiKham) };
    } catch (error: unknown) {
      const { message } = describeStatusFailure(error, 'DaTiepDon');
      next = { kind: 'error', message: `${row.nguoiKham}: ${message}` };
    }
    inFlight.current = false;
    setSending(null);
    setNotice(next);
    reload();
  };

  // Sang việc khác (mở hộp thu tiền) thì câu báo của lần tiếp đón trước không còn đúng chỗ
  const clearNotice = () => setNotice(null);

  return { sending, notice, checkIn, clearNotice };
}

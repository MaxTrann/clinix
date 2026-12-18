import { ChevronDown } from 'lucide-react';
import { doctorNameWithTitle } from '../../../shared/format/doctor-title';
import type { UpcomingAppointment } from '../api/patient-overview-api';
import { formatVnTimeDayMonth } from '../format';
import { AppointmentBody } from './appointment-body';
import { StatusChip } from './status-chip';

// Một lịch của "Lịch khác" trên trang Tổng quan Bệnh nhân: dòng thu gọn (giờ ngày, bác sĩ · người khám, chip trạng thái, mũi tên) bấm mở ra phần thân
// giống thẻ "Lịch khám gần nhất" (góp ý của Trung, 18/12/2026; đảo quyết định "Lịch khác dạng dòng" của 16/12/2026, Đại đồng ý 18/12/2026).
// Cả dòng là MỘT `<button>` thật (Enter, Space chạy sẵn) với `aria-expanded` và `aria-controls`; liên kết "Chi tiết", "Thanh toán ngay" nằm TRONG PHẦN MỞ,
// ngoài nút (không lồng liên kết trong nút). Trạng thái mở do trang giữ (nhiều dòng cùng mở được), phần mở chỉ dựng khi mở. Viền tiêu điểm do lớp base
// `styles/index.css` vẽ (FG-05 cấm tự viết `focus:`, `outline-*`). Hẹp: phần sau tên xuống dòng riêng như dòng cũ.

/** `id` của phần mở, cho `aria-controls`; mã lịch hẹn chỉ gồm chữ và số nên dùng thẳng được */
const bodyId = (maLichHen: string) => `patient-overview-body-${maLichHen}`;

export function CollapsibleAppointment({
  item,
  open,
  onToggle,
}: {
  item: UpcomingAppointment;
  open: boolean;
  onToggle: () => void;
}) {
  return (
    // Góc bo của danh sách cha (`rounded-[15px] border`, không `overflow-hidden` để viền tiêu điểm không bị cắt): dòng đầu và cuối tự bo góc, nút kế thừa
    <li className="first:rounded-t-[15px] last:rounded-b-[15px]">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={bodyId(item.maLichHen)}
        onClick={onToggle}
        className="flex min-h-11 w-full flex-wrap items-center gap-x-3 gap-y-1 rounded-[inherit] px-4 py-2 text-left hover:bg-gray-50"
      >
        <span className="shrink-0 text-[13px] font-semibold text-text-primary tabular-nums">
          {formatVnTimeDayMonth(item.thoiGian)}
        </span>
        <span className="min-w-0 flex-1 basis-40 text-[13px] break-words text-gray-700">
          {`${doctorNameWithTitle(item.chucDanhBacSi, item.bacSi)} · ${item.nguoiKham.hoTen}`}
        </span>
        <span className="ml-auto flex items-center gap-2">
          <StatusChip state={item.trangThai} />
          <ChevronDown
            aria-hidden="true"
            className={`size-4 shrink-0 text-gray-500 transition-transform ${open ? 'rotate-180' : ''}`}
          />
        </span>
      </button>
      {open && (
        <div
          id={bodyId(item.maLichHen)}
          className="border-t border-gray-100 px-4 py-4"
        >
          <AppointmentBody item={item} withStatus={false} />
        </div>
      )}
    </li>
  );
}

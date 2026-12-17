import { ArrowRight, CircleCheck } from 'lucide-react';
import { Link } from 'react-router';
import { bookingInfoPath } from '../../../shared/routes/booking-paths';
import type { PublicSlot } from '../api/slot-types';
import { GuestLoginBanner } from '../guest-login-banner';
import { DateStrip } from '../slots/date-strip';
import { DoctorSlotPanel } from '../slots/doctor-slot-panel';
import { dateLabel, timeLabel } from '../slots/slot-dates';
import { SLOT_CONTINUE_LABEL } from '../slots/slot-text';
import { useDoctorSlots } from '../slots/use-doctor-slots';
import type { ScheduleChoice } from './use-schedule-choice';

// Thanh "đã chọn" theo Make `DoctorDetailPage.tsx:221–234`: dính đáy khung nhìn khi lưới còn dài. Vùng `role="status"` có sẵn từ đầu
// (chưa chọn thì rỗng, ẩn trực quan) để trình đọc màn hình đọc được ngày giờ vừa chọn. Nút là LIÊN KẾT sang Bước 4: chọn giờ chưa giữ chỗ.
// `sm:max-lg:pr-16`: ở 640–1023 px hai nút nổi "Tin nhắn", "Trợ lý AI" (`shared/ui/floating-panels.ts`) nằm đúng dải thanh dính đáy, đệm phải
// để nút cam đứng bên trái cột nút đó (nút tròn 48 px từ 17/12/2026; trước đó nút có chữ cần `pr-28`).
function ChosenSlotBar({
  chosen,
  date,
  today,
}: {
  chosen: PublicSlot | undefined;
  date: string;
  today: string;
}) {
  return (
    <div
      className={
        chosen
          ? 'sticky bottom-3 mt-5 flex flex-col gap-3 rounded-[13.375px] border border-cyan-200 bg-brand-soft p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:max-lg:pr-16'
          : undefined
      }
    >
      <p
        role="status"
        className={
          chosen ? 'flex items-center gap-2 text-sm text-cyan-900' : 'sr-only'
        }
      >
        {chosen && (
          <>
            <CircleCheck
              className="size-5 shrink-0 text-brand-strong"
              aria-hidden="true"
            />
            <span>
              {dateLabel(date, today)} lúc{' '}
              <strong>{timeLabel(chosen.batDau)}</strong>
            </span>
          </>
        )}
      </p>
      {chosen && (
        <Link
          to={bookingInfoPath(chosen.khungGioId)}
          className="flex h-12 shrink-0 items-center justify-center gap-1.5 rounded-[13.375px] bg-cta px-5 text-sm font-medium text-gray-900 hover:bg-cta-hover"
        >
          {SLOT_CONTINUE_LABEL}
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}

// Tab "Lịch khám" của chi tiết bác sĩ (BS-01, Figma 653:2 và 658:2): dùng lại dải ngày và lưới của thẻ danh sách. Khác thẻ danh sách
// (Đại chốt 04/12/2026, chỉ ở tab này): bấm giờ chỉ CHỌN, rồi "Tiếp tục đặt lịch" mới sang Bước 4; lưới 4 cột từ 640 px.
export function SchedulePanel({
  bacSiId,
  choice,
}: {
  bacSiId: string;
  choice: ScheduleChoice;
}) {
  const { slotDate, selectedId, select } = choice;
  const { state, retry } = useDoctorSlots([bacSiId], slotDate.date);
  const day = state.status === 'ready' ? state.data.get(bacSiId) : undefined;
  // Thanh chỉ hiện khi ô đã chọn CÒN trống trong dữ liệu đang xem (người khác có thể vừa lấy mất)
  const chosen = day?.khungGio.find(
    (slot) => slot.khungGioId === selectedId && slot.trangThai === 'ConTrong',
  );

  return (
    <>
      <h2 className="text-xl font-semibold text-gray-900">Chọn ngày khám</h2>
      <div className="mt-4">
        <DateStrip
          dates={slotDate.dates}
          value={slotDate.date}
          today={slotDate.today}
          onChange={slotDate.setDate}
        />
      </div>
      <div className="mt-4">
        <DoctorSlotPanel
          bacSiId={bacSiId}
          slots={state}
          retry={retry}
          slotDate={slotDate}
          variant="listing"
          wide
          selectedId={selectedId}
          onSelect={(slot) => select(slot.khungGioId)}
          beforeNote={
            <ChosenSlotBar
              chosen={chosen}
              date={slotDate.date}
              today={slotDate.today}
            />
          }
        />
      </div>
      <GuestLoginBanner />
    </>
  );
}

import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { PATIENT_APPOINTMENTS_PATH } from '../../../shared/routes/booking-paths';
import { WarningCallout } from '../../../shared/ui/warning-callout';
import { BLOCKER_TITLE, type Blocker } from './blocker';
import { reselectSlotLink, useBookingChoice } from './booking-choice';
import { BookingNotice } from './booking-notice';

// Hộp lỗi tại chỗ của Bước 4 và 5 (C-02): bốn nhóm lỗi chặn có biểu tượng, tiêu đề, MỘT nút chính rộng hết hộp, rồi các hành động phụ thành một hàng liên kết căn giữa
// (mẫu Đại duyệt 17/12/2026); không thuộc nhóm nào (`blocker` vắng) thì chỉ là `BookingNotice` như trước. Không có nút "Liên hệ CLINIX" của Figma vì chưa có trang Liên hệ.
const ACTION_CLASS =
  'mt-3 flex min-h-11 w-full items-center justify-center rounded-xl bg-brand-strong px-5 font-semibold text-white';
// Liên kết và nút chữ ở hàng phụ
export const BLOCKER_LINK_CLASS =
  'inline-flex min-h-11 items-center font-semibold text-brand-strong underline underline-offset-[3px]';

// Khung giờ không đặt được: nút chọn lại
function ReselectAction() {
  const { to, label } = reselectSlotLink(useBookingChoice());
  return (
    <Link to={to} className={ACTION_CLASS}>
      {label}
    </Link>
  );
}

function BlockerAction({ blocker }: { blocker: Blocker }) {
  switch (blocker) {
    case 'slot':
      return <ReselectAction />;
    case 'noShowLock':
      // Đã bị khoá thì không còn gì đang nhập dở để giữ: mở cùng tab
      return (
        <Link to={PATIENT_APPOINTMENTS_PATH} className={ACTION_CLASS}>
          Xem lịch hẹn của tôi
        </Link>
      );
    case 'overLimit':
    case 'overlap':
      // TAB MỚI (Đại chọn 02/12/2026): lý do khám đang gõ chỉ nằm trong bộ nhớ của trang này
      return (
        <Link
          to={PATIENT_APPOINTMENTS_PATH}
          target="_blank"
          rel="noopener noreferrer"
          className={ACTION_CLASS}
        >
          Quản lý lịch hẹn
          <span className="sr-only"> (mở trong tab mới)</span>
        </Link>
      );
  }
}

export function BookingBlockerNotice({
  blocker,
  title,
  message,
  note,
  ownSlot = false,
  inCard = false,
  children,
}: {
  blocker: Blocker | undefined;
  // Tiêu đề riêng của mã, thay tiêu đề của nhóm
  title?: string;
  message: string;
  // Câu giải thích thêm, đứng ngay dưới câu chính, TRƯỚC nút
  note?: string;
  // Khung giờ có thể do chính người này đặt: thêm "Lịch hẹn của tôi" ở đầu hàng phụ, mở CÙNG tab
  ownSlot?: boolean;
  // Hộp nằm trong một thẻ có sẵn (Bước 4) thì không vẽ khung riêng, tránh khung lồng khung
  inCard?: boolean;
  // Hành động phụ có sẵn (liên kết sửa, "Thử lại"), đứng ở hàng phụ dưới nút chính
  children?: ReactNode;
}) {
  if (blocker === undefined) {
    return (
      <BookingNotice message={message}>
        {note !== undefined && <p className="mt-2">{note}</p>}
        {children}
      </BookingNotice>
    );
  }
  return (
    <div
      role="alert"
      className={
        inCard
          ? 'mt-3'
          : 'my-2 rounded-[14px] border border-gray-200 bg-white p-4'
      }
    >
      <WarningCallout title={title ?? BLOCKER_TITLE[blocker]}>
        <p>{message}</p>
        {note !== undefined && <p className="mt-2">{note}</p>}
      </WarningCallout>
      <BlockerAction blocker={blocker} />
      <div className="mt-1 flex flex-wrap justify-center gap-x-[22px] text-sm empty:hidden">
        {ownSlot && (
          <Link to={PATIENT_APPOINTMENTS_PATH} className={BLOCKER_LINK_CLASS}>
            Lịch hẹn của tôi
          </Link>
        )}
        {children}
      </div>
    </div>
  );
}

import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { PATIENT_APPOINTMENTS_PATH } from '../../../shared/routes/booking-paths';
import { BLOCKER_TITLE, type Blocker } from './blocker';
import { reselectSlotLink, useBookingChoice } from './booking-choice';
import { BookingNotice } from './booking-notice';

// Hộp lỗi tại chỗ của Bước 4 và 5 (C-02): với bốn nhóm lỗi chặn thì thêm tiêu đề và MỘT nút đi tiếp; không thuộc nhóm nào (`blocker` vắng)
// thì chỉ là `BookingNotice` như trước. Không có nút "Liên hệ CLINIX" của Figma vì chưa có trang Liên hệ.
const ACTION_CLASS =
  'mt-3 inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-brand-strong px-5 font-semibold text-white sm:w-auto';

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
  message,
  note,
  children,
}: {
  blocker: Blocker | undefined;
  message: string;
  // Câu giải thích thêm, đứng ngay dưới câu chính, TRƯỚC nút
  note?: string;
  // Hành động phụ có sẵn (liên kết sửa, "Thử lại"), đứng sau nút
  children?: ReactNode;
}) {
  return (
    <BookingNotice title={blocker && BLOCKER_TITLE[blocker]} message={message}>
      {note !== undefined && <p className="mt-2">{note}</p>}
      {blocker && <BlockerAction blocker={blocker} />}
      {children}
    </BookingNotice>
  );
}

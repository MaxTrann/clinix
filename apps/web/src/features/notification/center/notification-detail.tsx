import { ArrowLeft } from 'lucide-react';
import type { Ref } from 'react';
import { Link } from 'react-router';
import type { NotificationItem } from '../api/notification-types';
import { GROUP_ICON_COLORS, GROUP_ICONS } from './notification-icons';
import { CENTER_TEXT, GROUP_LABELS, LINK_LABELS } from './notification-text';
import { formatAbsolute, formatDetailTime } from './notification-time';

// Panel chi tiết (notification F2, PLAN 5.10; WTB-08, WTB-11, WTB-14): nội dung ĐẦY ĐỦ dạng chữ (giữ xuống dòng), nhóm, thời gian, nút liên kết nếu vai trò mở được.
// Màn hẹp: là màn riêng có nút "Quay lại" (nơi gọi truyền `onBack`); màn rộng: cột bên phải, không có nút đó.
// Bố cục theo Figma 413:2 (chỉnh 01/12/2026): thanh trên có chip nhóm, phần thân có tiêu đề, giờ "HH:mm, Thứ … dd/MM/yyyy", nội dung, nút liên kết.

export function NotificationDetail({
  item,
  linkPath,
  markFailed,
  onBack,
  headingRef,
}: {
  item: NotificationItem;
  linkPath: string | null;
  markFailed: boolean;
  onBack?: () => void;
  headingRef?: Ref<HTMLHeadingElement>;
}) {
  const group = item.nhom ?? 'Khac';
  const Icon = GROUP_ICONS[group];
  return (
    <section
      aria-label={CENTER_TEXT.detailLabel}
      className="flex min-w-0 flex-col"
    >
      <div className="flex items-center gap-[11.25px] border-b border-gray-100 px-[18.75px] py-[15px]">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            aria-label={CENTER_TEXT.back}
            className="flex size-[26.25px] items-center justify-center rounded-[9.375px] text-gray-500 hover:bg-gray-100"
          >
            <ArrowLeft className="size-[15px]" aria-hidden="true" />
          </button>
        )}
        <p className="flex items-center gap-[5.625px] rounded-full bg-gray-100 px-[9.375px] py-[3.75px] text-[11.25px] leading-[15px] font-medium text-gray-500">
          <Icon
            className={`size-[15px] ${GROUP_ICON_COLORS[group]}`}
            aria-hidden="true"
          />
          {GROUP_LABELS[group]}
        </p>
      </div>
      <div className="flex min-w-0 flex-col p-[18.75px]">
        <h2
          ref={headingRef}
          tabIndex={-1}
          className="text-[15px] leading-[20.625px] font-semibold break-words text-gray-900"
        >
          {item.tieuDe}
        </h2>
        <time
          dateTime={item.thoiDiemTao}
          title={formatAbsolute(item.thoiDiemTao)}
          className="pt-[7.5px] pb-[15px] text-[11.25px] leading-[15px] text-gray-400"
        >
          {formatDetailTime(item.thoiDiemTao)}
        </time>
        {/* Chữ thường: thẻ HTML trong nội dung hiện nguyên chữ (WTB-12) */}
        <p className="text-[13.125px] leading-[21.328px] break-words whitespace-pre-line text-gray-700">
          {item.noiDung}
        </p>
        {markFailed && (
          <p role="status" className="pt-3 text-xs text-gray-600">
            {CENTER_TEXT.markOneFailed}
          </p>
        )}
        {linkPath !== null && item.lienKet !== null && (
          <Link
            to={linkPath}
            className="mt-[22.5px] inline-flex h-[37.5px] w-fit items-center gap-[7.5px] rounded-[13.375px] bg-brand px-[15px] text-[13.125px] font-medium text-white hover:bg-brand-hover"
          >
            <Icon className="size-[15px]" aria-hidden="true" />
            {LINK_LABELS[item.lienKet.kieu]}
          </Link>
        )}
      </div>
    </section>
  );
}

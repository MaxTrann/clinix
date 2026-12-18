import { ArrowLeft, ArrowRight } from 'lucide-react';
import type { Ref } from 'react';
import { Link } from 'react-router';
import type { VaiTro } from '../../auth';
import type { NotificationItem } from '../api/notification-types';
import { splitEmphasis } from './notification-emphasis';
import {
  GROUP_ICON_BACKGROUNDS,
  GROUP_ICON_COLORS,
  GROUP_ICONS,
} from './notification-icons';
import { CENTER_TEXT, GROUP_LABELS, linkLabelFor } from './notification-text';
import { formatAbsolute, formatDetailTime } from './notification-time';

// Panel chi tiết (notification F2, PLAN 5.10; WTB-08, WTB-11, WTB-14): nội dung ĐẦY ĐỦ dạng chữ (giữ xuống dòng), nhóm, thời gian, nút liên kết nếu vai trò mở được.
// Màn hẹp: là màn riêng có nút "Quay lại" (nơi gọi truyền `onBack`); màn rộng: cột bên phải, không có nút đó.
// Bố cục "cách A" (Đại chốt 17/12/2026), CỐ Ý LỆCH Figma 413:2: bỏ thanh chip nhóm ở trên; đầu panel là ô biểu tượng cạnh tiêu đề và dòng "Nhóm · giờ";
// đường ngăn mảnh; nội dung in đậm mã lịch hẹn, giờ, ngày, số tiền; nút nền đậm ở bên phải.

export function NotificationDetail({
  item,
  vaiTro,
  linkPath,
  linkState,
  markFailed,
  onBack,
  headingRef,
}: {
  item: NotificationItem;
  vaiTro: VaiTro;
  linkPath: string | null;
  // `state` của liên kết (nơi gọi quyết định): chi tiết lịch hẹn của Bệnh nhân dùng nó để "Quay lại" về Thông báo
  linkState?: unknown;
  markFailed: boolean;
  onBack?: () => void;
  headingRef?: Ref<HTMLHeadingElement>;
}) {
  const group = item.nhom ?? 'Khac';
  const Icon = GROUP_ICONS[group];
  return (
    <section
      aria-label={CENTER_TEXT.detailLabel}
      className="flex min-w-0 flex-col p-[18.75px]"
    >
      {onBack && (
        <div className="pb-[11.25px]">
          <button
            type="button"
            onClick={onBack}
            aria-label={CENTER_TEXT.back}
            className="flex size-[26.25px] items-center justify-center rounded-[9.375px] text-gray-500 hover:bg-gray-100"
          >
            <ArrowLeft className="size-[15px]" aria-hidden="true" />
          </button>
        </div>
      )}
      <div className="flex items-start gap-[15px] border-b border-gray-100 pb-[18.75px]">
        <span
          aria-hidden="true"
          className={`flex size-[42px] shrink-0 items-center justify-center rounded-[12px] ${GROUP_ICON_BACKGROUNDS[group]} ${GROUP_ICON_COLORS[group]}`}
        >
          <Icon className="size-[20px]" />
        </span>
        <div className="min-w-0">
          <h2
            ref={headingRef}
            tabIndex={-1}
            className="text-[16px] leading-[22px] font-bold break-words text-gray-900"
          >
            {item.tieuDe}
          </h2>
          <p className="pt-[3.75px] text-[12px] leading-[16px] text-gray-500">
            {GROUP_LABELS[group]} ·{' '}
            <time
              dateTime={item.thoiDiemTao}
              title={formatAbsolute(item.thoiDiemTao)}
            >
              {formatDetailTime(item.thoiDiemTao)}
            </time>
          </p>
        </div>
      </div>
      {/* Chữ thường: thẻ HTML trong nội dung hiện nguyên chữ (WTB-12) */}
      <p className="pt-[18.75px] text-[13.5px] leading-[24px] break-words whitespace-pre-line text-gray-700">
        {splitEmphasis(item.noiDung).map((part, index) =>
          part.strong ? (
            <strong
              key={index}
              className="font-semibold whitespace-nowrap text-gray-900"
            >
              {part.text}
            </strong>
          ) : (
            part.text
          ),
        )}
      </p>
      {markFailed && (
        <p role="status" className="pt-3 text-xs text-gray-600">
          {CENTER_TEXT.markOneFailed}
        </p>
      )}
      {linkPath !== null && item.lienKet !== null && (
        <div className="flex justify-end pt-[22.5px]">
          <Link
            to={linkPath}
            state={linkState}
            className="inline-flex h-[37.5px] items-center gap-[7.5px] rounded-[9.375px] bg-brand-strong px-[15px] text-[13.125px] font-semibold text-white hover:bg-cyan-800"
          >
            {linkLabelFor(item.lienKet.kieu, vaiTro, item.loai)}
            <ArrowRight className="size-[15px]" aria-hidden="true" />
          </Link>
        </div>
      )}
    </section>
  );
}

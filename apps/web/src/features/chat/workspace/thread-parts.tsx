import { ArrowLeft, X } from 'lucide-react';
import { useState, type RefObject } from 'react';
import type { ChatPartner, Relationship } from '../api/chat-types';
import { RELATIONSHIP_LABELS } from './chat-format';
import { PartnerAvatar } from './partner-avatar';
import type { OutgoingMessage } from './use-message-thread';

// Mảnh giao diện dùng chung của khung tin hội thoại đã có (`MessageThread`, chat F3) và khung trước tin đầu (`StartThread`, chat F4): đầu khung, banner,
// bong bóng tin đang gửi hay gửi lỗi. Tách ra để hai khung giống hệt nhau mà không chép mã.

export const BANNER_TEXT =
  'Chỉ tư vấn sơ bộ, không thay khám trực tiếp, không kê đơn.';

interface ThreadHeaderProps {
  /** `null` khi đầu khung chưa tải xong: tiêu đề tạm "Hội thoại". */
  partner: ChatPartner | null;
  quanHe: Relationship | null;
  headingRef: RefObject<HTMLHeadingElement | null>;
  /** Màn hẹp: nút "Quay lại" về danh sách; màn rộng: `null`. */
  onBack: (() => void) | null;
}

function subtitleOf(partner: ChatPartner): string | null {
  if (partner.soDienThoai) return partner.soDienThoai;
  if (partner.vaiTro === 'BenhNhan') return 'Bệnh nhân';
  if (partner.vaiTro === 'LeTan') return 'Hộp thư lễ tân';
  return null;
}

/** MỘT tiêu đề cho mọi trạng thái (đang tải, lỗi, sẵn sàng): tiêu điểm đặt lúc mở vẫn giữ khi dữ liệu về. */
export function ThreadHeader({
  partner,
  quanHe,
  headingRef,
  onBack,
}: ThreadHeaderProps) {
  return (
    // Bố cục theo Figma 438:2 (đầu khung): nút lùi (chỉ màn hẹp), ảnh đại diện, tên + chip quan hệ, dòng phụ
    <header className="flex min-w-0 items-center gap-[11.25px] border-b border-gray-200 px-[15px] py-[11.25px]">
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          aria-label="Quay lại"
          className="flex size-[30px] shrink-0 items-center justify-center rounded-[9.375px] text-gray-600 hover:bg-gray-100"
        >
          <ArrowLeft aria-hidden="true" className="size-[15px]" />
        </button>
      )}
      {partner && (
        <PartnerAvatar
          vaiTro={partner.vaiTro}
          name={partner.tenHienThi}
          size="sm"
        />
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex min-w-0 items-center gap-[7.5px]">
          <h2
            id="chat-thread-title"
            ref={headingRef}
            tabIndex={-1}
            className="min-w-0 truncate text-[13.125px] leading-[18.75px] font-semibold text-gray-900"
          >
            {partner ? partner.tenHienThi : 'Hội thoại'}
          </h2>
          {quanHe && (
            <span
              className={`shrink-0 rounded-full px-[5.625px] py-[1.875px] text-[11px] leading-[16.5px] font-medium ${
                quanHe === 'DaTungKham'
                  ? 'bg-green-100 text-green-800'
                  : 'bg-gray-100 text-gray-600'
              }`}
            >
              {RELATIONSHIP_LABELS[quanHe]}
            </span>
          )}
        </div>
        {/* Dòng phụ (Figma 439:2, 474:2, 502:2): SĐT bệnh nhân (chỉ Lễ tân thấy, Q23; API không trả email nên không hiện), "Bệnh nhân", "Hộp thư lễ tân".
            Figma ghi chuyên khoa của bác sĩ, API chưa trả nên chưa hiện */}
        {partner && subtitleOf(partner) && (
          <p className="truncate text-[11.25px] leading-[15px] text-gray-500">
            {subtitleOf(partner)}
          </p>
        )}
      </div>
    </header>
  );
}

// Banner cảnh báo (2.4.20 b3) có nút đóng (Trung yêu cầu 30/11/2026). Đóng CHỈ trong lần xem này: trạng thái ở bộ nhớ của khung, mà khung được gắn
// lại theo từng hội thoại (`key`), nên mở lại hội thoại hay tải lại trang thì banner hiện lại; người dùng luôn thấy cảnh báo khi vào hội thoại bác sĩ.
export function ThreadBanner() {
  const [dismissed, setDismissed] = useState(false);
  if (dismissed) return null;
  return (
    <div className="flex items-start gap-2 border-b border-warning-line bg-warning-soft py-1 pr-1 pl-3 text-sm text-warning">
      <p className="min-w-0 flex-1 py-1">{BANNER_TEXT}</p>
      <button
        type="button"
        aria-label="Ẩn cảnh báo"
        onClick={() => setDismissed(true)}
        className="inline-flex size-7 shrink-0 items-center justify-center rounded-lg hover:bg-warning-line/40"
      >
        <X aria-hidden="true" className="size-4" />
      </button>
    </div>
  );
}

/** Tin của mình chưa có trên máy chủ: "Đang gửi…" hay câu lỗi kèm "Gửi lại" (nội dung giữ nguyên, A1). */
export function OutgoingBubble({
  item,
  onResend,
}: {
  item: OutgoingMessage;
  onResend: (item: OutgoingMessage) => void;
}) {
  return (
    <li className="flex flex-col items-end pt-[7.5px]">
      <div className="max-w-[75%] rounded-[15px] rounded-tr-[5.375px] bg-brand px-[13.125px] py-[9.375px] text-[13.125px] leading-[21.328px] text-white opacity-70">
        {item.tep && (
          // chat F6: tệp đang gửi hay gửi lỗi chỉ hiện tên (tệp ở máy); sau khi gửi xong, khung hiện tệp theo dữ liệu MÁY CHỦ trả
          <p className="break-all text-xs text-cyan-50">
            Tệp đính kèm: {item.tep.name}
          </p>
        )}
        {item.noiDung && (
          <p className="whitespace-pre-wrap break-words">{item.noiDung}</p>
        )}
      </div>
      {item.status === 'sending' ? (
        <p className="mt-1 text-xs text-gray-500">Đang gửi…</p>
      ) : (
        <p role="alert" className="mt-1 text-right text-xs text-danger-strong">
          {item.error}{' '}
          <button
            type="button"
            onClick={() => onResend(item)}
            className="font-semibold underline"
          >
            Gửi lại
          </button>
        </p>
      )}
    </li>
  );
}

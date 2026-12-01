import { Building2, Plus, Stethoscope } from 'lucide-react';
import { useEffect, useId, useRef, useState, type RefObject } from 'react';
import { Link } from 'react-router';

// Nút "Tin nhắn mới" ở đầu cột Hội thoại của Bệnh nhân (Figma 419:2; Trung chốt 01/12/2026). Bấm mở menu nhỏ hai lựa chọn, giữ nguyên hành vi cũ của
// hai nút rời: "Nhắn lễ tân" mở bộ chọn chi nhánh (chat F4), "Nhắn bác sĩ" dẫn sang trang tra cứu bác sĩ (Q24). Đóng khi chọn, bấm ra ngoài hay nhấn Esc
// (Esc trả tiêu điểm về nút). Dạng nút bung (disclosure) thay vì `role="menu"`: chỉ hai mục, Tab đi qua được, không cần phím mũi tên.

export function NewMessageMenu({
  triggerRef,
  doctorSearchPath,
  onMessageReception,
}: {
  /** Nút mở menu; bộ chọn chi nhánh trả tiêu điểm về đây khi đóng. */
  triggerRef: RefObject<HTMLButtonElement | null>;
  /** `null` ⇒ không có mục "Nhắn bác sĩ". */
  doctorSearchPath: string | null;
  onMessageReception: () => void;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      // Chặn để Esc không lan tới khung (màn hẹp: Esc về danh sách)
      event.stopPropagation();
      setOpen(false);
      triggerRef.current?.focus();
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey, true);
    };
  }, [open, triggerRef]);

  const itemClass =
    'flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[13.125px] text-gray-700 hover:bg-gray-50';

  return (
    <div ref={box} className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((value) => !value)}
        className="inline-flex h-[30px] items-center gap-[5.625px] rounded-[9.375px] bg-brand px-[11.25px] text-[11.25px] leading-[15px] font-semibold text-white hover:bg-brand-hover"
      >
        <Plus aria-hidden="true" className="size-[13.125px]" />
        Tin nhắn mới
      </button>
      {open && (
        <div
          id={menuId}
          className="absolute top-full right-0 z-20 mt-1 w-48 rounded-xl border border-gray-200 bg-white p-1 shadow-lg"
        >
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onMessageReception();
            }}
            className={itemClass}
          >
            <Building2 aria-hidden="true" className="size-4 text-violet-600" />
            Nhắn lễ tân
          </button>
          {doctorSearchPath && (
            <Link
              to={doctorSearchPath}
              onClick={() => setOpen(false)}
              className={itemClass}
            >
              <Stethoscope aria-hidden="true" className="size-4 text-brand" />
              Nhắn bác sĩ
            </Link>
          )}
        </div>
      )}
    </div>
  );
}

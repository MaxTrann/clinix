import { X } from 'lucide-react';
import { useRef, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { useInertBackground } from '../../../shared/hooks/use-inert-background';
import { useModalDialog } from '../../../shared/hooks/use-modal-dialog';
import { ObjectUrlImage } from './object-url-image';

// Xem ảnh đính kèm phóng to (Trung yêu cầu 30/11/2026, `[đề xuất]`): lớp phủ tối toàn màn hình, ảnh vừa khung nhìn, giữ tỉ lệ.
// Modal thật như khung chat màn hẹp: `createPortal` vào `body`, nền `inert`, khoá cuộn, Esc đóng, trả tiêu điểm về ảnh đã bấm.
// Đóng bằng nút X, phím Esc, hoặc bấm vào vùng tối ngoài ảnh. Gọi `useInertBackground` TRƯỚC `useModalDialog` (chú thích của hai hook).

interface ImageViewerProps {
  blob: Blob;
  alt: string;
  returnFocusRef: RefObject<HTMLElement | null>;
  onClose: () => void;
}

export function ImageViewer({
  blob,
  alt,
  returnFocusRef,
  onClose,
}: ImageViewerProps) {
  const overlayRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  useInertBackground(overlayRef);
  useModalDialog({
    open: true,
    dialogRef: overlayRef,
    initialFocusRef: closeRef,
    returnFocusRef,
    onClose,
  });
  return createPortal(
    <div
      ref={overlayRef}
      role="dialog"
      aria-modal="true"
      aria-label={`Ảnh ${alt}`}
      // Chỉ bấm đúng vùng tối mới đóng; bấm vào ảnh thì không
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4 sm:p-10"
    >
      <button
        ref={closeRef}
        type="button"
        aria-label="Đóng ảnh"
        onClick={onClose}
        className="absolute top-3 right-3 inline-flex size-11 items-center justify-center rounded-full bg-black/50 text-white hover:bg-black/70"
      >
        <X aria-hidden="true" className="size-6" />
      </button>
      <ObjectUrlImage
        blob={blob}
        alt={alt}
        className="max-h-full max-w-full rounded-lg object-contain"
      />
    </div>,
    document.body,
  );
}

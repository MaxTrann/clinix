import { Building2, Stethoscope } from 'lucide-react';
import type { ChatRole } from '../api/chat-types';
import { initialsOf } from './chat-format';

// Ảnh đại diện theo vai đối tác (màu và biểu tượng theo Figma): bác sĩ ống nghe nền cyan, chi nhánh (lễ tân) toà nhà nền tím (419:2); bệnh nhân ở hộp
// thư Bác sĩ, Lễ tân là chữ viết tắt của tên (474:2, 502:2). Dùng ở dòng danh sách và đầu khung tin để hai chỗ giống nhau.
const AVATARS: Record<
  'BacSi' | 'LeTan',
  { Icon: typeof Stethoscope; box: string }
> = {
  BacSi: { Icon: Stethoscope, box: 'bg-cyan-100 text-brand' },
  LeTan: { Icon: Building2, box: 'bg-violet-100 text-violet-600' },
};

/** `md` ở dòng danh sách (37,5 px), `sm` ở đầu khung tin (33,75 px, Figma 438:259). */
export function PartnerAvatar({
  vaiTro,
  name,
  size = 'md',
}: {
  vaiTro: ChatRole;
  /** Tên hiển thị của đối tác: bệnh nhân dùng để lấy chữ viết tắt. */
  name: string;
  size?: 'sm' | 'md';
}) {
  const circle = `flex shrink-0 items-center justify-center rounded-full ${
    size === 'md' ? 'size-[37.5px]' : 'size-[33.75px]'
  }`;
  if (vaiTro === 'BenhNhan')
    return (
      <span
        aria-hidden="true"
        className={`${circle} bg-cyan-100 text-[13.125px] font-semibold text-brand-strong`}
      >
        {initialsOf(name)}
      </span>
    );
  const { Icon, box } = AVATARS[vaiTro];
  return (
    <span aria-hidden="true" className={`${circle} ${box}`}>
      <Icon className={size === 'md' ? 'size-[18.75px]' : 'size-[15px]'} />
    </span>
  );
}

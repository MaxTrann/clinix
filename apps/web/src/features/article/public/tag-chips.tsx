import { useState } from 'react';
import type { PublicArticleTag } from '../api/article-types';
import { CHIP_OFF, CHIP_ON, TEXT_LINK_CLASS } from './article-public-styles';
import { PUBLIC_TEXT, tagLabel } from './article-public-text';

// Số thẻ phổ biến hiện khi thu gọn; thứ tự "phổ biến" là thứ tự API trả, web không sắp xếp lại
const COLLAPSED_TAG_COUNT = 6;

// Chip thẻ phổ biến của trang danh sách (PLAN article 5.12): chọn MỘT thẻ, bấm lại thẻ đang chọn để bỏ (`aria-pressed`). `active` là tên thẻ đang lọc ở URL, '' khi không lọc.
// Mặc định chỉ hiện 6 thẻ đầu kèm nút "Xem thêm" / "Thu gọn". Thẻ đang lọc LUÔN hiện, dù nằm ngoài 6 thẻ đầu hay không nằm trong 20 thẻ phổ biến (bấm từ trang chi tiết,
// hoặc thẻ phổ biến chưa tải được), để bỏ lọc được.
// Không có thẻ nào để hiện (chưa tải, lỗi, rỗng) ⇒ không vẽ gì: thẻ chỉ là phần phụ, không chặn danh sách.
export function TagChips({
  tags,
  active,
  onSelect,
}: {
  tags: PublicArticleTag[];
  active: string;
  // '' ⇒ bỏ lọc thẻ
  onSelect: (tag: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const names = tags.map((tag) => tag.ten);
  const all =
    active !== '' && !names.includes(active) ? [active, ...names] : names;
  if (all.length === 0) return null;
  const top = names.slice(0, COLLAPSED_TAG_COUNT);
  const collapsed = all.filter((name) => name === active || top.includes(name));
  // Chỉ vẽ nút khi dạng thu gọn thật sự giấu bớt thẻ (cùng một phép so cho cả hai chữ của nút)
  const canToggle = collapsed.length < all.length;
  const shown = expanded ? all : collapsed;
  return (
    <div
      role="group"
      aria-label={PUBLIC_TEXT.tagGroupLabel}
      className="flex flex-wrap gap-2"
    >
      {shown.map((name) => (
        <button
          key={name}
          type="button"
          aria-pressed={name === active}
          className={name === active ? CHIP_ON : CHIP_OFF}
          onClick={() => onSelect(name === active ? '' : name)}
        >
          <span className="truncate">{tagLabel(name)}</span>
        </button>
      ))}
      {canToggle && (
        <button
          type="button"
          aria-expanded={expanded}
          className={`${TEXT_LINK_CLASS} px-2`}
          onClick={() => setExpanded((value) => !value)}
        >
          {expanded ? PUBLIC_TEXT.showLessTags : PUBLIC_TEXT.showMoreTags}
        </button>
      )}
    </div>
  );
}

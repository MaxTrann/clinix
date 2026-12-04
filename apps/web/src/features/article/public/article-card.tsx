import { Link } from 'react-router';
import type { PublicArticleItem } from '../api/article-types';
import { ArticleImage } from '../common/article-image';
import {
  ARTICLE_DATE_NONE,
  formatArticleDate,
} from '../common/format-article-date';
import { articleDetailPath } from './article-public-paths';
import { tagLabel } from './article-public-text';

// Số thẻ tối đa ở thẻ bài (PLAN article 5.12)
export const CARD_MAX_TAGS = 3;

// Thẻ bài ở danh sách và ở khối trang chủ (PLAN article 5.12, ABG-02, ABI-09): ảnh đại diện (hay khung biểu tượng dự phòng khi chưa có ảnh, ảnh lỗi tải hay URL không `https://`),
// tiêu đề, mô tả ngắn, ngày `dd/MM/yyyy`, tối đa 3 thẻ. Ảnh vẽ bằng `ArticleImage` (`lazy`, `alt=""`, khung 16:9). Cả thẻ là MỘT liên kết (liên kết "kéo giãn" phủ cả thẻ, vùng bấm
// lớn hơn 44 px); thẻ (hashtag) ở đây chỉ là chữ, không phải liên kết, để không lồng liên kết trong liên kết. Bài thiếu ngày (dữ liệu lệch) không vẽ dòng ngày.
// Ngày và hashtag thẳng hàng giữa các thẻ cùng hàng: khối dưới neo đáy thẻ, hàng hashtag luôn chiếm đúng MỘT dòng (kể cả khi bài không có thẻ), thẻ dài bị cắt bằng "…".
export function ArticleCard({
  item,
  titleAs: Title = 'h2',
}: {
  item: PublicArticleItem;
  // Cấp tiêu đề của thẻ: h2 dưới `h1` của trang danh sách, h3 dưới `h2` của khối trang chủ
  titleAs?: 'h2' | 'h3';
}) {
  const date = formatArticleDate(item.thoiDiemXuatBan);
  const tags = item.hashtag.slice(0, CARD_MAX_TAGS);
  return (
    <li className="relative flex flex-col overflow-hidden rounded-[15px] border border-gray-200 bg-white">
      <ArticleImage src={item.anhDaiDien} />
      <div className="flex flex-1 flex-col gap-2 p-5">
        <Title className="text-lg leading-snug font-semibold text-gray-900">
          <Link
            to={articleDetailPath(item.baiVietId, item.tieuDe)}
            className="line-clamp-2 after:absolute after:inset-0 hover:underline"
          >
            {item.tieuDe}
          </Link>
        </Title>
        {item.moTaNgan !== null && item.moTaNgan !== '' && (
          <p className="line-clamp-2 text-sm text-gray-600">{item.moTaNgan}</p>
        )}
        <div className="mt-auto flex flex-col gap-2 pt-1">
          {date !== ARTICLE_DATE_NONE && (
            <time
              dateTime={item.thoiDiemXuatBan ?? undefined}
              className="text-sm text-gray-500"
            >
              {date}
            </time>
          )}
          {/* `h-5` bằng chiều cao một chip. Cột `minmax(0, max-content)`: thẻ ngắn giữ nguyên chữ, thiếu chỗ thì thẻ dài mới bị cắt */}
          <div className="h-5">
            {tags.length > 0 && (
              <ul className="grid grid-flow-col auto-cols-[minmax(0,max-content)] gap-1.5">
                {tags.map((tag) => (
                  <li
                    key={tag}
                    className="truncate rounded-full bg-brand-soft px-2.5 py-0.5 text-xs text-brand-strong"
                  >
                    {tagLabel(tag)}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </li>
  );
}

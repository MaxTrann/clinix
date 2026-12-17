import { Search } from 'lucide-react';
import {
  useState,
  type FormEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import { ErrorState } from '../../../shared/ui/error-state';
import { LoadingState } from '../../../shared/ui/loading-state';
import { MainLoadError } from '../../../shared/ui/page-load-error';
import type {
  ChatRole,
  ConversationFilter,
  ConversationListItem,
} from '../api/chat-types';
import {
  FORBIDDEN_MESSAGE,
  KEYWORD_INVALID_MESSAGE,
  isForbidden,
  isKeywordInvalid,
  RELATIONSHIP_LABELS,
  listTimeLabel,
  replyLabel,
  rowLabel,
  unreadText,
} from './chat-format';
import { PartnerAvatar } from './partner-avatar';
import type { ListState } from './use-conversation-list';

// Cột danh sách hội thoại (chat F3; PLAN chat 5.13; WCH-07, WCH-15). Chỉ hiển thị: dữ liệu và việc tải do `useConversationList` ở khung giữ.
// Danh sách là `ul` các NÚT có tên truy cập gồm số chưa đọc; dòng đang mở có `aria-current`. Ô tìm gửi lên máy chủ khi nhấn Enter (hay nút "Tìm" ẩn cho trình
// đọc màn hình). Bố cục theo Figma "Bệnh nhân - Tin nhắn" (node 419:2, chỉnh 01/12/2026): đầu cột "Hội thoại" + nút hành động, ô tìm có kính lúp, hàng lọc
// chia đều, dòng có ảnh đại diện theo vai đối tác. Bệnh nhân tìm theo tên bác sĩ hay chi nhánh (máy chủ mở `q` cho Bệnh nhân cùng ngày).

const FILTERS_BY_ROLE: Record<
  ChatRole,
  { value: ConversationFilter; label: string }[]
> = {
  BenhNhan: [
    { value: 'tat-ca', label: 'Tất cả' },
    { value: 'chua-doc', label: 'Chưa đọc' },
    { value: 'bac-si', label: 'Bác sĩ' },
    { value: 'le-tan', label: 'Lễ tân' },
  ],
  BacSi: [
    { value: 'tat-ca', label: 'Tất cả' },
    { value: 'chua-doc', label: 'Chưa đọc' },
  ],
  LeTan: [
    { value: 'tat-ca', label: 'Tất cả' },
    { value: 'chua-doc', label: 'Chưa đọc' },
  ],
};

// Tiêu đề cột và ô tìm theo vai. Tiêu đề cột, chữ gợi ý (placeholder) đúng Figma (419:2, 474:2, 502:2); nhãn truy cập nói rõ tìm theo trường nào
const COLUMN_TEXT: Record<
  ChatRole,
  { title: string; label: string; placeholder: string }
> = {
  BenhNhan: {
    title: 'Hội thoại',
    label: 'Tìm theo tên bác sĩ hoặc chi nhánh',
    placeholder: 'Tìm hội thoại…',
  },
  BacSi: {
    title: 'Hội thoại',
    label: 'Tìm theo họ tên bệnh nhân',
    placeholder: 'Tìm bệnh nhân…',
  },
  LeTan: {
    title: 'Hội thoại từ bệnh nhân',
    label: 'Tìm theo họ tên, số điện thoại hoặc email',
    placeholder: 'Tìm theo tên, SĐT, email…',
  },
};

interface ConversationListProps {
  role: ChatRole;
  filter: ConversationFilter;
  keyword: string;
  state: ListState;
  loadingMore: boolean;
  moreError: unknown;
  selectedId: string | null;
  /** Dòng vừa rời (màn hẹp, bấm Quay lại) nhận lại tiêu điểm. */
  returnFocusId: string | null;
  returnFocusRef: RefObject<HTMLButtonElement | null>;
  onFilterChange: (filter: ConversationFilter) => void;
  onSearch: (keyword: string) => void;
  onSelect: (id: string) => void;
  onLoadMore: () => void;
  onRetry: () => void;
  /** Chưa mở hội thoại nào: danh sách là dữ liệu chính của trang, lỗi hệ thống hay kết nối ra màn lỗi lớn. */
  main?: boolean;
  /** Nút hành động ở đầu cột (Bệnh nhân: "Tin nhắn mới"); vai khác không có. */
  headerAction?: ReactNode;
}

export function ConversationList({
  role,
  filter,
  keyword,
  state,
  loadingMore,
  moreError,
  selectedId,
  returnFocusId,
  returnFocusRef,
  onFilterChange,
  onSearch,
  onSelect,
  onLoadMore,
  onRetry,
  main,
  headerAction = null,
}: ConversationListProps) {
  const [draft, setDraft] = useState(keyword);
  const searchHint = COLUMN_TEXT[role];

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    onSearch(draft.trim());
  };

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-col">
      <div className="flex items-center justify-between gap-2 px-[15px] pt-[15px] pb-[7.5px]">
        {/* Chữ thường, không phải heading: khung tin đã có h2 (tiêu đề tạm cũng là "Hội thoại"); danh sách có tên truy cập riêng */}
        <p className="text-[15px] leading-[22.5px] font-semibold text-gray-900">
          {searchHint.title}
        </p>
        {headerAction}
      </div>
      <form
        role="search"
        onSubmit={submitSearch}
        className="px-[11.25px] pb-[7.5px]"
      >
        <label htmlFor="chat-search" className="sr-only">
          {searchHint.label}
        </label>
        <div className="relative">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-[11.25px] size-[15px] -translate-y-1/2 text-gray-400"
          />
          <input
            id="chat-search"
            type="search"
            value={draft}
            maxLength={100}
            placeholder={searchHint.placeholder}
            onChange={(event) => {
              setDraft(event.target.value);
              // Xoá hết ô tìm (kể cả nút x của ô search) thì về danh sách đầy đủ, không cần nhấn Enter
              if (event.target.value === '' && keyword !== '') onSearch('');
            }}
            className="h-[35.75px] w-full min-w-0 rounded-[13.375px] border border-gray-200 pr-[11.25px] pl-[33.75px] text-[13.125px] text-gray-900 placeholder:text-slate-900/50"
          />
        </div>
        {/* Figma không có nút Tìm: Enter gửi form; nút ẩn giữ đường bấm cho trình đọc màn hình */}
        <button type="submit" className="sr-only">
          Tìm
        </button>
      </form>
      <div
        role="group"
        aria-label="Lọc hội thoại"
        className="flex gap-[5.625px] px-[11.25px] pb-[7.5px]"
      >
        {FILTERS_BY_ROLE[role].map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={filter === option.value}
            onClick={() => onFilterChange(option.value)}
            className={`min-w-0 flex-1 truncate rounded-[9.375px] px-1 py-[5.625px] text-[11.25px] leading-[15px] font-medium ${
              filter === option.value
                ? 'bg-brand text-white'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>
      <div aria-hidden="true" className="h-px shrink-0 bg-gray-100" />
      <div className="min-h-0 flex-1 overflow-y-auto">
        <ListBody
          state={state}
          keyword={keyword}
          filter={filter}
          selectedId={selectedId}
          returnFocusId={returnFocusId}
          returnFocusRef={returnFocusRef}
          onSelect={onSelect}
          onRetry={onRetry}
          main={main}
        />
        {state.status === 'ready' && state.data.next !== null && (
          <div className="p-3">
            <button
              type="button"
              disabled={loadingMore}
              onClick={onLoadMore}
              className="min-h-10 w-full rounded-xl border border-gray-200 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-60"
            >
              {loadingMore ? 'Đang tải…' : 'Xem thêm'}
            </button>
          </div>
        )}
        {moreError !== null && (
          <div className="px-3 pb-3">
            <ErrorState error={moreError} onRetry={onLoadMore} />
          </div>
        )}
      </div>
    </div>
  );
}

// Câu khi danh sách rỗng: theo tab đang lọc, để tab "Chưa đọc" rỗng không bị hiểu là chưa từng nhắn tin
function emptyText(keyword: string, filter: ConversationFilter): string {
  if (keyword) return 'Không có hội thoại nào khớp từ khoá.';
  if (filter === 'tat-ca') return 'Chưa có hội thoại nào.';
  return filter === 'chua-doc'
    ? 'Không có hội thoại chưa đọc.'
    : 'Không có hội thoại nào trong mục này.';
}

function ListBody({
  state,
  keyword,
  filter,
  selectedId,
  returnFocusId,
  returnFocusRef,
  onSelect,
  onRetry,
  main,
}: Pick<
  ConversationListProps,
  | 'state'
  | 'keyword'
  | 'filter'
  | 'selectedId'
  | 'returnFocusId'
  | 'returnFocusRef'
  | 'onSelect'
  | 'onRetry'
  | 'main'
>) {
  if (state.status === 'loading')
    return (
      <div className="p-3">
        <LoadingState message="Đang tải danh sách hội thoại…" />
      </div>
    );
  if (state.status === 'error') {
    // Từ khoá sai luật nằm ở `loi[].ma` của 400 `DU_LIEU_KHONG_HOP_LE` (không phải `maLoi` ngoài): câu đỏ, không "Thử lại" (thử lại cùng từ khoá vẫn sai)
    if (isKeywordInvalid(state.error))
      return (
        <p role="alert" className="p-3 text-sm text-danger-strong">
          {KEYWORD_INVALID_MESSAGE}
        </p>
      );
    // chat F5: Lễ tân không còn phạm vi chi nhánh (hay sai vai trò) ⇒ câu không có quyền, không "Thử lại"
    if (isForbidden(state.error))
      return (
        <p role="alert" className="p-3 text-sm text-danger-strong">
          {FORBIDDEN_MESSAGE}
        </p>
      );
    const Fallback = main ? MainLoadError : ErrorState;
    return (
      <div className="p-3">
        <Fallback error={state.error} onRetry={onRetry} />
      </div>
    );
  }
  const { items, loadedAt } = state.data;
  if (items.length === 0)
    return (
      // Chữ giữa cột, không viền (khung viền của `EmptyState` lạc giữa danh sách; cùng góp ý "khung quanh trạng thái rỗng" ở trang Thông báo)
      <p className="px-[15px] py-8 text-center text-[13.125px] leading-[18.75px] text-gray-500">
        {emptyText(keyword, filter)}
      </p>
    );
  return (
    <ul aria-label="Danh sách hội thoại" className="flex flex-col">
      {items.map((item) => (
        <li key={item.id} className="border-b border-gray-100">
          <ConversationRow
            item={item}
            now={loadedAt}
            selected={item.id === selectedId}
            buttonRef={item.id === returnFocusId ? returnFocusRef : undefined}
            onSelect={onSelect}
          />
        </li>
      ))}
    </ul>
  );
}

/** Trích tin cuối: tin của chính đối tác hiện thẳng (như Figma); tin của mình ("Bạn") hay của người khác trong hộp thư chung giữ tên người gửi. */
function lastMessagePreview(item: ConversationListItem): string {
  const { nguoiGuiHienThi, trichDan } = item.tinCuoi;
  return nguoiGuiHienThi === item.doiTac.tenHienThi
    ? trichDan
    : `${nguoiGuiHienThi}: ${trichDan}`;
}

function ConversationRow({
  item,
  now,
  selected,
  buttonRef,
  onSelect,
}: {
  item: ConversationListItem;
  now: number;
  selected: boolean;
  buttonRef: RefObject<HTMLButtonElement | null> | undefined;
  onSelect: (id: string) => void;
}) {
  const badge = unreadText(item.soTinChuaDoc);
  const reply = replyLabel(item);
  // Nhãn phụ: Lễ tân thấy nhãn trả lời; hội thoại bác sĩ có thêm quan hệ khám (Q16). Bệnh nhân phân biệt Bác sĩ, Lễ tân bằng ảnh đại diện (Figma)
  // nên không còn nhãn loại.
  const tags = [
    reply,
    item.quanHe ? RELATIONSHIP_LABELS[item.quanHe] : null,
  ].filter((tag): tag is string => tag !== null);
  return (
    <button
      ref={buttonRef}
      type="button"
      aria-label={rowLabel(item)}
      aria-current={selected ? 'true' : undefined}
      onClick={() => onSelect(item.id)}
      className={`flex w-full min-w-0 items-start gap-[11.25px] border-l-3 px-[15px] py-[13.125px] text-left ${
        selected
          ? 'border-brand bg-brand-soft'
          : 'border-transparent hover:bg-gray-50'
      }`}
    >
      <PartnerAvatar
        vaiTro={item.doiTac.vaiTro}
        name={item.doiTac.tenHienThi}
      />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="flex w-full min-w-0 items-center gap-2">
          <span className="min-w-0 flex-1 truncate text-[13.125px] leading-[18.75px] font-semibold text-gray-900">
            {item.doiTac.tenHienThi}
            {item.doiTac.soDienThoai && (
              <span className="font-normal text-gray-500">
                {' '}
                · {item.doiTac.soDienThoai}
              </span>
            )}
          </span>
          <span className="shrink-0 text-[11px] leading-[16.5px] font-medium text-gray-400">
            {listTimeLabel(item.tinCuoi.thoiDiemGui, now)}
          </span>
        </span>
        <span className="flex w-full min-w-0 items-center gap-2 pt-[1.875px]">
          <span
            className={`min-w-0 flex-1 truncate text-[13px] leading-[19.5px] ${
              badge
                ? 'font-semibold text-gray-700'
                : 'font-medium text-gray-500'
            }`}
          >
            {lastMessagePreview(item)}
          </span>
          {badge && (
            <span
              aria-hidden="true"
              className="flex h-[18.75px] min-w-5 shrink-0 items-center justify-center rounded-full bg-red-500 px-[5.625px] text-[11px] leading-[16.5px] font-bold text-white"
            >
              {badge}
            </span>
          )}
        </span>
        {tags.length > 0 && (
          <span className="flex flex-wrap gap-1 pt-1">
            {tags.map((tag) => (
              <span
                key={tag}
                className="rounded-full bg-gray-100 px-2 text-[11px] leading-[16.5px] text-gray-600"
              >
                {tag}
              </span>
            ))}
          </span>
        )}
      </span>
    </button>
  );
}

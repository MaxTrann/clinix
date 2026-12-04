import { ChevronDown, Filter, Search } from 'lucide-react';
import { useId, useState } from 'react';
import { useMediaQuery } from '../../../shared/hooks/use-media-query';
import { PriceInput } from '../../../shared/masked-input/price-input';
import type {
  BranchSummary,
  DoctorSort,
  SpecialtySummary,
} from '../api/search-types';
import {
  DEFAULT_SORT,
  hasFilterErrors,
  KEYWORD_MAX_LENGTH,
  RATING_OPTIONS,
  SORT_OPTIONS,
  type DoctorFilterErrors,
  type DoctorFilterValues,
} from './doctor-filter-rules';

// Ô giá hiển thị ngăn nghìn "500.000", giá trị trong state và lên API là chuỗi chữ số thuần (search UI PR-A, G4). Tối đa 12 chữ số khớp API
// (`PRICE_PATTERN = ^\d{1,12}$` của `doctor-filter.parser.ts`); bộ định dạng dùng chung với admin ở `shared/masked-input` (mặc định 10).
const PRICE_MAX_DIGITS = 12;

// Từ bề ngang này mọi ô lọc luôn hiện; hẹp hơn chúng nằm sau nút "Bộ lọc" để mở trang là thấy bác sĩ (CK-02, Đại 03/12/2026; cùng kiểu HD-02
// của "Lịch hẹn của tôi"). `useMediaQuery` đọc `matchMedia` ngay ở lần vẽ đầu nên màn rộng không bị ẩn rồi hiện lại.
const OPEN_PANEL_QUERY = '(min-width: 640px)';
const FILTER_TOGGLE_LABEL = 'Bộ lọc';

export const ALL_BRANCHES_LABEL = 'Tất cả chi nhánh';
export const ALL_SPECIALTIES_LABEL = 'Tất cả chuyên khoa';

interface DoctorFiltersProps {
  values: DoctorFilterValues;
  errors: DoctorFilterErrors;
  branches: BranchSummary[];
  // Có truyền ⇒ hiện ô chọn chuyên khoa (trang Đội ngũ bác sĩ); không truyền ⇒ ẩn
  specialties?: SpecialtySummary[];
  // F5 chỉ tìm tên bác sĩ, F6 tìm cả tên chuyên khoa
  keywordPlaceholder?: string;
  onChange: (patch: Partial<DoctorFilterValues>) => void;
}

// Ô lọc theo Figma 260:67 (search F14, UIS-10): nhãn 11,25 px đậm vừa, ô cao 45 px, bo 13,375 px, chữ 13,125 px.
// `block`: nhãn là phần tử hàng (inline) thì dòng của hộp 22,5 px chứ không phải 15 px, đẩy ô xuống thêm 7,5 px (đo 1440 px)
const LABEL = 'block text-xs font-medium text-gray-500';
const FIELD =
  'h-12 w-full rounded-[13.375px] border border-gray-200 bg-white text-sm text-gray-800';

// Bộ lọc danh sách bác sĩ. Hàng 1 đúng Figma 260:67: "Tìm bác sĩ" (2 phần) + "Chuyên khoa" + "Chi nhánh" (mỗi ô 1 phần), khe 11,25 px;
// ở chi tiết chuyên khoa và Đặt lịch bước 3 không có ô chuyên khoa nên chỉ còn hai ô. Hàng 2 là bốn ô của Q12 (sắp xếp, giá từ,
// giá đến, đánh giá): CHƯA có frame Figma nên theo cùng kiểu ô, ghi là lệch có chủ ý.
export function DoctorFilters({
  values,
  errors,
  branches,
  specialties,
  keywordPlaceholder = 'Tìm theo tên bác sĩ',
  onChange,
}: DoctorFiltersProps) {
  const wide = useMediaQuery(OPEN_PANEL_QUERY);
  const [open, setOpen] = useState(false);
  const baseId = useId();
  // Đang lỗi giá thì bảng phải mở: `useDoctorSearch` ngừng áp MỌI bộ lọc, đóng bảng là giấu mất lý do. Đặt `open` (không chỉ ép hiện)
  // để sửa lỗi xong bảng không tự đóng dưới tay người đang gõ.
  if (!wide && !open && hasFilterErrors(errors)) setOpen(true);
  const showPanel = wide || open;
  const blockIds = {
    specialty: `${baseId}-specialty`,
    branch: `${baseId}-branch`,
    more: `${baseId}-more`,
  };
  const controls = [
    ...(specialties ? [blockIds.specialty] : []),
    blockIds.branch,
    blockIds.more,
  ].join(' ');
  // Số ô bị thu gọn đang khác mặc định (ô tìm luôn hiện nên không đếm)
  const panelFilterCount = [
    specialties ? values.chuyenKhoaId : '',
    values.chiNhanhId,
    values.sapXep === DEFAULT_SORT ? '' : values.sapXep,
    values.giaTu,
    values.giaDen,
    values.diemTu,
  ].filter((value) => value !== '').length;

  return (
    <form
      role="search"
      aria-label="Bộ lọc bác sĩ"
      onSubmit={(event) => event.preventDefault()}
      className="rounded-[15px] border border-gray-200 bg-white p-5"
    >
      <div
        className={`grid grid-cols-1 gap-3 ${
          specialties ? 'md:grid-cols-[2fr_1fr_1fr]' : 'md:grid-cols-[2fr_1fr]'
        }`}
      >
        <div>
          <label htmlFor="doctor-name" className={LABEL}>
            Tìm bác sĩ
          </label>
          {/* Khung hàng này luôn có (kể cả màn rộng) để đổi bề rộng không dựng lại ô đang gõ */}
          <div className="mt-1 flex gap-2">
            <div className="relative min-w-0 flex-1">
              <Search
                className="pointer-events-none absolute left-3.5 top-4 size-4 text-gray-400"
                aria-hidden="true"
              />
              <input
                id="doctor-name"
                type="search"
                maxLength={KEYWORD_MAX_LENGTH}
                value={values.q}
                onChange={(event) => onChange({ q: event.target.value })}
                placeholder={keywordPlaceholder}
                className={`${FIELD} pl-[37.5px] pr-[15px]`}
              />
            </div>
            {!wide && (
              <button
                type="button"
                aria-expanded={open}
                aria-controls={controls}
                onClick={() => setOpen((value) => !value)}
                className="inline-flex h-12 shrink-0 items-center gap-2 rounded-[13.375px] border border-gray-300 bg-white px-3 text-sm font-medium text-gray-800 hover:bg-gray-50"
              >
                <Filter aria-hidden="true" className="size-4" />
                {FILTER_TOGGLE_LABEL}
                {panelFilterCount > 0 && (
                  <>
                    {' '}
                    <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-strong px-1.5 text-xs text-white">
                      {panelFilterCount}
                    </span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
        {/* Đóng bằng `hidden` chứ không gỡ khỏi cây: giá trị đã chọn còn nguyên và `aria-controls` luôn trỏ tới phần tử có thật */}
        {specialties && (
          <div id={blockIds.specialty} hidden={!showPanel}>
            <label htmlFor="doctor-specialty" className={LABEL}>
              Chuyên khoa
            </label>
            <div className="relative mt-1">
              <select
                id="doctor-specialty"
                value={values.chuyenKhoaId}
                onChange={(event) =>
                  onChange({ chuyenKhoaId: event.target.value })
                }
                className={`${FIELD} appearance-none pl-3 pr-9`}
              >
                <option value="">{ALL_SPECIALTIES_LABEL}</option>
                {specialties.map((specialty) => (
                  <option
                    key={specialty.chuyenKhoaId}
                    value={specialty.chuyenKhoaId}
                  >
                    {specialty.ten}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-3.5 top-4 size-4 text-gray-400"
                aria-hidden="true"
              />
            </div>
          </div>
        )}
        <div id={blockIds.branch} hidden={!showPanel}>
          <label htmlFor="doctor-branch" className={LABEL}>
            Chi nhánh
          </label>
          <div className="relative mt-1">
            <select
              id="doctor-branch"
              value={values.chiNhanhId}
              onChange={(event) => onChange({ chiNhanhId: event.target.value })}
              className={`${FIELD} appearance-none pl-3 pr-9`}
            >
              <option value="">{ALL_BRANCHES_LABEL}</option>
              {branches.map((branch) => (
                <option key={branch.chiNhanhId} value={branch.chiNhanhId}>
                  {branch.ten}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-3.5 top-4 size-4 text-gray-400"
              aria-hidden="true"
            />
          </div>
        </div>
      </div>

      <div
        id={blockIds.more}
        hidden={!showPanel}
        className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
      >
        <div>
          <label htmlFor="doctor-sort" className={LABEL}>
            Sắp xếp
          </label>
          <div className="relative mt-1">
            <select
              id="doctor-sort"
              value={values.sapXep}
              onChange={(event) =>
                onChange({ sapXep: event.target.value as DoctorSort })
              }
              className={`${FIELD} appearance-none pl-3 pr-9`}
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-3.5 top-4 size-4 text-gray-400"
              aria-hidden="true"
            />
          </div>
        </div>
        <div>
          <label htmlFor="doctor-price-from" className={LABEL}>
            Giá từ (đ)
          </label>
          <PriceInput
            id="doctor-price-from"
            digits={values.giaTu}
            onDigitsChange={(digits) => onChange({ giaTu: digits })}
            maxDigits={PRICE_MAX_DIGITS}
            showSuffix={false}
            placeholder=""
            invalid={Boolean(errors.giaTu)}
            describedBy={errors.giaTu ? 'doctor-price-from-error' : undefined}
            className={`${FIELD} mt-1 px-3`}
          />
          {errors.giaTu && (
            <p
              id="doctor-price-from-error"
              role="alert"
              className="mt-1 text-xs text-danger-strong"
            >
              {errors.giaTu}
            </p>
          )}
        </div>
        <div>
          <label htmlFor="doctor-price-to" className={LABEL}>
            Giá đến (đ)
          </label>
          <PriceInput
            id="doctor-price-to"
            digits={values.giaDen}
            onDigitsChange={(digits) => onChange({ giaDen: digits })}
            maxDigits={PRICE_MAX_DIGITS}
            showSuffix={false}
            placeholder=""
            invalid={Boolean(errors.giaDen)}
            describedBy={errors.giaDen ? 'doctor-price-to-error' : undefined}
            className={`${FIELD} mt-1 px-3`}
          />
          {errors.giaDen && (
            <p
              id="doctor-price-to-error"
              role="alert"
              className="mt-1 text-xs text-danger-strong"
            >
              {errors.giaDen}
            </p>
          )}
        </div>
        <div>
          <label htmlFor="doctor-rating" className={LABEL}>
            Đánh giá
          </label>
          <div className="relative mt-1">
            <select
              id="doctor-rating"
              value={values.diemTu}
              onChange={(event) => onChange({ diemTu: event.target.value })}
              className={`${FIELD} appearance-none pl-3 pr-9`}
            >
              {RATING_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-3.5 top-4 size-4 text-gray-400"
              aria-hidden="true"
            />
          </div>
        </div>
      </div>
    </form>
  );
}

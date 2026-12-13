import { useId } from 'react';
import { FIELD_HEIGHT, fieldControl } from '../common/field-style';
import {
  DateRangeFields,
  Field,
  KeywordSearchBox,
  SelectBox,
} from '../common/filter-controls';
import { FilterCard, FilterMainRow } from '../common/filter-layout';
import { ResetFiltersButton } from '../common/reset-filters-button';
import { SegmentedControl } from '../common/segmented-control';
import { ShiftControl } from '../common/shift-control';
import { SORT_ORDERS, type SortOrder } from './api/doctor-appointment-types';
import type { DoctorListController } from './use-doctor-list';
import { DATE_PRESET_OPTIONS, LIST_TEXT } from './list-messages';

// Bộ lọc của "Lịch hẹn" của Bác sĩ (Đại duyệt hình 11/12/2026, thay hình học Figma `457:2`; lệch có chủ ý, TRACKING booking): một thẻ gồm ô tìm, sáu mốc `Thời gian khám`, `Từ ngày`, `Đến ngày`,
// `Ca khám`, `Sắp xếp`, `Đặt lại bộ lọc`. `Từ ngày`, `Đến ngày` LUÔN hiện và cho thấy khoảng đang áp dụng (mốc khác `Tùy chọn` tính ngày từ hôm nay giờ Việt Nam; sửa một ô thì về `Tùy chọn`).
// KHÔNG có ô bác sĩ, chi nhánh, chuyên khoa, dịch vụ: lịch của CHÍNH bác sĩ (phạm vi do backend ép). Các ô dùng chung với ba trang danh sách khác ở `common/`.
function sortLabel(order: SortOrder): string {
  return order === 'CuNhat' ? LIST_TEXT.oldestFirst : LIST_TEXT.newestFirst;
}

export function DoctorFilters({ list }: { list: DoctorListController }) {
  const sortId = useId();

  return (
    <FilterCard>
      <FilterMainRow
        search={
          <KeywordSearchBox
            shape="soft"
            height={FIELD_HEIGHT.filter}
            keyword={list.keyword}
            label={LIST_TEXT.searchLabel}
            placeholder={LIST_TEXT.searchPlaceholder}
            rejected={list.view.kind === 'ready' && list.view.keywordRejected}
          />
        }
        period={
          <SegmentedControl
            caption={LIST_TEXT.dateGroup}
            options={DATE_PRESET_OPTIONS}
            selected={list.preset}
            onSelect={list.setPreset}
          />
        }
        dates={
          <DateRangeFields
            height={FIELD_HEIGHT.filter}
            from={list.fromDate}
            to={list.toDate}
            orderInvalid={list.dateOrderInvalid}
            onFromChange={list.setFromDate}
            onToChange={list.setToDate}
          />
        }
        shift={
          <ShiftControl value={list.filters.shift} onChange={list.setShift} />
        }
        tail={{
          sort: (
            <Field label={LIST_TEXT.sortLabel} htmlFor={sortId}>
              <SelectBox
                id={sortId}
                className={fieldControl(FIELD_HEIGHT.filter)}
                value={list.filters.sort}
                onChange={(event) =>
                  list.setSort(
                    event.target.value === 'CuNhat' ? 'CuNhat' : 'MoiNhat',
                  )
                }
              >
                {SORT_ORDERS.map((order) => (
                  <option key={order} value={order}>
                    {sortLabel(order)}
                  </option>
                ))}
              </SelectBox>
            </Field>
          ),
          reset: (
            <ResetFiltersButton
              count={list.activeCount}
              disabled={!list.canReset}
              onClick={list.clearFilters}
            />
          ),
        }}
      />
    </FilterCard>
  );
}

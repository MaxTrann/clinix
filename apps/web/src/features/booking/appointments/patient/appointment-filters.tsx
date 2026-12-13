import { Filter } from 'lucide-react';
import { useId, useState } from 'react';
import { useMediaQuery } from '../../../../shared/hooks/use-media-query';
import { FIELD_HEIGHT } from '../common/field-style';
import {
  DateRangeFields,
  KeywordSearchBox,
  SelectField,
} from '../common/filter-controls';
import {
  FilterCard,
  FilterSearchCell,
  FilterSelectCell,
} from '../common/filter-layout';
import { OWN_PROFILE } from './api/patient-appointment-types';
import { LIST_TEXT } from './list-messages';
import type { AppointmentListController } from './use-appointment-list';
import type { FilterOptionsController } from './use-filter-options';

export interface AppointmentFiltersProps {
  list: AppointmentListController;
  options: FilterOptionsController;
}

// Từ bề ngang này năm ô lọc luôn hiện; hẹp hơn chúng nằm sau nút "Bộ lọc" để mở trang là thấy lịch (HD-02; Đại 02/12/2026)
const OPEN_PANEL_QUERY = '(min-width: 1024px)';

// Ô tìm và năm bộ lọc của "Lịch hẹn của tôi" (Figma `411:2`). Các ô (`SelectField`, `KeywordSearchBox`, `DateRangeFields`) dùng chung với trang của Lễ tân nên ở
// `common/filter-controls.tsx` (F8); ở đây chỉ còn cách xếp và nguồn các mục. Từ 1024 px mọi ô cùng một hàng, mỗi ô rộng vừa nội dung, chỉ ô tìm co giãn
// (Đại duyệt hình 11/12/2026, cùng quy tắc với ba trang lịch hẹn ở `common/filter-layout.tsx`).
export function AppointmentFilters({ list, options }: AppointmentFiltersProps) {
  const ids = {
    profile: useId(),
    doctor: useId(),
    specialty: useId(),
    panel: useId(),
  };
  const wide = useMediaQuery(OPEN_PANEL_QUERY);
  const [open, setOpen] = useState(false);
  const relatives = options.relatives.state;
  const specialties = options.specialties.state;
  const doctors = options.doctors.state;

  return (
    <FilterCard>
      <div className="flex flex-wrap items-start gap-3">
        <FilterSearchCell besideButton={!wide}>
          <KeywordSearchBox
            keyword={list.keyword}
            label={LIST_TEXT.searchLabel}
            placeholder={LIST_TEXT.searchPlaceholder}
            rejected={list.view.kind === 'ready' && list.view.keywordRejected}
          />
        </FilterSearchCell>
        {!wide && (
          <div className="shrink-0">
            {/* Chỗ trống cao bằng dòng nhãn "Tìm kiếm" để nút thẳng hàng với ô tìm */}
            <p aria-hidden="true" className="mb-1 text-xs">
              &nbsp;
            </p>
            <button
              type="button"
              aria-expanded={open}
              aria-controls={ids.panel}
              onClick={() => setOpen((value) => !value)}
              className={`inline-flex items-center gap-2 rounded-xl border border-gray-300 bg-white px-3 text-sm font-medium text-gray-800 hover:bg-gray-50 ${FIELD_HEIGHT.standard}`}
            >
              <Filter aria-hidden="true" className="size-4" />
              {LIST_TEXT.filterToggle}
              {list.panelFilterCount > 0 && (
                <>
                  {' '}
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-strong px-1.5 text-xs text-white">
                    {list.panelFilterCount}
                  </span>
                </>
              )}
            </button>
          </div>
        )}

        {/* Đóng bằng `hidden` chứ không gỡ khỏi cây: ô đã chọn giữ nguyên và `aria-controls` luôn trỏ tới phần tử có thật. Từ 1024 px khối là `contents`
            nên năm ô đứng cùng hàng với ô tìm; hẹp hơn khối chiếm một hàng riêng dưới ô tìm */}
        <div
          id={ids.panel}
          hidden={!wide && !open}
          className={
            wide ? 'contents' : 'flex w-full flex-wrap items-start gap-3'
          }
        >
          <FilterSelectCell>
            <SelectField
              id={ids.profile}
              label={LIST_TEXT.profileLabel}
              what="người thân"
              value={list.profile}
              onChange={list.setProfile}
              failed={relatives.status === 'error'}
              truncated={false}
              retry={options.relatives.retry}
            >
              <option value={OWN_PROFILE}>{LIST_TEXT.ownOption}</option>
              {relatives.status === 'ready' &&
                relatives.data.map((relative) => (
                  <option
                    key={relative.hoSoNguoiThanId}
                    value={relative.hoSoNguoiThanId}
                  >
                    {relative.hoTen}
                    {relative.trangThaiHieuLuc
                      ? ''
                      : LIST_TEXT.inactiveRelativeSuffix}
                  </option>
                ))}
            </SelectField>
          </FilterSelectCell>

          <FilterSelectCell>
            <SelectField
              id={ids.doctor}
              label={LIST_TEXT.doctorLabel}
              what="bác sĩ"
              value={list.doctor}
              onChange={list.setDoctor}
              failed={doctors.status === 'error'}
              truncated={doctors.status === 'ready' && doctors.data.truncated}
              retry={options.doctors.retry}
            >
              {doctors.status === 'ready' &&
                doctors.data.options.map((doctor) => (
                  <option key={doctor.bacSiId} value={doctor.bacSiId}>
                    {doctor.hoTen}
                  </option>
                ))}
            </SelectField>
          </FilterSelectCell>

          <FilterSelectCell>
            <SelectField
              id={ids.specialty}
              label={LIST_TEXT.specialtyLabel}
              what="chuyên khoa"
              value={list.specialty}
              onChange={list.setSpecialty}
              failed={specialties.status === 'error'}
              truncated={
                specialties.status === 'ready' && specialties.data.truncated
              }
              retry={options.specialties.retry}
            >
              {specialties.status === 'ready' &&
                specialties.data.options.map((specialty) => (
                  <option
                    key={specialty.chuyenKhoaId}
                    value={specialty.chuyenKhoaId}
                  >
                    {specialty.ten}
                  </option>
                ))}
            </SelectField>
          </FilterSelectCell>

          {/* Từ, Đến đi cùng một cụm; điện thoại rất hẹp thì xếp dọc để ngày không bị cắt */}
          <div className="grid w-full grid-cols-1 gap-3 @min-[370px]:grid-cols-2 @min-[430px]:w-auto @min-[430px]:grid-cols-[150px_150px]">
            <DateRangeFields
              from={list.fromDate}
              to={list.toDate}
              orderInvalid={list.dateOrderInvalid}
              onFromChange={list.setFromDate}
              onToChange={list.setToDate}
            />
          </div>
        </div>
      </div>
    </FilterCard>
  );
}

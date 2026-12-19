import { useId } from 'react';
import {
  isOperationsAppointmentState,
  OPERATIONS_APPOINTMENT_STATES,
  OPERATIONS_STATE_LABELS,
} from '../common/appointment-status';
import { FIELD_HEIGHT, fieldControl } from '../common/field-style';
import {
  DateRangeFields,
  Field,
  KeywordSearchBox,
  SelectBox,
  SelectField,
} from '../common/filter-controls';
import {
  FilterCard,
  FilterMainRow,
  FilterSelectCell,
  FilterSelectRow,
} from '../common/filter-layout';
import { ResetFiltersButton } from '../common/reset-filters-button';
import { SegmentedControl } from '../common/segmented-control';
import { ShiftControl } from '../common/shift-control';
import { DATE_PRESETS } from './date-presets';
import { LIST_TEXT } from './list-messages';
import type { FilterOptionsController } from './use-filter-options';
import type { ReceptionListController } from './use-reception-list';

export interface ReceptionFiltersProps {
  list: ReceptionListController;
  options: FilterOptionsController;
}

// Thẻ lọc của "Quản lý lịch hẹn" (Đại duyệt hình 11/12/2026, thay hình học Figma `479:2`, `494:2`; lệch có chủ ý, TRACKING booking). Hàng chính: ô tìm, bốn chip `Thời gian khám`, `Từ ngày`,
// `Đến ngày` (LUÔN hiện, cho thấy khoảng đang áp dụng; sửa một ô thì về `Khoảng ngày`), `Ca khám`. Hàng ô chọn: ba ô có nhãn nhìn thấy, rồi `Đặt lại bộ lọc` ngay sau ô cuối. Không có ô dịch vụ (Figma không có).
export function ReceptionFilters({ list, options }: ReceptionFiltersProps) {
  const specialtyId = useId();
  const doctorId = useId();
  const statusId = useId();
  const specialties = options.specialties.state;
  const doctors = options.doctors.state;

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
            options={DATE_PRESETS}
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
        shift={<ShiftControl value={list.shift} onChange={list.setShift} />}
      />

      <FilterSelectRow
        reset={
          <ResetFiltersButton
            count={list.activeCount}
            disabled={!list.canReset}
            onClick={list.clearFilters}
          />
        }
      >
        <FilterSelectCell>
          <SelectField
            id={specialtyId}
            height={FIELD_HEIGHT.filter}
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

        <FilterSelectCell>
          <SelectField
            id={doctorId}
            height={FIELD_HEIGHT.filter}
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

        <FilterSelectCell short>
          <Field label={LIST_TEXT.statusLabel} htmlFor={statusId}>
            <SelectBox
              id={statusId}
              className={fieldControl(FIELD_HEIGHT.filter)}
              value={list.status ?? ''}
              onChange={(event) =>
                list.setStatus(
                  isOperationsAppointmentState(event.target.value)
                    ? event.target.value
                    : null,
                )
              }
            >
              <option value="">{LIST_TEXT.allOption}</option>
              {OPERATIONS_APPOINTMENT_STATES.map((state) => (
                <option key={state} value={state}>
                  {OPERATIONS_STATE_LABELS[state]}
                </option>
              ))}
            </SelectBox>
          </Field>
        </FilterSelectCell>
      </FilterSelectRow>
    </FilterCard>
  );
}

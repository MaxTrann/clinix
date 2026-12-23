import { useId } from 'react';
import {
  isOperationsAppointmentState,
  OPERATIONS_APPOINTMENT_STATES,
  OPERATIONS_STATE_LABELS,
} from '../common/appointment-status';
import {
  DateRangeFields,
  Field,
  KeywordSearchBox,
  SelectBox,
  SelectField,
} from '../common/filter-controls';
import { FIELD_HEIGHT, fieldControl } from '../common/field-style';
import {
  FilterCard,
  FilterMainRow,
  FilterSelectCell,
  FilterSelectRow,
} from '../common/filter-layout';
import { ResetFiltersButton } from '../common/reset-filters-button';
import { SegmentedControl } from '../common/segmented-control';
import { ShiftControl } from '../common/shift-control';
import { ADMIN_PERIODS } from './admin-periods';
import type { AdminFilterOptionsController } from './use-admin-filter-options';
import type { AdminListController } from './use-admin-list';
import { LIST_TEXT } from './list-messages';

export interface AdminFiltersProps {
  list: AdminListController;
  options: AdminFilterOptionsController;
}

// Ô `Chi nhánh` (Figma `511:2`, `621:2`): Quản trị viên Toàn hệ thống có ô chọn (gửi `chiNhanhId` khi chọn); Chi nhánh thấy CHỮ cố định (tên chi nhánh được gán), không phải ô chọn, và không
// bao giờ gửi `chiNhanhId`. Ô chữ chỉ đọc (`readOnly`) nên vẫn có nhãn và đọc được bằng trình đọc màn hình.
function BranchField({ list, options }: AdminFiltersProps) {
  const fixedId = useId();
  const selectId = useId();
  const branches = options.branches.state;
  if (!list.allowBranch) {
    return (
      <Field label={LIST_TEXT.branchLabel} htmlFor={fixedId}>
        <input
          id={fixedId}
          type="text"
          readOnly
          value={list.branchName}
          className={`${fieldControl(FIELD_HEIGHT.filter)} bg-gray-50`}
        />
      </Field>
    );
  }
  return (
    <SelectField
      id={selectId}
      height={FIELD_HEIGHT.filter}
      label={LIST_TEXT.branchLabel}
      what="chi nhánh"
      value={list.filters.branch}
      onChange={list.setBranch}
      failed={branches.status === 'error'}
      truncated={branches.status === 'ready' && branches.data.truncated}
      retry={options.branches.retry}
    >
      {branches.status === 'ready' &&
        branches.data.options.map((branch) => (
          <option key={branch.chiNhanhId} value={branch.chiNhanhId}>
            {branch.ten}
          </option>
        ))}
    </SelectField>
  );
}

// Bộ lọc của "Lịch hẹn" của Quản trị viên (Đại duyệt hình 11/12/2026, thay hình học Figma `511:299`; lệch có chủ ý, TRACKING booking). Hàng chính: ô tìm, mốc `Thời gian khám`, `Từ ngày`,
// `Đến ngày`, `Ca khám`. Hàng ô chọn: `Chi nhánh`, `Chuyên khoa`, `Bác sĩ`, `Loại dịch vụ`, `Trạng thái lịch`, rồi `Đặt lại bộ lọc` ngay sau ô cuối. Figma còn ô lọc `Thanh toán`: B4 không có
// tham số này nên không đưa lên màn hình (07/12/2026). Các ô dùng chung với ba trang danh sách khác ở `common/`.
export function AdminFilters({ list, options }: AdminFiltersProps) {
  const specialtyId = useId();
  const doctorId = useId();
  const serviceId = useId();
  const statusId = useId();
  const specialties = options.specialties.state;
  const doctors = options.doctors.state;
  const services = options.services.state;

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
            options={ADMIN_PERIODS}
            selected={list.period}
            onSelect={list.setPeriod}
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
          <BranchField list={list} options={options} />
        </FilterSelectCell>

        <FilterSelectCell>
          <SelectField
            id={specialtyId}
            height={FIELD_HEIGHT.filter}
            label={LIST_TEXT.specialtyLabel}
            what="chuyên khoa"
            value={list.filters.specialty}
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
            value={list.filters.doctor}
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
            id={serviceId}
            height={FIELD_HEIGHT.filter}
            label={LIST_TEXT.serviceLabel}
            what="loại dịch vụ"
            value={list.filters.service}
            onChange={list.setService}
            failed={services.status === 'error'}
            truncated={services.status === 'ready' && services.data.truncated}
            retry={options.services.retry}
          >
            {services.status === 'ready' &&
              services.data.options.map((service) => (
                <option key={service.dichVuKhamId} value={service.dichVuKhamId}>
                  {service.ten}
                </option>
              ))}
          </SelectField>
        </FilterSelectCell>

        {/* Như Lễ tân: sáu trạng thái rồi `Đã đổi lịch` ở cuối; `Tất cả` vẫn không gồm lịch đã đổi (API, PLAN booking Q31) */}
        <FilterSelectCell short>
          <Field label={LIST_TEXT.statusLabel} htmlFor={statusId}>
            <SelectBox
              id={statusId}
              className={fieldControl(FIELD_HEIGHT.filter)}
              value={list.filters.status ?? ''}
              onChange={(event) =>
                list.setStatus(
                  isOperationsAppointmentState(event.target.value)
                    ? event.target.value
                    : null,
                )
              }
            >
              <option value="">{LIST_TEXT.allStatuses}</option>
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

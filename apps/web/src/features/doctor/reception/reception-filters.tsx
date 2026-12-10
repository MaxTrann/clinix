import { ChevronLeft, ChevronRight } from 'lucide-react';
import { sortByLabel } from '../../../shared/format/sort-options';
import {
  SHIFT_LABELS,
  SHIFT_ORDER,
  type ShiftCode,
} from '../../../shared/schedule/shift-labels';
import type { ReceptionDoctor } from '../api/reception-api';
import { DoctorCombobox } from './doctor-combobox';
import {
  RECEPTION_STATUS_LABELS,
  RECEPTION_STATUS_ORDER,
  type ReceptionStatus,
} from './reception-labels';

export const ALL = 'all';

export interface ReceptionFilters {
  // Chỉ Quản trị viên Toàn hệ thống dùng (Lễ tân và Admin Chi nhánh bị ép chi nhánh ở server)
  chiNhanhId: string;
  chuyenKhoaId: string;
  bacSiId: string;
  ca: ShiftCode | typeof ALL;
  status: ReceptionStatus | typeof ALL;
}

export interface ReceptionToolbarProps {
  filters: ReceptionFilters;
  onChange: (filters: ReceptionFilters) => void;
  doctors: readonly ReceptionDoctor[];
  // Có danh sách ⇒ hiện ô "Tất cả chi nhánh" (Admin Toàn hệ thống, doctor F6, Figma `515:2`); không có ⇒ ẩn
  branches?: readonly { chiNhanhId: string; ten: string }[];
  // "12/10 – 18/10/2026"
  weekLabel: string;
  onPreviousWeek: () => void;
  onNextWeek: () => void;
  onToday: () => void;
}

const SELECT =
  'min-h-10 min-w-0 rounded-lg border border-gray-200 bg-white px-3 text-sm text-gray-900 transition-colors hover:bg-gray-50';
const NAV_BUTTON =
  'inline-flex size-9 items-center justify-center rounded-lg border border-gray-200 text-gray-600 transition-colors hover:bg-gray-100';

// Bộ lọc của lưới Lễ tân (Figma `486:2`): bác sĩ, chi nhánh, chuyên khoa, ca, trạng thái + chuyển tuần + "Hôm nay". Ô bác sĩ gõ tên để tìm và đứng đầu
// (khác thứ tự Figma). Chuyên khoa và bác sĩ lấy từ danh sách bác sĩ
// trong phạm vi chi nhánh của Lễ tân (server quyết phạm vi); chọn chuyên khoa thì danh sách bác sĩ chỉ còn bác sĩ của chuyên khoa đó.
// Mục đầu của ô ca và ô trạng thái nói rõ ô lọc theo gì: "Buổi: Tất cả", "Trạng thái ca: Tất cả" (doctor UX3, G10); `aria-label` giữ nguyên.
export function ReceptionToolbar({
  filters,
  onChange,
  doctors,
  branches,
  weekLabel,
  onPreviousWeek,
  onNextWeek,
  onToday,
}: ReceptionToolbarProps) {
  // Chi nhánh, chuyên khoa, bác sĩ sắp theo bảng chữ cái tiếng Việt (doctor UX1, G12); ca và trạng thái là hằng có thứ tự nghiệp vụ nên KHÔNG sắp
  const specialties = sortByLabel(
    [
      ...new Map(
        doctors.map((d) => [d.chuyenKhoa.chuyenKhoaId, d.chuyenKhoa.ten]),
      ),
    ],
    ([, name]) => name,
  );
  // Bác sĩ khớp chi nhánh + chuyên khoa
  const inScope = (chiNhanhId: string, chuyenKhoaId: string) =>
    doctors.filter(
      (d) =>
        (chuyenKhoaId === ALL || d.chuyenKhoa.chuyenKhoaId === chuyenKhoaId) &&
        (chiNhanhId === ALL || d.chiNhanh.chiNhanhId === chiNhanhId),
    );
  const visibleDoctors = sortByLabel(
    inScope(filters.chiNhanhId, filters.chuyenKhoaId),
    (d) => d.hoTen,
  );
  // Đổi chi nhánh hoặc chuyên khoa: giữ bác sĩ đang chọn nếu còn khớp, không khớp mới về "Tất cả"
  const changeScope = (next: ReceptionFilters) => {
    const stillFits = inScope(next.chiNhanhId, next.chuyenKhoaId).some(
      (d) => d.bacSiId === next.bacSiId,
    );
    onChange(stillFits ? next : { ...next, bacSiId: ALL });
  };
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-gray-200 bg-white p-3">
      <DoctorCombobox
        doctors={visibleDoctors}
        value={filters.bacSiId}
        allValue={ALL}
        onChange={(bacSiId) => onChange({ ...filters, bacSiId })}
      />
      {branches && branches.length > 0 && (
        <select
          aria-label="Lọc theo chi nhánh"
          className={SELECT}
          value={filters.chiNhanhId}
          onChange={(event) =>
            changeScope({ ...filters, chiNhanhId: event.target.value })
          }
        >
          <option value={ALL}>Tất cả chi nhánh</option>
          {sortByLabel(branches, (branch) => branch.ten).map((branch) => (
            <option key={branch.chiNhanhId} value={branch.chiNhanhId}>
              {branch.ten}
            </option>
          ))}
        </select>
      )}
      <select
        aria-label="Lọc theo chuyên khoa"
        className={SELECT}
        value={filters.chuyenKhoaId}
        onChange={(event) =>
          changeScope({ ...filters, chuyenKhoaId: event.target.value })
        }
      >
        <option value={ALL}>Tất cả chuyên khoa</option>
        {specialties.map(([id, name]) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </select>
      <select
        aria-label="Lọc theo ca"
        className={SELECT}
        value={filters.ca}
        onChange={(event) =>
          onChange({
            ...filters,
            ca: event.target.value as ReceptionFilters['ca'],
          })
        }
      >
        <option value={ALL}>Buổi: Tất cả</option>
        {SHIFT_ORDER.map((ca) => (
          <option key={ca} value={ca}>
            {SHIFT_LABELS[ca]}
          </option>
        ))}
      </select>
      <select
        aria-label="Lọc theo trạng thái"
        className={SELECT}
        value={filters.status}
        onChange={(event) =>
          onChange({
            ...filters,
            status: event.target.value as ReceptionFilters['status'],
          })
        }
      >
        <option value={ALL}>Trạng thái ca: Tất cả</option>
        {RECEPTION_STATUS_ORDER.map((status) => (
          <option key={status} value={status}>
            {RECEPTION_STATUS_LABELS[status]}
          </option>
        ))}
      </select>

      <div className="flex items-center gap-2 sm:ml-auto">
        <button
          type="button"
          aria-label="Tuần trước"
          className={NAV_BUTTON}
          onClick={onPreviousWeek}
        >
          <ChevronLeft aria-hidden="true" className="size-4" />
        </button>
        <p aria-live="polite" className="text-sm font-semibold text-gray-900">
          {weekLabel}
        </p>
        <button
          type="button"
          aria-label="Tuần sau"
          className={NAV_BUTTON}
          onClick={onNextWeek}
        >
          <ChevronRight aria-hidden="true" className="size-4" />
        </button>
        <button
          type="button"
          onClick={onToday}
          className="min-h-9 rounded-lg bg-brand-strong px-3 text-sm font-semibold text-white transition-colors hover:bg-cyan-800"
        >
          Hôm nay
        </button>
      </div>
    </div>
  );
}

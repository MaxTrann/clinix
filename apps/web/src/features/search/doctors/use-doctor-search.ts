import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useSelectedBranch } from '../../../shared/branch-selection';
import { getBranches, getDoctors } from '../api/search-service';
import { useRemote } from '../../../shared/hooks/use-remote';
import { retryFailed } from '../../../shared/ui/error-variant';
import {
  DEFAULT_SORT,
  hasFilterErrors,
  validateDoctorFilters,
  type DoctorFilterValues,
} from './doctor-filter-rules';
import {
  doctorFiltersKey,
  readDoctorQuery,
  writeDoctorQuery,
  type DoctorFilters,
} from './doctor-query-state';

export const DOCTOR_FILTER_DEBOUNCE_MS = 300;
export const DOCTOR_PAGE_SIZE = 20;

export interface DoctorSearchBase {
  dichVuKhamId?: string;
  // Chuyên khoa cố định theo đường dẫn (chi tiết chuyên khoa): thắng ô chọn và URL không đổi được nó
  chuyenKhoaId?: string;
  // Trang có ô chọn chuyên khoa (Đội ngũ bác sĩ) thì mới đọc và ghi `chuyenKhoaId` trên URL
  withSpecialty?: boolean;
}

// "Xoá bộ lọc": mọi ô về mặc định, chi nhánh về "Tất cả chi nhánh"
const CLEARED_FILTERS: DoctorFilters = {
  chiNhanhId: '',
  chuyenKhoaId: '',
  q: '',
  giaTu: '',
  giaDen: '',
  diemTu: '',
  sapXep: DEFAULT_SORT,
};

/**
 * Bộ lọc + gọi API danh sách bác sĩ (dùng chung cho F5, F6, Bước 3 đặt lịch), bộ lọc và trang nằm trên URL (`doctor-query-state.ts`).
 * Đại chốt 14/12/2026 (góp ý của người dùng thử: bấm Back từ trang bác sĩ phải về đúng danh sách đã lọc), đảo quyết định "bộ lọc chỉ là state của trang".
 * - Chi nhánh vẫn chỉ KHỞI TẠO từ "chi nhánh đang chọn" (Q7d, phần này giữ nguyên): khoá `chiNhanhId` vắng thì theo kho chung, đổi ở đây không ghi ngược kho;
 *   chọn "Tất cả chi nhánh" ghi `chiNhanhId=tat-ca` để phân biệt với vắng.
 * - Ô người dùng đang gõ/chọn (`filters`) là state; URL chỉ nhận bản ĐÃ chờ 300 ms và hợp lệ, bằng `replace` (Back về trang trước đó chứ không về "bộ lọc trước đó").
 *   URL đổi từ ngoài (Back, liên kết, sửa tay) thì ô theo URL. Giá sai thì giữ kết quả hợp lệ gần nhất và báo lỗi dưới ô (TBS-17).
 * - Trang nằm ở URL; chi nhánh ở đầu trang (hay bỏ lọc dịch vụ) đổi mà URL không đổi thì về trang 1, không gọi "bộ lọc mới + trang cũ".
 * - Mỗi lần đổi bộ lọc `useRemote` huỷ yêu cầu cũ nên kết quả về muộn không đè kết quả mới.
 */
export function useDoctorSearch(base: DoctorSearchBase) {
  const { selection } = useSelectedBranch();
  const [params, setParams] = useSearchParams();
  const withSpecialty = base.withSpecialty === true;
  const urlQuery = readDoctorQuery(params, withSpecialty);
  const urlKey = doctorFiltersKey(urlQuery.filters, withSpecialty);
  const urlPage = urlQuery.page;

  // Không có gì đổi thì không điều hướng (không ghi lại cùng một URL)
  const writeParams = useCallback(
    (next: URLSearchParams) => {
      if (next.toString() !== params.toString()) {
        setParams(next, { replace: true });
      }
    },
    [params, setParams],
  );

  const [filters, setFilters] = useState<DoctorFilters>(urlQuery.filters);
  const typedKey = doctorFiltersKey(filters, withSpecialty);
  // URL đổi từ ngoài (không phải do chính mình ghi: lúc đó chữ đang gõ đã khớp URL) thì các ô theo URL
  const [seenUrlKey, setSeenUrlKey] = useState(urlKey);
  if (seenUrlKey !== urlKey) {
    setSeenUrlKey(urlKey);
    if (typedKey !== urlKey) setFilters(urlQuery.filters);
  }

  // chiNhanhId null = chưa tự chọn, đi theo kho chung
  const values: DoctorFilterValues = {
    ...filters,
    chiNhanhId: filters.chiNhanhId ?? selection?.chiNhanhId ?? '',
  };
  const errors = validateDoctorFilters(values);
  const valid = !hasFilterErrors(errors);

  // Chữ đang gõ khác URL và hợp lệ thì chờ 300 ms rồi mới ghi lên URL (về trang 1). Phụ thuộc cả `params` để lúc ghi luôn dựa trên URL mới nhất
  const pending = valid && typedKey !== urlKey;
  useEffect(() => {
    if (!pending) return;
    const timer = setTimeout(() => {
      const current = readDoctorQuery(params, withSpecialty);
      writeParams(
        writeDoctorQuery(
          { ...current, filters, page: 1 },
          params,
          withSpecialty,
        ),
      );
    }, DOCTOR_FILTER_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [pending, filters, params, withSpecialty, writeParams]);

  // `applied` là bản đã lên URL (đã debounce và hợp lệ): thứ thật sự gửi lên API
  const applied: DoctorFilterValues = {
    ...urlQuery.filters,
    chiNhanhId: urlQuery.filters.chiNhanhId ?? selection?.chiNhanhId ?? '',
  };

  // Trang trong URL thuộc về phạm vi (chi nhánh đã áp + dịch vụ) lúc URL đổi. Phạm vi đổi mà URL không đổi (chi nhánh ở đầu trang đổi, hay bỏ lọc dịch vụ)
  // thì về trang 1: giữ trang 2 sẽ ra "không tìm thấy". Tính lúc vẽ nên chỉ có một lời gọi, rồi ghi lại URL cho khớp
  const scope = `${applied.chiNhanhId}|${base.dichVuKhamId ?? ''}`;
  const pageKey = `${urlKey}|${urlPage}`;
  const [stamp, setStamp] = useState({ pageKey, scope });
  let page = urlPage;
  if (stamp.pageKey !== pageKey) setStamp({ pageKey, scope });
  else if (stamp.scope !== scope) page = 1;
  useEffect(() => {
    if (page === urlPage) return;
    const current = readDoctorQuery(params, withSpecialty);
    writeParams(writeDoctorQuery({ ...current, page }, params, withSpecialty));
  }, [page, urlPage, params, withSpecialty, writeParams]);

  const doctors = useRemote(
    (signal) =>
      getDoctors(
        {
          dichVuKhamId: base.dichVuKhamId,
          // Chuyên khoa cố định của trang (chi tiết chuyên khoa) thắng ô chọn
          chuyenKhoaId: base.chuyenKhoaId ?? applied.chuyenKhoaId,
          chiNhanhId: applied.chiNhanhId,
          q: applied.q.trim(),
          giaTu: applied.giaTu.trim(),
          giaDen: applied.giaDen.trim(),
          diemTu: applied.diemTu,
          sapXep: applied.sapXep,
          page,
          pageSize: DOCTOR_PAGE_SIZE,
        },
        signal,
      ),
    [
      base.dichVuKhamId ?? null,
      base.chuyenKhoaId ?? applied.chuyenKhoaId,
      applied.chiNhanhId,
      applied.q.trim(),
      applied.giaTu.trim(),
      applied.giaDen.trim(),
      applied.diemTu,
      applied.sapXep,
      page,
    ],
  );

  const branches = useRemote((signal) => getBranches(signal), []);

  const change = useCallback(
    (patch: Partial<DoctorFilterValues>) => {
      setFilters((old) => ({ ...old, ...patch }));
    },
    [setFilters],
  );

  // Ghi ngay một bộ lọc mới lên URL (không chờ 300 ms); `tweak` sửa thêm cùng một lần ghi (trang Đội ngũ bác sĩ bỏ luôn khoá `dichVuKhamId`).
  // Một lần ghi duy nhất vì `setSearchParams` không xếp hàng: hai lần gọi liên tiếp thì lần sau đè lần trước
  const resetWith = useCallback(
    (tweak: (next: URLSearchParams) => void) => {
      setFilters(CLEARED_FILTERS);
      const current = readDoctorQuery(params, withSpecialty);
      const next = writeDoctorQuery(
        { ...current, filters: CLEARED_FILTERS, page: 1 },
        params,
        withSpecialty,
      );
      tweak(next);
      writeParams(next);
    },
    [params, setFilters, withSpecialty, writeParams],
  );
  // Không nhận tham số: dùng thẳng làm `onClick` được
  const reset = useCallback(() => resetWith(() => undefined), [resetWith]);

  const setPage = useCallback(
    (value: number) => {
      const current = readDoctorQuery(params, withSpecialty);
      writeParams(
        writeDoctorQuery({ ...current, page: value }, params, withSpecialty),
      );
    },
    [params, withSpecialty, writeParams],
  );

  // "Thử lại" của màn lỗi lớn: gọi lại danh sách bác sĩ và danh sách chi nhánh của ô lọc (nếu nó đã lỗi)
  const retryAll = () => {
    doctors.retry();
    retryFailed(branches);
  };

  return {
    values,
    errors,
    change,
    reset,
    resetWith,
    page,
    setPage,
    retryAll,
    doctors,
    branches:
      branches.state.status === 'ready' ? branches.state.data.items : [],
  };
}

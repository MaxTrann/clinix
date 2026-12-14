import { useCallback, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useRemote } from '../../../../shared/hooks/use-remote';
import type { AppointmentState } from '../common/appointment-status';
import { isDateRangeValid, type DateRange } from '../common/date-range';
import { useKeywordBox } from '../common/use-keyword-box';
import { useListView } from '../common/use-list-view';
import { getPatientAppointments } from './api/patient-appointments-api';
import {
  applyFilterChange,
  hasActiveFilters,
  type ListFilters,
} from './list-query-state';
import { readListFilters, writeListFilters } from './list-url-state';

// Hook của trang "Lịch hẹn của tôi" (booking F1; Đại duyệt 12/11/2026, câu (d)): bộ lọc, trang, ô tìm, tải bằng `useRemote` và GIỮ DỮ LIỆU CŨ
// khi đổi trang hay bộ lọc. Phần giữ dữ liệu cũ, trang vượt cuối và lỗi từ khoá đã nâng lên `common/use-keep-previous.ts` và `common/use-list-view.ts`
// ở F8 (trả TECH_DEBT dòng 108); ở đây còn bộ lọc, ô tìm và lời gọi API của Bệnh nhân.
// Đại chốt 14/12/2026 (góp ý của người dùng thử: bấm Back từ trang chi tiết thì mất bộ lọc): thẻ trạng thái, hồ sơ, bác sĩ, chuyên khoa, khoảng ngày và trang nằm trên URL
// (`list-url-state.ts`, URL là nguồn sự thật của phần ĐÃ ÁP DỤNG), đảo một phần quyết định 12/11/2026. RIÊNG ô tìm chữ `q` ở lại bộ nhớ vì có thể là mã lịch hay tên người thân.
// Chữ đang gõ ở hai ô ngày khi sai thứ tự và chữ trong ô tìm cũng là state (chưa áp dụng nên không lên URL). Mọi lần đổi bộ lọc dùng `replace` và về trang 1.

export function useAppointmentList() {
  const [params, setParams] = useSearchParams();
  const filters = readListFilters(params);
  // `search` CHUẨN của danh sách (chỉ phần đã kiểm, không có `q`): hai bộ lọc bằng nhau cho đúng cùng một chuỗi
  const search = writeListFilters(filters).toString();
  const [q, setQ] = useState('');
  // `q` mới đang chờ URL (xem `applyQ`)
  const [pendingQ, setPendingQ] = useState<{
    q: string;
    search: string;
  } | null>(null);
  if (pendingQ !== null && pendingQ.search === search) {
    setPendingQ(null);
    setQ(pendingQ.q);
  }

  // Chữ trong hai ô ngày khi đang sai thứ tự (chưa áp dụng): chỉ hiện khi khoảng ĐÃ ÁP DỤNG vẫn là khoảng lúc gõ (đổi URL bằng nút Quay lại thì bỏ), không cần effect
  const appliedKey = `${filters.from}|${filters.to}`;
  const [draft, setDraft] = useState<{ key: string; range: DateRange } | null>(
    null,
  );
  const dateInput: DateRange =
    draft !== null && draft.key === appliedKey
      ? draft.range
      : { from: filters.from, to: filters.to };

  // Ghi bộ lọc mới lên URL (`replace`: không đẩy một mục lịch sử cho mỗi lần đổi). `patch.page` vắng ⇒ về trang 1. Không có gì đổi ⇒ giữ nguyên URL.
  const update = useCallback(
    (patch: Partial<ListFilters>) => {
      setParams(
        (previous) => {
          const current = readListFilters(previous);
          const written = writeListFilters(applyFilterChange(current, patch));
          return written.toString() === writeListFilters(current).toString()
            ? previous
            : written;
        },
        { replace: true },
      );
    },
    [setParams],
  );

  const { state: remote, retry } = useRemote(
    (signal) =>
      getPatientAppointments(
        {
          page: filters.page,
          trangThai: filters.status ?? undefined,
          hoSoNguoiThanId: filters.profile,
          bacSiId: filters.doctor,
          chuyenKhoaId: filters.specialty,
          tuNgay: filters.from,
          denNgay: filters.to,
          q,
        },
        signal,
      ),
    [
      filters.page,
      filters.status ?? '',
      filters.profile,
      filters.doctor,
      filters.specialty,
      filters.from,
      filters.to,
      q,
    ],
  );

  const setPage = useCallback(
    (value: number) => update({ page: value }),
    [update],
  );
  const view = useListView(remote, filters.page, setPage);

  // Áp dụng `q` mới KÈM đổi URL (về trang 1, hay bỏ hết bộ lọc). Router cập nhật URL bằng `startTransition` nên chậm hơn state một nhịp: đặt `q` ngay thì vẽ một lượt "`q` mới + trang cũ"
  // và bắn một yêu cầu thừa. Nên `q` chỉ được áp dụng khi URL đã đúng `expected` (đã đúng sẵn thì áp ngay). Một lần đổi, một yêu cầu: giữ hành vi đúng một lời gọi của LHL-04.
  const applyQ = useCallback(
    (value: string, expected: string) => {
      if (expected === search) {
        setPendingQ(null);
        setQ(value);
      } else {
        setPendingQ({ q: value, search: expected });
      }
    },
    [search],
  );

  // Từ khoá đã áp dụng đổi thì về trang 1 (URL bỏ `trang`); `update({})` giữ nguyên các bộ lọc khác
  const applyKeyword = useCallback(
    (value: string) => {
      applyQ(
        value,
        writeListFilters(applyFilterChange(filters, {})).toString(),
      );
      update({});
    },
    [applyQ, filters, update],
  );
  const keyword = useKeywordBox({
    applied: q,
    apply: applyKeyword,
    refresh: retry,
  });
  const clearKeywordInput = keyword.clear;

  // "Xóa bộ lọc": URL sạch, ô tìm và chữ ngày đang gõ dở cũng về trống
  const clearFilters = useCallback(() => {
    applyQ('', '');
    setParams(new URLSearchParams(), { replace: true });
    setDraft(null);
    clearKeywordInput();
  }, [applyQ, setParams, clearKeywordInput]);

  // Ngày hợp lệ thì áp dụng (lên URL, về trang 1); sai thứ tự thì chỉ giữ chữ đang gõ: KHÔNG ghi URL và KHÔNG gọi API (LHL-18)
  const setDate = (which: 'from' | 'to', value: string) => {
    const next = { ...dateInput, [which]: value };
    if (isDateRangeValid(next)) {
      setDraft(null);
      update({ from: next.from, to: next.to });
    } else {
      setDraft({ key: appliedKey, range: next });
    }
  };

  // Số ô ĐANG ÁP DỤNG trong khối 5 ô lọc (huy hiệu nút "Bộ lọc", HD-02). Ô tìm và thẻ trạng thái luôn nhìn thấy nên không tính; ngày đang sai thứ tự chưa
  // áp dụng nên đọc `filters`, không đọc `dateInput`.
  const panelFilterCount = [
    filters.profile,
    filters.doctor,
    filters.specialty,
    filters.from,
    filters.to,
  ].filter((value) => value !== '').length;

  return {
    view,
    retry,
    page: filters.page,
    status: filters.status,
    profile: filters.profile,
    doctor: filters.doctor,
    specialty: filters.specialty,
    fromDate: dateInput.from,
    toDate: dateInput.to,
    dateOrderInvalid: !isDateRangeValid(dateInput),
    filtersActive: hasActiveFilters(filters, q),
    panelFilterCount,
    // Liên kết "Xóa bộ lọc" cạnh dòng đếm (HD-03): chỉ chọn thẻ trạng thái thì không hiện (Đại 03/12/2026), nhưng khi bấm thì bỏ cả thẻ
    canClearFilters: panelFilterCount > 0 || q !== '',
    // Liên kết `Chi tiết` mang theo để `Lịch hẹn của tôi` ở trang chi tiết khôi phục bộ lọc và trang (không có `q`)
    listSearch: search === '' ? '' : `?${search}`,
    keyword,
    setStatus: (value: AppointmentState | null) => update({ status: value }),
    setProfile: (value: string) => update({ profile: value }),
    setDoctor: (value: string) => update({ doctor: value }),
    setSpecialty: (value: string) => update({ specialty: value }),
    setFromDate: (value: string) => setDate('from', value),
    setToDate: (value: string) => setDate('to', value),
    setPage,
    clearFilters,
  };
}

export type AppointmentListController = ReturnType<typeof useAppointmentList>;

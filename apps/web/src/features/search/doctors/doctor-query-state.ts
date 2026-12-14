import {
  DEFAULT_SORT,
  hasFilterErrors,
  KEYWORD_MAX_LENGTH,
  RATING_OPTIONS,
  SORT_OPTIONS,
  validateDoctorFilters,
  type DoctorFilterValues,
} from './doctor-filter-rules';

// Bộ lọc và ngày khám của ba trang danh sách bác sĩ nằm trên URL (Đại chốt 14/12/2026, góp ý của người dùng thử: bấm Back từ trang bác sĩ phải về đúng danh sách đã lọc).
// Đảo hai quyết định cũ: "ngày chỉ nằm trong state" (Đại duyệt 17/11/2026, search PR-C2) và Q7d ở phần "bộ lọc mất khi rời trang". Hàm thuần: đọc từ và ghi vào `URLSearchParams`,
// theo tiền lệ `booking/appointments/admin/admin-query-state.ts`. URL là dữ liệu NGƯỜI DÙNG SỬA ĐƯỢC: mọi giá trị đọc ra đều được kiểm lại, sai dạng thì bỏ như không có.
// Chỉ có lựa chọn công khai (id số, mã sắp xếp, giá, ngày, từ khoá tên bác sĩ): không phải dữ liệu cá nhân, và KHÔNG ghi `localStorage`, `sessionStorage`, cookie (WZ-09).
// Tên khoá không đụng khoá của luồng đặt lịch (`khungGioId`, `nhomId`, `dichVuId`) và giữ nguyên `q`, `dichVuKhamId` của liên kết từ ô tìm ở trang chủ.

export const DOCTOR_QUERY_KEYS = {
  branch: 'chiNhanhId',
  specialty: 'chuyenKhoaId',
  keyword: 'q',
  priceFrom: 'giaTu',
  priceTo: 'giaDen',
  rating: 'diemTu',
  sort: 'sapXep',
  date: 'ngay',
  page: 'trang',
} as const;

// Người dùng chủ động chọn "Tất cả chi nhánh": khác với khoá vắng, vì vắng là "theo chi nhánh đang chọn ở đầu trang" (Q7d)
export const ALL_BRANCHES_PARAM = 'tat-ca';

// Giá trị các ô lọc; `chiNhanhId`: null = chưa tự chọn, đi theo kho chi nhánh chung; '' = tự chọn "Tất cả chi nhánh"
export type DoctorFilters = Omit<DoctorFilterValues, 'chiNhanhId'> & {
  chiNhanhId: string | null;
};

export interface DoctorQuery {
  filters: DoctorFilters;
  // Trang kết quả, từ 1
  page: number;
  // Ngày khám đúng dạng `YYYY-MM-DD`; có nằm trong dải 7 ngày hay không do `useUrlSlotDate` kiểm (cần "hôm nay")
  date: string | null;
}

// Id BIGINT dạng chuỗi số dương không có số 0 đứng đầu (tối đa 19 chữ số): giữ chuỗi, KHÔNG bao giờ `Number`
const ID = /^[1-9][0-9]{0,18}$/;
// Giá: chữ số thuần, tối đa 12 chữ số như API (`PRICE_PATTERN` của `doctor-filter.parser.ts`)
const PRICE = /^[0-9]{1,12}$/;
// Trang: số nguyên dương nhiều nhất 5 chữ số (như admin; `trang=99999999999` không được đẩy lên API)
const PAGE = /^[1-9][0-9]{0,4}$/;
const DATE = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;

const isSort = (value: string): value is DoctorFilters['sapXep'] =>
  SORT_OPTIONS.some((option) => option.value === value);
const isRating = (value: string) =>
  value !== '' && RATING_OPTIONS.some((option) => option.value === value);

// `withSpecialty`: chỉ trang có ô chọn chuyên khoa (Đội ngũ bác sĩ) mới nhận `chuyenKhoaId` từ URL. Trang đã cố định chuyên khoa theo đường dẫn (chi tiết chuyên khoa)
// hay không có ô đó (Bước 3 đặt lịch) thì bỏ qua khoá này, cả khi đọc lẫn khi ghi: không để một bộ lọc ẩn mà người dùng không thấy, không gỡ được
export function readDoctorQuery(
  params: URLSearchParams,
  withSpecialty: boolean,
): DoctorQuery {
  const text = (key: string) => params.get(key) ?? '';
  const id = (key: string) => (ID.test(text(key)) ? text(key) : '');
  const branch = text(DOCTOR_QUERY_KEYS.branch);
  let giaTu = PRICE.test(text(DOCTOR_QUERY_KEYS.priceFrom))
    ? text(DOCTOR_QUERY_KEYS.priceFrom)
    : '';
  let giaDen = PRICE.test(text(DOCTOR_QUERY_KEYS.priceTo))
    ? text(DOCTOR_QUERY_KEYS.priceTo)
    : '';
  // Giá từ lớn hơn giá đến trên URL: bỏ cả hai (không có khoảng nào hợp lệ để áp dụng)
  if (hasFilterErrors(validateDoctorFilters({ giaTu, giaDen }))) {
    giaTu = '';
    giaDen = '';
  }
  const sort = text(DOCTOR_QUERY_KEYS.sort);
  const rating = text(DOCTOR_QUERY_KEYS.rating);
  const page = text(DOCTOR_QUERY_KEYS.page);
  return {
    filters: {
      chiNhanhId:
        branch === ALL_BRANCHES_PARAM ? '' : ID.test(branch) ? branch : null,
      chuyenKhoaId: withSpecialty ? id(DOCTOR_QUERY_KEYS.specialty) : '',
      q: text(DOCTOR_QUERY_KEYS.keyword).trim().slice(0, KEYWORD_MAX_LENGTH),
      giaTu,
      giaDen,
      diemTu: isRating(rating) ? rating : '',
      sapXep: isSort(sort) ? sort : DEFAULT_SORT,
    },
    page: PAGE.test(page) ? Number(page) : 1,
    date: readDoctorDate(params),
  };
}

// Chỉ ghi khoá KHÁC mặc định (URL sạch khi chưa lọc). Giữ nguyên mọi khoá khác của `base` (`dichVuKhamId`, khoá lạ). Giá trị không đúng dạng thì không ghi
export function writeDoctorQuery(
  query: DoctorQuery,
  base: URLSearchParams,
  withSpecialty: boolean,
): URLSearchParams {
  const { filters } = query;
  const next = new URLSearchParams(base);
  const set = (key: string, value: string) => {
    if (value === '') next.delete(key);
    else next.set(key, value);
  };
  set(
    DOCTOR_QUERY_KEYS.branch,
    filters.chiNhanhId === null
      ? ''
      : filters.chiNhanhId === ''
        ? ALL_BRANCHES_PARAM
        : ID.test(filters.chiNhanhId)
          ? filters.chiNhanhId
          : '',
  );
  if (withSpecialty) {
    set(
      DOCTOR_QUERY_KEYS.specialty,
      ID.test(filters.chuyenKhoaId) ? filters.chuyenKhoaId : '',
    );
  }
  set(DOCTOR_QUERY_KEYS.keyword, filters.q.trim().slice(0, KEYWORD_MAX_LENGTH));
  set(
    DOCTOR_QUERY_KEYS.priceFrom,
    PRICE.test(filters.giaTu) ? filters.giaTu : '',
  );
  set(
    DOCTOR_QUERY_KEYS.priceTo,
    PRICE.test(filters.giaDen) ? filters.giaDen : '',
  );
  set(DOCTOR_QUERY_KEYS.rating, isRating(filters.diemTu) ? filters.diemTu : '');
  set(
    DOCTOR_QUERY_KEYS.sort,
    filters.sapXep === DEFAULT_SORT || !isSort(filters.sapXep)
      ? ''
      : filters.sapXep,
  );
  set(
    DOCTOR_QUERY_KEYS.date,
    query.date !== null && DATE.test(query.date) ? query.date : '',
  );
  set(DOCTOR_QUERY_KEYS.page, query.page > 1 ? String(query.page) : '');
  return next;
}

// Riêng ngày khám (hook ngày không đụng khoá nào khác). `null` = không có ngày hợp lệ trên URL
export function readDoctorDate(params: URLSearchParams): string | null {
  const date = params.get(DOCTOR_QUERY_KEYS.date) ?? '';
  return DATE.test(date) ? date : null;
}

export function writeDoctorDate(
  base: URLSearchParams,
  date: string | null,
): URLSearchParams {
  const next = new URLSearchParams(base);
  if (date !== null && DATE.test(date)) next.set(DOCTOR_QUERY_KEYS.date, date);
  else next.delete(DOCTOR_QUERY_KEYS.date);
  return next;
}

// Chuỗi của RIÊNG các ô lọc (không có trang, ngày, khoá khác): hai bộ lọc bằng nhau cho đúng cùng một chuỗi. Dùng để biết chữ người dùng đang gõ đã lên URL chưa
export function doctorFiltersKey(
  filters: DoctorFilters,
  withSpecialty: boolean,
): string {
  return writeDoctorQuery(
    { filters, page: 1, date: null },
    new URLSearchParams(),
    withSpecialty,
  ).toString();
}

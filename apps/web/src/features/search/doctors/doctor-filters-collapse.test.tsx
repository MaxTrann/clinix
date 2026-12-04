import { act, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { MemoryRouter } from 'react-router';
import { resetSelectedBranchForTest } from '../../../shared/branch-selection';
import { fakeMatchMedia } from '../../../test/fake-match-media';
import { resetAuthForTest } from '../../auth/auth-session';
import { setAuthState } from '../../auth/auth-store';
import * as api from '../api/search-service';
import type { BranchSummary, SpecialtySummary } from '../api/search-types';
import {
  DEFAULT_SORT,
  PRICE_RANGE_MESSAGE,
  validateDoctorFilters,
  type DoctorFilterValues,
} from './doctor-filter-rules';
import { DoctorFilters } from './doctor-filters';
import { DoctorTeamPage } from './doctor-team-page';

vi.mock('../api/search-service');

// PR A "Công khai" (CK-02, Đại chốt 03/12/2026): dưới 640 px chỉ còn ô "Tìm bác sĩ" và nút "Bộ lọc" (theo HD-02). Mã UIS-22, UIS-23 là [đề xuất].
// Bề rộng do `fakeMatchMedia` quyết (`css: false`); vị trí thật được đo ở trình duyệt. Dữ liệu giả.
const BRANCH: BranchSummary = {
  chiNhanhId: '1',
  ten: 'Chi nhánh Sài Gòn',
  diaChi: '1 Đường Mẫu',
  toaDoLat: null,
  toaDoLng: null,
};
const SPECIALTY: SpecialtySummary = {
  chuyenKhoaId: '10',
  ten: 'Tim mạch',
  moTa: null,
  anhDaiDien: null,
  soBacSi: 1,
};
const EMPTY: DoctorFilterValues = {
  chiNhanhId: '',
  chuyenKhoaId: '',
  q: '',
  giaTu: '',
  giaDen: '',
  diemTu: '',
  sapXep: DEFAULT_SORT,
};
const ALL_CHANGED: DoctorFilterValues = {
  chiNhanhId: '1',
  chuyenKhoaId: '10',
  q: 'minh',
  giaTu: '100000',
  giaDen: '200000',
  diemTu: '4',
  sapXep: 'giaTangDan',
};
// Các ô nằm sau nút "Bộ lọc" ở trang có ô chuyên khoa
const PANEL_LABELS = [
  'Chuyên khoa',
  'Chi nhánh',
  'Sắp xếp',
  'Giá từ (đ)',
  'Giá đến (đ)',
  'Đánh giá',
];

function Harness({
  withSpecialties,
  initial,
}: {
  withSpecialties: boolean;
  initial: DoctorFilterValues;
}) {
  const [values, setValues] = useState(initial);
  return (
    <DoctorFilters
      values={values}
      errors={validateDoctorFilters(values)}
      branches={[BRANCH]}
      specialties={withSpecialties ? [SPECIALTY] : undefined}
      onChange={(patch) => setValues((current) => ({ ...current, ...patch }))}
    />
  );
}

function renderAt(
  width: number,
  { withSpecialties = true, initial = EMPTY } = {},
) {
  const media = fakeMatchMedia(width);
  render(<Harness withSpecialties={withSpecialties} initial={initial} />);
  return media;
}

const toggle = () => screen.getByRole('button', { name: /^Bộ lọc( \d+)?$/ });
const queryToggle = () =>
  screen.queryByRole('button', { name: /^Bộ lọc( \d+)?$/ });
const controlled = () =>
  (toggle().getAttribute('aria-controls') ?? '')
    .split(' ')
    .map((id) => document.getElementById(id));
const keyword = () => screen.getByLabelText('Tìm bác sĩ');
const field = (label: string) => screen.getByLabelText(label);
const type = (label: string, value: string) =>
  fireEvent.change(field(label), { target: { value } });

afterEach(() => vi.unstubAllGlobals());

describe('bộ lọc bác sĩ thu gọn dưới 640 px (UIS-22, CK-02)', () => {
  it.each([
    ['có ô chuyên khoa', true, PANEL_LABELS, 3],
    ['không có ô chuyên khoa', false, PANEL_LABELS.slice(1), 2],
  ])(
    'UIS-22 %s: mở trang chỉ thấy ô tìm và nút "Bộ lọc"; bấm thì hiện, bấm nữa thì ẩn; aria-controls trỏ tới khối có thật',
    (_name, withSpecialties, labels, blocks) => {
      renderAt(390, { withSpecialties });

      expect(keyword()).toBeVisible();
      expect(toggle()).toHaveAttribute('type', 'button');
      expect(toggle()).toHaveAttribute('aria-expanded', 'false');
      expect(toggle().querySelector('svg')).toHaveClass('size-4');
      expect(controlled()).toHaveLength(blocks);
      for (const block of controlled()) {
        expect(block).not.toBeNull();
        expect(block).toHaveAttribute('hidden');
      }
      for (const label of labels) expect(field(label)).not.toBeVisible();

      fireEvent.click(toggle());
      expect(toggle()).toHaveAttribute('aria-expanded', 'true');
      for (const label of labels) expect(field(label)).toBeVisible();

      fireEvent.click(toggle());
      expect(toggle()).toHaveAttribute('aria-expanded', 'false');
      for (const label of labels) expect(field(label)).not.toBeVisible();
      expect(keyword()).toBeVisible();
    },
  );

  it('UIS-22 đóng bảng giữ giá trị đã chọn; số trên nút đếm đúng số ô đang lọc', () => {
    renderAt(390);
    expect(toggle()).toHaveAccessibleName('Bộ lọc');

    fireEvent.click(toggle());
    type('Chi nhánh', '1');
    type('Đánh giá', '4');
    fireEvent.click(toggle());

    expect(toggle()).toHaveAccessibleName('Bộ lọc 2');
    expect(field('Chi nhánh')).toHaveValue('1');
    expect(field('Đánh giá')).toHaveValue('4');
  });

  it.each([
    ['có ô chuyên khoa', true, 'Bộ lọc 6'],
    ['không có ô chuyên khoa', false, 'Bộ lọc 5'],
  ])(
    'UIS-22 %s: đếm chuyên khoa, chi nhánh, sắp xếp, hai giá, đánh giá; không đếm chữ ở ô tìm',
    (_name, withSpecialties, expected) => {
      renderAt(390, { withSpecialties, initial: ALL_CHANGED });
      expect(toggle()).toHaveAccessibleName(expected);
    },
  );

  it('UIS-22 đang lỗi giá thì bảng không đóng được và lỗi vẫn thấy; sửa xong thì đóng lại bình thường', () => {
    renderAt(390);
    fireEvent.click(toggle());
    type('Giá từ (đ)', '500000');
    type('Giá đến (đ)', '100000');
    expect(screen.getByRole('alert')).toHaveTextContent(PRICE_RANGE_MESSAGE);

    fireEvent.click(toggle());
    expect(toggle()).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('alert')).toBeVisible();

    type('Giá đến (đ)', '900000');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(field('Giá đến (đ)')).toBeVisible();

    fireEvent.click(toggle());
    expect(toggle()).toHaveAttribute('aria-expanded', 'false');
    expect(field('Giá đến (đ)')).not.toBeVisible();
  });

  it('UIS-22 thu hẹp cửa sổ khi đang lỗi giá: bảng mở sẵn; sửa lỗi không làm bảng tự đóng dưới tay người gõ', () => {
    const media = renderAt(1024);
    type('Giá từ (đ)', '500000');
    type('Giá đến (đ)', '100000');

    act(() => media.resize(390));
    expect(toggle()).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('alert')).toBeVisible();

    type('Giá đến (đ)', '900000');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(toggle()).toHaveAttribute('aria-expanded', 'true');
    expect(field('Giá đến (đ)')).toBeVisible();
  });
});

describe('bộ lọc bác sĩ từ 640 px giữ nguyên (UIS-23, CK-02)', () => {
  it('UIS-23 ở 640 px không có nút "Bộ lọc", mọi ô hiện, không khối nào mang `hidden`', () => {
    renderAt(640);
    expect(queryToggle()).toBeNull();
    for (const label of ['Tìm bác sĩ', ...PANEL_LABELS]) {
      expect(field(label)).toBeVisible();
    }
    expect(screen.getByRole('search').querySelector('[hidden]')).toBeNull();
  });

  it('UIS-23 đổi bề rộng 639 ↔ 640 không dựng lại ô tìm: chữ đang gõ và tiêu điểm còn nguyên', () => {
    const media = renderAt(639);
    const input = keyword();
    input.focus();
    fireEvent.change(input, { target: { value: 'minh' } });

    for (const width of [640, 639]) {
      act(() => media.resize(width));
      expect(keyword()).toBe(input);
      expect(input).toHaveValue('minh');
      expect(input).toHaveFocus();
    }
  });
});

describe('chi nhánh chọn ở đầu trang (UIS-22, CK-02)', () => {
  const page = <T,>(items: T[]) => ({
    items,
    total: items.length,
    page: 1,
    pageSize: 20,
  });

  beforeEach(() => {
    vi.resetAllMocks();
    resetAuthForTest();
    setAuthState({ status: 'unauthenticated' });
    window.localStorage.clear();
    window.localStorage.setItem(
      'clinix.chiNhanhDangChon',
      JSON.stringify({ chiNhanhId: '1', nguon: 'NguoiDung' }),
    );
    resetSelectedBranchForTest();
    vi.mocked(api.getDoctors).mockResolvedValue(page([]));
    vi.mocked(api.getBranches).mockResolvedValue(page([BRANCH]));
    vi.mocked(api.getSpecialties).mockResolvedValue({
      ...page([SPECIALTY]),
      soCoBacSi: 1,
    });
  });

  afterEach(() => {
    resetSelectedBranchForTest();
    window.localStorage.clear();
  });

  it('UIS-22 trang Đội ngũ ở 390 px: số trên nút là 1, mở bảng thì ô "Chi nhánh" mang đúng chi nhánh đã chọn', async () => {
    fakeMatchMedia(390);
    render(
      <MemoryRouter initialEntries={['/bac-si']}>
        <DoctorTeamPage />
      </MemoryRouter>,
    );
    await screen.findByRole('option', { name: BRANCH.ten, hidden: true });

    expect(toggle()).toHaveAccessibleName('Bộ lọc 1');
    fireEvent.click(toggle());
    expect(field('Chi nhánh')).toHaveValue('1');
  });
});

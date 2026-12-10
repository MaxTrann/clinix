import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import type {
  ReceptionDoctor,
  ReceptionDoctorRow,
  ReceptionShift,
} from '../api/reception-api';
import { jsonResponse } from '../testing/fetch-routing';
import { ScheduleBoard } from './schedule-board';

// Ô "+" (phân công) của lưới Quản trị viên chỉ được vẽ ở ô phân công được thật (WA-05): ô trống thật (không phải ô có ca đang bị bộ lọc giấu đi),
// bác sĩ còn hoạt động, ngày từ hôm nay theo giờ Việt Nam. Chỉ dữ liệu GIẢ. Hôm nay = thứ Tư 14/10/2026 giờ Việt Nam.
const fetchMock = vi.fn<typeof fetch>();

const BRANCH = { chiNhanhId: '1', ten: 'CLINIX Chi nhánh Mẫu 1' };
const DOCTOR: ReceptionDoctor = {
  bacSiId: '11',
  hoTen: 'ThS.BS. Nguyễn Minh Anh',
  ngungHoatDong: false,
  chiNhanh: BRANCH,
  chuyenKhoa: { chuyenKhoaId: '5', ten: 'Tim mạch' },
};
const STOPPED: ReceptionDoctor = {
  ...DOCTOR,
  bacSiId: '12',
  hoTen: 'BS.CKII Trần Quốc Huy',
  ngungHoatDong: true,
};

const EMPTY_TEXT = 'Không có bác sĩ nào phù hợp với bộ lọc.';
const EMPTY_PAGE_TEXT = 'Trang này không có ca nào khớp bộ lọc.';

let counter = 0;
function shift(overrides: Partial<ReceptionShift>): ReceptionShift {
  counter += 1;
  return {
    lichLamViecId: String(counter),
    ngay: '2026-10-15',
    ca: 'CaSang',
    batDau: '08:00',
    ketThuc: '12:00',
    gioCaKhongCon: false,
    nghiPhep: null,
    ...overrides,
  };
}

let gridRows: ReceptionDoctorRow[];
let total: number;

beforeEach(() => {
  gridRows = [
    {
      ...DOCTOR,
      ca: [
        shift({ ngay: '2026-10-15' }),
        shift({ ngay: '2026-10-16', nghiPhep: 'ChoDuyet' }),
      ],
    },
  ];
  total = 1;
  fetchMock.mockReset();
  fetchMock.mockImplementation((input) => {
    const url = new URL(String(input), 'http://localhost');
    if (url.pathname.endsWith('/admin/doctor-shifts/doctors'))
      return Promise.resolve(
        jsonResponse({
          items: [DOCTOR, STOPPED],
          total: 2,
          page: 1,
          pageSize: 100,
        }),
      );
    if (url.pathname.endsWith('/admin/doctor-shifts')) {
      // Giống máy chủ: lọc "Buổi" bỏ ca của buổi kia, vẫn trả đủ bác sĩ
      const ca = url.searchParams.get('ca');
      return Promise.resolve(
        jsonResponse({
          tuNgay: '2026-10-12',
          denNgay: '2026-10-18',
          items: gridRows.map((doctor) => ({
            ...doctor,
            ca: doctor.ca.filter((item) => !ca || item.ca === ca),
          })),
          total,
          page: 1,
          pageSize: 50,
        }),
      );
    }
    return Promise.resolve(
      jsonResponse({ maLoi: 'KHONG_TIM_THAY', thongBao: 'x' }, 404),
    );
  });
  vi.stubGlobal('fetch', fetchMock);
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-10-14T03:00:00Z'));
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function renderBoard() {
  render(
    <MemoryRouter>
      <ScheduleBoard source="admin" onAssignCell={vi.fn()} />
    </MemoryRouter>,
  );
  return screen.findByRole('table', {
    name: 'Lịch làm việc của các bác sĩ theo tuần',
  });
}

const choose = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

const plus = (ca: 'sáng' | 'chiều', day: string, doctor = DOCTOR) =>
  screen.queryByRole('button', {
    name: `Phân công ca: ${doctor.hoTen}, Ca ${ca}, ${day}`,
  });

const rowHeaders = () =>
  screen
    .getAllByRole('rowheader')
    .map((header) => header.textContent?.slice(0, 5));

describe('ô "+" khi đang lọc', () => {
  it('WA-05 lọc "Buổi": chỉ vẽ hàng của buổi đang lọc, không có "+" của buổi kia', async () => {
    await renderBoard();
    choose('Lọc theo ca', 'CaChieu');
    // Chờ lưới tải lại: ô sáng T5 đã có ca nên chưa bao giờ có "+", dùng ô chiều để biết lưới đã vẽ
    await screen.findByRole('button', {
      name: `Phân công ca: ${DOCTOR.hoTen}, Ca chiều, Thứ 5, 15/10/2026`,
    });
    expect(rowHeaders()).toEqual(['Chiều']);
    expect(plus('sáng', 'Thứ 5, 15/10/2026')).toBeNull();
    expect(plus('sáng', 'Thứ 7, 17/10/2026')).toBeNull();
    expect(plus('chiều', 'Thứ 7, 17/10/2026')).not.toBeNull();
  });

  it('WA-05 lọc trạng thái: ô có ca bị giấu để TRỐNG, ô trống thật vẫn có "+"', async () => {
    await renderBoard();
    choose('Lọc theo trạng thái', 'ChoDuyet');
    // Ca "Làm việc" ngày 15 bị giấu
    expect(
      screen.queryByRole('button', { name: /Thứ 5, 15\/10\/2026, Làm việc/ }),
    ).toBeNull();
    expect(plus('sáng', 'Thứ 5, 15/10/2026')).toBeNull();
    expect(plus('sáng', 'Thứ 7, 17/10/2026')).not.toBeNull();
    expect(plus('chiều', 'Thứ 5, 15/10/2026')).not.toBeNull();
  });

  it('WL-08 lọc trạng thái không còn ca nào (một trang) ⇒ câu rỗng, không còn lưới', async () => {
    await renderBoard();
    choose('Lọc theo trạng thái', 'DaDuyet');
    expect(screen.getByText(EMPTY_TEXT)).toBeVisible();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('WL-08 lọc trạng thái không còn ca nào ở MỘT trang trong nhiều trang ⇒ câu riêng cho trang này, giữ phân trang', async () => {
    total = 120;
    await renderBoard();
    choose('Lọc theo trạng thái', 'DaDuyet');
    expect(screen.getByText(EMPTY_PAGE_TEXT)).toBeVisible();
    expect(screen.queryByText(EMPTY_TEXT)).toBeNull();
    expect(screen.getByText('Trang 1/3')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Trang sau' })).toBeEnabled();
  });
});

describe('ô "+" theo ngày và trạng thái bác sĩ', () => {
  it('WA-05 ngày đã qua không có "+"; hôm nay và ngày sau có', async () => {
    await renderBoard();
    expect(plus('sáng', 'Thứ 2, 12/10/2026')).toBeNull();
    expect(plus('chiều', 'Thứ 3, 13/10/2026')).toBeNull();
    expect(plus('sáng', 'Thứ 4, 14/10/2026')).not.toBeNull();
    expect(plus('chiều', 'Thứ 7, 17/10/2026')).not.toBeNull();
  });

  it('WA-05 "hôm nay" theo giờ Việt Nam: 17:30Z ngày 14 đã là 00:30 ngày 15 nên ngày 14 hết "+"', async () => {
    vi.setSystemTime(new Date('2026-10-14T17:30:00Z'));
    await renderBoard();
    expect(plus('chiều', 'Thứ 4, 14/10/2026')).toBeNull();
    expect(plus('chiều', 'Thứ 5, 15/10/2026')).not.toBeNull();
  });

  it('WA-05 bác sĩ ngừng hoạt động không có "+" nào, ca sẵn có vẫn hiện', async () => {
    gridRows = [{ ...STOPPED, ca: [shift({ ngay: '2026-10-15' })] }];
    const table = await renderBoard();
    expect(
      within(table).getByRole('button', {
        name: /Thứ 5, 15\/10\/2026, Làm việc/,
      }),
    ).toBeVisible();
    expect(
      within(table).queryAllByRole('button', { name: /^Phân công ca:/ }),
    ).toHaveLength(0);
  });
});

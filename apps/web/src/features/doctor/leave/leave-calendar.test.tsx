import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { fillDate } from '../../../test/fill-date';
import type { DoctorShift } from '../api/schedule-api';
import { DoctorSchedulePage } from '../schedule/doctor-schedule-page';
import {
  jsonResponse,
  withEmptyAppointments,
  withEmptyLeaveHistory,
} from '../testing/fetch-routing';
import { pickLeaveRange } from './leave-form';

// doctor UX10 [đề xuất]: lịch tháng trong hộp "Yêu cầu nghỉ lịch làm việc" và nút "Xin nghỉ ca này" trong "Chi tiết ca làm việc". Mã test DUX10-nn [đề xuất].
// Hôm nay = thứ Tư 14/10/2026 giờ VN (chỉ giả `Date`, timer thật).
const BRANCH = { chiNhanhId: '1', ten: 'CLINIX Chi nhánh Quận 3' };
const fetchMock = vi.fn<typeof fetch>();

function shift(overrides: Partial<DoctorShift>): DoctorShift {
  return {
    lichLamViecId: '1',
    ngay: '2026-10-15',
    ca: 'CaSang',
    chiNhanh: BRANCH,
    batDau: '08:30',
    ketThuc: '11:30',
    gioCaKhongCon: false,
    nghiPhep: null,
    ...overrides,
  };
}

// Cùng một bộ ca cho mọi khoảng (trang tuần 12/10–18/10 và lưới tháng của hộp); API thật lọc theo khoảng, ở đây không cần
const SHIFTS = [
  shift({ lichLamViecId: '1', ngay: '2026-10-15', ca: 'CaSang' }),
  shift({
    lichLamViecId: '2',
    ngay: '2026-10-15',
    ca: 'CaChieu',
    nghiPhep: 'ChoDuyet',
  }),
  shift({ lichLamViecId: '3', ngay: '2026-10-13', ca: 'CaSang' }),
];

function calls(method: string, pathPart: string) {
  return fetchMock.mock.calls.filter(
    ([input, init]) =>
      String(input).includes(pathPart) && (init?.method ?? 'GET') === method,
  );
}

beforeEach(() => {
  fetchMock.mockReset();
  fetchMock.mockImplementation((input, init) => {
    const url = String(input);
    if (url.includes('/doctor/leave-requests') && init?.method === 'POST')
      return Promise.resolve(
        jsonResponse(
          {
            yeuCauNghiPhepId: '9',
            trangThai: 'ChoDuyet',
            hinhThuc: 'CaNgay',
            tuNgay: '2026-10-20',
            denNgay: '2026-10-22',
            ca: null,
            soCaBiAnhHuong: 0,
          },
          201,
        ),
      );
    return Promise.resolve(
      jsonResponse({
        tuNgay: '',
        denNgay: '',
        ca: SHIFTS,
        chiNhanhLoc: [BRANCH],
      }),
    );
  });
  vi.stubGlobal(
    'fetch',
    withEmptyAppointments(withEmptyLeaveHistory(fetchMock)),
  );
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-10-14T03:00:00Z'));
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function openLeaveDialog() {
  render(<DoctorSchedulePage />);
  await screen.findAllByRole('button', {
    name: /Ca sáng, Thứ 5, 15\/10\/2026/,
  });
  fireEvent.click(screen.getByRole('button', { name: 'Yêu cầu nghỉ' }));
  const dialog = await screen.findByRole('dialog', {
    name: 'Yêu cầu nghỉ lịch làm việc',
  });
  // Chờ lịch trong hộp tải xong ca
  await within(dialog).findByRole('gridcell', {
    name: /15\/10\/2026, Ca sáng: Làm việc/,
  });
  return dialog;
}

const cell = (dialog: HTMLElement, date: string) =>
  within(dialog).getByRole('gridcell', { name: new RegExp(date) });

describe('DUX10-01 pickLeaveRange (hàm thuần)', () => {
  it.each([
    ['trống ⇒ một ngày', '', '', '2026-10-20', '2026-10-20', '2026-10-20'],
    [
      'đang một ngày, bấm ngày sau ⇒ khoảng',
      '2026-10-20',
      '2026-10-20',
      '2026-10-22',
      '2026-10-20',
      '2026-10-22',
    ],
    [
      'mới có Từ ngày, bấm ngày sau ⇒ khoảng',
      '2026-10-20',
      '',
      '2026-10-22',
      '2026-10-20',
      '2026-10-22',
    ],
    [
      'đang một ngày, bấm ngày TRƯỚC ⇒ bắt đầu lại',
      '2026-10-20',
      '2026-10-20',
      '2026-10-18',
      '2026-10-18',
      '2026-10-18',
    ],
    [
      'đang một ngày, bấm lại chính nó ⇒ giữ một ngày',
      '2026-10-20',
      '2026-10-20',
      '2026-10-20',
      '2026-10-20',
      '2026-10-20',
    ],
    [
      'đã có khoảng, bấm lần ba ⇒ bắt đầu lại',
      '2026-10-20',
      '2026-10-22',
      '2026-10-25',
      '2026-10-25',
      '2026-10-25',
    ],
  ])('%s', (_name, from, to, day, expectedFrom, expectedTo) => {
    expect(pickLeaveRange(from, to, day)).toEqual({
      tuNgay: expectedFrom,
      denNgay: expectedTo,
    });
  });
});

describe('DUX10 lịch tháng trong hộp xin nghỉ', () => {
  it('DUX10-02 hiện tháng hiện tại với ca của Bác sĩ (ca và trạng thái đọc được), hôm nay có aria-current, ngày đã qua bị khoá', async () => {
    const dialog = await openLeaveDialog();

    expect(within(dialog).getByText('Tháng 10 năm 2026')).toBeVisible();
    expect(
      cell(dialog, '15/10/2026, Ca sáng: Làm việc, Ca chiều: Chờ duyệt'),
    ).toBeVisible();
    expect(cell(dialog, '16/10/2026, không có ca')).toBeVisible();
    expect(cell(dialog, '14/10/2026')).toHaveAttribute('aria-current', 'date');
    expect(cell(dialog, '13/10/2026')).toHaveAttribute('aria-disabled', 'true');
    // Lịch tải theo lưới tháng (T2 28/09 … CN 01/11)
    expect(
      calls('GET', '/doctor/schedule').some(([input]) =>
        String(input).includes('tuNgay=2026-09-28'),
      ),
    ).toBe(true);
  });

  it('DUX10-03 bấm ngày đầu rồi ngày cuối ⇒ điền Từ ngày, Đến ngày và tô khoảng; bấm ngày đã qua không đổi gì; bấm lần ba bắt đầu lại', async () => {
    const dialog = await openLeaveDialog();
    const from = within(dialog).getByLabelText(/Từ ngày/);
    const to = within(dialog).getByLabelText(/Đến ngày/);

    fireEvent.click(cell(dialog, '20/10/2026'));
    expect(from).toHaveValue('20/10/2026');
    expect(to).toHaveValue('20/10/2026');

    fireEvent.click(cell(dialog, '22/10/2026'));
    expect(from).toHaveValue('20/10/2026');
    expect(to).toHaveValue('22/10/2026');
    for (const day of ['20/10/2026', '21/10/2026', '22/10/2026'])
      expect(cell(dialog, day)).toHaveAttribute('aria-selected', 'true');
    expect(cell(dialog, '23/10/2026')).toHaveAttribute(
      'aria-selected',
      'false',
    );

    fireEvent.click(cell(dialog, '13/10/2026'));
    expect(from).toHaveValue('20/10/2026');
    expect(to).toHaveValue('22/10/2026');

    fireEvent.click(cell(dialog, '27/10/2026'));
    expect(from).toHaveValue('27/10/2026');
    expect(to).toHaveValue('27/10/2026');
  });

  it('DUX10-04 chọn khoảng trên lịch rồi gửi ⇒ thân đúng như gõ tay (WN-01)', async () => {
    const dialog = await openLeaveDialog();
    fireEvent.click(cell(dialog, '20/10/2026'));
    fireEvent.click(cell(dialog, '22/10/2026'));
    fireEvent.change(within(dialog).getByLabelText(/Lý do/), {
      target: { value: 'Việc gia đình' },
    });
    fireEvent.click(
      within(dialog).getByRole('button', { name: 'Gửi yêu cầu' }),
    );

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(
      JSON.parse(String(calls('POST', '/doctor/leave-requests')[0][1]?.body)),
    ).toEqual({
      hinhThuc: 'CaNgay',
      tuNgay: '2026-10-20',
      denNgay: '2026-10-22',
      lyDo: 'Việc gia đình',
    });
  });

  it('DUX10-05 gõ Từ ngày ở tháng khác ⇒ lịch nhảy sang tháng đó và tô ngày; bàn phím Enter chọn ngày đang có focus', async () => {
    const dialog = await openLeaveDialog();

    fillDate(within(dialog).getByLabelText(/Từ ngày/), '03122026');
    expect(within(dialog).getByText('Tháng 12 năm 2026')).toBeVisible();
    expect(cell(dialog, '03/12/2026')).toHaveAttribute('aria-selected', 'true');

    // Ô có tabindex 0 là ngày vừa gõ; Enter trên ô khác (ngày sau) mở rộng khoảng
    fireEvent.keyDown(cell(dialog, '05/12/2026'), { key: 'Enter' });
    expect(within(dialog).getByLabelText(/Đến ngày/)).toHaveValue('05/12/2026');
  });

  it('DUX10-06 không lùi về tháng trước tháng hiện tại (mọi ngày ở đó đã qua)', async () => {
    const dialog = await openLeaveDialog();
    const previous = within(dialog).getByRole('button', {
      name: 'Xem tháng trước',
    });
    expect(previous).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(previous);
    expect(within(dialog).getByText('Tháng 10 năm 2026')).toBeVisible();

    fireEvent.click(
      within(dialog).getByRole('button', { name: 'Xem tháng sau' }),
    );
    expect(within(dialog).getByText('Tháng 11 năm 2026')).toBeVisible();
    expect(previous).toHaveAttribute('aria-disabled', 'false');
  });
});

describe('DUX10 nút "Xin nghỉ ca này" trong Chi tiết ca', () => {
  async function openShift(name: RegExp) {
    render(<DoctorSchedulePage />);
    fireEvent.click(await screen.findByRole('button', { name }));
    return screen.findByRole('dialog', { name: 'Chi tiết ca làm việc' });
  }

  it('DUX10-07 ca làm việc chưa qua ⇒ có nút; bấm ⇒ đóng Chi tiết ca, mở hộp xin nghỉ điền sẵn Theo ca, đúng ngày và ca; Hủy trả focus về ô ca', async () => {
    const detail = await openShift(/Ca sáng, Thứ 5, 15\/10\/2026/);
    fireEvent.click(
      within(detail).getByRole('button', { name: 'Xin nghỉ ca này' }),
    );

    const dialog = await screen.findByRole('dialog', {
      name: 'Yêu cầu nghỉ lịch làm việc',
    });
    expect(
      screen.queryByRole('dialog', { name: 'Chi tiết ca làm việc' }),
    ).toBeNull();
    expect(within(dialog).getByLabelText(/Loại nghỉ/)).toHaveValue('TheoCa');
    expect(within(dialog).getByLabelText(/Từ ngày/)).toHaveValue('15/10/2026');
    expect(within(dialog).getByLabelText(/Đến ngày/)).toHaveValue('15/10/2026');
    expect(within(dialog).getByLabelText(/^Ca/)).toHaveValue('CaSang');
    expect(
      await within(dialog).findByRole('gridcell', {
        name: /15\/10\/2026, Ca sáng: Làm việc/,
      }),
    ).toHaveAttribute('aria-selected', 'true');

    fireEvent.click(within(dialog).getByRole('button', { name: 'Hủy' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(
      screen.getByRole('button', { name: /Ca sáng, Thứ 5, 15\/10\/2026/ }),
    ).toHaveFocus();
  });

  it.each([
    ['ca đang có yêu cầu nghỉ Chờ duyệt', /Ca chiều, Thứ 5, 15\/10\/2026/],
    ['ca đã qua ngày', /Ca sáng, Thứ 3, 13\/10\/2026/],
  ])('DUX10-08 %s ⇒ KHÔNG có nút, chỉ có Đóng', async (_name, name) => {
    const detail = await openShift(name);
    expect(
      within(detail).queryByRole('button', { name: 'Xin nghỉ ca này' }),
    ).toBeNull();
    expect(within(detail).getByRole('button', { name: 'Đóng' })).toBeVisible();
  });
});

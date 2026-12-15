import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { patientAppointmentDetailPath } from '../../../../shared/routes/booking-paths';
import { fakeMatchMedia } from '../../../../test/fake-match-media';
import {
  makeAppointment,
  makeAppointments,
  type createFakeAppointmentListApi,
} from '../../testing/fake-appointment-list-api';
import {
  LIST_PATH,
  cleanUpListPage,
  currentUrl,
  field,
  lastListQuery,
  listQueries,
  loaded,
  renderListJourney,
  renderListPage,
  searchBox,
  tab,
  typeSearch,
} from '../../testing/appointment-list-harness';
import { DETAIL_CODE } from '../../testing/appointment-detail-harness';
import { DETAIL_TEXT } from './detail/detail-messages';
import { LIST_TEXT } from './list-messages';

// booking F1, đảo MỘT PHẦN quyết định 12/11/2026 (Đại chốt 14/12/2026, góp ý của người dùng thử: bấm Back từ trang chi tiết thì mất bộ lọc): thẻ trạng thái, hồ sơ, bác sĩ,
// chuyên khoa, hai ngày và trang nằm trên URL; RIÊNG ô tìm chữ `q` ở lại bộ nhớ của trang. Mã LHL-26 đến LHL-33 là [đề xuất]; hàm đọc/ghi URL ở `list-url-state.test.ts` (LHL-25).
// Dữ liệu giả, không phải của ai.
afterEach(cleanUpListPage);

const DOCTORS = {
  items: [
    { bacSiId: '5', hoTen: 'Nguyễn Minh Anh' },
    { bacSiId: '8', hoTen: 'Lê Thảo Vy' },
  ],
  total: 2,
  page: 1,
  pageSize: 100,
};
const SPECIALTIES = {
  items: [
    { chuyenKhoaId: '1', ten: 'Tim mạch' },
    { chuyenKhoaId: '2', ten: 'Nhi khoa' },
  ],
  total: 2,
  page: 1,
  pageSize: 100,
  soCoBacSi: 2,
};
const RELATIVES = {
  items: [
    { hoSoNguoiThanId: '12', hoTen: 'Lê Minh D', trangThaiHieuLuc: true },
  ],
};

type Fake = ReturnType<typeof createFakeAppointmentListApi>;

// Mười hai lịch, cỡ trang 1 ⇒ thẻ `Hoàn thành` (hai lịch) có đúng hai trang
function twelveAppointments(fake: Fake) {
  fake.appointments = makeAppointments(12);
  fake.pageSize = 1;
  fake.relatives = RELATIVES;
  fake.doctors = DOCTORS;
  fake.specialties = SPECIALTIES;
}

const FULL_URL =
  '?trangThai=HoanThanh&hoSoNguoiThanId=12&bacSiId=5&chuyenKhoaId=1&tuNgay=2026-10-01&denNgay=2026-10-31&trang=2';

async function optionsLoaded() {
  await screen.findByRole('option', { name: 'Nguyễn Minh Anh' });
  await screen.findByRole('option', { name: 'Tim mạch' });
  await screen.findByRole('option', { name: 'Lê Minh D' });
}

describe('mở thẳng URL có bộ lọc', () => {
  it('LHL-26 URL có đủ bảy khoá ⇒ MỘT lần tải với đúng tham số, các ô và thẻ lọc hiện đúng', async () => {
    const { api } = renderListPage({
      path: `${LIST_PATH}${FULL_URL}`,
      before: twelveAppointments,
    });
    await loaded();
    await optionsLoaded();

    expect(listQueries(api)).toEqual([
      {
        page: '2',
        trangThai: 'HoanThanh',
        hoSoNguoiThanId: '12',
        bacSiId: '5',
        chuyenKhoaId: '1',
        tuNgay: '2026-10-01',
        denNgay: '2026-10-31',
      },
    ]);
    expect(tab(/^Hoàn thành/)).toHaveAttribute('aria-pressed', 'true');
    expect(field('Người khám')).toHaveValue('12');
    expect(field('Bác sĩ')).toHaveValue('5');
    expect(field('Chuyên khoa')).toHaveValue('1');
    expect(field('Từ ngày')).toHaveValue('01/10/2026');
    expect(field('Đến ngày')).toHaveValue('31/10/2026');
    expect(screen.getByText('Trang 2 / 2')).toBeInTheDocument();
    // Ô tìm chữ luôn trống khi mở: `q` không có trên URL
    expect(searchBox()).toHaveValue('');
    expect(currentUrl()).toBe(`${LIST_PATH}${FULL_URL}`);
  });

  it('LHL-26 mở với `BanThan`: ô Người khám là `Bản thân`; huy hiệu đếm đúng năm ô đang áp dụng', async () => {
    renderListPage({
      path: `${LIST_PATH}?hoSoNguoiThanId=BanThan&bacSiId=5&chuyenKhoaId=1&tuNgay=2026-10-01&denNgay=2026-10-31`,
      before: twelveAppointments,
    });
    await loaded();
    await optionsLoaded();

    expect(field('Người khám')).toHaveValue('BanThan');
    // Nút `Bộ lọc` chỉ có ở màn hẹp; test không dựng màn hẹp nên đếm qua nút `Xóa bộ lọc` (chỉ hiện khi có ô lọc đang áp dụng)
    expect(
      screen.getByRole('button', { name: LIST_TEXT.clearFilters }),
    ).toBeInTheDocument();
  });

  it('LHL-26 id đúng dạng nhưng không có trong danh sách ô chọn (bác sĩ đã nghỉ, id lạ) ⇒ vẫn được giữ và gửi (như Admin); `Xóa bộ lọc` đưa về mặc định', async () => {
    const { api } = renderListPage({
      path: `${LIST_PATH}?bacSiId=999&chuyenKhoaId=77`,
      before: twelveAppointments,
    });
    await loaded();
    await optionsLoaded();

    expect(lastListQuery(api)).toEqual({
      page: '1',
      bacSiId: '999',
      chuyenKhoaId: '77',
    });
    fireEvent.click(
      screen.getByRole('button', { name: LIST_TEXT.clearFilters }),
    );
    await waitFor(() => expect(currentUrl()).toBe(LIST_PATH));
    expect(lastListQuery(api)).toEqual({ page: '1' });
  });
});

describe('giá trị sai hay lạ trên URL', () => {
  const GARBAGE =
    'trangThai=XoaTatCa&hoSoNguoiThanId=banthan&bacSiId=1e3&chuyenKhoaId=0&tuNgay=2026-13-45&denNgay=abc&trang=-1&q=CP2026&page=7&pageSize=999&thanhToan=DaThu';

  it('LHL-27 mọi giá trị sai dạng bị bỏ như không có: MỘT lần tải chỉ có `page=1`, không lỗi, ô tìm trống (`q` trên URL không được đọc)', async () => {
    const { api } = renderListPage({
      path: `${LIST_PATH}?${GARBAGE}`,
      before: twelveAppointments,
    });
    await loaded();

    expect(listQueries(api)).toEqual([{ page: '1' }]);
    expect(searchBox()).toHaveValue('');
    expect(tab(/^Tất cả/)).toHaveAttribute('aria-pressed', 'true');
    expect(field('Người khám')).toHaveValue('');
    expect(
      screen.getByRole('heading', { level: 1, name: LIST_TEXT.title }),
    ).toBeInTheDocument();
  });

  it('LHL-27 đổi một bộ lọc thì URL được ghi lại SẠCH: khoá rác và `q` trên URL cũ biến mất', async () => {
    renderListPage({
      path: `${LIST_PATH}?${GARBAGE}`,
      before: twelveAppointments,
    });
    await loaded();

    fireEvent.click(tab(/^Hoàn thành/));
    await waitFor(() =>
      expect(currentUrl()).toBe(`${LIST_PATH}?trangThai=HoanThanh`),
    );
  });

  it.each([
    ['`trang` quá 5 chữ số', 'trang=99999999999', { page: '1' }],
    ['`trang` bằng 0', 'trang=0', { page: '1' }],
    [
      '`trangThai` không có (kể cả `DaDoiLich`)',
      'trangThai=DaDoiLich',
      { page: '1' },
    ],
    [
      '`Đến ngày` trước `Từ ngày` (bỏ cả hai)',
      'tuNgay=2026-10-20&denNgay=2026-10-10',
      { page: '1' },
    ],
    ['ngày không có thật', 'tuNgay=2026-02-30', { page: '1' }],
    [
      'đúng dạng nên giữ, chỉ một đầu ngày',
      'tuNgay=2026-10-20',
      { page: '1', tuNgay: '2026-10-20' },
    ],
  ])(
    'LHL-27 %s ⇒ truy vấn gửi đi đúng như mong đợi, không có giá trị lạ',
    async (_name, search, expected) => {
      const { api } = renderListPage({
        path: `${LIST_PATH}?${search}`,
        before: twelveAppointments,
      });
      await loaded();
      expect(listQueries(api)).toEqual([expected]);
    },
  );

  it('LHL-27 `trang` hợp lệ nhưng vượt cuối ⇒ về trang cuối còn dữ liệu (đúng một yêu cầu thêm), URL theo trang cuối', async () => {
    const { api } = renderListPage({
      path: `${LIST_PATH}?trangThai=HoanThanh&trang=99`,
      before: twelveAppointments,
    });
    await loaded();

    await waitFor(() =>
      expect(listQueries(api).map((query) => query.page)).toEqual(['99', '2']),
    );
    expect(currentUrl()).toBe(`${LIST_PATH}?trangThai=HoanThanh&trang=2`);
  });
});

describe('đổi bộ lọc ghi URL', () => {
  it('LHL-28 chọn thẻ, hồ sơ, bác sĩ, chuyên khoa, hai ngày rồi sang trang ⇒ URL có đúng các khoá đó theo thứ tự cố định; KHÔNG có `q`', async () => {
    renderListPage({ before: twelveAppointments });
    await loaded();
    await optionsLoaded();

    fireEvent.click(tab(/^Hoàn thành/));
    fireEvent.change(field('Người khám'), { target: { value: '12' } });
    fireEvent.change(field('Bác sĩ'), { target: { value: '5' } });
    fireEvent.change(field('Chuyên khoa'), { target: { value: '1' } });
    fireEvent.change(field('Từ ngày'), { target: { value: '2026-10-01' } });
    fireEvent.change(field('Đến ngày'), { target: { value: '2026-10-31' } });
    await waitFor(() =>
      expect(currentUrl()).toBe(
        `${LIST_PATH}?trangThai=HoanThanh&hoSoNguoiThanId=12&bacSiId=5&chuyenKhoaId=1&tuNgay=2026-10-01&denNgay=2026-10-31`,
      ),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Trang sau' }));
    await waitFor(() => expect(currentUrl()).toBe(`${LIST_PATH}${FULL_URL}`));
  });

  it('LHL-28 giá trị mặc định KHÔNG được ghi: chọn rồi bỏ lại `Tất cả` ⇒ URL sạch; chọn thẻ `Tất cả` ⇒ URL sạch', async () => {
    renderListPage({ before: twelveAppointments });
    await loaded();
    await optionsLoaded();

    fireEvent.click(tab(/^Hoàn thành/));
    await waitFor(() => expect(currentUrl()).toContain('trangThai=HoanThanh'));
    fireEvent.click(tab(/^Tất cả/));
    await waitFor(() => expect(currentUrl()).toBe(LIST_PATH));

    fireEvent.change(field('Bác sĩ'), { target: { value: '5' } });
    await waitFor(() => expect(currentUrl()).toBe(`${LIST_PATH}?bacSiId=5`));
    fireEvent.change(field('Bác sĩ'), { target: { value: '' } });
    await waitFor(() => expect(currentUrl()).toBe(LIST_PATH));
  });

  it('LHL-28 đổi bộ lọc khi đang ở trang 2 ⇒ về trang 1: URL mất `trang`, yêu cầu kế tiếp là page=1', async () => {
    const { api } = renderListPage({
      path: `${LIST_PATH}?trangThai=HoanThanh&trang=2`,
      before: twelveAppointments,
    });
    await loaded();
    await optionsLoaded();

    fireEvent.change(field('Bác sĩ'), { target: { value: '5' } });
    await waitFor(() =>
      expect(currentUrl()).toBe(`${LIST_PATH}?trangThai=HoanThanh&bacSiId=5`),
    );
    expect(listQueries(api).map((query) => query.page)).toEqual(['2', '1']);
  });

  it('LHL-29 mọi lần đổi dùng `replace`: không thêm mục lịch sử, nên lùi một bước là RA KHỎI danh sách chứ không về "bộ lọc trước"', async () => {
    const { router } = renderListJourney({ before: twelveAppointments });
    await loaded();
    await optionsLoaded();

    fireEvent.click(tab(/^Hoàn thành/));
    await waitFor(() =>
      expect(router.state.location.search).toBe('?trangThai=HoanThanh'),
    );
    expect(router.state.historyAction).toBe('REPLACE');
    fireEvent.change(field('Bác sĩ'), { target: { value: '5' } });
    await waitFor(() =>
      expect(router.state.location.search).toBe(
        '?trangThai=HoanThanh&bacSiId=5',
      ),
    );
    expect(router.state.historyAction).toBe('REPLACE');
    fireEvent.click(screen.getByRole('button', { name: 'Trang sau' }));
    await waitFor(() =>
      expect(router.state.location.search).toBe(
        '?trangThai=HoanThanh&bacSiId=5&trang=2',
      ),
    );
    expect(router.state.historyAction).toBe('REPLACE');

    await act(async () => {
      await router.navigate(-1);
    });
    expect(router.state.location.pathname).toBe('/');
  });

  it('LHL-30 `Đến ngày` trước `Từ ngày` ⇒ KHÔNG ghi URL và KHÔNG gọi API; sửa lại hợp lệ thì ghi và gọi', async () => {
    const { api } = renderListPage({ before: twelveAppointments });
    await loaded();

    fireEvent.change(field('Từ ngày'), { target: { value: '2026-10-20' } });
    await waitFor(() =>
      expect(currentUrl()).toBe(`${LIST_PATH}?tuNgay=2026-10-20`),
    );
    const calls = listQueries(api).length;

    fireEvent.change(field('Đến ngày'), { target: { value: '2026-10-10' } });
    expect(await screen.findByRole('alert')).toHaveTextContent(
      LIST_TEXT.dateOrder,
    );
    expect(currentUrl()).toBe(`${LIST_PATH}?tuNgay=2026-10-20`);
    expect(listQueries(api)).toHaveLength(calls);

    fireEvent.change(field('Đến ngày'), { target: { value: '2026-10-25' } });
    await waitFor(() =>
      expect(currentUrl()).toBe(
        `${LIST_PATH}?tuNgay=2026-10-20&denNgay=2026-10-25`,
      ),
    );
    expect(lastListQuery(api)).toMatchObject({
      tuNgay: '2026-10-20',
      denNgay: '2026-10-25',
    });
  });
});

describe('ô tìm chữ `q` không lên URL', () => {
  it('LHL-31 gõ và áp dụng `q` ở trang 2 ⇒ về trang 1 (URL mất `trang`), `q` KHÔNG vào URL; chỉ MỘT yêu cầu thêm (không có yêu cầu thừa "q mới + trang cũ")', async () => {
    const { api } = renderListPage({
      path: `${LIST_PATH}?trangThai=HoanThanh&trang=2`,
      before: twelveAppointments,
    });
    await loaded();
    const before = listQueries(api).length;

    typeSearch('CP2026');
    fireEvent.keyDown(searchBox(), { key: 'Enter' });
    await waitFor(() =>
      expect(currentUrl()).toBe(`${LIST_PATH}?trangThai=HoanThanh`),
    );
    await waitFor(() =>
      expect(lastListQuery(api)).toEqual({
        page: '1',
        trangThai: 'HoanThanh',
        q: 'CP2026',
      }),
    );
    expect(listQueries(api)).toHaveLength(before + 1);
    expect(currentUrl()).not.toContain('CP2026');
  });

  it('LHL-31 gõ `q` khi URL chưa có bộ lọc nào ⇒ URL vẫn là đường dẫn trần', async () => {
    const { api } = renderListPage({ before: twelveAppointments });
    await loaded();

    typeSearch('Nguyễn');
    fireEvent.keyDown(searchBox(), { key: 'Enter' });
    await waitFor(() => expect(lastListQuery(api)?.q).toBe('Nguyễn'));
    expect(currentUrl()).toBe(LIST_PATH);
  });

  it('LHL-32 `Xóa bộ lọc` làm sạch URL, xoá cả ô tìm và chữ ngày; chỉ MỘT yêu cầu thêm với truy vấn trần', async () => {
    const { api } = renderListPage({
      path: `${LIST_PATH}${FULL_URL}`,
      before: twelveAppointments,
    });
    await loaded();
    await optionsLoaded();
    typeSearch('CP2026');
    fireEvent.keyDown(searchBox(), { key: 'Enter' });
    await waitFor(() => expect(lastListQuery(api)?.q).toBe('CP2026'));
    const before = listQueries(api).length;

    fireEvent.click(
      screen.getAllByRole('button', { name: LIST_TEXT.clearFilters })[0],
    );
    await waitFor(() => expect(currentUrl()).toBe(LIST_PATH));
    await waitFor(() => expect(listQueries(api)).toHaveLength(before + 1));
    expect(lastListQuery(api)).toEqual({ page: '1' });
    expect(searchBox()).toHaveValue('');
    expect(field('Từ ngày')).toHaveValue('');
    expect(field('Người khám')).toHaveValue('');
    expect(tab(/^Tất cả/)).toHaveAttribute('aria-pressed', 'true');
  });
});

// Bấm `Chi tiết` rồi quay lại (Đại chốt 14/12/2026): danh sách ở trang 2, thẻ `Đã xác nhận`, người khám `Bản thân`, từ ngày 01/10/2026, đang có `q`. Chi tiết chỉ có lịch `DETAIL_CODE` nên
// lịch đó đứng ở trang 2 (cỡ trang 2: lịch thứ ba)
function journeyData(fake: Fake) {
  fake.appointments = [
    makeAppointment({ maLichHen: 'CP20261000001' }),
    makeAppointment({ maLichHen: 'CP20261000002' }),
    makeAppointment({ maLichHen: DETAIL_CODE }),
    makeAppointment({ maLichHen: 'CP20261000004' }),
    makeAppointment({ maLichHen: 'CP20261000005' }),
  ];
  fake.pageSize = 2;
  fake.relatives = RELATIVES;
  fake.doctors = DOCTORS;
  fake.specialties = SPECIALTIES;
}

const JOURNEY_SEARCH =
  '?trangThai=DaXacNhan&hoSoNguoiThanId=BanThan&tuNgay=2026-10-01&trang=2';

// Chờ trang chi tiết hiện đủ VÀ thẻ hồ sơ khám của nó tải xong, trong MỘT lần chờ. Lịch `Hoàn thành` gọi thêm API hồ sơ khám (thẻ "Đang tải hồ sơ khám...") sau khi chi tiết tải xong; chờ từng bước riêng thì lần
// cập nhật cuối của thẻ này rơi vào lượt xả thêm của `findBy` (test/setup.ts) và React báo thiếu `act`. Khung trang có tiêu đề ngay khi đang tải nên phải chờ thẻ tóm tắt (chỉ có khi chi tiết đã tải xong).
async function detailOpened() {
  await waitFor(() => {
    expect(
      screen.getByRole('region', { name: DETAIL_TEXT.summary }),
    ).toBeInTheDocument();
    expect(screen.queryAllByText(/Đang tải hồ sơ khám/)).toHaveLength(0);
  });
}

async function openDetailFromFilteredPageTwo(notFound = false) {
  const view = renderListJourney({ before: journeyData });
  await loaded();
  await optionsLoaded();
  fireEvent.click(tab(/^Đã xác nhận/));
  fireEvent.change(field('Người khám'), { target: { value: 'BanThan' } });
  fireEvent.change(field('Từ ngày'), { target: { value: '2026-10-01' } });
  typeSearch('CP2026');
  fireEvent.keyDown(searchBox(), { key: 'Enter' });
  await waitFor(() => expect(lastListQuery(view.api)?.q).toBe('CP2026'));
  fireEvent.click(screen.getByRole('button', { name: 'Trang sau' }));
  await screen.findByText('Trang 2 / 3');
  await waitFor(() =>
    expect(view.router.state.location.search).toBe(JOURNEY_SEARCH),
  );

  // `detail = null` ⇒ chi tiết giả trả 404 `KHONG_TIM_THAY`
  if (notFound) view.detail.detail = null;
  fireEvent.click(screen.getByRole('link', { name: new RegExp(DETAIL_CODE) }));
  if (notFound)
    await screen.findByRole('heading', { level: 1, name: DETAIL_TEXT.title });
  else await detailOpened();
  return view;
}

// Truy vấn của danh sách khi khôi phục: đủ bộ lọc và trang, KHÔNG có `q`
const RESTORED_QUERY = {
  page: '2',
  trangThai: 'DaXacNhan',
  hoSoNguoiThanId: 'BanThan',
  tuNgay: '2026-10-01',
};

function expectRestored(view: ReturnType<typeof renderListJourney>) {
  expect(view.router.state.location.pathname).toBe(LIST_PATH);
  expect(view.router.state.location.search).toBe(JOURNEY_SEARCH);
  expect(lastListQuery(view.api)).toEqual(RESTORED_QUERY);
  expect(tab(/^Đã xác nhận/)).toHaveAttribute('aria-pressed', 'true');
  expect(field('Người khám')).toHaveValue('BanThan');
  expect(field('Từ ngày')).toHaveValue('01/10/2026');
  expect(screen.getByText('Trang 2 / 3')).toBeInTheDocument();
  // `q` ở lại bộ nhớ của trang cũ: ô tìm TRỐNG sau khi quay lại
  expect(searchBox()).toHaveValue('');
}

describe('chọn lọc, vào chi tiết, quay lại', () => {
  it('LHL-33 nút `Lịch hẹn của tôi` ở trang chi tiết ⇒ danh sách giữ thẻ, hồ sơ, ngày, trang; ô tìm trống; truy vấn không có `q`', async () => {
    const view = await openDetailFromFilteredPageTwo();
    const back = screen.getByRole('link', { name: DETAIL_TEXT.backToList });
    expect(back).toHaveAttribute('href', `${LIST_PATH}${JOURNEY_SEARCH}`);

    fireEvent.click(back);
    await loaded();
    expectRestored(view);
  });

  it('LHL-33 nút Back của trình duyệt (lùi một bước) ⇒ cùng kết quả: bộ lọc và trang còn nguyên, ô tìm trống', async () => {
    const view = await openDetailFromFilteredPageTwo();

    await act(async () => {
      await view.router.navigate(-1);
    });
    await loaded();
    expectRestored(view);
  });

  it('LHL-33 tải lại (mở lại đúng URL) ⇒ vẫn còn bộ lọc và trang; ô tìm trống', async () => {
    const view = await openDetailFromFilteredPageTwo();
    await act(async () => {
      await view.router.navigate(-1);
    });
    await loaded();
    const url = `${LIST_PATH}${JOURNEY_SEARCH}`;
    view.unmount();
    cleanUpListPage();

    const reopened = renderListJourney({ before: journeyData, path: url });
    await loaded();
    expect(lastListQuery(reopened.api)).toEqual(RESTORED_QUERY);
    expect(searchBox()).toHaveValue('');
  });

  it('LHL-33 màn hẹp (thẻ lịch, 390 px): liên kết `Chi tiết` ở thẻ cũng mang bộ lọc và trang về chi tiết, nút quay lại khôi phục đúng', async () => {
    fakeMatchMedia(390);
    const view = renderListJourney({
      before: journeyData,
      path: `${LIST_PATH}${JOURNEY_SEARCH}`,
    });
    await loaded();

    fireEvent.click(
      screen.getByRole('link', { name: new RegExp(DETAIL_CODE) }),
    );
    await detailOpened();
    const back = screen.getByRole('link', { name: DETAIL_TEXT.backToList });
    expect(back).toHaveAttribute('href', `${LIST_PATH}${JOURNEY_SEARCH}`);

    fireEvent.click(back);
    await loaded();
    expectRestored(view);
  });

  it('LHL-33 chi tiết KHÔNG tìm thấy (lịch đã đổi, đã xoá) ⇒ cả liên kết ở khung trang lẫn liên kết trong thông báo đều về danh sách đã lọc', async () => {
    await openDetailFromFilteredPageTwo(true);
    await screen.findByText(DETAIL_TEXT.notFound);

    const links = screen.getAllByRole('link', { name: DETAIL_TEXT.backToList });
    expect(links).toHaveLength(2);
    for (const link of links)
      expect(link).toHaveAttribute('href', `${LIST_PATH}${JOURNEY_SEARCH}`);
  });

  it('LHL-34 mở thẳng chi tiết (email, thông báo: không có `state`) ⇒ nút quay lại về danh sách TRẦN', async () => {
    const view = renderListJourney({
      before: journeyData,
      path: patientAppointmentDetailPath(DETAIL_CODE),
    });
    await detailOpened();
    expect(
      screen.getByRole('link', { name: DETAIL_TEXT.backToList }),
    ).toHaveAttribute('href', LIST_PATH);

    fireEvent.click(screen.getByRole('link', { name: DETAIL_TEXT.backToList }));
    await loaded();
    expect(view.router.state.location.search).toBe('');
    expect(lastListQuery(view.api)).toEqual({ page: '1' });
  });

  it.each([
    ['không bắt đầu bằng `?`', 'trangThai=DaHuy'],
    ['địa chỉ ngoài', '//evil.example/x'],
    ['kiểu khác chuỗi', { search: '?trangThai=DaHuy' }],
  ])(
    'LHL-34 `state.listSearch` lạ (%s) ⇒ bị bỏ, nút quay lại về danh sách trần',
    async (_name, listSearch) => {
      const view = renderListJourney({
        before: journeyData,
        path: patientAppointmentDetailPath(DETAIL_CODE),
      });
      await detailOpened();
      await act(async () => {
        await view.router.navigate(patientAppointmentDetailPath(DETAIL_CODE), {
          state: { listSearch },
        });
      });
      expect(
        screen.getByRole('link', { name: DETAIL_TEXT.backToList }),
      ).toHaveAttribute('href', LIST_PATH);
    },
  );
});

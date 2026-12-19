import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  adminListQueries,
  adminRowCodes,
  BRANCH_SCOPE,
  cleanUpAdminAppointments,
  field,
  lastAdminListQuery,
  listLoaded,
  renderAdminAppointments,
  searchBox,
} from '../../../../router/admin-appointments-harness';
import {
  makeAdminAppointment,
  makeAdminAppointments,
} from '../../testing/fake-admin-api';
import { apiErrorResponse } from '../../testing/fake-appointment-list-api';
import { holdResponse } from '../../testing/appointment-detail-harness';
import { LIST_TEXT } from './list-messages';

// booking F10: trang "Lịch hẹn" của Quản trị viên (Figma `511:2`, `621:2`) với API giả và router thật. Mã AQL là [đề xuất] (PLAN booking mục 7.41). QT-01 = AQL-15, AQL-16 (và AQL-05).
// Mức W: trang với API giả (không gọi backend thật); jsdom không đo bố cục và tương phản thật nên phần đó là kiểm tay `M`.
const LIST_URL = '/admin/lich-hen';

afterEach(() => {
  vi.restoreAllMocks();
  cleanUpAdminAppointments();
});

const resetButtons = () =>
  screen.getAllByRole('button', { name: LIST_TEXT.clearFilters });
const pressed = (group: string) =>
  within(screen.getByRole('group', { name: group }))
    .getAllByRole('button')
    .filter((button) => button.getAttribute('aria-pressed') === 'true')
    .map((button) => button.textContent);
const press = (name: string) =>
  fireEvent.click(screen.getByRole('button', { name }));

const optionsOf = (select: HTMLElement) =>
  within(select)
    .getAllByRole('option')
    .map((option) => option.textContent);

describe('danh sách: tải đầu, đếm, cột', () => {
  it('AQL-01 tải đầu: h1 `Lịch hẹn`; MỘT GET chỉ có `page`; không ngày, `pageSize`, `thanhToan`, `chiNhanhId`; dòng đếm là `total` của API (không đếm lại `items`)', async () => {
    const { api } = renderAdminAppointments(LIST_URL, {
      before: (fake) => {
        fake.appointments = makeAdminAppointments(5);
        fake.pageSize = 2;
      },
    });
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Lịch hẹn' }),
    ).toBeVisible();
    await listLoaded();
    expect(adminListQueries(api)).toEqual([{ page: '1' }]);
    expect(api.writes()).toEqual([]);
    // 2 dòng trên trang nhưng total = 5
    expect(adminRowCodes()).toHaveLength(2);
    expect(screen.getByText('5 lịch hẹn phù hợp')).toBeInTheDocument();
  });

  it('AQL-02 bảng theo Figma `511:2`: bảy cột + cột `Chi tiết` (F12 thêm `Thanh toán`); không cột `Chi nhánh`, `Kênh`; ngày rồi giờ theo NGÀY Việt Nam; thứ tự dòng giữ NGUYÊN thứ tự API (giảm dần)', async () => {
    renderAdminAppointments(LIST_URL, {
      before: (fake) => {
        fake.appointments = [
          // 17:30 UTC ngày 19/10 đã là 00:30 ngày 20/10 ở Việt Nam
          makeAdminAppointment({
            maLichHen: 'CP20261020001',
            thoiGian: '2026-10-19T17:30:00.000Z',
          }),
          makeAdminAppointment({ maLichHen: 'CP20261018001' }),
          makeAdminAppointment({
            maLichHen: 'CP20261015001',
            thoiGian: '2026-10-15T02:00:00.000Z',
          }),
        ];
      },
    });
    const region = await listLoaded();
    const headers = within(region)
      .getAllByRole('columnheader')
      .map((header) => header.textContent);
    expect(headers).toEqual([
      'Mã lịch',
      'Ngày / Giờ',
      'Bệnh nhân',
      'Bác sĩ',
      'Dịch vụ',
      'Trạng thái',
      'Thanh toán',
      'Thao tác',
    ]);
    expect(headers.join(' ')).not.toMatch(/Chi nhánh|Kênh/);
    expect(adminRowCodes()).toEqual([
      'CP20261020001',
      'CP20261018001',
      'CP20261015001',
    ]);
    const first = within(region).getAllByRole('row')[1];
    const cells = within(first).getAllByRole('cell');
    // Ngày ngắn rồi giờ: "20/10" rồi "00:30"
    expect(cells[1].textContent).toBe('20/1000:30');
    expect(cells[4].textContent).toBe('Khám tim mạch');
    expect(within(first).getByText('Đã xác nhận')).toBeInTheDocument();
  });

  it('AQL-13 cột `Bệnh nhân`: người khám, SĐT của NGƯỜI ĐẶT; người khám khác người đặt thì thêm "Đặt bởi {tên}", cùng một người thì không', async () => {
    renderAdminAppointments(LIST_URL, {
      before: (fake) => {
        fake.appointments = [
          makeAdminAppointment({
            maLichHen: 'CP20261018001',
            nguoiKham: { hoTen: 'Trần Thị Con', laBanThan: false },
            nguoiDat: { hoTen: 'Trần Văn Cha', soDienThoai: '0911111111' },
          }),
          makeAdminAppointment({ maLichHen: 'CP20261018002' }),
        ];
      },
    });
    const region = await listLoaded();
    const [relative, own] = within(region).getAllByRole('row').slice(1);
    expect(within(relative).getByText('Trần Thị Con')).toBeInTheDocument();
    expect(within(relative).getByText('0911111111')).toBeInTheDocument();
    expect(
      within(relative).getByText('Đặt bởi Trần Văn Cha'),
    ).toBeInTheDocument();
    expect(within(own).queryByText(/Đặt bởi/)).toBeNull();
    expect(within(own).getByText('0901234567')).toBeInTheDocument();
  });

  it('AQL-02 mỗi dòng có liên kết `Chi tiết` tới TRANG chi tiết (tên truy cập kèm mã lịch, mã được mã hoá)', async () => {
    renderAdminAppointments(LIST_URL);
    await listLoaded();
    const link = screen.getByRole('link', {
      name: 'Chi tiết lịch hẹn CP20261018001',
    });
    expect(link).toHaveAttribute('href', '/admin/lich-hen/CP20261018001');
  });
});

// booking F12 (UI-04, UI-08, UI-09; Đại 14/11/2026): bộ lọc dựng lại theo hình học Figma `511:299` và cột `Thanh toán` SUY RA từ trạng thái và cọc. Mã UIF là [đề xuất] (PLAN booking mục 7.48).
// jsdom không đo bố cục nên thứ tự và cấu trúc DOM là bằng chứng ở mức W; số đo thật (rộng, cao, khoảng cách) là kiểm bằng trình duyệt ở TRACKING 3.42.
const follows = (before: HTMLElement, after: HTMLElement) =>
  Boolean(
    before.compareDocumentPosition(after) & Node.DOCUMENT_POSITION_FOLLOWING,
  );

describe('bộ lọc theo Figma 511:2 và cột Thanh toán (F12)', () => {
  it('UIF-08 hàng chính = tìm, thời gian khám, `Từ ngày`, `Đến ngày`, ca khám; hàng ô chọn = năm ô đúng thứ tự Figma rồi nút đặt lại (DMT-04: ô `Thanh toán` đã bỏ); ô tìm bo vừa; mỗi ô chọn có mũi tên tự vẽ', async () => {
    renderAdminAppointments(LIST_URL);
    await listLoaded();
    const row2 = [
      'Chi nhánh',
      'Chuyên khoa',
      'Bác sĩ',
      'Loại dịch vụ',
      'Trạng thái lịch',
    ].map((name) => screen.getByRole('combobox', { name }));
    // Đúng năm ô chọn trên trang và đúng thứ tự (so bằng danh tính phần tử, không so cấu trúc)
    const allBoxes = screen.getAllByRole('combobox');
    expect(allBoxes).toHaveLength(row2.length);
    allBoxes.forEach((box, index) => expect(box).toBe(row2[index]));
    for (let i = 1; i < row2.length; i += 1) {
      expect(follows(row2[i - 1], row2[i])).toBe(true);
    }
    // Hàng chính đứng TRƯỚC mọi ô chọn, đúng thứ tự Đại duyệt 11/12/2026
    const row1 = [
      searchBox(),
      screen.getByRole('group', { name: 'Thời gian khám' }),
      field('Từ ngày'),
      field('Đến ngày'),
      screen.getByRole('group', { name: 'Ca khám' }),
    ];
    for (let i = 1; i < row1.length; i += 1) {
      expect(follows(row1[i - 1], row1[i]), `ô thứ ${i + 1}`).toBe(true);
    }
    expect(follows(row1[row1.length - 1], row2[0])).toBe(true);
    // Năm ô chọn và nút đặt lại nằm chung MỘT hàng, nút đứng sau ô cuối (bề rộng từng ô: UIF-18 ở `ui-sizes.test.tsx`)
    const reset = screen.getByRole('button', { name: 'Đặt lại bộ lọc' });
    const selectRow = row2[0].closest('.flex-wrap');
    expect(selectRow).toBe(row2[4].closest('.flex-wrap'));
    expect(selectRow).toBe(reset.closest('.flex-wrap'));
    expect(selectRow?.children).toHaveLength(row2.length + 1);
    expect(follows(row2[4], reset)).toBe(true);
    // Nhãn nhìn thấy "Tìm kiếm" đứng trên ô tìm
    expect(screen.getByText('Tìm kiếm', { selector: 'p' })).toBeVisible();
    // Ô tìm của Quản trị viên bo vừa, không phải hình viên thuốc của Bệnh nhân
    expect(searchBox()).toHaveClass('rounded-xl');
    expect(searchBox()).not.toHaveClass('rounded-full');
    // Mũi tên tự vẽ: mỗi ô chọn có MỘT biểu tượng chỉ trang trí cạnh nó, và ô ẩn mũi tên gốc
    for (const box of row2) {
      expect(box).toHaveClass('appearance-none');
      expect(
        box.parentElement?.querySelectorAll('svg[aria-hidden="true"]'),
      ).toHaveLength(1);
    }
  });

  it('UIF-09 cột `Thanh toán` SUY RA từ trạng thái và cọc: `ChoThanhToan` ⇒ Chưa thanh toán; cọc lớn hơn 0 ⇒ Đã đặt cọc (kể cả `DaTiepDon`, `HoanThanh`, `VangMat`); cọc 0đ ⇒ Không cọc; `DaHuy` ⇒ dấu gạch; KHÔNG BAO GIỜ "Đã thanh toán đủ"', async () => {
    renderAdminAppointments(LIST_URL, {
      before: (fake) => {
        fake.appointments = [
          makeAdminAppointment({
            maLichHen: 'CP1',
            trangThai: 'ChoThanhToan',
            tienCoc: '100000.00',
          }),
          makeAdminAppointment({
            maLichHen: 'CP2',
            trangThai: 'DaXacNhan',
            tienCoc: '100000.00',
          }),
          makeAdminAppointment({
            maLichHen: 'CP3',
            trangThai: 'DaXacNhan',
            tienCoc: '0.00',
          }),
          makeAdminAppointment({
            maLichHen: 'CP4',
            trangThai: 'DaHuy',
            tienCoc: '100000.00',
          }),
          makeAdminAppointment({
            maLichHen: 'CP5',
            trangThai: 'HoanThanh',
            tienCoc: '100000.00',
          }),
          makeAdminAppointment({
            maLichHen: 'CP6',
            trangThai: 'DaTiepDon',
            tienCoc: '100000.00',
          }),
          makeAdminAppointment({
            maLichHen: 'CP7',
            trangThai: 'VangMat',
            tienCoc: '100000.00',
          }),
        ];
      },
    });
    const region = await listLoaded();
    const payments = within(region)
      .getAllByRole('row')
      .slice(1)
      .map((row) => within(row).getAllByRole('cell')[6].textContent);
    expect(payments).toEqual([
      'Chưa thanh toán',
      'Đã đặt cọc',
      'Không cọc',
      '—Không áp dụng',
      'Đã đặt cọc',
      'Đã đặt cọc',
      'Đã đặt cọc',
    ]);
    expect(screen.queryByText(/thanh toán đủ/i)).toBeNull();
  });

  it('UIF-09 DMT-04 không còn ô lọc `Thanh toán` (B4 không có tham số); cột `Thanh toán` của bảng giữ nguyên; không gửi `thanhToan`', async () => {
    const { api } = renderAdminAppointments(LIST_URL);
    const region = await listLoaded();
    expect(screen.queryByRole('combobox', { name: 'Thanh toán' })).toBeNull();
    expect(screen.queryByText(/chưa được triển khai/i)).toBeNull();
    expect(
      within(region).getByRole('columnheader', { name: 'Thanh toán' }),
    ).toBeVisible();
    fireEvent.change(
      screen.getByRole('combobox', { name: 'Trạng thái lịch' }),
      {
        target: { value: 'DaXacNhan' },
      },
    );
    await waitFor(() =>
      expect(lastAdminListQuery(api)).toMatchObject({ trangThai: 'DaXacNhan' }),
    );
    for (const query of adminListQueries(api)) {
      expect(query).not.toHaveProperty('thanhToan');
    }
  });
});

describe('ô tìm và hai ô ngày', () => {
  it('AQL-03 ô tìm `q`: 1 ký tự không gọi API; 2 ký tự gọi sau 300 ms với `q` đã cắt khoảng trắng', async () => {
    const { api } = renderAdminAppointments(LIST_URL);
    await listLoaded();
    expect(searchBox()).toHaveAttribute(
      'placeholder',
      'Mã lịch, tên bệnh nhân, số điện thoại...',
    );
    fireEvent.change(searchBox(), { target: { value: 'a' } });
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(adminListQueries(api)).toHaveLength(1);
    fireEvent.change(searchBox(), { target: { value: '  an  ' } });
    await waitFor(() => expect(lastAdminListQuery(api)?.q).toBe('an'));
    expect(adminListQueries(api)).toHaveLength(2);
  });

  it('AQL-04 `Từ ngày`, `Đến ngày` LUÔN hiện và mặc định trống (không gửi ngày); một đầu vẫn gửi; `Đến ngày` trước `Từ ngày` ⇒ không gọi API và báo dưới ô; sửa lại hợp lệ thì gọi', async () => {
    const { api } = renderAdminAppointments(LIST_URL);
    await listLoaded();
    expect(field('Từ ngày')).toHaveValue('');
    expect(field('Đến ngày')).toHaveValue('');
    expect(lastAdminListQuery(api)).toEqual({ page: '1' });

    fireEvent.change(field('Từ ngày'), { target: { value: '2026-10-20' } });
    await waitFor(() =>
      expect(lastAdminListQuery(api)).toEqual({
        page: '1',
        tuNgay: '2026-10-20',
      }),
    );
    const calls = adminListQueries(api).length;
    fireEvent.change(field('Đến ngày'), { target: { value: '2026-10-10' } });
    expect(
      await screen.findByText('Đến ngày phải sau hoặc bằng Từ ngày.'),
    ).toBeInTheDocument();
    expect(field('Đến ngày')).toHaveValue('10/10/2026');
    expect(adminListQueries(api)).toHaveLength(calls);

    fireEvent.change(field('Đến ngày'), { target: { value: '2026-10-25' } });
    await waitFor(() =>
      expect(lastAdminListQuery(api)).toEqual({
        page: '1',
        tuNgay: '2026-10-20',
        denNgay: '2026-10-25',
      }),
    );
    expect(
      screen.queryByText('Đến ngày phải sau hoặc bằng Từ ngày.'),
    ).toBeNull();
  });
});

describe('bốn ô chọn và Chi nhánh (QT-01)', () => {
  const withOptions = (
    fake: ReturnType<typeof renderAdminAppointments>['api'],
  ) => {
    fake.specialties = {
      items: [{ chuyenKhoaId: '2', ten: 'Tim mạch' }],
      total: 1,
      page: 1,
      pageSize: 100,
    };
    fake.doctors = {
      items: [{ bacSiId: '9007199254740993', hoTen: 'Nguyễn Minh Anh' }],
      total: 1,
      page: 1,
      pageSize: 100,
    };
    fake.services = { items: [{ dichVuKhamId: '31', ten: 'Khám tim mạch' }] };
    fake.branches = {
      items: [
        { chiNhanhId: '3', ten: 'CLINIX Chi nhánh Quận 3' },
        { chiNhanhId: '1', ten: 'CLINIX Chi nhánh Quận 1' },
      ],
      total: 2,
      page: 1,
      pageSize: 100,
    };
  };

  it('AQL-05 chọn chuyên khoa, bác sĩ (id lớn giữ đủ chữ số), loại dịch vụ, MỘT trạng thái ⇒ gửi đúng `chuyenKhoaId`, `bacSiId`, `dichVuKhamId`, `trangThai`; KHÔNG `pageSize`, `thanhToan`', async () => {
    const { api } = renderAdminAppointments(LIST_URL, {
      before: withOptions,
    });
    await listLoaded();
    expect(
      await screen.findByRole('option', { name: 'Tim mạch' }),
    ).toBeInTheDocument();
    fireEvent.change(field('Chuyên khoa'), { target: { value: '2' } });
    fireEvent.change(field('Bác sĩ'), {
      target: { value: '9007199254740993' },
    });
    fireEvent.change(field('Loại dịch vụ'), { target: { value: '31' } });
    fireEvent.change(field('Trạng thái lịch'), {
      target: { value: 'DaXacNhan' },
    });
    await waitFor(() =>
      expect(lastAdminListQuery(api)).toEqual({
        page: '1',
        trangThai: 'DaXacNhan',
        chuyenKhoaId: '2',
        bacSiId: '9007199254740993',
        dichVuKhamId: '31',
      }),
    );
    for (const query of adminListQueries(api)) {
      expect(Object.keys(query)).not.toContain('pageSize');
      expect(Object.keys(query)).not.toContain('thanhToan');
    }
    // Như Lễ tân: sáu trạng thái rồi `Đã đổi lịch` ở cuối, mục đầu là `Tất cả`
    expect(optionsOf(field('Trạng thái lịch'))).toEqual([
      'Tất cả',
      'Chờ thanh toán',
      'Đã xác nhận',
      'Đã tiếp đón',
      'Hoàn thành',
      'Đã hủy',
      'Vắng mặt',
      'Đã đổi lịch',
    ]);
  });

  it('AQL-15 Quản trị viên TOÀN HỆ THỐNG: `Chi nhánh` là ô chọn (tên đúng, từ `/public/branches`); chọn ⇒ gửi `chiNhanhId`; về `Tất cả` ⇒ không gửi', async () => {
    const { api } = renderAdminAppointments(LIST_URL, { before: withOptions });
    await listLoaded();
    const select = screen.getByRole('combobox', { name: 'Chi nhánh' });
    await screen.findByRole('option', { name: 'CLINIX Chi nhánh Quận 3' });
    expect(optionsOf(select)).toEqual([
      'Tất cả',
      'CLINIX Chi nhánh Quận 1',
      'CLINIX Chi nhánh Quận 3',
    ]);
    expect(lastAdminListQuery(api)).toEqual({ page: '1' });
    fireEvent.change(select, { target: { value: '3' } });
    await waitFor(() =>
      expect(lastAdminListQuery(api)).toEqual({ page: '1', chiNhanhId: '3' }),
    );
    fireEvent.change(select, { target: { value: '' } });
    await waitFor(() => expect(lastAdminListQuery(api)).toEqual({ page: '1' }));
    expect(api.callsTo('/public/branches')).toHaveLength(1);
  });

  it('AQL-16 Quản trị viên CHI NHÁNH: `Chi nhánh` là CHỮ cố định (ô chỉ đọc, không phải ô chọn), không gọi `/public/branches`, và KHÔNG BAO GIỜ gửi `chiNhanhId` (kể cả khi URL có `chiNhanhId`) qua tải đầu, đổi lọc, chuyển trang', async () => {
    const { api } = renderAdminAppointments(`${LIST_URL}?chiNhanhId=9`, {
      scope: BRANCH_SCOPE,
      before: (fake) => {
        withOptions(fake);
        fake.appointments = makeAdminAppointments(5);
        fake.pageSize = 2;
      },
    });
    await listLoaded();
    expect(screen.queryByRole('combobox', { name: 'Chi nhánh' })).toBeNull();
    const fixed = screen.getByLabelText<HTMLInputElement>('Chi nhánh');
    expect(fixed).toHaveValue('CLINIX Chi nhánh Quận 3');
    expect(fixed).toHaveAttribute('readonly');
    await screen.findByRole('option', { name: 'Tim mạch' });
    // Chuyển trang trước (đổi bộ lọc sau đó mới về trang 1)
    fireEvent.click(screen.getByRole('button', { name: 'Trang sau' }));
    await waitFor(() => expect(lastAdminListQuery(api)?.page).toBe('2'));
    fireEvent.change(field('Trạng thái lịch'), {
      target: { value: 'DaXacNhan' },
    });
    await waitFor(() =>
      expect(lastAdminListQuery(api)?.trangThai).toBe('DaXacNhan'),
    );
    for (const query of adminListQueries(api)) {
      expect(Object.keys(query)).not.toContain('chiNhanhId');
    }
    expect(api.callsTo('/public/branches')).toEqual([]);
  });
});

describe('trang, giữ bảng cũ, rỗng, lỗi', () => {
  it('AQL-06 đổi bộ lọc ⇒ về trang 1; chọn lại đúng giá trị đang chọn không gọi lại API', async () => {
    const { api } = renderAdminAppointments(LIST_URL, {
      before: (fake) => {
        fake.appointments = makeAdminAppointments(6);
        fake.pageSize = 2;
      },
    });
    await listLoaded();
    fireEvent.click(screen.getByRole('button', { name: 'Trang sau' }));
    await waitFor(() => expect(lastAdminListQuery(api)?.page).toBe('2'));
    fireEvent.change(field('Trạng thái lịch'), {
      target: { value: 'ChoThanhToan' },
    });
    await waitFor(() =>
      expect(lastAdminListQuery(api)).toEqual({
        page: '1',
        trangThai: 'ChoThanhToan',
      }),
    );
    const calls = adminListQueries(api).length;
    fireEvent.change(field('Trạng thái lịch'), {
      target: { value: 'ChoThanhToan' },
    });
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(adminListQueries(api)).toHaveLength(calls);
  });

  it('AQL-07 chuyển trang: `Trang X / Y` đúng, nút `Trước`/`Sau` vô hiệu ở biên, chỉ hiện từ hai trang', async () => {
    renderAdminAppointments(LIST_URL, {
      before: (fake) => {
        fake.appointments = makeAdminAppointments(5);
        fake.pageSize = 2;
      },
    });
    await listLoaded();
    expect(screen.getByText('Trang 1 / 3')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Trang trước' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Trang sau' }));
    expect(await screen.findByText('Trang 2 / 3')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Trang sau' }));
    expect(await screen.findByText('Trang 3 / 3')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Trang sau' })).toBeDisabled();
  });

  it('AQL-08 đổi bộ lọc khi yêu cầu mới còn treo: bảng của truy vấn trước vẫn hiện (`aria-busy`), không về "Đang tải"; bảng mới thay khi về', async () => {
    const held = holdResponse(
      () =>
        new Response(
          JSON.stringify({ items: [], total: 0, page: 1, pageSize: 20 }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
    );
    const { api } = renderAdminAppointments(LIST_URL);
    await listLoaded();
    api.failNext('list', held.override);
    fireEvent.change(field('Trạng thái lịch'), { target: { value: 'DaHuy' } });
    await waitFor(() => expect(adminListQueries(api)).toHaveLength(2));
    const region = screen.getByRole('region', {
      name: LIST_TEXT.resultsRegion,
    });
    expect(region.closest('[aria-busy="true"]')).not.toBeNull();
    expect(screen.queryByText(LIST_TEXT.loading)).toBeNull();
    held.release();
    expect(
      await screen.findByText('Không có lịch hẹn nào khớp bộ lọc.'),
    ).toBeInTheDocument();
  });

  it('AQL-09 rỗng ba câu: không lọc ⇒ "Chưa có lịch hẹn nào."; chỉ khoảng ngày ⇒ "trong khoảng ngày đã chọn"; có bộ lọc khác ⇒ "khớp bộ lọc" kèm `Đặt lại bộ lọc` đưa về mặc định', async () => {
    const { api } = renderAdminAppointments(LIST_URL, {
      before: (fake) => {
        fake.appointments = [];
      },
    });
    expect(
      await screen.findByText('Chưa có lịch hẹn nào.'),
    ).toBeInTheDocument();
    // Không lọc gì: chỉ có nút của thẻ lọc, đang mờ
    expect(resetButtons()).toHaveLength(1);
    expect(resetButtons()[0]).toBeDisabled();

    fireEvent.change(field('Từ ngày'), { target: { value: '2026-10-20' } });
    expect(
      await screen.findByText(
        'Không có lịch hẹn nào trong khoảng ngày đã chọn.',
      ),
    ).toBeInTheDocument();

    fireEvent.change(field('Trạng thái lịch'), { target: { value: 'DaHuy' } });
    expect(
      await screen.findByText('Không có lịch hẹn nào khớp bộ lọc.'),
    ).toBeInTheDocument();
    const clears = resetButtons();
    expect(clears).toHaveLength(2);
    fireEvent.click(clears[clears.length - 1]);
    await waitFor(() => expect(lastAdminListQuery(api)).toEqual({ page: '1' }));
    expect(field('Từ ngày')).toHaveValue('');
    expect(field('Trạng thái lịch')).toHaveValue('');
  });

  it('AQL-10 lỗi tải theo `maLoi`: `KHONG_DU_QUYEN` câu riêng không `Thử lại`; `maLoi` lạ cùng 500 ⇒ câu chung kèm `Thử lại` và bấm gọi lại đúng truy vấn', async () => {
    const first = renderAdminAppointments(LIST_URL, {
      before: (fake) => {
        fake.failNext('list', () => apiErrorResponse(403, 'KHONG_DU_QUYEN'));
      },
    });
    expect(
      await screen.findByText('Bạn không có quyền xem danh sách này.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Thử lại' })).toBeNull();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Lịch hẹn' }),
    ).toBeVisible();

    first.unmount();
    cleanUpAdminAppointments();
    const second = renderAdminAppointments(LIST_URL, {
      before: (fake) => {
        fake.failNext('list', () => apiErrorResponse(500, 'MA_LA_XYZ'));
      },
    });
    const retry = await screen.findByRole('button', { name: 'Thử lại' });
    expect(adminListQueries(second.api)).toHaveLength(1);
    fireEvent.click(retry);
    await listLoaded();
    expect(adminListQueries(second.api)).toEqual([
      { page: '1' },
      { page: '1' },
    ]);
    expect(adminListQueries(first.api)).toHaveLength(1);
  });
});

describe('nguồn ô chọn, kho trình duyệt, URL', () => {
  it('AQL-12 nguồn ô chọn: `/public/specialties`, `/public/doctors`, `/public/services`, `/public/branches` KHÔNG gắn token; `/admin/appointments` có token; lỗi một danh sách không chặn bảng và `Thử lại` tải lại nó', async () => {
    const { api } = renderAdminAppointments(LIST_URL, {
      before: (fake) => {
        fake.failNext('doctors', () => new Response('x', { status: 502 }));
      },
    });
    await listLoaded();
    for (const path of [
      '/public/specialties',
      '/public/doctors',
      '/public/services',
      '/public/branches',
    ]) {
      const calls = api.callsTo(path);
      expect(calls.length, path).toBeGreaterThan(0);
      expect(
        calls.every((call) => !call.hasToken),
        path,
      ).toBe(true);
    }
    expect(
      api.callsTo('/admin/appointments').every((call) => call.hasToken),
    ).toBe(true);
    expect(api.callsTo('/public/services')[0].query).toEqual({});
    expect(
      await screen.findByText('Không tải được danh sách bác sĩ.'),
    ).toBeInTheDocument();
    fireEvent.click(
      within(screen.getByText('Không tải được danh sách bác sĩ.')).getByRole(
        'button',
        { name: 'Thử lại' },
      ),
    );
    await waitFor(() => expect(api.callsTo('/public/doctors')).toHaveLength(2));
  });

  it('AQL-14 dữ liệu cá nhân: gõ SĐT vào ô tìm, đổi lọc, chuyển trang ⇒ `localStorage.length`, `sessionStorage.length` bằng 0, không cookie, không `console`, URL không chứa `q`', async () => {
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map(
      (method) => vi.spyOn(console, method).mockImplementation(() => {}),
    );
    const { api, router } = renderAdminAppointments(LIST_URL, {
      before: (fake) => {
        fake.appointments = makeAdminAppointments(5);
        fake.pageSize = 2;
      },
    });
    await listLoaded();
    fireEvent.change(searchBox(), { target: { value: '0901234567' } });
    await waitFor(() => expect(lastAdminListQuery(api)?.q).toBe('0901234567'));
    fireEvent.change(field('Trạng thái lịch'), { target: { value: 'DaHuy' } });
    await waitFor(() =>
      expect(lastAdminListQuery(api)?.trangThai).toBe('DaHuy'),
    );
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);
    expect(document.cookie).toBe('');
    for (const spy of spies) expect(spy).not.toHaveBeenCalled();
    const { pathname, search } = router.state.location;
    expect(`${pathname}${search}`).not.toContain('0901234567');
    // URL THẬT của cửa sổ (không chỉ URL của router bộ nhớ): lịch sử trình duyệt không được nhận `q`
    expect(window.location.href).not.toContain('0901234567');
  });

  it('AQL-17 bộ lọc KHÔNG cá nhân được ghi lên URL, `q` KHÔNG; `Đặt lại bộ lọc` làm sạch URL', async () => {
    const { api, router } = renderAdminAppointments(LIST_URL);
    await listLoaded();
    fireEvent.change(field('Trạng thái lịch'), { target: { value: 'DaHuy' } });
    fireEvent.change(field('Từ ngày'), { target: { value: '2026-10-01' } });
    await waitFor(() =>
      expect(router.state.location.search).toBe(
        '?trangThai=DaHuy&tuNgay=2026-10-01',
      ),
    );
    fireEvent.change(searchBox(), { target: { value: 'Nguyễn' } });
    await waitFor(() => expect(lastAdminListQuery(api)?.q).toBe('Nguyễn'));
    expect(router.state.location.search).not.toContain('Nguy');
    // Bảng rỗng (lịch mẫu là `Đã xác nhận`, đang lọc `Đã hủy`): có hai nút đặt lại (thẻ lọc và câu rỗng), bấm nút đầu
    fireEvent.click(resetButtons()[0]);
    await waitFor(() => expect(router.state.location.search).toBe(''));
  });

  it('AQL-17 mở lại với bộ lọc trên URL: truy vấn và các ô khôi phục đúng', async () => {
    const reopened = renderAdminAppointments(
      `${LIST_URL}?trangThai=DaHuy&bacSiId=12&tuNgay=2026-10-01&denNgay=2026-10-31&page=1`,
    );
    // Bảng rỗng (lịch mẫu `Đã xác nhận` không khớp `Đã hủy`): chờ truy vấn thay vì chờ bảng
    await waitFor(() => expect(adminListQueries(reopened.api)).toHaveLength(1));
    expect(lastAdminListQuery(reopened.api)).toEqual({
      page: '1',
      trangThai: 'DaHuy',
      bacSiId: '12',
      tuNgay: '2026-10-01',
      denNgay: '2026-10-31',
    });
    expect(field('Trạng thái lịch')).toHaveValue('DaHuy');
    expect(field('Từ ngày')).toHaveValue('01/10/2026');
  });

  it('AQL-17 giá trị sai hay lạ trên URL (trạng thái, id, ngày, trang, `pageSize`, `thanhToan`) bị bỏ như không có', async () => {
    const garbage = renderAdminAppointments(
      `${LIST_URL}?trangThai=XoaTatCa&chuyenKhoaId=0&bacSiId=1e3&tuNgay=2026-13-45&denNgay=abc&page=-1&pageSize=999&thanhToan=DaThu`,
    );
    await listLoaded();
    expect(adminListQueries(garbage.api)).toEqual([{ page: '1' }]);
  });
});

// Bộ lọc làm lại theo hình Đại duyệt 11/12/2026. 10:00 ngày 18/10/2026 (Chủ nhật) giờ Việt Nam: tuần này là 12/10 đến 18/10, tháng này là 01/10 đến 31/10
const setSunday = () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-10-18T03:00:00.000Z'));
};

describe('thời gian khám, ca khám, đặt lại bộ lọc', () => {
  afterEach(() => vi.useRealTimers());

  it('AQL-18 mốc `Thời gian khám` đặt `Từ ngày`, `Đến ngày`; `Tất cả` xoá hai ô; nút sáng suy từ khoảng đang áp dụng; URL không có khoá riêng cho mốc', async () => {
    setSunday();
    const { api, router } = renderAdminAppointments(LIST_URL);
    await listLoaded();
    expect(pressed('Thời gian khám')).toEqual(['Tất cả']);

    for (const [name, tuNgay, denNgay] of [
      ['Hôm nay', '2026-10-18', '2026-10-18'],
      ['Tuần này', '2026-10-12', '2026-10-18'],
      ['Tháng này', '2026-10-01', '2026-10-31'],
    ]) {
      press(name);
      await waitFor(() =>
        expect(lastAdminListQuery(api)).toEqual({
          page: '1',
          tuNgay,
          denNgay,
        }),
      );
      expect(router.state.location.search).toBe(
        `?tuNgay=${tuNgay}&denNgay=${denNgay}`,
      );
      expect(pressed('Thời gian khám')).toEqual([name]);
    }
    expect(field('Từ ngày')).toHaveValue('01/10/2026');
    expect(field('Đến ngày')).toHaveValue('31/10/2026');

    // Tự gõ một khoảng không trùng mốc nào: không nút nào sáng
    fireEvent.change(field('Đến ngày'), { target: { value: '2026-10-20' } });
    await waitFor(() =>
      expect(lastAdminListQuery(api)?.denNgay).toBe('2026-10-20'),
    );
    expect(pressed('Thời gian khám')).toEqual([]);

    press('Tất cả');
    await waitFor(() => expect(lastAdminListQuery(api)).toEqual({ page: '1' }));
    expect(router.state.location.search).toBe('');
    expect(field('Từ ngày')).toHaveValue('');
    expect(pressed('Thời gian khám')).toEqual(['Tất cả']);
  });

  it('AQL-18 bấm một mốc bỏ khoảng ngày đang gõ dở (sai thứ tự), kể cả mốc đang sáng', async () => {
    setSunday();
    const { api } = renderAdminAppointments(LIST_URL);
    await listLoaded();
    press('Hôm nay');
    await waitFor(() =>
      expect(lastAdminListQuery(api)?.tuNgay).toBe('2026-10-18'),
    );
    fireEvent.change(field('Đến ngày'), { target: { value: '2026-10-01' } });
    expect(
      await screen.findByText('Đến ngày phải sau hoặc bằng Từ ngày.'),
    ).toBeInTheDocument();
    press('Hôm nay');
    expect(
      screen.queryByText('Đến ngày phải sau hoặc bằng Từ ngày.'),
    ).toBeNull();
    expect(field('Đến ngày')).toHaveValue('18/10/2026');
  });

  it('AQL-19 `Ca khám` gửi `ca`, ghi URL, `Cả ngày` bỏ `ca`; không có `Tối`; URL `ca=CaToi` bị bỏ; Quản trị viên Chi nhánh cũng lọc được', async () => {
    const { api, router } = renderAdminAppointments(`${LIST_URL}?ca=CaToi`, {
      scope: BRANCH_SCOPE,
    });
    await listLoaded();
    expect(lastAdminListQuery(api)).toEqual({ page: '1' });
    expect(pressed('Ca khám')).toEqual(['Cả ngày']);
    expect(screen.queryByRole('button', { name: /Tối/ })).toBeNull();

    press('Chiều');
    await waitFor(() =>
      expect(lastAdminListQuery(api)).toEqual({ page: '1', ca: 'CaChieu' }),
    );
    expect(router.state.location.search).toBe('?ca=CaChieu');
    expect(pressed('Ca khám')).toEqual(['Chiều']);
    press('Sáng');
    await waitFor(() => expect(lastAdminListQuery(api)?.ca).toBe('CaSang'));
    press('Cả ngày');
    await waitFor(() => expect(lastAdminListQuery(api)).toEqual({ page: '1' }));
    expect(router.state.location.search).toBe('');
  });

  it('AQL-20 `Đặt lại bộ lọc` đếm từng bộ lọc (hai ô ngày là một), đưa mọi ô và URL về mặc định', async () => {
    const { api, router } = renderAdminAppointments(LIST_URL);
    await listLoaded();
    expect(resetButtons()[0]).toBeDisabled();

    fireEvent.change(field('Từ ngày'), { target: { value: '2026-10-01' } });
    fireEvent.change(field('Đến ngày'), { target: { value: '2026-10-31' } });
    await waitFor(() =>
      expect(resetButtons()[0]).toHaveAccessibleDescription(
        '1 bộ lọc đang bật',
      ),
    );
    press('Sáng');
    fireEvent.change(searchBox(), { target: { value: 'Nguyễn' } });
    await waitFor(() =>
      expect(resetButtons()[0]).toHaveAccessibleDescription(
        '3 bộ lọc đang bật',
      ),
    );

    fireEvent.click(resetButtons()[0]);
    await waitFor(() => expect(router.state.location.search).toBe(''));
    await waitFor(() => expect(lastAdminListQuery(api)).toEqual({ page: '1' }));
    expect(searchBox()).toHaveValue('');
    expect(field('Từ ngày')).toHaveValue('');
    expect(pressed('Ca khám')).toEqual(['Cả ngày']);
    expect(resetButtons()[0]).toBeDisabled();
  });
});

import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeMatchMedia } from '../../../../test/fake-match-media';
import {
  makeAppointment,
  makeAppointments,
} from '../../testing/fake-appointment-list-api';
import {
  appointmentCards,
  cleanUpListPage,
  field,
  lastListQuery,
  listQueries,
  loaded,
  renderListPage,
  searchBox,
  tab,
  typeSearch,
} from '../../testing/appointment-list-harness';
import { LIST_TEXT } from './list-messages';

// "Lịch hẹn của tôi" ở màn hẹp (Đại chốt 02/12/2026: HD-01 thẻ dưới 768 px, HD-02 nút "Bộ lọc" dưới 1024 px, HD-03 liên kết "Xóa bộ lọc" cạnh dòng
// đếm, HD-05 thẻ trạng thái một hàng vuốt ngang). Mã UIDS là [đề xuất]. Bề rộng do `fakeMatchMedia` quyết (`css: false`); đo thật ở Chromium. Dữ liệu giả.
const RELATIVES = {
  items: [{ hoSoNguoiThanId: '12', hoTen: 'Bé Na', trangThaiHieuLuc: true }],
};

// happy-dom không bảo đảm có `scrollIntoView`: gắn bản giả để đếm lời gọi, trả lại sau mỗi ca
const originalScrollIntoView = HTMLElement.prototype.scrollIntoView;
const scrollIntoView = vi.fn();

beforeEach(() => {
  scrollIntoView.mockClear();
  HTMLElement.prototype.scrollIntoView = scrollIntoView;
});

afterEach(() => {
  HTMLElement.prototype.scrollIntoView = originalScrollIntoView;
  cleanUpListPage();
});

function renderAt(
  width: number,
  appointments: unknown[] = makeAppointments(3),
) {
  const media = fakeMatchMedia(width);
  const view = renderListPage({
    before: (api) => {
      api.appointments = appointments;
      api.relatives = RELATIVES;
    },
  });
  return { media, ...view };
}

const filterToggle = () =>
  screen.getByRole('button', { name: /^Bộ lọc( \d+)?$/ });
const queryFilterToggle = () =>
  screen.queryByRole('button', { name: /^Bộ lọc( \d+)?$/ });
const clearButtons = () =>
  screen.queryAllByRole('button', { name: LIST_TEXT.clearFilters });
const statusGroup = () =>
  screen.getByRole('group', { name: LIST_TEXT.statusGroup });

const FILTER_LABELS = [
  'Người khám',
  'Bác sĩ',
  'Chuyên khoa',
  'Từ ngày',
  'Đến ngày',
];

describe('HD-01 thẻ lịch ở màn dưới 768 px', () => {
  it('UIDS-01, UICD-08 390 px: không có bảng; mỗi thẻ đủ ngày giờ, chức danh và bác sĩ, chuyên khoa, người khám, giá và cọc, chip, mã và liên kết Chi tiết; đúng thứ tự API', async () => {
    renderAt(390, [
      makeAppointment({
        maLichHen: 'CP20261020001',
        trangThai: 'ChoThanhToan',
        thoiGian: '2026-10-20T01:00:00.000Z',
      }),
      makeAppointment({
        maLichHen: 'CP20261018002',
        trangThai: 'HoanThanh',
        thoiGian: '2026-10-17T17:30:00.000Z',
        bacSi: 'Lê Thảo Vy',
        chucDanhBacSi: 'BS_CKII',
        chuyenKhoa: 'Nhi khoa',
        giaSnapshot: '250000.00',
        tienCoc: '50000.00',
      }),
    ]);
    const region = await loaded();

    expect(screen.queryByRole('table')).toBeNull();
    // Vùng thẻ không cuộn ngang nên không nhận Tab như vùng bảng
    expect(region).not.toHaveAttribute('tabindex');

    const [first, second, ...rest] = appointmentCards();
    expect(rest).toHaveLength(0);
    for (const text of [
      'Thứ 3, 20/10/2026',
      '08:00',
      'ThS.BS Nguyễn Minh Anh · Tim mạch',
      'Nguyễn Văn A',
      'Giá khám 300.000đ · Cọc yêu cầu 100.000đ',
      'Chờ thanh toán',
      'CP20261020001',
    ]) {
      expect(first).toHaveTextContent(text);
    }
    // 17:30 UTC đã là 00:30 hôm sau ở Việt Nam
    for (const text of [
      'Chủ nhật, 18/10/2026',
      '00:30',
      'BS.CKII Lê Thảo Vy · Nhi khoa',
      'Giá khám 250.000đ · Cọc yêu cầu 50.000đ',
      'Hoàn thành',
      'CP20261018002',
    ]) {
      expect(second).toHaveTextContent(text);
    }

    // Dáng theo Make: ngày và giờ là hai dòng riêng, quan hệ nằm dòng dưới tên người khám (không còn nối bằng dấu ·)
    for (const line of [
      'Thứ 3, 20/10/2026',
      '08:00',
      'Nguyễn Văn A',
      'Bản thân',
    ]) {
      expect(within(first).getByText(line).tagName).toBe('P');
    }
    expect(first).not.toHaveTextContent('20/10/2026 · 08:00');
    expect(first).not.toHaveTextContent('Nguyễn Văn A · Bản thân');
    // Năm dòng có biểu tượng trang trí (lịch, đồng hồ, ống nghe, người, ví), đều ẩn với trình đọc màn hình
    expect(first.querySelectorAll('svg')).toHaveLength(5);
    expect(first.querySelectorAll('svg[aria-hidden="true"]')).toHaveLength(5);

    const link = within(first).getByRole('link', {
      name: 'Chi tiết lịch hẹn CP20261020001',
    });
    expect(link).toHaveAttribute(
      'href',
      '/benh-nhan/lich-hen-cua-toi/CP20261020001',
    );
    expect(link.className).toMatch(/(^|\s)min-h-11(\s|$)/);
  });

  it('UIDS-02 dịch vụ không cọc ghi "Không cần cọc"; lịch người thân ghi "Người thân"; mã trạng thái lạ không lộ mã thô', async () => {
    renderAt(390, [
      makeAppointment({
        trangThai: 'TrangThaiLa',
        nguoiKham: { hoTen: 'Bé Na', laBanThan: false },
        tienCoc: '0.00',
      }),
    ]);
    await loaded();

    const [card] = appointmentCards();
    expect(card).toHaveTextContent('Giá khám 300.000đ · Không cần cọc');
    expect(card).not.toHaveTextContent('Cọc yêu cầu');
    expect(within(card).getByText('Bé Na').tagName).toBe('P');
    expect(within(card).getByText('Người thân').tagName).toBe('P');
    expect(card).toHaveTextContent('Chưa xác định');
    expect(card).not.toHaveTextContent('TrangThaiLa');
  });

  it('UIDS-03 ngưỡng 768: dưới thì thẻ, từ 768 thì bảng; đổi bề ngang đổi qua lại, mỗi lúc chỉ một bản, không gọi API thêm', async () => {
    const { api, media } = renderAt(767);
    await loaded();
    expect(screen.queryByRole('table')).toBeNull();
    expect(appointmentCards()).toHaveLength(3);

    act(() => media.resize(768));
    expect(screen.getByRole('table')).toBeInTheDocument();
    expect(screen.queryByRole('listitem')).toBeNull();

    act(() => media.resize(767));
    expect(screen.queryByRole('table')).toBeNull();
    expect(appointmentCards()).toHaveLength(3);
    expect(listQueries(api)).toHaveLength(1);
  });
});

describe('bảng từ 768 px', () => {
  // Đo ở Chromium: thiếu `relative`, nội dung dài viết liền làm cả trang tràn ngang vì chữ ẩn trong liên kết không bị vùng cuộn cắt
  it('UIDS-12 vùng cuộn của bảng là mốc định vị cho chữ ẩn bên trong', async () => {
    renderAt(768);
    const region = await loaded();

    expect(region.className).toMatch(/(^|\s)relative(\s|$)/);
    expect(region.className).toMatch(/(^|\s)overflow-x-auto(\s|$)/);
  });
});

describe('HD-02 nút "Bộ lọc" ở màn dưới 1024 px', () => {
  it('UIDS-04 mở trang thấy lịch ngay, khối 5 ô đóng; bấm mới mở; đóng rồi mở lại giữ giá trị đã chọn', async () => {
    renderAt(1023);
    await loaded();

    expect(searchBox()).toBeVisible();
    const toggle = filterToggle();
    expect(toggle).toHaveAccessibleName('Bộ lọc');
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    const panel = document.getElementById(
      toggle.getAttribute('aria-controls') ?? '',
    );
    expect(panel).not.toBeNull();
    expect(panel).not.toBeVisible();
    for (const label of FILTER_LABELS) {
      expect(field(label)).not.toBeVisible();
    }

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(panel).toBeVisible();
    for (const label of FILTER_LABELS) {
      expect(field(label)).toBeVisible();
    }

    await within(panel as HTMLElement).findByRole('option', { name: 'Bé Na' });
    fireEvent.change(field('Người khám'), { target: { value: '12' } });
    fireEvent.click(toggle);
    expect(panel).not.toBeVisible();
    fireEvent.click(toggle);
    expect(field('Người khám')).toHaveValue('12');
  });

  it('UIDS-05 huy hiệu đếm đúng số ô ĐANG ÁP DỤNG trong khối: không tính ô tìm, thẻ trạng thái và ngày sai thứ tự', async () => {
    const { api } = renderAt(390);
    await loaded();
    fireEvent.click(filterToggle());
    await screen.findByRole('option', { name: 'Bé Na' });
    expect(filterToggle()).toHaveAccessibleName('Bộ lọc');

    fireEvent.change(field('Người khám'), { target: { value: '12' } });
    expect(filterToggle()).toHaveAccessibleName('Bộ lọc 1');

    fireEvent.change(field('Từ ngày'), { target: { value: '2026-10-20' } });
    expect(filterToggle()).toHaveAccessibleName('Bộ lọc 2');
    // Sai thứ tự: chưa áp dụng nên không đếm
    fireEvent.change(field('Đến ngày'), { target: { value: '2026-10-10' } });
    expect(filterToggle()).toHaveAccessibleName('Bộ lọc 2');
    fireEvent.change(field('Đến ngày'), { target: { value: '2026-10-31' } });
    expect(filterToggle()).toHaveAccessibleName('Bộ lọc 3');

    fireEvent.click(tab(/^Hoàn thành/));
    typeSearch('CP2026');
    fireEvent.keyDown(searchBox(), { key: 'Enter' });
    await waitFor(() => expect(lastListQuery(api)?.q).toBe('CP2026'));
    expect(filterToggle()).toHaveAccessibleName('Bộ lọc 3');
  });

  it('UIDS-06 từ 1024 không có nút, 5 ô luôn hiện; thu hẹp thì đóng khối, nới ra thì hiện lại', async () => {
    const { media } = renderAt(1024);
    await loaded();
    expect(queryFilterToggle()).toBeNull();
    for (const label of FILTER_LABELS) {
      expect(field(label)).toBeVisible();
    }

    act(() => media.resize(1023));
    expect(filterToggle()).toHaveAttribute('aria-expanded', 'false');
    expect(field('Bác sĩ')).not.toBeVisible();

    act(() => media.resize(1024));
    expect(queryFilterToggle()).toBeNull();
    expect(field('Bác sĩ')).toBeVisible();
  });
});

describe('bố cục ô lọc ở màn hẹp (UIDS-13)', () => {
  it('UIDS-13 390 px: ô tìm đứng cùng hàng với nút "Bộ lọc" (không chiếm hết dòng); khối năm ô là một hàng riêng bên dưới; từ 1024 khối thành `contents`', async () => {
    const { media } = renderAt(390);
    await loaded();
    const searchCell = searchBox().closest('[role="search"]')!.parentElement!;
    const row = searchCell.parentElement!;
    const panel = document.getElementById(
      filterToggle().getAttribute('aria-controls') ?? '',
    )!;
    expect(searchCell).toHaveClass('min-w-0', 'flex-1', 'max-w-[480px]');
    expect(searchCell).not.toHaveClass('w-full');
    // Chỗ trống trên nút cao bằng dòng nhãn "Tìm kiếm" để nút thẳng hàng với ô tìm
    const toggleCell = filterToggle().parentElement!;
    expect(toggleCell.parentElement).toBe(row);
    expect(toggleCell.firstElementChild).toHaveAttribute('aria-hidden', 'true');
    expect(panel.parentElement).toBe(row);
    expect(panel).toHaveClass('w-full', 'flex-wrap');
    expect(panel).not.toHaveClass('contents');

    act(() => media.resize(1024));
    expect(panel).toHaveClass('contents');
    expect(searchCell).not.toHaveClass('flex-1');
  });
});

describe('HD-03 liên kết "Xóa bộ lọc" cạnh dòng đếm', () => {
  it('UIDS-07 không bộ lọc hoặc chỉ chọn thẻ trạng thái: không có; có ô lọc và còn kết quả: có; bấm một lần bỏ hết, kể cả thẻ và ô tìm', async () => {
    const { api } = renderAt(1024);
    await loaded();
    await screen.findByRole('option', { name: 'Bé Na' });
    expect(clearButtons()).toHaveLength(0);

    // P3 (Đại 03/12/2026): chỉ chọn thẻ trạng thái thì không hiện
    fireEvent.click(tab(/^Chờ thanh toán/));
    await waitFor(() =>
      expect(lastListQuery(api)?.trangThai).toBe('ChoThanhToan'),
    );
    expect(clearButtons()).toHaveLength(0);

    fireEvent.change(field('Người khám'), { target: { value: '12' } });
    typeSearch('CP2026');
    fireEvent.keyDown(searchBox(), { key: 'Enter' });
    await waitFor(() => expect(lastListQuery(api)?.q).toBe('CP2026'));
    expect(clearButtons()).toHaveLength(1);
    // Liên kết nằm cạnh dòng đếm nhưng NGOÀI vùng aria-live (không bị đọc lại cùng số)
    const live = screen.getByText(/^Hiển thị /);
    expect(live).toHaveAttribute('aria-live', 'polite');
    expect(live.contains(clearButtons()[0])).toBe(false);
    expect(live.parentElement?.contains(clearButtons()[0])).toBe(true);

    const before = listQueries(api).length;
    fireEvent.click(clearButtons()[0]);
    await waitFor(() => expect(listQueries(api)).toHaveLength(before + 1));
    expect(lastListQuery(api)).toEqual({ page: '1' });
    expect(searchBox()).toHaveValue('');
    expect(field('Người khám')).toHaveValue('');
    expect(tab(/^Tất cả/)).toHaveAttribute('aria-pressed', 'true');
    expect(clearButtons()).toHaveLength(0);
  });

  it('UIDS-08 có bộ lọc nhưng 0 kết quả: đúng MỘT nút "Xóa bộ lọc" (nút của khung rỗng), không lặp ở dòng đếm', async () => {
    renderAt(1024);
    await loaded();

    typeSearch('khong-co-ai');
    fireEvent.keyDown(searchBox(), { key: 'Enter' });
    expect(await screen.findByText(LIST_TEXT.noMatch)).toBeInTheDocument();
    expect(clearButtons()).toHaveLength(1);
    expect(
      screen.getByText(/^Hiển thị /).parentElement?.contains(clearButtons()[0]),
    ).toBe(false);
  });
});

describe('HD-05 thẻ trạng thái một hàng trên điện thoại', () => {
  it('UIDS-09 dưới 768: một hàng cuộn ngang, thẻ không co; thẻ được chọn tự cuộn vào vùng nhìn thấy', async () => {
    renderAt(767);
    await loaded();

    const group = statusGroup();
    expect(group.className).toMatch(/(^|\s)overflow-x-auto(\s|$)/);
    expect(group.className).not.toMatch(/(^|\s)flex-wrap(\s|$)/);
    for (const button of within(group).getAllByRole('button')) {
      expect(button.className).toMatch(/(^|\s)shrink-0(\s|$)/);
      expect(button.className).toMatch(/(^|\s)min-h-11(\s|$)/);
    }

    scrollIntoView.mockClear();
    const last = tab(/^Vắng mặt/);
    fireEvent.click(last);
    await waitFor(() => expect(last).toHaveAttribute('aria-pressed', 'true'));
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    expect(scrollIntoView.mock.contexts[0]).toBe(last);
    expect(scrollIntoView).toHaveBeenCalledWith({
      block: 'nearest',
      inline: 'nearest',
    });
  });

  it('UIDS-10 từ 768: thẻ xuống dòng như cũ, không cuộn tự động', async () => {
    renderAt(768);
    await loaded();

    expect(statusGroup().className).toMatch(/(^|\s)flex-wrap(\s|$)/);
    fireEvent.click(tab(/^Vắng mặt/));
    await waitFor(() =>
      expect(tab(/^Vắng mặt/)).toHaveAttribute('aria-pressed', 'true'),
    );
    expect(scrollIntoView).not.toHaveBeenCalled();
  });
});

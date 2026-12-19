import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ADMIN_CODE,
  adminListQueries,
  cleanUpAdminAppointments,
  field,
  lastAdminListQuery,
  listLoaded,
  openAdminDetail,
  renderAdminAppointments,
} from '../../../../router/admin-appointments-harness';
import { makeAdminAppointment } from '../../testing/fake-admin-api';
import { LIST_TEXT } from './list-messages';

// Quản trị viên xem lại lịch CŨ đã đổi (UC 2.4.33; 2.4.32: không đổi được trạng thái này; PLAN booking Q31). Mã LDD là [đề xuất]. Dữ liệu giả.
// API giả lọc `trangThai` bằng phép so bằng và KHÔNG tự ẩn lịch đã đổi như máy chủ: phần "Tất cả vẫn ẩn" là của API, ở đây chỉ khẳng định web không gửi `trangThai`.
afterEach(() => {
  vi.restoreAllMocks();
  cleanUpAdminAppointments();
});

const LIST_URL = '/admin/lich-hen';
const withRescheduled = {
  before: (fake: { appointments: unknown }) => {
    fake.appointments = [
      makeAdminAppointment({
        maLichHen: ADMIN_CODE,
        trangThai: 'DaDoiLich',
      }),
    ];
  },
};
const statusSelect = () => field('Trạng thái lịch') as HTMLSelectElement;

describe('ô "Trạng thái lịch" của Quản trị viên', () => {
  it('LDD-04 "Đã đổi lịch" đứng CUỐI; chọn thì URL và yêu cầu API mang trangThai=DaDoiLich, về "Tất cả" thì bỏ', async () => {
    const { api, router } = renderAdminAppointments(LIST_URL, withRescheduled);
    await listLoaded();
    const options = Array.from(statusSelect().options);
    expect(options.at(-1)?.textContent).toBe('Đã đổi lịch');
    expect(options.at(-1)?.value).toBe('DaDoiLich');
    expect(lastAdminListQuery(api)).not.toHaveProperty('trangThai');

    fireEvent.change(statusSelect(), { target: { value: 'DaDoiLich' } });
    await waitFor(() =>
      expect(lastAdminListQuery(api)).toMatchObject({ trangThai: 'DaDoiLich' }),
    );
    expect(router.state.location.search).toBe('?trangThai=DaDoiLich');

    fireEvent.change(statusSelect(), { target: { value: '' } });
    await waitFor(() =>
      expect(lastAdminListQuery(api)).not.toHaveProperty('trangThai'),
    );
    expect(router.state.location.search).toBe('');
  });

  it('LDD-04 tải lại bằng URL có trangThai=DaDoiLich: ô giữ "Đã đổi lịch" và truy vấn đầu tiên đã mang bộ lọc', async () => {
    const { api } = renderAdminAppointments(
      `${LIST_URL}?trangThai=DaDoiLich`,
      withRescheduled,
    );
    await listLoaded();
    expect(adminListQueries(api)[0]).toMatchObject({ trangThai: 'DaDoiLich' });
    expect(statusSelect()).toHaveValue('DaDoiLich');
  });
});

describe('lịch đã đổi ở bảng và trang chi tiết của Quản trị viên', () => {
  it('LDD-05 dòng hiện nhãn "Đã đổi lịch" (không "Chưa xác định"); cột hành động chỉ có liên kết "Chi tiết"', async () => {
    renderAdminAppointments(LIST_URL, withRescheduled);
    const region = await listLoaded();
    const row = within(region).getAllByRole('row')[1];
    expect(within(row).getByText('Đã đổi lịch')).toBeVisible();
    expect(row).not.toHaveTextContent('Chưa xác định');
    expect(row).not.toHaveTextContent('DaDoiLich');
    expect(within(row).queryAllByRole('button')).toHaveLength(0);
    const links = within(row).getAllByRole('link');
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveTextContent(LIST_TEXT.detail);
  });

  it('LDD-06 chi tiết: chip "Đã đổi lịch"; không thẻ "Thao tác", không nút override nào', async () => {
    await openAdminDetail({
      trangThai: 'DaDoiLich',
      // Máy chủ trả mảng rỗng và `null` cho lịch đã đổi
      chuyenDuoc: [],
      conPhaiThu: null,
    });
    const code = screen.getAllByText(ADMIN_CODE)[0];
    const hero = code.closest('section') as HTMLElement;
    expect(within(hero).getByText('Đã đổi lịch')).toBeVisible();
    const page = screen
      .getByRole('heading', { level: 1, name: 'Chi tiết lịch hẹn' })
      .closest('section') as HTMLElement;
    expect(page).not.toHaveTextContent('Chưa xác định');
    expect(
      screen.queryByRole('heading', { level: 2, name: 'Thao tác' }),
    ).toBeNull();
    expect(within(page).queryAllByRole('button')).toHaveLength(0);
  });

  it.each([
    ['DaDoiLich', false],
    ['DaXacNhan', true],
    ['DaHuy', true],
  ])(
    'LDD-07 trạng thái %s ⇒ có thẻ "Trạng thái lịch hẹn": %s',
    async (trangThai, shown) => {
      await openAdminDetail({ trangThai, chuyenDuoc: [] });
      expect(
        screen.queryByRole('heading', {
          level: 2,
          name: 'Trạng thái lịch hẹn',
        }) !== null,
      ).toBe(shown);
    },
  );
});

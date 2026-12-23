import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { RECEPTION_APPOINTMENTS_PATH } from '../../../../shared/routes/booking-paths';
import { makeReceptionAppointment } from '../../testing/fake-reception-api';
import {
  cleanUpReceptionPage,
  currentUrl,
  lastListQuery,
  listQueries,
  loaded,
  openReceptionDetail,
  renderReceptionPage,
  select,
} from '../../testing/reception-harness';
import { DETAIL_TEXT } from './detail/detail-messages';
import { LIST_TEXT } from './list-messages';

// Lễ tân xem lại lịch CŨ đã đổi (UC 2.4.33; PLAN booking Q31: chỉ hiện khi lọc đúng trạng thái đó). Mã LDD là [đề xuất]. Dữ liệu giả.
// API giả lọc `trangThai` bằng phép so bằng và KHÔNG tự ẩn lịch đã đổi như máy chủ: phần "Tất cả vẫn ẩn" là của API, ở đây chỉ khẳng định web không gửi `trangThai`.
afterEach(cleanUpReceptionPage);

const CODE = 'CP20261018001';
const withRescheduled = {
  before: (fake: { appointments: unknown }) => {
    fake.appointments = [
      makeReceptionAppointment({ maLichHen: CODE, trangThai: 'DaDoiLich' }),
    ];
  },
};
const statusSelect = () => select('Trạng thái lịch');

describe('ô "Trạng thái lịch" của Lễ tân', () => {
  it('LDD-04 "Đã đổi lịch" đứng CUỐI; chọn thì URL và yêu cầu API mang trangThai=DaDoiLich, về "Tất cả" thì bỏ', async () => {
    const { api } = renderReceptionPage(withRescheduled);
    await loaded();
    const options = Array.from(statusSelect().options);
    expect(options.at(-1)?.textContent).toBe('Đã đổi lịch');
    expect(options.at(-1)?.value).toBe('DaDoiLich');
    expect(lastListQuery(api)).not.toHaveProperty('trangThai');

    fireEvent.change(statusSelect(), { target: { value: 'DaDoiLich' } });
    await waitFor(() =>
      expect(lastListQuery(api)).toMatchObject({ trangThai: 'DaDoiLich' }),
    );
    expect(currentUrl()).toBe(
      `${RECEPTION_APPOINTMENTS_PATH}?trangThai=DaDoiLich`,
    );

    fireEvent.change(statusSelect(), { target: { value: '' } });
    await waitFor(() =>
      expect(lastListQuery(api)).not.toHaveProperty('trangThai'),
    );
    expect(currentUrl()).toBe(RECEPTION_APPOINTMENTS_PATH);
  });

  it('LDD-04 tải lại bằng URL có trangThai=DaDoiLich: ô giữ "Đã đổi lịch" và truy vấn đầu tiên đã mang bộ lọc', async () => {
    const { api } = renderReceptionPage({
      ...withRescheduled,
      entry: `${RECEPTION_APPOINTMENTS_PATH}?trangThai=DaDoiLich`,
    });
    await loaded();
    expect(listQueries(api)[0]).toMatchObject({ trangThai: 'DaDoiLich' });
    expect(statusSelect()).toHaveValue('DaDoiLich');
  });
});

describe('lịch đã đổi ở bảng và trang chi tiết của Lễ tân', () => {
  it('LDD-05 dòng hiện nhãn "Đã đổi lịch" (không "Chưa xác định"); cột hành động chỉ có liên kết "Chi tiết"', async () => {
    renderReceptionPage(withRescheduled);
    await loaded();
    const row = within(
      screen.getByRole('region', { name: LIST_TEXT.resultsRegion }),
    ).getAllByRole('row')[1];
    expect(within(row).getByText('Đã đổi lịch')).toBeVisible();
    expect(row).not.toHaveTextContent('Chưa xác định');
    expect(row).not.toHaveTextContent('DaDoiLich');
    expect(within(row).queryAllByRole('button')).toHaveLength(0);
    const links = within(row).getAllByRole('link');
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAccessibleName(
      `${LIST_TEXT.detail} lịch hẹn ${CODE}`,
    );
  });

  it('LDD-06 chi tiết: chip "Đã đổi lịch"; không thẻ "Thao tác", không nút nào, không "Đổi lịch hộ"', async () => {
    const { page } = await openReceptionDetail({
      trangThai: 'DaDoiLich',
      // Máy chủ trả mảng rỗng và `null` cho lịch đã đổi; cờ đổi lịch để `true` để chắc web tự ẩn theo trạng thái
      chuyenDuoc: [],
      conPhaiThu: null,
      choPhepDoiLich: true,
    });
    const hero = screen.getByRole('region', { name: DETAIL_TEXT.summary });
    expect(within(hero).getByText('Đã đổi lịch')).toBeVisible();
    expect(page).not.toHaveTextContent('Chưa xác định');
    expect(
      screen.queryByRole('heading', { name: DETAIL_TEXT.sections.actions }),
    ).toBeNull();
    expect(within(page).queryAllByRole('button')).toHaveLength(0);
    expect(within(page).queryByRole('link', { name: /Đổi lịch/ })).toBeNull();
  });

  it.each([
    ['DaDoiLich', false],
    ['DaXacNhan', true],
    ['DaHuy', true],
  ])(
    'LDD-07 trạng thái %s ⇒ có thẻ "Trạng thái lịch hẹn": %s',
    async (trangThai, shown) => {
      await openReceptionDetail({ trangThai, chuyenDuoc: [] });
      expect(
        screen.queryByRole('heading', {
          level: 2,
          name: DETAIL_TEXT.sections.timeline,
        }) !== null,
      ).toBe(shown);
    },
  );
});

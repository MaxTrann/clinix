import { screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { appointmentBackState } from '../../../../../shared/routes/appointment-back';
import { ADMIN_APPOINTMENTS_PATH } from '../../../../../shared/routes/booking-paths';
import { ADMIN_NOTIFICATIONS_PATH } from '../../../../../shared/routes/notification-paths';
import {
  cleanUpAdminAppointments,
  openAdminDetail,
} from '../../../../../router/admin-appointments-harness';
import { sourceBackOf } from '../../common/source-back';
import { DETAIL_BACK_TARGETS, DETAIL_TEXT } from './detail-messages';

// "Quay lại" của chi tiết lịch hẹn của QUẢN TRỊ VIÊN về đúng nơi đã bấm vào (góp ý khảo sát 18/12/2026, mục 4). Mã SBK-4x là [đề xuất]. Chỉ Thông báo có liên kết tới chi tiết lịch hẹn của Quản trị viên.
// `backRef`, `backDisabled`, `onBackClick` (không rời trang khi đang gửi) giữ nguyên: ca của chúng ở `override-flow.test.tsx`. Dữ liệu giả.
afterEach(() => {
  vi.restoreAllMocks();
  cleanUpAdminAppointments();
});

// Khung Quản trị viên có cả menu bên trái (cũng có mục "Thông báo"): chỉ tìm trong khung của trang chi tiết (section chứa h1). Liên kết quay lại là liên kết ĐẦU TIÊN của khung.
const page = () =>
  screen
    .getByRole('heading', { level: 1, name: 'Chi tiết lịch hẹn' })
    .closest('section') as HTMLElement;
const back = () => within(page()).getAllByRole('link')[0];

describe('bảng đích của Quản trị viên (SBK-40)', () => {
  it('SBK-40 đúng MỘT khoá là Thông báo; đích bằng ĐÚNG hằng đường dẫn thật của khung Quản trị viên', () => {
    expect(Object.keys(DETAIL_BACK_TARGETS)).toEqual(['ThongBao']);
    expect(DETAIL_BACK_TARGETS.ThongBao).toEqual({
      pathname: ADMIN_NOTIFICATIONS_PATH,
      label: 'Thông báo',
    });
    expect(DETAIL_BACK_TARGETS.ThongBao?.pathname).toBe('/admin/thong-bao');
    expect(DETAIL_BACK_TARGETS.ThongBao?.label).not.toBe(DETAIL_TEXT.back);
  });

  it('SBK-40 khoá không có trong bảng (Tổng quan, Hồ sơ khám) ⇒ về danh sách', () => {
    for (const key of ['TongQuan', 'HoSoKham'] as const)
      expect(
        sourceBackOf(appointmentBackState(key), DETAIL_BACK_TARGETS, {
          pathname: ADMIN_APPOINTMENTS_PATH,
          label: DETAIL_TEXT.back,
        }).label,
      ).toBe(DETAIL_TEXT.back);
  });
});

describe('trang chi tiết của Quản trị viên: nút quay lại (SBK-41)', () => {
  it('SBK-41 vào từ Thông báo ⇒ liên kết ghi "Thông báo" và trỏ trang Thông báo kèm `?loc=&trang=`; không còn "Quay lại danh sách"', async () => {
    await openAdminDetail(
      {},
      { state: appointmentBackState('ThongBao', '?loc=chua-doc&trang=2') },
    );
    expect(back()).toHaveAccessibleName('Thông báo');
    expect(back()).toHaveAttribute(
      'href',
      '/admin/thong-bao?loc=chua-doc&trang=2',
    );
    expect(
      within(page()).queryByRole('link', { name: 'Quay lại danh sách' }),
    ).toBeNull();
  });

  it('SBK-42 vào từ danh sách (`listSearch`) ⇒ vẫn về danh sách kèm bộ lọc như cũ (Đại chốt 14/12/2026)', async () => {
    await openAdminDetail(
      {},
      { state: { listSearch: '?trang=2&trangThai=DaHuy' } },
    );
    expect(back()).toHaveAccessibleName('Quay lại danh sách');
    expect(back()).toHaveAttribute(
      'href',
      `${ADMIN_APPOINTMENTS_PATH}?trang=2&trangThai=DaHuy`,
    );
  });

  it('SBK-42 mở thẳng (không state) ⇒ về danh sách trần như cũ', async () => {
    await openAdminDetail();
    expect(back()).toHaveAccessibleName('Quay lại danh sách');
    expect(back()).toHaveAttribute('href', ADMIN_APPOINTMENTS_PATH);
  });

  it.each([
    ['Tổng quan (Quản trị viên không có)', appointmentBackState('TongQuan')],
    ['khoá của Bệnh nhân', appointmentBackState('HoSoKham', '?ca=CP1')],
    ['khoá lạ', { backFrom: 'LeTan' }],
    ['đường dẫn thay cho khoá', { backFrom: '/le-tan' }],
    [
      'search không hợp lệ',
      { backFrom: 'ThongBao', backSearch: '/le-tan?x=1' },
    ],
    ['kiểu lạ', 'ThongBao'],
  ])(
    'SBK-42 state %s ⇒ về danh sách, không tới nơi lạ',
    async (_name, state) => {
      await openAdminDetail({}, { state });
      expect(back()).toHaveAccessibleName('Quay lại danh sách');
      expect(back()).toHaveAttribute('href', ADMIN_APPOINTMENTS_PATH);
    },
  );
});

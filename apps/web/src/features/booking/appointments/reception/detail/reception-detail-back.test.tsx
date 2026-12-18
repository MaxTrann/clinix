import { fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { appointmentBackState } from '../../../../../shared/routes/appointment-back';
import {
  RECEPTION_APPOINTMENTS_PATH,
  receptionAppointmentDetailPath,
} from '../../../../../shared/routes/booking-paths';
import { RECEPTION_NOTIFICATIONS_PATH } from '../../../../../shared/routes/notification-paths';
import { ROLE_HOME_PATHS } from '../../../../auth';
import {
  RECEPTION_CODE,
  cleanUpReceptionPage,
  openReceptionDetail,
} from '../../../testing/reception-harness';
import { sourceBackOf } from '../../common/source-back';
import { DETAIL_BACK_TARGETS, DETAIL_TEXT } from './detail-messages';

// "Quay lại" của chi tiết lịch hẹn của LỄ TÂN về đúng nơi đã bấm vào (góp ý khảo sát 18/12/2026, mục 4). Mã SBK-3x là [đề xuất]. Không đổi: trang chi tiết YÊU CẦU đổi lịch, và đường đi sau khi Lễ tân đổi lịch hộ.
// `backRef`, `backDisabled`, `onBackClick` (không rời trang khi đang gửi) giữ nguyên: các ca của chúng ở `reception-actions.test.tsx`. Dữ liệu giả.
afterEach(cleanUpReceptionPage);

const entry = (state?: unknown) => ({
  pathname: receptionAppointmentDetailPath(RECEPTION_CODE),
  state,
});
const back = () =>
  screen.getByRole('link', {
    name: /^(Quay lại danh sách|Tổng quan|Thông báo)$/,
  });

describe('bảng đích của Lễ tân (SBK-30)', () => {
  it('SBK-30 đúng hai khoá Tổng quan và Thông báo; đích bằng ĐÚNG hằng đường dẫn thật của khung Lễ tân', () => {
    expect(Object.keys(DETAIL_BACK_TARGETS).sort()).toEqual([
      'ThongBao',
      'TongQuan',
    ]);
    expect(DETAIL_BACK_TARGETS.TongQuan).toEqual({
      pathname: ROLE_HOME_PATHS.LeTan,
      label: 'Tổng quan',
    });
    expect(DETAIL_BACK_TARGETS.ThongBao).toEqual({
      pathname: RECEPTION_NOTIFICATIONS_PATH,
      label: 'Thông báo',
    });
    expect(DETAIL_BACK_TARGETS.TongQuan?.pathname).toBe('/le-tan');
    expect(DETAIL_BACK_TARGETS.ThongBao?.pathname).toBe('/le-tan/thong-bao');
    for (const target of Object.values(DETAIL_BACK_TARGETS))
      expect(target.label).not.toBe(DETAIL_TEXT.back);
  });

  it('SBK-30 khoá của vai trò khác bị bỏ qua (về danh sách)', () => {
    for (const key of ['HoSoKham'] as const)
      expect(
        sourceBackOf(appointmentBackState(key), DETAIL_BACK_TARGETS, {
          pathname: RECEPTION_APPOINTMENTS_PATH,
          label: DETAIL_TEXT.back,
        }).label,
      ).toBe(DETAIL_TEXT.back);
  });
});

describe('trang chi tiết của Lễ tân: nút quay lại (SBK-31)', () => {
  it.each([
    ['TongQuan', '', 'Tổng quan', '/le-tan'],
    [
      'ThongBao',
      '?loc=chua-doc&trang=2',
      'Thông báo',
      '/le-tan/thong-bao?loc=chua-doc&trang=2',
    ],
  ] as const)(
    'SBK-31 vào từ %s ⇒ liên kết ghi "%s" và trỏ %s; không còn "Quay lại danh sách"',
    async (from, search, label, href) => {
      await openReceptionDetail(
        {},
        undefined,
        entry(appointmentBackState(from, search)),
      );
      expect(back()).toHaveAccessibleName(label);
      expect(back()).toHaveAttribute('href', href);
      expect(
        screen.queryByRole('link', { name: 'Quay lại danh sách' }),
      ).toBeNull();
    },
  );

  it('SBK-32 vào từ danh sách (`listSearch`) ⇒ vẫn về danh sách kèm bộ lọc như cũ (Đại chốt 14/12/2026)', async () => {
    await openReceptionDetail(
      {},
      undefined,
      entry({ listSearch: '?trang=2&trangThai=DaXacNhan' }),
    );
    expect(back()).toHaveAccessibleName('Quay lại danh sách');
    expect(back()).toHaveAttribute(
      'href',
      `${RECEPTION_APPOINTMENTS_PATH}?trang=2&trangThai=DaXacNhan`,
    );
  });

  it('SBK-32 mở thẳng (không state) ⇒ về danh sách trần như cũ', async () => {
    await openReceptionDetail();
    expect(back()).toHaveAccessibleName('Quay lại danh sách');
    expect(back()).toHaveAttribute('href', RECEPTION_APPOINTMENTS_PATH);
  });

  it.each([
    ['khoá của vai trò khác', { backFrom: 'HoSoKham', backSearch: '?ca=CP1' }],
    ['khoá lạ', { backFrom: 'BacSi' }],
    ['đường dẫn thay cho khoá', { backFrom: '/admin' }],
    ['địa chỉ ngoài', { backFrom: 'https://evil.example/' }],
    [
      'search không hợp lệ',
      { backFrom: 'ThongBao', backSearch: 'https://evil.example' },
    ],
    ['kiểu lạ', 'TongQuan'],
  ])(
    'SBK-32 state %s ⇒ về danh sách, không tới nơi lạ',
    async (_name, state) => {
      await openReceptionDetail({}, undefined, entry(state));
      expect(back()).toHaveAccessibleName('Quay lại danh sách');
      expect(back()).toHaveAttribute('href', RECEPTION_APPOINTMENTS_PATH);
    },
  );

  it('SBK-33 bấm quay lại từ Tổng quan ⇒ tới đúng trang Tổng quan (liên kết thật, không phải href chết)', async () => {
    await openReceptionDetail(
      {},
      undefined,
      entry(appointmentBackState('TongQuan')),
    );
    fireEvent.click(back());
    // Harness của Lễ tân chỉ có hai route (danh sách, chi tiết): rời trang chi tiết là đủ để biết đã đi
    expect(
      screen.queryByRole('heading', { name: 'Chi tiết lịch hẹn' }),
    ).toBeNull();
  });
});

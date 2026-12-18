import { screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { appointmentBackState } from '../../../../../shared/routes/appointment-back';
import { DOCTOR_APPOINTMENTS_PATH } from '../../../../../shared/routes/booking-paths';
import { DOCTOR_NOTIFICATIONS_PATH } from '../../../../../shared/routes/notification-paths';
import { ROLE_HOME_PATHS } from '../../../../auth';
import {
  cleanUpDoctorAppointments,
  openDoctorDetail,
} from '../../../testing/doctor-harness';
import { sourceBackOf } from '../../common/source-back';
import { DETAIL_BACK_TARGETS, DETAIL_TEXT } from './detail-messages';

// "Quay lại" của chi tiết ca khám của BÁC SĨ về đúng nơi đã bấm vào (góp ý khảo sát 18/12/2026, mục 4). Mã SBK-2x là [đề xuất]. Nơi nguồn gửi `backFrom`; đường dẫn và nhãn tra ở bảng trắng `DETAIL_BACK_TARGETS`.
// Nút "Lịch làm việc" chưa có ở bảng này (chờ chốt cách dùng chung đường dẫn trang Lịch làm việc). Dữ liệu giả.
afterEach(cleanUpDoctorAppointments);

const back = () =>
  screen.getByRole('link', { name: /^(Lịch hẹn|Tổng quan|Thông báo)$/ });

describe('bảng đích của Bác sĩ (SBK-20)', () => {
  it('SBK-20 đúng hai khoá Tổng quan và Thông báo; đích bằng ĐÚNG hằng đường dẫn thật của khung Bác sĩ', () => {
    expect(Object.keys(DETAIL_BACK_TARGETS).sort()).toEqual([
      'ThongBao',
      'TongQuan',
    ]);
    expect(DETAIL_BACK_TARGETS.TongQuan).toEqual({
      pathname: ROLE_HOME_PATHS.BacSi,
      label: 'Tổng quan',
    });
    expect(DETAIL_BACK_TARGETS.ThongBao).toEqual({
      pathname: DOCTOR_NOTIFICATIONS_PATH,
      label: 'Thông báo',
    });
    // Giá trị cụ thể ở thời điểm viết: đổi đường dẫn phải chủ ý sửa cả test
    expect(DETAIL_BACK_TARGETS.TongQuan?.pathname).toBe('/bac-si-portal');
    expect(DETAIL_BACK_TARGETS.ThongBao?.pathname).toBe(
      '/bac-si-portal/thong-bao',
    );
    // Không nhãn nào trùng nhãn của danh sách (nếu không sẽ lẫn với đường về danh sách)
    for (const target of Object.values(DETAIL_BACK_TARGETS))
      expect(target.label).not.toBe(DETAIL_TEXT.back);
  });

  it('SBK-20 không có đích của Bệnh nhân: HoSoKham bị bỏ qua (về danh sách)', () => {
    expect(
      sourceBackOf(
        appointmentBackState('HoSoKham', '?ca=CP1'),
        DETAIL_BACK_TARGETS,
        {
          pathname: DOCTOR_APPOINTMENTS_PATH,
          label: DETAIL_TEXT.back,
        },
      ).label,
    ).toBe(DETAIL_TEXT.back);
  });
});

describe('trang chi tiết ca khám của Bác sĩ: nút quay lại (SBK-21)', () => {
  it.each([
    ['TongQuan', '', 'Tổng quan', '/bac-si-portal'],
    [
      'ThongBao',
      '?loc=chua-doc&trang=2',
      'Thông báo',
      '/bac-si-portal/thong-bao?loc=chua-doc&trang=2',
    ],
  ] as const)(
    'SBK-21 vào từ %s ⇒ liên kết ghi "%s" và trỏ %s; không còn "Lịch hẹn"',
    async (from, search, label, href) => {
      await openDoctorDetail({}, { state: appointmentBackState(from, search) });
      expect(back()).toHaveAccessibleName(label);
      expect(back()).toHaveAttribute('href', href);
      expect(screen.queryByRole('link', { name: 'Lịch hẹn' })).toBeNull();
    },
  );

  it('SBK-22 vào từ danh sách (`listSearch`) ⇒ vẫn về "Lịch hẹn" kèm bộ lọc, trang như cũ', async () => {
    await openDoctorDetail({}, { state: { listSearch: '?trang=2&ca=Sang' } });
    expect(back()).toHaveAccessibleName('Lịch hẹn');
    expect(back()).toHaveAttribute(
      'href',
      `${DOCTOR_APPOINTMENTS_PATH}?trang=2&ca=Sang`,
    );
  });

  it('SBK-22 mở thẳng (không state) ⇒ về danh sách trần như cũ', async () => {
    await openDoctorDetail();
    expect(back()).toHaveAccessibleName('Lịch hẹn');
    expect(back()).toHaveAttribute('href', DOCTOR_APPOINTMENTS_PATH);
  });

  it.each([
    ['khoá của vai trò khác', { backFrom: 'HoSoKham', backSearch: '?ca=CP1' }],
    ['khoá lạ', { backFrom: 'LeTan' }],
    ['đường dẫn thay cho khoá', { backFrom: '/admin' }],
    ['địa chỉ ngoài', { backFrom: 'https://evil.example/' }],
    ['search không hợp lệ', { backFrom: 'TongQuan', backSearch: '/admin?x=1' }],
    ['kiểu lạ', 'TongQuan'],
    ['mảng', [{ backFrom: 'TongQuan' }]],
  ])(
    'SBK-22 state %s ⇒ về "Lịch hẹn", không tới nơi lạ',
    async (_name, state) => {
      await openDoctorDetail({}, { state });
      expect(back()).toHaveAccessibleName('Lịch hẹn');
      expect(back()).toHaveAttribute('href', DOCTOR_APPOINTMENTS_PATH);
    },
  );
});

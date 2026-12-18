import { fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import {
  APPOINTMENT_BACK_SOURCES,
  appointmentBackState,
} from '../../../../../shared/routes/appointment-back';
import { PATIENT_APPOINTMENTS_PATH } from '../../../../../shared/routes/booking-paths';
import { PATIENT_NOTIFICATIONS_PATH } from '../../../../../shared/routes/notification-paths';
import { ROLE_HOME_PATHS } from '../../../../auth';
import { PATIENT_EXAM_RECORDS_PATH } from '../../../../doctor';
import {
  LIST_MARK,
  cleanUpDetailPage,
  detailLoaded,
  renderDetailPage,
} from '../../../testing/appointment-detail-harness';
import { detailBackOf } from './detail-back';
import { DETAIL_BACK_TARGETS, DETAIL_TEXT } from './detail-messages';

// "Quay lại" của chi tiết lịch hẹn Bệnh nhân về ĐÚNG nơi đã bấm vào (góp ý của Trung, 18/12/2026). Mã QLD-nn là [đề xuất] (chưa có trong PLAN booking).
// Nơi nguồn gửi khoá `backFrom`; đường dẫn và nhãn tra ở bảng trắng `DETAIL_BACK_TARGETS`. Dữ liệu giả.
afterEach(cleanUpDetailPage);

const link = (name: string) => screen.getByRole('link', { name });

describe('bảng đích "Quay lại" (QLD)', () => {
  it('QLD-01 mỗi khoá nơi nguồn đều có đích và nhãn (không sót khoá), không trùng nhau', () => {
    expect(Object.keys(DETAIL_BACK_TARGETS).sort()).toEqual(
      [...APPOINTMENT_BACK_SOURCES].sort(),
    );
    for (const source of APPOINTMENT_BACK_SOURCES) {
      const target = DETAIL_BACK_TARGETS[source];
      expect(target.pathname).toMatch(/^\/benh-nhan(\/|$)/);
      expect(target.label.trim()).not.toBe('');
    }
    const paths = APPOINTMENT_BACK_SOURCES.map(
      (source) => DETAIL_BACK_TARGETS[source].pathname,
    );
    expect(new Set(paths).size).toBe(paths.length);
    const labels = APPOINTMENT_BACK_SOURCES.map(
      (source) => DETAIL_BACK_TARGETS[source].label,
    );
    expect(new Set(labels).size).toBe(labels.length);
    // Không nhãn nào trùng nhãn của danh sách (nếu không sẽ lẫn với đường về danh sách)
    expect(labels).not.toContain(DETAIL_TEXT.backToList);
  });

  it('QLD-02 đích của từng khoá bằng ĐÚNG hằng đường dẫn thật của trang đó (đổi đường dẫn trang thì đích đi theo, không để chuỗi chết)', () => {
    expect(DETAIL_BACK_TARGETS.TongQuan).toEqual({
      pathname: ROLE_HOME_PATHS.BenhNhan,
      label: 'Tổng quan',
    });
    expect(DETAIL_BACK_TARGETS.HoSoKham).toEqual({
      pathname: PATIENT_EXAM_RECORDS_PATH,
      label: 'Hồ sơ khám bệnh',
    });
    expect(DETAIL_BACK_TARGETS.ThongBao).toEqual({
      pathname: PATIENT_NOTIFICATIONS_PATH,
      label: 'Thông báo',
    });
    // Giá trị cụ thể ở thời điểm viết, để đổi đường dẫn phải chủ ý sửa cả test
    expect(DETAIL_BACK_TARGETS.TongQuan.pathname).toBe('/benh-nhan');
    expect(DETAIL_BACK_TARGETS.HoSoKham.pathname).toBe(
      '/benh-nhan/ho-so-kham-benh',
    );
    expect(DETAIL_BACK_TARGETS.ThongBao.pathname).toBe('/benh-nhan/thong-bao');
  });

  it('QLD-03 `detailBackOf`: khoá hợp lệ ⇒ đích của bảng kèm `backSearch`; không có state ⇒ danh sách trần; có `listSearch` ⇒ danh sách kèm bộ lọc', () => {
    expect(detailBackOf(appointmentBackState('HoSoKham', '?ca=CP1'))).toEqual({
      to: { pathname: PATIENT_EXAM_RECORDS_PATH, search: '?ca=CP1' },
      label: 'Hồ sơ khám bệnh',
    });
    expect(detailBackOf(undefined)).toEqual({
      to: { pathname: PATIENT_APPOINTMENTS_PATH, search: '' },
      label: DETAIL_TEXT.backToList,
    });
    expect(detailBackOf({ listSearch: '?trang=2' })).toEqual({
      to: { pathname: PATIENT_APPOINTMENTS_PATH, search: '?trang=2' },
      label: DETAIL_TEXT.backToList,
    });
  });
});

describe('trang chi tiết: nút "Quay lại" theo nơi bấm vào (QLD)', () => {
  it.each([
    ['TongQuan', '', 'Tổng quan', '/benh-nhan'],
    [
      'HoSoKham',
      '?ca=CP20261020001',
      'Hồ sơ khám bệnh',
      '/benh-nhan/ho-so-kham-benh?ca=CP20261020001',
    ],
    [
      'ThongBao',
      '?loc=chua-doc&trang=2',
      'Thông báo',
      '/benh-nhan/thong-bao?loc=chua-doc&trang=2',
    ],
  ] as const)(
    'QLD-04 vào từ %s ⇒ liên kết đầu trang ghi "%s" và trỏ %s; không còn "Lịch hẹn của tôi"',
    async (from, search, label, href) => {
      renderDetailPage({ state: appointmentBackState(from, search) });
      await detailLoaded();
      expect(link(label)).toHaveAttribute('href', href);
      expect(
        screen.queryByRole('link', { name: DETAIL_TEXT.backToList }),
      ).toBeNull();
    },
  );

  it('QLD-05 vào từ danh sách (`listSearch`) ⇒ vẫn về danh sách kèm bộ lọc, trang (Đại chốt 14/12/2026 không đổi)', async () => {
    renderDetailPage({ state: { listSearch: '?ca=CaToi&trang=3' } });
    await detailLoaded();
    expect(link(DETAIL_TEXT.backToList)).toHaveAttribute(
      'href',
      `${PATIENT_APPOINTMENTS_PATH}?ca=CaToi&trang=3`,
    );
  });

  it('QLD-06 mở thẳng (không state) ⇒ về danh sách trần như cũ', async () => {
    renderDetailPage();
    await detailLoaded();
    expect(link(DETAIL_TEXT.backToList)).toHaveAttribute(
      'href',
      PATIENT_APPOINTMENTS_PATH,
    );
  });

  it.each([
    ['khoá lạ', { backFrom: 'LeTan', backSearch: '?x=1' }],
    ['đường dẫn thay cho khoá', { backFrom: '/admin' }],
    ['địa chỉ ngoài', { backFrom: 'https://evil.example/' }],
    ['search không hợp lệ', { backFrom: 'TongQuan', backSearch: '/admin?x=1' }],
    [
      'search là địa chỉ ngoài',
      { backFrom: 'ThongBao', backSearch: 'https://evil.example' },
    ],
    ['kiểu lạ', 'TongQuan'],
    ['mảng', [{ backFrom: 'TongQuan' }]],
    ['null', null],
  ])(
    'QLD-07 state giả hay hỏng (%s) ⇒ về danh sách, KHÔNG dẫn tới nơi lạ',
    async (_label, state) => {
      renderDetailPage({ state });
      await detailLoaded();
      const back = link(DETAIL_TEXT.backToList);
      expect(back).toHaveAttribute('href', PATIENT_APPOINTMENTS_PATH);
      for (const anchor of screen.getAllByRole('link'))
        expect(anchor.getAttribute('href') ?? '').not.toMatch(/evil|\/admin/);
    },
  );

  it('QLD-08 bấm "Quay lại" ⇒ sang đúng nơi (đích của bảng + search), không phải danh sách', async () => {
    renderDetailPage({
      state: appointmentBackState('ThongBao', '?loc=chua-doc'),
    });
    await detailLoaded();
    fireEvent.click(link('Thông báo'));
    // Harness chỉ dựng route danh sách và chi tiết: đích không có route nên không thấy danh sách giả
    expect(screen.getByTestId('url').textContent).toBe(
      '/benh-nhan/thong-bao?loc=chua-doc',
    );
    expect(screen.queryByText(LIST_MARK)).toBeNull();
  });

  it('QLD-09 404: màn "Không tìm thấy" dùng CÙNG đích (hai liên kết, không còn "Lịch hẹn của tôi")', async () => {
    renderDetailPage({
      state: appointmentBackState('HoSoKham', '?ca=CP20261020001'),
      before: (api) => {
        api.detail = null;
      },
    });
    expect(await screen.findByText(DETAIL_TEXT.notFound)).toBeInTheDocument();
    const links = screen.getAllByRole('link', { name: 'Hồ sơ khám bệnh' });
    expect(links).toHaveLength(2);
    for (const anchor of links)
      expect(anchor).toHaveAttribute(
        'href',
        '/benh-nhan/ho-so-kham-benh?ca=CP20261020001',
      );
    expect(
      screen.queryByRole('link', { name: DETAIL_TEXT.backToList }),
    ).toBeNull();
  });

  it('QLD-09 404 mở thẳng (không state) ⇒ cả hai liên kết vẫn về danh sách', async () => {
    renderDetailPage({
      before: (api) => {
        api.detail = null;
      },
    });
    await screen.findByText(DETAIL_TEXT.notFound);
    for (const anchor of screen.getAllByRole('link', {
      name: DETAIL_TEXT.backToList,
    }))
      expect(anchor).toHaveAttribute('href', PATIENT_APPOINTMENTS_PATH);
  });
});

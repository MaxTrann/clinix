import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { fakeMatchMedia } from '../../../../test/fake-match-media';
import {
  appointmentCards,
  cleanUpListPage,
  loaded,
  renderListJourney,
  renderListPage,
} from '../../testing/appointment-list-harness';
import { makeAppointment } from '../../testing/fake-appointment-list-api';
import { UnexpectedResponseError } from '../../../../shared/api/errors';
import { parsePatientAppointmentPage } from './api/patient-appointments-api';
import { ratingActionOf } from './appointment-rating-rule';
import { LIST_TEXT } from './list-messages';

// Góp ý khảo sát 18/12/2026 (G5, mục 3c): lịch ĐÃ HOÀN THÀNH mà chưa đánh giá có nút "Đánh giá bác sĩ" ở danh sách; đã đánh giá có chữ nhỏ "Đã đánh giá" và sao vàng (không phải nút);
// khoá `daDanhGia` vắng ⇒ không biết ⇒ không thêm gì. Cờ do API (mục 3b, `GKS-03`, `GKS-04`) tính; web chỉ đọc. Mã GKS-1x là [đề xuất]. Bề rộng do `fakeMatchMedia` quyết (`css: false`).
afterEach(cleanUpListPage);

const NEED = 'CP20261018001';
const DONE = 'CP20261018002';
const OPEN = 'CP20261018003';

const rows = () => [
  makeAppointment({
    maLichHen: NEED,
    trangThai: 'HoanThanh',
    daDanhGia: false,
  }),
  makeAppointment({
    maLichHen: DONE,
    trangThai: 'HoanThanh',
    daDanhGia: true,
  }),
  makeAppointment({
    maLichHen: OPEN,
    trangThai: 'DaXacNhan',
    daDanhGia: false,
  }),
];

function show(width: number, data: unknown[] = rows()) {
  fakeMatchMedia(width);
  return renderListPage({
    before: (api) => {
      api.appointments = data;
    },
  });
}

const rateLink = (scope: HTMLElement) =>
  within(scope).queryByRole('link', { name: /^Đánh giá bác sĩ lịch hẹn / });
const tableRow = (code: string) =>
  screen
    .getAllByRole('row')
    .find((row) => row.textContent?.includes(code)) as HTMLElement;
const cardOf = (code: string) =>
  appointmentCards().find((card) =>
    card.textContent?.includes(code),
  ) as HTMLElement;

describe('GKS-10 bảng từ 768 px', () => {
  it('GKS-10 chỉ lịch HoanThanh chưa đánh giá có nút "Đánh giá bác sĩ": là liên kết, viền và chữ brand-strong, sao ở đầu, tên có mã lịch', async () => {
    show(1280);
    await loaded();
    const link = rateLink(tableRow(NEED));
    expect(link).not.toBeNull();
    expect(link).toHaveAccessibleName(`Đánh giá bác sĩ lịch hẹn ${NEED}`);
    expect(link).toHaveClass('border-brand-strong', 'text-brand-strong');
    expect(link?.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    // lịch đã đánh giá và lịch chưa hoàn thành KHÔNG có nút
    expect(rateLink(tableRow(DONE))).toBeNull();
    expect(rateLink(tableRow(OPEN))).toBeNull();
    expect(
      screen.getAllByRole('link', { name: /^Đánh giá bác sĩ/ }),
    ).toHaveLength(1);
  });

  it('GKS-10 lịch đã đánh giá: chữ nhỏ "Đã đánh giá" kèm sao vàng, KHÔNG phải liên kết hay nút; lịch chưa hoàn thành không có chữ này', async () => {
    show(1280);
    await loaded();
    const done = tableRow(DONE);
    const mark = within(done).getByText(LIST_TEXT.rated);
    expect(mark.closest('a, button')).toBeNull();
    const star = mark.parentElement?.querySelector('svg');
    expect(star).toHaveAttribute('aria-hidden', 'true');
    expect(star).toHaveClass('fill-current', 'text-amber-600');
    expect(within(tableRow(NEED)).queryByText(LIST_TEXT.rated)).toBeNull();
    expect(within(tableRow(OPEN)).queryByText(LIST_TEXT.rated)).toBeNull();
    // nút "Chi tiết" còn ở MỌI dòng
    for (const code of [NEED, DONE, OPEN])
      expect(
        within(tableRow(code)).getByRole('link', {
          name: `Chi tiết lịch hẹn ${code}`,
        }),
      ).toBeVisible();
  });

  it('GKS-10 `daDanhGia` vắng (máy chủ chưa trả khoá) ⇒ coi là chưa biết: KHÔNG nút, KHÔNG chữ "Đã đánh giá", danh sách vẫn hiện đủ', async () => {
    show(1280, [
      makeAppointment({ maLichHen: NEED, trangThai: 'HoanThanh' }),
      makeAppointment({ maLichHen: DONE, trangThai: 'HoanThanh' }),
    ]);
    await loaded();
    expect(screen.queryByText(LIST_TEXT.rated)).toBeNull();
    expect(screen.queryByText(LIST_TEXT.rateDoctor)).toBeNull();
    expect(screen.getAllByRole('link', { name: /^Chi tiết/ })).toHaveLength(2);
  });

  it('GKS-10 trạng thái khác HoanThanh KHÔNG có nút dù `daDanhGia` là false hay true (cờ chỉ có nghĩa ở lịch hoàn thành)', async () => {
    show(1280, [
      makeAppointment({
        maLichHen: NEED,
        trangThai: 'DaHuy',
        daDanhGia: false,
      }),
      makeAppointment({
        maLichHen: DONE,
        trangThai: 'VangMat',
        daDanhGia: true,
      }),
    ]);
    await loaded();
    expect(screen.queryByText(LIST_TEXT.rateDoctor)).toBeNull();
    expect(screen.queryByText(LIST_TEXT.rated)).toBeNull();
  });
});

describe('GKS-11 thẻ dưới 768 px', () => {
  it('GKS-11 390 px: nút "Đánh giá bác sĩ" rộng hết thẻ, cao `min-h-11` (cùng cỡ nút "Chi tiết"), nằm TRÊN dòng chân thẻ (mã lịch và Chi tiết)', async () => {
    show(390);
    await loaded();
    const card = cardOf(NEED);
    const link = rateLink(card) as HTMLElement;
    expect(link).toHaveClass(
      'w-full',
      'min-h-11',
      'justify-center',
      'border-brand-strong',
      'text-brand-strong',
    );
    const footer = within(card).getByText(NEED).parentElement as HTMLElement;
    expect(footer).toHaveClass('border-t');
    expect(link.compareDocumentPosition(footer)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    expect(footer).not.toContainElement(link);
    // "Chi tiết" vẫn ở chân thẻ
    expect(
      within(footer).getByRole('link', { name: `Chi tiết lịch hẹn ${NEED}` }),
    ).toBeVisible();
  });

  it('GKS-11 thẻ đã đánh giá: chữ nhỏ "Đã đánh giá" và sao vàng ở chỗ nút sẽ đứng (trên chân thẻ), không phải nút; thẻ chưa hoàn thành không có gì thêm', async () => {
    show(390);
    await loaded();
    const done = cardOf(DONE);
    const mark = within(done).getByText(LIST_TEXT.rated);
    expect(mark.closest('a, button')).toBeNull();
    expect(
      mark.parentElement?.querySelector('svg.fill-current.text-amber-600'),
    ).not.toBeNull();
    const footer = within(done).getByText(DONE).parentElement as HTMLElement;
    expect(footer).not.toContainElement(mark);
    expect(mark.compareDocumentPosition(footer)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    const open = cardOf(OPEN);
    expect(rateLink(open)).toBeNull();
    expect(within(open).queryByText(LIST_TEXT.rated)).toBeNull();
  });

  it('GKS-11 `daDanhGia` vắng ⇒ thẻ không có nút hay chữ nào thêm', async () => {
    show(390, [makeAppointment({ maLichHen: NEED, trangThai: 'HoanThanh' })]);
    await loaded();
    const card = cardOf(NEED);
    expect(rateLink(card)).toBeNull();
    expect(within(card).queryByText(LIST_TEXT.rated)).toBeNull();
    expect(within(card).getAllByRole('link')).toHaveLength(1);
  });
});

describe('GKS-12 nút mở trang chi tiết như "Chi tiết"', () => {
  it.each([
    ['bảng', 1280],
    ['thẻ', 390],
  ])(
    'GKS-12 %s: bấm "Đánh giá bác sĩ" ⇒ mở đúng trang chi tiết của lịch đó và Quay lại về danh sách với bộ lọc cũ',
    async (_view, width) => {
      fakeMatchMedia(width);
      const { router } = renderListJourney({
        path: '/benh-nhan/lich-hen-cua-toi?trang=1&trangThai=HoanThanh',
        before: (api) => {
          api.appointments = rows();
        },
      });
      await loaded();
      const scope = width >= 768 ? tableRow(NEED) : cardOf(NEED);
      const link = rateLink(scope) as HTMLElement;
      expect(link).toHaveAttribute(
        'href',
        expect.stringContaining(`/lich-hen-cua-toi/${NEED}`),
      );
      fireEvent.click(link);
      await waitFor(() =>
        expect(router.state.location.pathname).toContain(NEED),
      );
      // cùng `state` với "Chi tiết": giữ bộ lọc của danh sách để Quay lại khôi phục
      expect(router.state.location.state).toStrictEqual({
        listSearch: expect.any(String),
      });
    },
  );
});

describe('GKS-13 ratingActionOf (luật chọn)', () => {
  const base = makeAppointment({ trangThai: 'HoanThanh' });
  it.each([
    ['HoanThanh', false, 'rate'],
    ['HoanThanh', true, 'rated'],
    ['HoanThanh', undefined, null],
    ['DaXacNhan', false, null],
    ['DaXacNhan', true, null],
    ['DaHuy', false, null],
  ] as const)(
    'GKS-13 %s với daDanhGia=%s ⇒ %s',
    (trangThai, rated, expected) => {
      expect(
        ratingActionOf({
          ...base,
          trangThai,
          daDanhGia: rated,
        }),
      ).toBe(expected);
    },
  );
});

describe('GKS-14 bộ đọc `GET /patient/appointments`', () => {
  const page = (items: unknown[]) => ({
    items,
    total: items.length,
    page: 1,
    pageSize: 20,
    demTheoTrangThai: {
      ChoThanhToan: 0,
      DaXacNhan: 0,
      DaTiepDon: 0,
      HoanThanh: items.length,
      DaHuy: 0,
      VangMat: 0,
    },
  });
  const item = (extra: Record<string, unknown>) => ({
    ...makeAppointment({ trangThai: 'HoanThanh' }),
    ...extra,
  });

  it('GKS-14 đọc đúng true và false; vắng khoá ⇒ không có khoá (không phải lỗi, không bịa false)', () => {
    const parsed = parsePatientAppointmentPage(
      page([item({ daDanhGia: true }), item({ daDanhGia: false }), item({})]),
    );
    expect(parsed.items.map((i) => i.daDanhGia)).toStrictEqual([
      true,
      false,
      undefined,
    ]);
    expect(parsed.items[2]).not.toHaveProperty('daDanhGia');
  });

  it.each([
    ['chuỗi "true"', 'true'],
    ['số 1', 1],
    ['null rõ ràng', null],
    ['đối tượng', {}],
  ])(
    'GKS-14 khoá có mặt nhưng sai kiểu (%s) ⇒ coi là phản hồi hỏng (không đoán)',
    (_name, value) => {
      expect(() =>
        parsePatientAppointmentPage(page([item({ daDanhGia: value })])),
      ).toThrow(UnexpectedResponseError);
    },
  );
});

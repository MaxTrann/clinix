import { screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  cleanUpAdminAppointments,
  field as adminField,
  listLoaded as adminLoaded,
  renderAdminAppointments,
  searchBox as adminSearchBox,
} from '../../../router/admin-appointments-harness';
import { DOCTOR_APPOINTMENTS_PATH } from '../../../shared/routes/booking-paths';
import {
  cleanUpListPage,
  field as patientField,
  loaded as patientLoaded,
  renderListPage,
  searchBox as patientSearchBox,
} from '../testing/appointment-list-harness';
import {
  cleanUpDoctorAppointments,
  dateInput,
  loaded as doctorLoaded,
  openDoctorDetail,
  renderDoctorAppointments,
  searchBox as doctorSearchBox,
} from '../testing/doctor-harness';
import {
  cleanUpReceptionPage,
  loaded as receptionLoaded,
  renderReceptionPage,
  searchBox as receptionSearchBox,
} from '../testing/reception-harness';
import { LIST_TEXT as ADMIN_TEXT } from './admin/list-messages';
import { LIST_TEXT as DOCTOR_TEXT } from './doctor/list-messages';
import { LIST_TEXT as PATIENT_TEXT } from './patient/list-messages';

// booking F12b, UIF-10 (UI-10; mã UIF là [đề xuất], PLAN booking mục 7.48): kích thước các trang danh sách theo Figma TỪNG màn (Đại chọn "theo Figma từng màn", TRACKING 3.44 câu (b)). Mức W (`css: false`): chỉ khoá LỚP CSS
// (cấu trúc), không đo bố cục; số đo thật (getBoundingClientRect) là việc của giai đoạn trình duyệt. Gốc `html` là 15 px nên `text-2xl` = 22,5 px, `h-11` = 41,25 px, `h-10` = 37,5 px, `size-7` = 26,25 px. Thẻ lọc của Quản trị viên, Lễ tân, Bác sĩ dùng MỘT chiều cao `h-10` (Đại duyệt 11/12/2026, thay số theo từng frame).
// Lỗi cũ F8 đến F11: số `rem` tuỳ ý tính theo gốc 16 (h1 20 px, ô 39 px, chấm 24,4 px): mọi ca dưới đây cũng khẳng định KHÔNG còn số `rem` tuỳ ý ở phần tử đang xét. Ô của Lễ tân ở `reception-list-page.test.tsx`, hộp thao tác ở
// `reception/detail/action-dialogs-a11y.test.tsx`.
afterEach(() => {
  vi.restoreAllMocks();
  cleanUpAdminAppointments();
  cleanUpListPage();
  cleanUpDoctorAppointments();
  cleanUpReceptionPage();
});

const noArbitraryRem = (element: Element) =>
  expect(element.className).not.toMatch(/\[\d+(\.\d+)?rem\]/);

describe('kích thước danh sách theo Figma từng màn (UIF-10)', () => {
  it('UIF-10 Bệnh nhân (Figma 411:2): h1 `text-2xl`, phụ đề `text-sm`; ô tìm, ô chọn, ô ngày cao 41,25 px (`h-11`; Figma 41,2 px)', async () => {
    renderListPage();
    await patientLoaded();
    const h1 = screen.getByRole('heading', {
      level: 1,
      name: PATIENT_TEXT.title,
    });
    expect(h1).toHaveClass('text-2xl', 'font-bold');
    noArbitraryRem(h1);
    const subtitle = screen.getByText(PATIENT_TEXT.subtitle);
    expect(subtitle).toHaveClass('text-sm', 'pt-1');
    noArbitraryRem(subtitle);

    const controls = [
      patientSearchBox(),
      ...screen.getAllByRole('combobox'),
      patientField('Từ ngày'),
      patientField('Đến ngày'),
    ];
    expect(controls.length).toBeGreaterThanOrEqual(6);
    for (const control of controls) {
      expect(control).toHaveClass('h-11');
      noArbitraryRem(control);
    }
  });

  it('UIF-10 Admin: h1 `text-2xl`; ô tìm, hai ô ngày, năm ô chọn và nút đặt lại cùng cao 37,5 px (`h-10`)', async () => {
    renderAdminAppointments('/admin/lich-hen');
    await adminLoaded();
    const h1 = screen.getByRole('heading', {
      level: 1,
      name: ADMIN_TEXT.title,
    });
    expect(h1).toHaveClass('text-2xl', 'font-bold');
    noArbitraryRem(h1);

    for (const control of [
      adminSearchBox(),
      adminField('Từ ngày'),
      adminField('Đến ngày'),
      screen.getByRole('button', { name: ADMIN_TEXT.clearFilters }),
    ]) {
      expect(control).toHaveClass('h-10');
      noArbitraryRem(control);
    }
    const selects = screen.getAllByRole('combobox');
    // DMT-04 (07/12/2026): bỏ ô lọc `Thanh toán` chưa dùng được
    expect(selects).toHaveLength(5);
    for (const box of selects) {
      expect(box).toHaveClass('h-10', 'appearance-none');
      noArbitraryRem(box);
    }
  });

  it('UIF-10 Bác sĩ: h1 `text-2xl`, phụ đề `text-sm`; ô tìm, ô chọn, ô ngày cao 37,5 px (`h-10`); nút trong nhóm cao 30 px (`min-h-8`)', async () => {
    renderDoctorAppointments(DOCTOR_APPOINTMENTS_PATH);
    await doctorLoaded();
    const h1 = screen.getByRole('heading', {
      level: 1,
      name: DOCTOR_TEXT.title,
    });
    expect(h1).toHaveClass('text-2xl', 'font-bold');
    noArbitraryRem(h1);
    const subtitle = screen.getByText(DOCTOR_TEXT.subtitle);
    expect(subtitle).toHaveClass('text-sm', 'pt-1');
    noArbitraryRem(subtitle);

    for (const control of [
      doctorSearchBox(),
      ...screen.getAllByRole('combobox'),
      dateInput('Từ ngày'),
      dateInput('Đến ngày'),
    ]) {
      expect(control).toHaveClass('h-10');
      noArbitraryRem(control);
    }
    const chips = within(
      screen.getByRole('group', { name: DOCTOR_TEXT.dateGroup }),
    ).getAllByRole('button');
    expect(chips.length).toBeGreaterThanOrEqual(6);
    for (const chip of chips) expect(chip).toHaveClass('min-h-8');
  });

  it('UIF-10 chấm bước của "Trạng thái ca khám" (Bác sĩ, Figma 26,25 px): `size-7`, không còn `size-[1.625rem]` (24,4 px)', async () => {
    await openDoctorDetail();
    await screen.findByRole('heading', { name: 'Trạng thái ca khám' });
    const dots = document.querySelectorAll('ol .size-7');
    expect(dots.length).toBeGreaterThanOrEqual(3);
    expect(document.querySelector('ol [class*="1.625rem"]')).toBeNull();
  });
});

// UIF-18 đến UIF-20 [đề xuất] (thẻ lọc thu gọn, Đại duyệt hình 11/12/2026, lần hai): mỗi ô rộng vừa nội dung, chỉ ô tìm co giãn, "Đặt lại bộ lọc" đứng ngay sau ô cuối.
// `css: false`: chỉ khoá TÊN LỚP và cấu trúc; số hàng và chữ bị cắt đo ở Chrome (TRACKING booking mục 11). Ngưỡng 430 px là bề rộng nội dung thẻ (điện thoại giữ cách xếp cũ).
const wide = (name: string) => `@min-[430px]:${name}`;
const group = (name: string) => screen.getByRole('group', { name });
const resetButton = () =>
  screen.getByRole('button', { name: ADMIN_TEXT.clearFilters });
// `ResetFiltersButton` có một `div` bao ngoài nút; ô của hàng là cha của nó
const resetCell = () => resetButton().parentElement!.parentElement!;
const selectCell = (select: HTMLElement) =>
  select.closest<HTMLElement>('.min-w-44')!;
const searchCell = (box: HTMLElement) =>
  box.closest('[role="search"]')!.parentElement!;
// `SegmentedControl`: `div` > (chữ nhãn, `div[role=group]`), nằm trong một `div` của hàng
const segmentedCell = (name: string) =>
  group(name).parentElement!.parentElement!;

function expectSearchOnlyStretches(box: HTMLElement) {
  const cell = searchCell(box);
  expect(cell).toHaveClass(wide('flex-[1_1_296px]'));
  expect(cell).toHaveClass(wide('max-w-[480px]'));
  expect(cell).toHaveClass(wide('min-w-0'));
}

function expectDateColumns(from: HTMLElement) {
  expect(from.closest('.grid')).toHaveClass(wide('grid-cols-[140px_140px]'));
}

// Ô chọn: tối đa 190 px (ô "Trạng thái" 180 px), tên dài không làm ô rộng ra
function expectSelectWidths(selects: HTMLElement[]) {
  selects.forEach((select, index) => {
    const cell = selectCell(select);
    const last = index === selects.length - 1;
    expect(cell).toHaveClass(wide(last ? 'max-w-[180px]' : 'max-w-[190px]'));
    expect(cell).toHaveClass(wide('flex-[1_1_140px]'));
    expect(cell).toHaveClass(wide('min-w-0'));
  });
}

function expectHuggingButtons(names: string[]) {
  for (const name of names) {
    const buttons = within(group(name)).getAllByRole('button');
    expect(buttons.length).toBeGreaterThanOrEqual(3);
    for (const button of buttons) {
      expect(button).toHaveClass(wide('flex-none'));
      expect(button).toHaveClass(wide('px-[13px]'));
    }
  }
}

// Hàng ô chọn: đúng các ô chọn theo thứ tự rồi tới ô đặt lại, không còn gì khác
function expectResetAfterLastSelect(selects: HTMLElement[]) {
  const cells = selects.map(selectCell);
  const row = resetCell().parentElement!;
  expect([...row.children]).toEqual([...cells, resetCell()]);
  expect(resetCell()).toHaveClass(wide('w-auto'));
}

// `Từ ngày`, `Đến ngày`, `Ca khám` đi cùng một cụm để Ca khám không đứng một mình một dòng
function expectDatesWithShift(from: HTMLElement) {
  expect(from.closest('.grid')!.parentElement).toBe(
    segmentedCell('Ca khám').parentElement,
  );
}

describe('thẻ lọc: bề rộng theo nội dung (UIF-18 đến UIF-20)', () => {
  it('UIF-18 UIF-19 UIF-20 Quản trị viên: ô tìm là ô co giãn, hai ô ngày 140 px, năm ô chọn không quá 190 px rồi tới nút đặt lại; nhóm nút ôm chữ', async () => {
    renderAdminAppointments('/admin/lich-hen');
    await adminLoaded();
    const selects = screen.getAllByRole('combobox');
    expect(selects).toHaveLength(5);
    expectSearchOnlyStretches(adminSearchBox());
    expectDateColumns(adminField('Từ ngày'));
    expectSelectWidths(selects);
    expectResetAfterLastSelect(selects);
    expectDatesWithShift(adminField('Từ ngày'));
    expectHuggingButtons(['Thời gian khám', 'Ca khám']);
  });

  it('UIF-18 UIF-19 UIF-20 Lễ tân: cùng quy tắc, ba ô chọn rồi tới nút đặt lại', async () => {
    renderReceptionPage();
    await receptionLoaded();
    const selects = screen.getAllByRole('combobox');
    expect(selects).toHaveLength(3);
    const from = screen.getByLabelText('Từ ngày');
    expectSearchOnlyStretches(receptionSearchBox());
    expectDateColumns(from);
    expectSelectWidths(selects);
    expectResetAfterLastSelect(selects);
    expectDatesWithShift(from);
    expectHuggingButtons(['Thời gian khám', 'Ca khám']);
  });

  it('UIF-18 UIF-19 UIF-20 Bác sĩ: Ca khám, Sắp xếp (180 px), Đặt lại đi cùng một cụm, tách khỏi hai ô ngày', async () => {
    renderDoctorAppointments(DOCTOR_APPOINTMENTS_PATH);
    await doctorLoaded();
    const from = dateInput('Từ ngày');
    expectSearchOnlyStretches(doctorSearchBox());
    expectDateColumns(from);
    expectHuggingButtons(['Thời gian khám', 'Ca khám']);
    // `select` > `div.relative` > `Field` > ô của cụm
    const sortCell =
      screen.getByRole('combobox').parentElement!.parentElement!.parentElement!;
    expect(sortCell).toHaveClass(wide('w-[180px]'));
    const tail = sortCell.parentElement!;
    expect([...tail.children]).toEqual([
      segmentedCell('Ca khám'),
      sortCell,
      resetCell(),
    ]);
    expect(tail).toHaveClass(wide('flex-wrap'));
    expect(tail).not.toContainElement(from);
  });
});

describe('thẻ lọc của Bệnh nhân: một hàng, bề rộng theo nội dung (UIF-22)', () => {
  it('UIF-22 từ 1024 px: ô tìm co giãn có nhãn "Tìm kiếm", ba ô chọn không quá 190 px, hai ô ngày 150 px, tất cả cùng một hàng', async () => {
    renderListPage();
    await patientLoaded();
    const search = patientSearchBox();
    const selects = screen.getAllByRole('combobox');
    expect(selects).toHaveLength(3);
    expectSearchOnlyStretches(search);
    expect(within(searchCell(search)).getByText('Tìm kiếm')).toHaveAttribute(
      'aria-hidden',
      'true',
    );
    for (const select of selects) {
      const cell = selectCell(select);
      expect(cell).toHaveClass(wide('max-w-[190px]'));
      expect(cell).toHaveClass(wide('flex-[1_1_140px]'));
      expect(cell).toHaveClass(wide('min-w-0'));
    }
    const dates = patientField('Từ ngày').closest('.grid')!;
    expect(dates).toHaveClass(wide('grid-cols-[150px_150px]'));
    expect(dates).toContainElement(patientField('Đến ngày'));

    // Khối bộ lọc là `contents` nên ô chọn và cụm ngày là phần tử của cùng hàng với ô tìm
    const panel = selectCell(selects[0]).parentElement!;
    expect(panel).toHaveClass('contents');
    expect(panel.parentElement).toBe(searchCell(search).parentElement);
    expect(panel.parentElement).toHaveClass('flex', 'flex-wrap', 'items-start');
    expect([...panel.children]).toEqual([...selects.map(selectCell), dates]);
  });
});

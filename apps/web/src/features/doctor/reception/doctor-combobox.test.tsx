import { act, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import {
  chooseDoctor,
  doctorBox,
  doctorNames,
  openDoctorList,
} from '../../../test/doctor-combobox';
import type { ReceptionDoctor } from '../api/reception-api';
import { DoctorCombobox } from './doctor-combobox';
import {
  ALL,
  ReceptionToolbar,
  type ReceptionFilters,
} from './reception-filters';

// TBS-01 đến TBS-12 [đề xuất]: ô lọc bác sĩ gõ tên để tìm ở trang "Lịch làm việc bác sĩ" (Lễ tân và Admin dùng chung)

function doctor(
  bacSiId: string,
  hoTen: string,
  chiNhanh: string,
  chuyenKhoa: string,
): ReceptionDoctor {
  return {
    bacSiId,
    hoTen,
    ngungHoatDong: false,
    chiNhanh: { chiNhanhId: `cn-${chiNhanh}`, ten: chiNhanh },
    chuyenKhoa: { chuyenKhoaId: `ck-${chuyenKhoa}`, ten: chuyenKhoa },
  };
}

const DOCTORS = [
  doctor('1', 'Đỗ Quang Huy', 'A', 'Da liễu'),
  doctor('2', 'Nguyễn Hải Đăng', 'A', 'Nhi khoa'),
  doctor('3', 'Nguyễn Văn Bình', 'B', 'Tim mạch'),
];

const onChange = vi.fn<(bacSiId: string) => void>();

// Giữ giá trị như trang thật (ở đó nằm trên URL) để thấy ô đổi theo lựa chọn
function Harness({ initial = ALL }: { initial?: string }) {
  const [value, setValue] = useState(initial);
  return (
    <DoctorCombobox
      doctors={DOCTORS}
      value={value}
      allValue={ALL}
      onChange={(bacSiId) => {
        onChange(bacSiId);
        setValue(bacSiId);
      }}
    />
  );
}

const type = (text: string) => {
  openDoctorList();
  fireEvent.change(doctorBox(), { target: { value: text } });
};
const press = (key: string) => fireEvent.keyDown(doctorBox(), { key });
const shownNames = () => doctorNames(screen.getByRole('listbox'));

beforeEach(() => {
  onChange.mockReset();
});

describe('ô tìm bác sĩ', () => {
  it('TBS-01 gõ không dấu, không phân biệt hoa thường: "NGUYEN" ra hai bác sĩ họ Nguyễn, "do" ra "Đỗ", "dang" ra "Đăng"', () => {
    render(<Harness />);

    type('NGUYEN');
    expect(shownNames()).toEqual(['Nguyễn Hải Đăng', 'Nguyễn Văn Bình']);
    type('do');
    expect(shownNames()).toEqual(['Đỗ Quang Huy']);
    type('  dang  ');
    expect(shownNames()).toEqual(['Nguyễn Hải Đăng']);
  });

  it('TBS-02 không khớp ai ⇒ "Không có bác sĩ nào phù hợp."; Enter không chọn gì', () => {
    render(<Harness />);

    type('xyz');
    expect(screen.getByText('Không có bác sĩ nào phù hợp.')).toBeVisible();
    expect(shownNames()).toEqual([]);
    press('Enter');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('TBS-03 mỗi dòng ghi chuyên khoa và chi nhánh để phân biệt người trùng tên', () => {
    render(<Harness />);
    openDoctorList();

    expect(
      screen.getByRole('option', { name: /Nguyễn Văn Bình/ }),
    ).toHaveTextContent('Tim mạch · B');
  });

  it('TBS-04 bấm một dòng ⇒ trả id, đóng danh sách, ô hiện tên', () => {
    render(<Harness />);
    // Danh sách chặn mousedown để ô không mất focus (và đóng) trước khi nhận được cú bấm
    expect(fireEvent.mouseDown(openDoctorList())).toBe(false);
    chooseDoctor('Nguyễn Văn Bình');

    expect(onChange).toHaveBeenCalledExactlyOnceWith('3');
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(doctorBox()).toHaveValue('Nguyễn Văn Bình');
    expect(doctorBox()).toHaveAttribute('aria-expanded', 'false');
  });

  it('TBS-05 bàn phím: mũi tên đi trong danh sách (dừng ở hai đầu), Enter chọn dòng đang sáng', () => {
    render(<Harness />);
    type('nguyen');

    const activeId = () => doctorBox().getAttribute('aria-activedescendant');
    press('ArrowUp');
    expect(activeId()).toBe(
      screen.getByRole('option', { name: /Nguyễn Hải Đăng/ }).id,
    );
    press('ArrowDown');
    press('ArrowDown');
    press('ArrowDown');
    expect(activeId()).toBe(
      screen.getByRole('option', { name: /Nguyễn Văn Bình/ }).id,
    );
    press('Enter');
    expect(onChange).toHaveBeenCalledExactlyOnceWith('3');
  });

  it('TBS-06 chọn xong ô còn focus và chữ được bôi đen: gõ tiếp là thay tên cũ; mũi tên xuống mở lại', () => {
    render(<Harness />);
    chooseDoctor('Đỗ Quang Huy');

    expect(document.activeElement).toBe(doctorBox());
    expect(doctorBox().selectionStart).toBe(0);
    expect(doctorBox().selectionEnd).toBe('Đỗ Quang Huy'.length);
    press('ArrowDown');
    expect(shownNames()).toHaveLength(1 + DOCTORS.length);
    expect(doctorBox()).toHaveValue('');
  });

  it('TBS-07 Esc hoặc rời ô ⇒ đóng, giữ lựa chọn cũ, không gọi onChange', () => {
    render(<Harness initial="3" />);
    type('do');
    press('Escape');

    expect(screen.queryByRole('listbox')).toBeNull();
    expect(doctorBox()).toHaveValue('Nguyễn Văn Bình');
    // Danh sách đã đóng thì Enter không được chọn ngầm dòng nào
    press('Enter');

    type('dang');
    act(() => doctorBox().blur());
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(doctorBox()).toHaveValue('Nguyễn Văn Bình');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('TBS-08 nút "×" chỉ có khi đã chọn bác sĩ; bấm ⇒ về "Tất cả bác sĩ"', () => {
    render(<Harness initial="3" />);

    fireEvent.click(screen.getByRole('button', { name: 'Bỏ chọn bác sĩ' }));

    expect(onChange).toHaveBeenCalledExactlyOnceWith(ALL);
    expect(doctorBox()).toHaveValue('');
    expect(doctorBox()).toHaveAttribute('placeholder', 'Tất cả bác sĩ');
    expect(screen.queryByRole('button', { name: 'Bỏ chọn bác sĩ' })).toBeNull();
  });

  it('TBS-09 id không có trong danh sách (sửa URL) ⇒ ô hiện "Bác sĩ #999" và vẫn bỏ chọn được', () => {
    render(<Harness initial="999" />);

    expect(doctorBox()).toHaveValue('Bác sĩ #999');
    expect(
      screen.getByRole('button', { name: 'Bỏ chọn bác sĩ' }),
    ).toBeInTheDocument();
  });
});

describe('đổi chi nhánh, chuyên khoa khi đã chọn bác sĩ', () => {
  const FILTERS: ReceptionFilters = {
    chiNhanhId: ALL,
    chuyenKhoaId: ALL,
    bacSiId: '3',
    ca: ALL,
    status: ALL,
  };

  function changeSelect(label: string, value: string) {
    const changed = vi.fn<(filters: ReceptionFilters) => void>();
    render(
      <ReceptionToolbar
        filters={FILTERS}
        onChange={changed}
        doctors={DOCTORS}
        branches={[
          { chiNhanhId: 'cn-A', ten: 'A' },
          { chiNhanhId: 'cn-B', ten: 'B' },
        ]}
        weekLabel="16/11 – 22/11/2026"
        onPreviousWeek={() => undefined}
        onNextWeek={() => undefined}
        onToday={() => undefined}
      />,
    );
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
    return changed.mock.calls[0][0];
  }

  it('TBS-10 còn khớp ⇒ giữ bác sĩ', () => {
    expect(changeSelect('Lọc theo chuyên khoa', 'ck-Tim mạch').bacSiId).toBe(
      '3',
    );
  });

  it('TBS-11 chuyên khoa không khớp ⇒ về "Tất cả"', () => {
    expect(changeSelect('Lọc theo chuyên khoa', 'ck-Da liễu').bacSiId).toBe(
      ALL,
    );
  });

  it('TBS-12 chi nhánh không khớp ⇒ về "Tất cả"', () => {
    expect(changeSelect('Lọc theo chi nhánh', 'cn-A').bacSiId).toBe(ALL);
  });
});

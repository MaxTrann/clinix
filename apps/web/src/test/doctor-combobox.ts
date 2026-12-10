import { act, fireEvent, screen, within } from '@testing-library/react';

// Thao tác trên ô lọc bác sĩ (gõ tên để tìm) dùng chung cho test của lưới Lễ tân và Admin
export const doctorBox = () =>
  screen.getByLabelText<HTMLInputElement>('Lọc theo bác sĩ');

/** Mở danh sách (nếu chưa mở) và trả về nó. */
export function openDoctorList() {
  act(() => doctorBox().focus());
  fireEvent.click(doctorBox());
  return screen.getByRole('listbox', { name: 'Danh sách bác sĩ' });
}

/** Tên bác sĩ trong danh sách đang mở, không kèm dòng chuyên khoa · chi nhánh. */
export const doctorNames = (list: HTMLElement = openDoctorList()) =>
  within(list)
    .queryAllByRole('option')
    .map((option) => option.firstChild?.textContent);

export function chooseDoctor(name: string) {
  const option = within(openDoctorList())
    .getAllByRole('option')
    .find((item) => item.firstChild?.textContent === name);
  if (!option) throw new Error(`Không có lựa chọn "${name}"`);
  fireEvent.click(option);
}

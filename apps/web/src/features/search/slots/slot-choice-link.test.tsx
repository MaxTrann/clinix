import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { DoctorSlotGrid } from './doctor-slot-grid';
import { day, slot } from './testing/slot-fixtures';

// B4-01 (Đại chốt 01/12/2026): ô giờ ở Bước 3 mang nhóm và dịch vụ sang Bước 4. Mã UI35-03 là [đề xuất] (TRACKING booking).
const FREE = day('12', [slot('901', '08:00')]);
const NAME = '08:00, còn trống';
const STEP3_ROUTE = '/dat-lich/nhom/:groupId/dich-vu/:serviceId';

function renderAt(
  path: string,
  route: string,
  onSelect?: Parameters<typeof DoctorSlotGrid>[0]['onSelect'],
) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path={route}
          element={<DoctorSlotGrid day={FREE} onSelect={onSelect} />}
        />
      </Routes>
    </MemoryRouter>,
  );
}

describe('ô giờ mang lựa chọn của Bước 2 sang Bước 4', () => {
  it('UI35-03 ở đường dẫn Bước 3: liên kết thêm `nhomId`, `dichVuId`', () => {
    renderAt('/dat-lich/nhom/1/dich-vu/20', STEP3_ROUTE);
    expect(screen.getByRole('link', { name: NAME })).toHaveAttribute(
      'href',
      '/dat-lich/thong-tin?khungGioId=901&nhomId=1&dichVuId=20',
    );
  });

  it.each([
    ['chi tiết chuyên khoa', '/chuyen-khoa/10', '/chuyen-khoa/:specialtyId'],
    ['Đội ngũ bác sĩ', '/bac-si', '/bac-si'],
    ['chỉ có nhóm', '/dat-lich/nhom/1', '/dat-lich/nhom/:groupId'],
    ['chỉ có dịch vụ', '/dich-vu/20', '/dich-vu/:serviceId'],
  ])(
    'UI35-03 %s: liên kết chỉ có `khungGioId` như trước',
    (_name, path, route) => {
      renderAt(path, route);
      expect(screen.getByRole('link', { name: NAME })).toHaveAttribute(
        'href',
        '/dat-lich/thong-tin?khungGioId=901',
      );
    },
  );

  it('UI35-03 có `onSelect` (đổi lịch) thì vẫn là nút gọi hàm, không thành liên kết dù đường dẫn có đủ hai id', () => {
    const onSelect = vi.fn();
    renderAt('/dat-lich/nhom/1/dich-vu/20', STEP3_ROUTE, onSelect);
    expect(screen.queryByRole('link', { name: NAME })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: NAME }));
    expect(onSelect).toHaveBeenCalledWith(FREE.khungGio[0]);
  });
});

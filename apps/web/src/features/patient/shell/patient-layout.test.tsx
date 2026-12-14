import { render, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { PATIENT_PAGE_LAUNCHER_CLEARANCE } from '../../../shared/ui/floating-panels';
import type { VaiTro } from '../../auth';
import { resetAuthForTest } from '../../auth/auth-session';
import { setAuthState } from '../../auth/auth-store';
import { PatientLayout } from './patient-layout';
import { ReceptionLayout } from './reception-layout';

// patient F1. PL-08 [đề xuất]: nếu khung bị render khi chưa có người dùng (gắn sai chỗ, ngoài cổng RequireAuth) thì không vẽ gì,
// không hiện họ tên rỗng hay nút Đăng xuất. Đường đúng đi qua cổng đã phủ ở router/role-routes.test.tsx.
it('PL-08 KG-03 không có người dùng: khung không render gì', () => {
  resetAuthForTest();
  setAuthState({ status: 'unauthenticated', user: null });
  const router = createMemoryRouter(
    [
      {
        path: '/',
        element: <PatientLayout items={[]} />,
        // Trang con có chữ nhận dạng: khung không được để lộ trang con khi chưa có người dùng
        children: [{ index: true, element: <p>Nội dung trang con</p> }],
      },
    ],
    { initialEntries: ['/'] },
  );
  const { container } = render(<RouterProvider router={router} />);
  expect(container).toBeEmptyDOMElement();
  expect(screen.queryByText('Nội dung trang con')).toBeNull();
});

// booking, HC-01 (Đại chốt 02/12/2026): cuối trang cổng Bệnh nhân chừa chỗ để cuộn nút cuối lên khỏi nút nổi "Trợ lý AI".
// Mã ca NUT-nn là [đề xuất]. Số điểm ảnh thật đo bằng Chromium.
function renderLayout(element: ReactElement, vaiTro: VaiTro) {
  resetAuthForTest();
  setAuthState({
    status: 'authenticated',
    user: {
      vaiTro,
      hoTen: 'Người dùng thử',
      taiKhoanId: '101',
      daXacMinhEmail: true,
    },
  });
  const router = createMemoryRouter(
    [
      {
        path: '/',
        element,
        children: [{ index: true, element: <p>Nội dung trang con</p> }],
      },
    ],
    { initialEntries: ['/'] },
  );
  render(<RouterProvider router={router} />);
  return screen.getByText('Nội dung trang con').parentElement;
}

it('NUT-08 khung Bệnh nhân: trang con nằm trong khối có khoảng trống ở đáy, khối đó nằm trong `main`', () => {
  const wrapper = renderLayout(<PatientLayout items={[]} />, 'BenhNhan');
  expect(wrapper).toHaveClass(PATIENT_PAGE_LAUNCHER_CLEARANCE);
  expect(wrapper?.parentElement?.tagName).toBe('MAIN');
});

it('NUT-09 khung Lễ tân không có nút nổi nên không thêm khối: trang con nằm thẳng trong `main` (ca âm)', () => {
  const parent = renderLayout(<ReceptionLayout items={[]} />, 'LeTan');
  expect(parent?.tagName).toBe('MAIN');
  expect(parent).not.toHaveClass(PATIENT_PAGE_LAUNCHER_CLEARANCE);
});

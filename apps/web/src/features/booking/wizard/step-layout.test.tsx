import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { setApiAuthHooks } from '../../../shared/api/auth-hooks';
import { resetAuthForTest } from '../../auth/auth-session';
import { setAuthState } from '../../auth/auth-store';
import { renderConfirmPanel } from '../testing/confirm-step-harness';
import { renderInfoStep } from '../testing/info-step-harness';
import { WizardFrame } from './wizard-frame';

// Sửa giao diện đặt lịch bước 3 đến 5, B4-06 và C-03 (Đại chốt 01/12/2026). Mã UI35-12 là [đề xuất] (TRACKING booking). happy-dom không dựng bố cục nên khoá lớp Tailwind và thứ tự
// trong mã; hình thật được đo ở trình duyệt.
function expectStackedActions(back: HTMLElement, primary: HTMLElement) {
  const row = back.parentElement as HTMLElement;
  // Dưới 640 px: xếp dọc đảo chiều nên nút đứng SAU trong mã (nút chính) hiện ở TRÊN; cột flex kéo hai nút rộng cả hàng
  expect(row).toHaveClass(
    'flex',
    'flex-col-reverse',
    'gap-3',
    'sm:flex-row',
    'sm:justify-end',
  );
  expect(row).not.toHaveClass('justify-end', 'items-start', 'items-center');
  expect(Array.from(row.children)).toEqual([back, primary]);
  expect(back).toHaveClass('justify-center', 'min-h-11');
  expect(primary).toHaveClass('justify-center', 'min-h-11');
}

beforeEach(() => {
  setAuthState({
    status: 'authenticated',
    user: {
      vaiTro: 'BenhNhan',
      hoTen: 'Người mẫu',
      taiKhoanId: '101',
      daXacMinhEmail: true,
    },
  });
});

afterEach(() => {
  resetAuthForTest();
  vi.unstubAllGlobals();
  setApiAuthHooks(null);
});

describe('bố cục của Bước 4 đến 6', () => {
  it('UI35-12 Bước 4: "Quay lại" và "Tiếp tục" rộng cả hàng trên điện thoại, "Tiếp tục" ở trên; từ 640 px nằm ngang canh phải', async () => {
    renderInfoStep();
    await screen.findByTestId('booking-step-4-body');
    expectStackedActions(
      screen.getByRole('link', { name: 'Quay lại' }),
      screen.getByRole('button', { name: 'Tiếp tục' }),
    );
  });

  it('UI35-12 Bước 5: hai nút cùng cách xếp, nút xác nhận ở trên', async () => {
    renderConfirmPanel();
    const confirm = await screen.findByRole('button', {
      name: 'Xác nhận và thanh toán cọc',
    });
    expectStackedActions(
      screen.getByRole('link', { name: 'Quay lại' }),
      confirm,
    );
  });

  it('UI35-12 khung của Bước 4 đến 6 cách đầu trang bằng Bước 1 đến 3 (`py-10`)', () => {
    const { container } = render(
      <MemoryRouter>
        <WizardFrame step={4}>nội dung</WizardFrame>
      </MemoryRouter>,
    );
    expect(container.firstElementChild).toHaveClass('py-10', 'max-w-4xl');
    expect(container.firstElementChild).not.toHaveClass('py-8');
  });
});

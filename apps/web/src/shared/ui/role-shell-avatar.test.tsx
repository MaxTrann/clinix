import { act, render, screen } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { MyAvatarProvider } from '../avatar/my-avatar-provider';
import { RoleShell } from './role-shell';
import { BRAND_ICON_SRC } from './brand-icon';

// Ảnh của tôi ở thanh bên của khung Bệnh nhân, Bác sĩ, Lễ tân (ảnh đại diện PR2; kế hoạch mục 5.3). Mã ca PW-nn là [đề xuất].
function renderShell() {
  const router = createMemoryRouter([
    {
      path: '/',
      element: (
        <RoleShell
          navLabel="Điều hướng thử"
          userName="Người Dùng Mẫu"
          userSubtitle="Bác sĩ"
          items={[]}
          logout={{
            onLogout: () => {},
            pending: false,
            failed: false,
            failedMessage: '',
          }}
        >
          <p>Nội dung</p>
        </RoleShell>
      ),
    },
  ]);
  return render(
    <MyAvatarProvider signedIn>
      <RouterProvider router={router} />
    </MyAvatarProvider>,
  );
}

const sidebar = () =>
  screen.getByRole('complementary', { name: 'Điều hướng thử' });
// Ảnh đại diện trong thanh bên; bỏ qua ảnh logo CLINIX (từ 04/12/2026 logo cũng là `<img>`)
const avatarImage = () =>
  Array.from(sidebar().querySelectorAll('img')).find(
    (img) => img.getAttribute('src') !== BRAND_ICON_SRC,
  );
const flush = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('RoleShell: ảnh của tôi', () => {
  it('PW-80 có ảnh ⇒ thanh bên hiện ảnh (alt rỗng) thay biểu tượng người', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(
          new Response(new Blob([new Uint8Array(3)], { type: 'image/webp' }), {
            headers: { 'Content-Type': 'image/webp' },
          }),
        ),
      ),
    );
    renderShell();
    await flush();

    const image = avatarImage();
    expect(image).toHaveAttribute('alt', '');
    expect(image?.getAttribute('src')).toMatch(/^blob:/);
    expect(sidebar().querySelector('svg.lucide-user')).toBeNull();
  });

  it('PW-80 chưa có ảnh (204) ⇒ giữ biểu tượng người', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(new Response(null, { status: 204 }))),
    );
    renderShell();
    await flush();

    expect(avatarImage()).toBeUndefined();
    expect(sidebar().querySelector('svg.lucide-user')).not.toBeNull();
  });
});

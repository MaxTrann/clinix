import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { BranchPicker } from './branch-picker';
import { PublicHeader, type PublicHeaderProps } from './public-header';
import { BRAND_ICON_SRC } from '../../../shared/ui/brand-icon';

// search F14, nhóm G1: kích thước thanh menu theo Figma `257:6`. Mã ca UIS-nn là [đề xuất] (PLAN search F14).
// Mức W (`css: false`): khoá LỚP CSS, không đo bố cục; số đo thật (getBoundingClientRect) ghi ở TRACKING mục 6.
// Gốc `html` là 15 px nên `h-16` = 60 px, `size-8` = 30 px, `size-5` = 18,75 px, `text-xl` = 18,75 px, `gap-2.5` = 9,375 px.
const PROPS: PublicHeaderProps = {
  navItems: [
    { label: 'Trang chủ', to: '/', end: true },
    { label: 'Dịch vụ khám', to: '/dat-lich', hasMenu: true },
    { label: 'Chuyên khoa', to: '/chuyen-khoa' },
    { label: 'Cẩm nang' },
  ],
  bookingItem: { label: 'Đặt lịch khám', to: '/dat-lich' },
  loginPath: '/dang-nhap',
  user: null,
};

function renderHeader(props: Partial<PublicHeaderProps> = {}) {
  return render(
    <MemoryRouter>
      <PublicHeader {...PROPS} {...props} />
    </MemoryRouter>,
  );
}

describe('kích thước thanh menu công khai theo Figma 257:6 (UIS-02)', () => {
  it('UIS-02 khung 1200 px đệm 30 px, cao 60 px; không còn khung 1125 px (`max-w-300`)', () => {
    renderHeader();
    const frame = screen.getByRole('banner').firstElementChild;
    expect(frame).toHaveClass('max-w-320', 'px-8', 'h-16', 'justify-between');
    expect(frame).not.toHaveClass('max-w-300');
    expect(frame).not.toHaveClass('px-7.5');
    expect(frame).not.toHaveClass('h-15');
  });

  // ĐỔI CÓ CHỦ Ý (icon CLINIX mới, 04/12/2026): ô nền xanh + ống nghe 18,75 px thay bằng MỘT ảnh 30 px đã có nền và bo góc
  it('UIS-02 logo: ảnh icon CLINIX 30 px, chữ 18,75 px, khe 9,375 px', () => {
    renderHeader();
    const logo = screen.getByRole('link', { name: 'CLINIX' });
    expect(logo).toHaveClass('gap-2.5');
    const box = logo.firstElementChild;
    expect(box).toHaveClass('size-8');
    expect(box).toHaveAttribute('src', BRAND_ICON_SRC);
    expect(box).toHaveAttribute('alt', '');
    expect(within(logo).getByText('CLINIX')).toHaveClass('text-xl');
  });

  it('UIS-02 mọi mục menu (liên kết, nút Dịch vụ khám, nút vô hiệu) một dòng và không co lại', () => {
    renderHeader();
    const nav = within(
      screen.getByRole('navigation', { name: 'Điều hướng chính' }),
    );
    const entries = [
      nav.getByRole('link', { name: 'Trang chủ' }),
      nav.getByRole('button', { name: 'Dịch vụ khám' }),
      nav.getByRole('link', { name: 'Chuyên khoa' }),
      nav.getByRole('button', { name: /Cẩm nang/ }),
    ];
    for (const entry of entries) {
      expect(entry).toHaveClass(
        'whitespace-nowrap',
        'shrink-0',
        'px-3',
        'py-2',
        'text-[0.9375rem]',
      );
      expect(entry).not.toHaveClass('text-sm');
    }
  });

  it('UIS-02 khách: menu dồn về phía bộ chọn chi nhánh (`ml-auto`), có khe giữa các mục', () => {
    renderHeader();
    expect(
      screen.getByRole('navigation', { name: 'Điều hướng chính' }),
    ).toHaveClass('ml-auto', 'mr-2', 'gap-1');
  });

  it('UIS-02 đã đăng nhập: menu bỏ khe để tên chi nhánh và họ tên không bị cắt', () => {
    renderHeader({
      user: {
        name: 'Bệnh nhân mẫu',
        homePath: '/benh-nhan',
        logout: {
          onLogout: () => undefined,
          pending: false,
          failed: false,
          failedMessage: '',
        },
      },
    });
    const nav = screen.getByRole('navigation', { name: 'Điều hướng chính' });
    expect(nav).toHaveClass('ml-auto');
    expect(nav).not.toHaveClass('gap-1');
    expect(nav).not.toHaveClass('mr-2');
  });

  it('UIS-02 đã đăng nhập vẫn giữ khung và mục một dòng (nút tài khoản thay "Đăng nhập")', () => {
    renderHeader({
      user: {
        name: 'Bệnh nhân mẫu',
        homePath: '/benh-nhan',
        logout: {
          onLogout: () => undefined,
          pending: false,
          failed: false,
          failedMessage: '',
        },
      },
    });
    expect(screen.getByRole('banner').firstElementChild).toHaveClass(
      'max-w-320',
      'px-8',
    );
    expect(
      within(
        screen.getByRole('navigation', { name: 'Điều hướng chính' }),
      ).getByRole('link', { name: 'Chuyên khoa' }),
    ).toHaveClass('whitespace-nowrap');
  });

  it('UIS-02 nút "Đặt lịch khám" và "Đăng nhập" một dòng, không co (đo 1036 px: xuống 3 và 2 dòng)', () => {
    renderHeader();
    for (const name of ['Đặt lịch khám', 'Đăng nhập']) {
      expect(screen.getByRole('link', { name })).toHaveClass(
        'whitespace-nowrap',
        'shrink-0',
      );
    }
  });

  it('UIA-06 nút "Đặt lịch khám" của header cam theo token (`bg-cta`) với chữ gray-900, hover `bg-cta-hover`; không còn `bg-amber-500`', () => {
    renderHeader();
    const link = screen.getByRole('link', { name: 'Đặt lịch khám' });
    expect(link).toHaveClass('bg-cta', 'text-gray-900', 'hover:bg-cta-hover');
    expect(link).not.toHaveClass('bg-amber-500');
    expect(link).not.toHaveClass('hover:bg-amber-400');
    expect(link).not.toHaveClass('text-white');
  });

  it('UIA-06 ca âm: chưa có đường dẫn đặt lịch ⇒ nút vô hiệu vẫn xám, không cam', () => {
    renderHeader({ bookingItem: { label: 'Đặt lịch khám' } });
    const button = screen.getByRole('button', { name: /Đặt lịch khám/ });
    expect(button).toBeDisabled();
    expect(button).toHaveClass('bg-gray-100', 'text-gray-500');
    expect(button).not.toHaveClass('bg-cta');
  });

  it('UIS-02 hàng hành động: khe 11,25 px, co lại được (`min-w-0`) để nhãn dài bị cắt thay vì tràn khung', () => {
    renderHeader();
    const row = screen.getByRole('link', {
      name: 'Đặt lịch khám',
    }).parentElement;
    expect(row).toHaveClass('min-w-0', 'gap-3', 'items-center');
    expect(row).not.toHaveClass('gap-4');
  });

  it('UIS-02 đã đăng nhập: hộp bọc nút tài khoản co lại được (`min-w-0`), tên dài bị cắt bằng `truncate`', () => {
    renderHeader({
      user: {
        name: 'Nguyễn Thị Phương Thảo Vy',
        homePath: '/benh-nhan',
        logout: {
          onLogout: () => undefined,
          pending: false,
          failed: false,
          failedMessage: '',
        },
      },
    });
    const trigger = screen.getByRole('button', {
      name: 'Nguyễn Thị Phương Thảo Vy',
    });
    expect(trigger.parentElement).toHaveClass('min-w-0', 'max-w-56');
    expect(trigger).toHaveClass('max-w-full');
    expect(within(trigger).getByText('Nguyễn Thị Phương Thảo Vy')).toHaveClass(
      'truncate',
    );
  });

  // PR A "Công khai" (CC-04, Đại chốt 03/12/2026): dưới 1280 px đầu trang có nút "Đặt lịch" nhỏ cạnh nút ba gạch (Make `PublicHeader.tsx:301–317`).
  // Mã UIS-18 là [đề xuất].
  const MENU = <button type="button">Mở menu</button>;

  it('UIS-18 có nút ba gạch ⇒ liên kết "Đặt lịch" đứng trước nó trong cùng hộp: cao 37,5 px, một dòng, nền cam token, chữ gray-900', () => {
    renderHeader({ menuButton: MENU });
    const link = screen.getByRole('link', { name: 'Đặt lịch' });
    expect(link).toHaveAttribute('href', '/dat-lich');
    expect(link).toHaveClass(
      'h-10',
      'px-3',
      'whitespace-nowrap',
      'bg-cta',
      'text-gray-900',
      'hover:bg-cta-hover',
    );
    expect(link).not.toHaveClass('text-white');
    expect(link.querySelector('svg')).toHaveClass('size-4');
    const box = link.parentElement;
    expect(box).toHaveClass('flex', 'shrink-0', 'items-center', 'gap-1');
    expect(box?.lastElementChild).toBe(
      screen.getByRole('button', { name: 'Mở menu' }),
    );
  });

  it('UIS-18 ca âm: chưa có đường dẫn đặt lịch ⇒ đầu trang hẹp không vẽ nút, chỉ còn nút ba gạch', () => {
    renderHeader({
      menuButton: MENU,
      bookingItem: { label: 'Đặt lịch khám' },
    });
    expect(screen.queryByRole('link', { name: /Đặt lịch/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Đặt lịch/ })).toBeNull();
    expect(screen.getByRole('button', { name: 'Mở menu' })).toBeInTheDocument();
  });

  it('UIS-18 thanh rộng (không có nút ba gạch) ⇒ chỉ một liên kết đặt lịch là "Đặt lịch khám"', () => {
    renderHeader();
    expect(screen.queryByRole('link', { name: 'Đặt lịch' })).toBeNull();
    expect(screen.getAllByRole('link', { name: /Đặt lịch/ })).toHaveLength(1);
  });

  it('UIS-02 bộ chọn chi nhánh tối đa 180 px (`max-w-48` ở hộp bọc) để hiện đủ tên chi nhánh, không còn 150 px', () => {
    render(
      <MemoryRouter>
        <BranchPicker
          branches={[]}
          loaded
          selectedId={null}
          locating={false}
          notice={null}
          canLocate
          onSelect={() => undefined}
          onLocate={() => undefined}
          allBranchesTo="/chi-nhanh"
        />
      </MemoryRouter>,
    );
    const trigger = screen.getByRole('button', {
      name: /Chi nhánh đang chọn/,
    });
    expect(trigger.parentElement).toHaveClass('max-w-48', 'min-w-0');
    expect(trigger.parentElement).not.toHaveClass('max-w-40');
    expect(trigger.parentElement).not.toHaveClass('max-w-56');
    expect(trigger).toHaveClass('max-w-full');
  });
});

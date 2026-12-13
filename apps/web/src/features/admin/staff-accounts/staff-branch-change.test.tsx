import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { BRANCH } from '../patient-accounts/testing/patient-accounts-test-kit';
import { canChangeBranch } from './staff-rules';
import {
  installFakeStaffApi,
  makeAdmin,
  makeStaff,
  openStaffDetail,
  renderStaffPage,
} from './testing/staff-accounts-test-kit';

// "Đổi chi nhánh" của Lễ tân và Quản trị viên Chi nhánh (UC 2.4.38). Mã DCN-nn là [đề xuất]. API giả có trạng thái.

const BUTTON = 'Đổi chi nhánh';
const desk = () => makeStaff(1, { loaiTaiKhoan: 'LeTan', hoTen: 'Lễ Tân Một' });
const patches = (requests: { method: string; path: string }[]) =>
  requests.filter((r) => r.method === 'PATCH');

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('DCN-06 ai thấy nút', () => {
  const branch = { chiNhanhId: '5', ten: 'Chi nhánh Quận 1' };
  it.each([
    ['ToanHeThong', 'LeTan', null, branch, true],
    ['ToanHeThong', 'QuanTriVien', 'ChiNhanh', branch, true],
    ['ToanHeThong', 'QuanTriVien', 'ToanHeThong', null, false],
    ['ToanHeThong', 'BacSi', null, branch, false],
    ['ChiNhanh', 'LeTan', null, branch, false],
  ] as const)(
    'DCN-06 %s xem %s %s ⇒ %s',
    (scope, loaiTaiKhoan, phamViQuanTri, chiNhanh, expected) => {
      expect(
        canChangeBranch(scope, { loaiTaiKhoan, phamViQuanTri, chiNhanh }),
      ).toBe(expected);
    },
  );

  it('DCN-06 Quản trị viên Chi nhánh mở chi tiết Lễ tân không có nút', async () => {
    installFakeStaffApi({ scope: BRANCH, accounts: [desk()] });
    renderStaffPage({ scope: BRANCH });

    const panel = await openStaffDetail('Lễ Tân Một');

    await within(panel).findByRole('button', { name: 'Khoá tài khoản' });
    expect(
      within(panel).queryByRole('button', { name: BUTTON }),
    ).not.toBeInTheDocument();
  });
});

describe('DCN-07 đổi chi nhánh', () => {
  async function openDialog() {
    const panel = await openStaffDetail('Lễ Tân Một');
    fireEvent.click(await within(panel).findByRole('button', { name: BUTTON }));
    return screen.findByRole('dialog', { name: 'Đổi chi nhánh?' });
  }

  it('DCN-07 chọn chi nhánh mới rồi xác nhận: gửi đúng một PATCH, báo thành công, chi tiết hiện chi nhánh mới', async () => {
    const api = installFakeStaffApi({ accounts: [desk()] });
    renderStaffPage();
    const dialog = await openDialog();
    const confirm = within(dialog).getByRole('button', { name: BUTTON });
    expect(confirm).toBeDisabled();
    // Chỉ liệt kê chi nhánh KHÁC chi nhánh hiện tại
    await within(dialog).findByRole('option', { name: 'Chi nhánh Quận 3' });
    expect(
      within(dialog).queryByRole('option', { name: 'Chi nhánh Quận 1' }),
    ).not.toBeInTheDocument();

    fireEvent.change(
      within(dialog).getByRole('combobox', { name: 'Chi nhánh mới' }),
      { target: { value: '6' } },
    );
    fireEvent.click(confirm);

    expect(await screen.findByText('Đã đổi chi nhánh.')).toBeInTheDocument();
    expect(patches(api.requests)).toHaveLength(1);
    expect(patches(api.requests)[0]).toMatchObject({
      path: '/admin/accounts/1/branch',
      body: { chiNhanhId: '6' },
    });
    const panel = await screen.findByRole('dialog', { name: 'Lễ Tân Một' });
    await waitFor(() =>
      expect(within(panel).getByText('Chi nhánh Quận 3')).toBeInTheDocument(),
    );
  });

  it('DCN-08 bấm Huỷ thì không gửi gì', async () => {
    const api = installFakeStaffApi({ accounts: [desk()] });
    renderStaffPage();
    const dialog = await openDialog();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Huỷ' }));

    await screen.findByRole('dialog', { name: 'Lễ Tân Một' });
    expect(patches(api.requests)).toHaveLength(0);
  });

  it('DCN-09 Quản trị viên Chi nhánh cũng đổi được', async () => {
    const api = installFakeStaffApi({ accounts: [makeAdmin(2, 'ChiNhanh')] });
    renderStaffPage();

    const panel = await openStaffDetail(makeAdmin(2, 'ChiNhanh').hoTen);

    expect(
      await within(panel).findByRole('button', { name: BUTTON }),
    ).toBeInTheDocument();
    expect(patches(api.requests)).toHaveLength(0);
  });
});

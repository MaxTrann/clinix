import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import * as api from '../api/search-service';
import type { ServiceGroupItem, ServiceItem } from '../api/search-types';
import {
  resetSelectedBranchForTest,
  useSelectedBranch,
} from '../../../shared/branch-selection';
import { resetAuthForTest } from '../../auth/auth-session';
import { setAuthState } from '../../auth/auth-store';
import { DoctorListPage } from '../doctors/doctor-list-page';
import {
  chosenServiceIn,
  rememberChosenService,
  resetChosenServiceForTest,
} from './chosen-service';
import { ServiceGroupPage } from './service-group-page';
import { ServiceListPage } from './service-list-page';

vi.mock('../api/search-service');

// search B2-02: quay lại Bước 2 thì dịch vụ đã chọn được đánh dấu (Figma: viền xanh, dấu tích). Đại chốt 01/12/2026: cả khi về Bước 1 rồi chọn
// lại đúng nhóm cũ (đường "Sửa dịch vụ" của Bước 5). Mã CHON-nn là [đề xuất].
const group = (nhomDichVuId: string, ten: string): ServiceGroupItem => ({
  nhomDichVuId,
  ten,
  soDichVu: 2,
  giaTu: '200000.00',
  sapTrienKhai: false,
  moTa: null,
});
const service = (dichVuKhamId: string, ten: string): ServiceItem => ({
  dichVuKhamId,
  ten,
  nhomDichVu: { id: '1', ten: 'Khám chuyên khoa' },
  thoiLuong: 30,
  giaMacDinh: '300000.00',
  mucDatCoc: '0.00',
  soBacSi: 1,
  moTa: null,
  anhChuyenKhoa: null,
});
const CARDIO = service('10', 'Tim mạch');
const INTERNAL = service('11', 'Nội tổng quát');
const CHECKUP = service('20', 'Gói cơ bản');

beforeEach(() => {
  vi.resetAllMocks();
  resetAuthForTest();
  setAuthState({ status: 'unauthenticated' });
  window.localStorage.clear();
  resetSelectedBranchForTest();
  resetChosenServiceForTest();
  vi.mocked(api.getServiceGroups).mockResolvedValue({
    items: [group('1', 'Khám chuyên khoa'), group('2', 'Khám tổng quát')],
  });
  // Chi nhánh '2' không cung cấp Tim mạch
  vi.mocked(api.getServices).mockImplementation((groupId, branchId) =>
    Promise.resolve({
      items:
        groupId === '2'
          ? [CHECKUP]
          : branchId === '2'
            ? [INTERNAL]
            : [CARDIO, INTERNAL],
    }),
  );
  const empty = { items: [], total: 0, page: 1, pageSize: 20 };
  vi.mocked(api.getDoctors).mockResolvedValue(empty);
  vi.mocked(api.getBranches).mockResolvedValue(empty);
});

function BranchControl() {
  const { select } = useSelectedBranch();
  return (
    <>
      <button onClick={() => select('2', 'NguoiDung')}>Sang chi nhánh 2</button>
      <button onClick={() => select(null, 'NguoiDung')}>Toàn quốc</button>
    </>
  );
}

function open(path: string) {
  const router = createMemoryRouter(
    [
      { path: '/dat-lich', element: <ServiceGroupPage /> },
      {
        path: '/dat-lich/nhom/:groupId',
        element: (
          <>
            <BranchControl />
            <ServiceListPage />
          </>
        ),
      },
      {
        path: '/dat-lich/nhom/:groupId/dich-vu/:serviceId',
        element: <DoctorListPage />,
      },
    ],
    { initialEntries: [path] },
  );
  render(<RouterProvider router={router} />);
  return router;
}

const linkOf = async (name: string) =>
  (await screen.findByRole('heading', { name, level: 2 })).closest(
    'a',
  ) as HTMLAnchorElement;
const onDoctorStep = () =>
  screen.findByRole('heading', {
    name: 'Chọn bác sĩ và khung giờ',
    level: 1,
  });
const CHOSEN_CLASSES = [
  'border-brand',
  'bg-brand-soft/50',
  'shadow-[0_0_0_2px_var(--color-cyan-100)]',
];

/** Đúng MỘT thẻ được đánh dấu, đủ ba dấu hiệu; mọi thẻ khác không có dấu hiệu nào. */
async function expectOnlyChosen(name: string) {
  const card = await linkOf(name);
  expect(card).toHaveClass(...CHOSEN_CLASSES);
  expect(card).not.toHaveClass('border-gray-200');
  expect(card).not.toHaveClass('hover:shadow-md');
  expect(within(card).getByText('Đã chọn')).toHaveClass('sr-only');
  const check = card.querySelector('.lucide-check');
  expect(check?.parentElement).toHaveAttribute('aria-hidden', 'true');
  expect(check?.parentElement).toHaveClass('rounded-full', 'bg-brand');
  expect(screen.getAllByText('Đã chọn')).toHaveLength(1);
  expect(document.querySelectorAll('.lucide-check.size-3')).toHaveLength(1);
  for (const other of screen
    .getAllByRole('heading', { level: 2 })
    .map((heading) => heading.closest('a') as HTMLAnchorElement)
    .filter((link) => link !== card)) {
    expect(other).toHaveClass('border-gray-200', 'hover:shadow-md');
    expect(other).not.toHaveClass('border-brand');
  }
}

async function expectNothingChosen(anyCard: string) {
  const card = await linkOf(anyCard);
  expect(card).toHaveClass('border-gray-200');
  expect(screen.queryByText('Đã chọn')).toBeNull();
  expect(document.querySelector('.lucide-check.size-3')).toBeNull();
}

describe('chosen-service (CHON-01)', () => {
  it('CHON-01 chưa chọn gì thì rỗng; nhớ theo nhóm; chọn mới ghi đè; đặt lại thì quên', () => {
    expect(chosenServiceIn('1')).toBeNull();
    rememberChosenService('1', '10');
    expect(chosenServiceIn('1')).toBe('10');
    expect(chosenServiceIn('2')).toBeNull();
    rememberChosenService('2', '20');
    expect(chosenServiceIn('2')).toBe('20');
    expect(chosenServiceIn('1')).toBeNull();
    resetChosenServiceForTest();
    expect(chosenServiceIn('2')).toBeNull();
  });
});

describe('Bước 2 đánh dấu dịch vụ đã chọn (CHON-02)', () => {
  const WAYS: [string, (router: ReturnType<typeof open>) => Promise<void>][] = [
    [
      'liên kết "Chọn lại dịch vụ khám"',
      async () => {
        fireEvent.click(
          screen.getByRole('link', { name: 'Chọn lại dịch vụ khám' }),
        );
      },
    ],
    [
      'vòng số 2 trên thanh bước',
      async () => {
        fireEvent.click(screen.getByRole('link', { name: /Quay lại bước 2/ }));
      },
    ],
    [
      'nút Back của trình duyệt',
      async (router) => {
        await act(() => router.navigate(-1));
      },
    ],
  ];

  it.each(WAYS)(
    'CHON-02 chọn một dịch vụ rồi quay lại bằng %s: đúng thẻ đó được đánh dấu; chọn thẻ khác thì dấu chuyển theo',
    async (_label, goBack) => {
      const router = open('/dat-lich/nhom/1');
      await expectNothingChosen('Tim mạch');

      fireEvent.click(await linkOf('Tim mạch'));
      await onDoctorStep();
      await goBack(router);

      await expectOnlyChosen('Tim mạch');
      // Vẫn bấm chọn dịch vụ khác được
      const other = await linkOf('Nội tổng quát');
      expect(other).toHaveAttribute('href', '/dat-lich/nhom/1/dich-vu/11');
      fireEvent.click(other);
      await onDoctorStep();
      await goBack(router);
      await expectOnlyChosen('Nội tổng quát');
    },
  );

  it('CHON-02 mở thẳng (hay tải lại) Bước 3 rồi quay lại: vẫn đánh dấu đúng dịch vụ trên đường dẫn', async () => {
    open('/dat-lich/nhom/1/dich-vu/11');
    await onDoctorStep();

    fireEvent.click(
      screen.getByRole('link', { name: 'Chọn lại dịch vụ khám' }),
    );

    await expectOnlyChosen('Nội tổng quát');
  });
});

describe('Bước 2 đổi nhóm, đổi chi nhánh (CHON-03, CHON-04)', () => {
  it('CHON-03 ca âm: nhóm khác không thẻ nào được đánh dấu; về Bước 1 chọn lại đúng nhóm cũ thì còn đánh dấu', async () => {
    const router = open('/dat-lich/nhom/1/dich-vu/10');
    await onDoctorStep();

    await act(() => router.navigate('/dat-lich/nhom/2'));
    await expectNothingChosen('Gói cơ bản');

    await act(() => router.navigate('/dat-lich'));
    fireEvent.click(
      (
        await screen.findByRole('heading', { name: 'Khám chuyên khoa' })
      ).closest('a') as HTMLAnchorElement,
    );

    await expectOnlyChosen('Tim mạch');
  });

  it('CHON-04 đổi sang chi nhánh không cung cấp dịch vụ đã chọn: không thẻ nào đánh dấu; đổi lại thì dấu hiện lại', async () => {
    open('/dat-lich/nhom/1/dich-vu/10');
    await onDoctorStep();
    fireEvent.click(
      screen.getByRole('link', { name: 'Chọn lại dịch vụ khám' }),
    );
    await expectOnlyChosen('Tim mạch');

    fireEvent.click(screen.getByRole('button', { name: 'Sang chi nhánh 2' }));
    await vi.waitFor(() =>
      expect(screen.queryByRole('heading', { name: 'Tim mạch' })).toBeNull(),
    );
    await expectNothingChosen('Nội tổng quát');

    fireEvent.click(screen.getByRole('button', { name: 'Toàn quốc' }));
    await expectOnlyChosen('Tim mạch');
  });
});

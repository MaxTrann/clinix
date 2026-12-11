import { render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import * as api from '../api/search-service';
import type { ServiceGroupItem, ServiceItem } from '../api/search-types';
import { resetSelectedBranchForTest } from '../../../shared/branch-selection';
import { resetAuthForTest } from '../../auth/auth-session';
import { setAuthState } from '../../auth/auth-store';
import { resetChosenServiceForTest } from './chosen-service';
import { ServiceGroupPage } from './service-group-page';
import { ServiceListPage } from './service-list-page';

vi.mock('../api/search-service');

// PR giao diện đặt lịch theo Figma (01/12/2026): mô tả trên thẻ Bước 1 (MOTA-18, B1-01) và Bước 2 (MOTA-19, B2-01), câu nhóm trống ở Bước 2
// (THE-05, B2-03). Lưới và vị trí nhãn kiểm ở `service-sizes.test.tsx`. Mức W (`css: false`): khoá lớp CSS và cấu trúc; hình thật chỉ Chromium thấy.
const group = (overrides: Partial<ServiceGroupItem>): ServiceGroupItem => ({
  nhomDichVuId: '1',
  ten: 'Khám chuyên khoa',
  soDichVu: 2,
  giaTu: '200000.00',
  sapTrienKhai: false,
  moTa: null,
  ...overrides,
});
const service = (overrides: Partial<ServiceItem>): ServiceItem => ({
  dichVuKhamId: '10',
  ten: 'Tim mạch',
  nhomDichVu: { id: '1', ten: 'Khám chuyên khoa' },
  thoiLuong: 30,
  giaMacDinh: '300000.00',
  mucDatCoc: '100000.00',
  soBacSi: 2,
  moTa: null,
  anhChuyenKhoa: null,
  ...overrides,
});

beforeEach(() => {
  vi.resetAllMocks();
  resetAuthForTest();
  setAuthState({ status: 'unauthenticated' });
  window.localStorage.clear();
  resetSelectedBranchForTest();
  resetChosenServiceForTest();
});

function openAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/dat-lich" element={<ServiceGroupPage />} />
        <Route path="/dat-lich/nhom/:groupId" element={<ServiceListPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

const cardOf = async (name: string) =>
  (await screen.findByRole('heading', { name, level: 2 })).closest(
    'li',
  ) as HTMLElement;

describe('Bước 1: mô tả nhóm dịch vụ (MOTA-18)', () => {
  const GROUPS = [
    group({ moTa: 'Khám với bác sĩ chuyên khoa theo từng bệnh lý' }),
    group({
      nhomDichVuId: '3',
      ten: 'Tầm soát ung thư',
      soDichVu: 0,
      giaTu: null,
      sapTrienKhai: true,
      moTa: 'Gói xét nghiệm tầm soát ung thư sớm',
    }),
    group({ nhomDichVuId: '2', ten: 'Chưa mô tả' }),
  ];

  beforeEach(() => {
    vi.mocked(api.getServiceGroups).mockResolvedValue({ items: GROUPS });
    openAt('/dat-lich');
  });

  it.each([
    ['Khám chuyên khoa', 'Khám với bác sĩ chuyên khoa theo từng bệnh lý'],
    ['Tầm soát ung thư', 'Gói xét nghiệm tầm soát ung thư sớm'],
  ])('MOTA-18 thẻ "%s" hiện mô tả ngay dưới tên', async (name, text) => {
    const card = await cardOf(name);
    const description = within(card).getByText(text);

    expect(description.tagName).toBe('P');
    expect(description).toHaveClass(
      'mt-1',
      'text-base',
      'leading-relaxed',
      'break-words',
      'text-gray-600',
    );
    // Không cắt dòng ở Bước 1
    expect(description.className).not.toContain('line-clamp');
    expect(
      within(card)
        .getByRole('heading', { level: 2 })
        .compareDocumentPosition(description) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('MOTA-18 thẻ "Sắp triển khai": thứ tự trong mã là tên, nhãn, mô tả, ghi chú', async () => {
    const card = await cardOf('Tầm soát ung thư');

    expect(card.textContent).toBe(
      'Tầm soát ung thưSắp triển khaiGói xét nghiệm tầm soát ung thư sớmChưa thể đặt lịch online cho nhóm này.',
    );
  });

  it('MOTA-18 ca âm: nhóm chưa có mô tả không có đoạn nào giữa tên và dòng "N dịch vụ"', async () => {
    const card = await cardOf('Chưa mô tả');

    expect(card.querySelector('p')).toBeNull();
    expect(
      within(card).getByRole('heading', { level: 2 }).nextElementSibling,
    ).toHaveTextContent('2 dịch vụ');
  });
});

describe('Bước 2: mô tả dịch vụ (MOTA-19)', () => {
  beforeEach(() => {
    vi.mocked(api.getServiceGroups).mockResolvedValue({ items: [group({})] });
    vi.mocked(api.getServices).mockResolvedValue({
      items: [
        service({ moTa: 'Khám và điều trị các bệnh tim mạch, huyết áp' }),
        service({ dichVuKhamId: '11', ten: 'Chưa mô tả' }),
      ],
    });
    openAt('/dat-lich/nhom/1');
  });

  it('MOTA-19 mô tả hiện tối đa hai dòng giữa tên và hàng giá; tên nhường khoảng cách cho mô tả', async () => {
    const card = await cardOf('Tim mạch');
    const description = within(card).getByText(
      'Khám và điều trị các bệnh tim mạch, huyết áp',
    );

    expect(description).toHaveClass(
      'line-clamp-2',
      'mt-1',
      'mb-3',
      'text-[14px]',
      'leading-relaxed',
      'break-words',
      'text-gray-500',
    );
    const title = within(card).getByRole('heading', { level: 2 });
    expect(title).not.toHaveClass('mb-4');
    expect(title.parentElement?.nextElementSibling).toBe(description);
    expect(description.nextElementSibling).toHaveTextContent('Giá dịch vụ:');
  });

  it('MOTA-19 ca âm: dịch vụ chưa có mô tả không thêm đoạn nào, tên giữ khoảng cách mb-4 tới hàng giá', async () => {
    const card = await cardOf('Chưa mô tả');
    const title = within(card).getByRole('heading', { level: 2 });

    expect(title).toHaveClass('mb-4');
    expect(title.parentElement?.nextElementSibling).toHaveTextContent(
      'Giá dịch vụ:',
    );
    expect(card.querySelector('.line-clamp-2')).toBeNull();
  });
});

describe('Tên và mô tả dài không khoảng trắng (MOTA-18, MOTA-19 ca biên)', () => {
  // Đo Chromium 02/12/2026: thiếu các lớp này thì tên 100 ký tự liền nhau làm trang cuộn ngang
  const LONG_NAME = 'N'.repeat(100);
  const LONG_TEXT = 'M'.repeat(255);

  it('MOTA-18 Bước 1: tên và mô tả được phép ngắt giữa chữ', async () => {
    vi.mocked(api.getServiceGroups).mockResolvedValue({
      items: [group({ ten: LONG_NAME, moTa: LONG_TEXT })],
    });
    openAt('/dat-lich');
    const card = await cardOf(LONG_NAME);

    expect(within(card).getByRole('heading', { level: 2 })).toHaveClass(
      'break-words',
    );
    expect(within(card).getByText(LONG_TEXT)).toHaveClass('break-words');
    expect(card.closest('ul')).toHaveClass('grid-cols-1');
  });

  it('MOTA-19 Bước 2: tên (nằm trong hàng flex) được co lại và ngắt giữa chữ; mô tả cũng vậy', async () => {
    vi.mocked(api.getServiceGroups).mockResolvedValue({ items: [group({})] });
    vi.mocked(api.getServices).mockResolvedValue({
      items: [service({ ten: LONG_NAME, moTa: LONG_TEXT })],
    });
    openAt('/dat-lich/nhom/1');
    const card = await cardOf(LONG_NAME);

    expect(within(card).getByRole('heading', { level: 2 })).toHaveClass(
      'min-w-0',
      'break-words',
    );
    expect(within(card).getByText(LONG_TEXT)).toHaveClass('break-words');
    expect(card.closest('ul')).toHaveClass('grid-cols-1');
  });
});

describe('Bước 2: nhóm không có dịch vụ (THE-05, B2-03)', () => {
  it('THE-05 câu theo Figma, giữa cột, đệm dọc py-10, không khung; không còn câu cũ, không lưới', async () => {
    vi.mocked(api.getServiceGroups).mockResolvedValue({ items: [group({})] });
    vi.mocked(api.getServices).mockResolvedValue({ items: [] });
    openAt('/dat-lich/nhom/1');

    const message = await screen.findByText('Chưa có dịch vụ trong nhóm này.');

    expect(message).toHaveClass('py-10', 'text-center', 'text-gray-600');
    expect(message.className).not.toMatch(/border|rounded|bg-/);
    expect(screen.queryByText('Nhóm này chưa có dịch vụ nào.')).toBeNull();
    expect(screen.queryByText(/Tiền cọc được trừ/)).toBeNull();
    // Chỉ còn danh sách `ol` của thanh bước
    expect(screen.getByRole('main').querySelector('ul')).toBeNull();
  });
});

describe('Bước 2: ảnh chuyên khoa trên thẻ dịch vụ', () => {
  const open = async (anhChuyenKhoa: string | null) => {
    vi.mocked(api.getServiceGroups).mockResolvedValue({ items: [group({})] });
    vi.mocked(api.getServices).mockResolvedValue({
      items: [service({ anhChuyenKhoa })],
    });
    openAt('/dat-lich/nhom/1');
    return cardOf('Tim mạch');
  };

  it('ANH-01 có ảnh: ảnh nằm trên tên, trang trí (alt rỗng), không làm đổi tên liên kết', async () => {
    const card = await open('https://anh.example.invalid/tim-mach.png');

    const image = card.querySelector('img') as HTMLImageElement;
    expect(image).toHaveAttribute(
      'src',
      'https://anh.example.invalid/tim-mach.png',
    );
    expect(image).toHaveAttribute('alt', '');
    expect(
      image.compareDocumentPosition(
        within(card).getByRole('heading', { level: 2 }),
      ) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('ANH-02 không có ảnh: khung biểu tượng thay thế, không có thẻ img', async () => {
    const card = await open(null);

    expect(card.querySelector('img')).toBeNull();
    expect(card.querySelector('svg')).not.toBeNull();
  });
});

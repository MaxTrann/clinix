import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import type { DoctorDaySlots } from '../api/slot-types';
import { DoctorCard } from '../doctors/doctor-card';
import { DoctorSlotGrid } from './doctor-slot-grid';
import { DoctorSlotPanel, type SlotPanelVariant } from './doctor-slot-panel';
import { day, slot, slotsById, NGAY } from './testing/slot-fixtures';

// B3-08 (Đại chốt 01/12/2026): một kiểu khối cho mọi ngày không có khung giờ. Mã UI35-11 là [đề xuất] (TRACKING booking). happy-dom không dựng bố cục nên khoá lớp Tailwind;
// vị trí giữa cột và màu thật được đo ở trình duyệt.
const NOTE = 'Chọn giờ chỉ chuyển lựa chọn sang bước đặt lịch, chưa giữ chỗ.';
const NONE_LEFT = 'Không còn khung giờ trống trong ngày này';

const grid = (value: DoctorDaySlots) =>
  render(
    <MemoryRouter>
      <DoctorSlotGrid day={value} />
    </MemoryRouter>,
  );
const panel = (value: DoctorDaySlots, variant: SlotPanelVariant) =>
  render(
    <MemoryRouter>
      <DoctorSlotPanel
        bacSiId={value.bacSiId}
        slots={{ status: 'ready', data: slotsById([value]) }}
        retry={() => undefined}
        slotDate={{
          date: NGAY,
          today: NGAY,
          resetToToday: () => undefined,
        }}
        variant={variant}
      />
    </MemoryRouter>,
  );
const block = (container: HTMLElement) =>
  container.querySelector('[data-slot-empty]');

const EMPTY_DAYS: [string, DoctorDaySlots, string][] = [
  [
    'bác sĩ không có lịch',
    day('12', [], 'KhongCoLich'),
    'Bác sĩ không có lịch làm việc ngày này',
  ],
  [
    'chi nhánh nghỉ',
    day('12', [], 'ChiNhanhNghi', 4),
    'Chi nhánh nghỉ vào Thứ Năm',
  ],
  ['có lịch mà danh sách rỗng', day('12', []), NONE_LEFT],
  ['chi nhánh nghỉ thiếu thứ', day('12', [], 'ChiNhanhNghi'), NONE_LEFT],
];

describe('khối báo ngày không có khung giờ', () => {
  it.each(EMPTY_DAYS)(
    // UIS-21 (BS-08, Đại chốt 03/12/2026): nền nhạt một bậc, gray-100 → gray-50
    'UI35-11/UIS-21 %s: khối giữa cột, nền gray-50, biểu tượng 36 px, câu chính 15 px đậm vừa, câu phụ 13 px; không lưới, không chú giải',
    (_name, value, title) => {
      const { container } = grid(value);
      expect(block(container)).toHaveClass(
        'flex',
        'flex-1',
        'flex-col',
        'items-center',
        'justify-center',
        'bg-gray-50',
        'text-center',
      );
      expect(block(container)).not.toHaveClass('bg-gray-100');
      expect(screen.getByText(title)).toHaveClass(
        'text-[15px]',
        'font-semibold',
        'text-gray-700',
      );
      expect(screen.getByText('Vui lòng chọn ngày khác')).toHaveClass(
        'text-[13px]',
        'text-gray-600',
      );
      expect(block(container)?.querySelector('svg')).toHaveClass(
        'size-[36px]',
        'text-gray-500',
      );
      expect(screen.queryByRole('list')).toBeNull();
    },
  );

  it('UI35-11 ngày còn khung giờ nhưng đã hết trống: giữ như trước (một dòng, lưới, chú giải), không có khối', () => {
    const { container } = grid(day('12', [slot('1', '08:00', 'DaDat')]));
    expect(block(container)).toBeNull();
    expect(screen.getByText(NONE_LEFT)).toHaveClass('text-xs');
    expect(screen.queryByText('Vui lòng chọn ngày khác')).toBeNull();
    expect(
      screen.getByRole('img', { name: '08:00, đã đặt' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('list', { name: 'Chú giải trạng thái khung giờ' }),
    ).toBeInTheDocument();
  });

  it('UI35-11 trang chuyên khoa và Đội ngũ, ngày rỗng: hai lớp bọc giãn hết cột; "Lịch khám" và dòng "chưa giữ chỗ" đậm hơn (gray-600) trên nền xám', () => {
    const { container } = panel(day('12', [], 'KhongCoLich'), 'listing');
    const root = container.firstElementChild as HTMLElement;
    expect(root).toHaveClass('flex', 'flex-1', 'flex-col');
    expect(block(container)?.parentElement).toHaveClass(
      'flex',
      'flex-1',
      'flex-col',
      'mt-3',
    );
    expect(screen.getByText(/^Lịch khám/)).toHaveClass('text-gray-600');
    expect(screen.getByText(NOTE)).toHaveClass('text-gray-600');
  });

  it('UI35-11 ngày có lưới: không thêm lớp giãn, chữ giữ gray-500', () => {
    const { container } = panel(day('12', [slot('1', '08:00')]), 'listing');
    expect(container.firstElementChild).not.toHaveClass('flex-1');
    expect(screen.getByText(/^Lịch khám/)).toHaveClass('text-gray-500');
    expect(screen.getByText(NOTE)).toHaveClass('text-gray-500');
  });

  it('UI35-11/UIS-21 cột phải của thẻ bác sĩ tô gray-50 và thành cột flex KHI bên trong có khối ngày rỗng', () => {
    const { container } = render(
      <MemoryRouter>
        <ul>
          <DoctorCard
            doctor={{
              bacSiId: '12',
              hoTen: 'Bác sĩ Mẫu',
              chucDanh: 'BS_CKI',
              soNamKinhNghiem: 5,
              chuyenKhoa: { chuyenKhoaId: '1', ten: 'Nội' },
              chiNhanh: { chiNhanhId: '1', ten: 'Mẫu', diaChi: '1 Mẫu' },
              dichVu: { dichVuKhamId: '2', ten: 'Khám', thoiLuong: 30 },
              gia: {
                giaMacDinh: '200000.00',
                phuPhi: '0.00',
                giaKham: '200000.00',
                mucDatCoc: '0.00',
              },
              danhGia: { diemTrungBinh: null, soDanhGia: 0 },
              anhDaiDien: null,
            }}
            schedule={<span data-testid="schedule" />}
          />
        </ul>
      </MemoryRouter>,
    );
    const column = container.querySelector(
      '[data-testid="schedule"]',
    )?.parentElement;
    expect(column).toHaveClass(
      'has-[[data-slot-empty]]:flex',
      'has-[[data-slot-empty]]:flex-col',
      'has-[[data-slot-empty]]:bg-gray-50',
    );
    expect(column).not.toHaveClass('has-[[data-slot-empty]]:bg-gray-100');
  });
});

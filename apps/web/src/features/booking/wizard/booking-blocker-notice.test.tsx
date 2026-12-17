import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router';
import { setApiAuthHooks } from '../../../shared/api/auth-hooks';
import { ApiError, NetworkError } from '../../../shared/api/errors';
import { bookingInfoPath } from '../../../shared/routes/booking-paths';
import { createFakeAuthApi } from '../../../test/fake-auth-api';
import { resetAuthForTest } from '../../auth/auth-session';
import { setAuthState } from '../../auth/auth-store';
import { renderConfirmPanel } from '../testing/confirm-step-harness';
import { createFakeBookingApi, LOCKED } from '../testing/fake-booking-api';
import { renderInfoStep } from '../testing/info-step-harness';
import { blockerOf } from './blocker';
import { CreateFailureNotice } from './confirm/create-failure-notice';
import { describeCreateFailure } from './confirm/create-failure';
import { EligibilityGate } from './eligibility-gate';
import { CheckFailure } from './info/check-failure';

// Sửa giao diện đặt lịch bước 3 đến 5, C-02 (Đại chốt 01/12/2026): bốn nhóm lỗi chặn có tiêu đề và nút ngay trong hộp lỗi; lỗi khác giữ như cũ. Mã UI35-08, UI35-09 là [đề xuất]
// (TRACKING booking). Tiêu đề và chữ nút viết thẳng ở đây (không đọc hằng của mã) để đổi chữ là test đỏ.
const TITLE = {
  overLimit: 'Đã đạt giới hạn lịch hẹn',
  overlap: 'Trùng lịch hẹn',
  slot: 'Khung giờ không đặt được',
  noShowLock: 'Tài khoản tạm khóa đặt lịch',
};
// Hai mã "khung giờ đã có lịch" có tiêu đề riêng (mẫu Đại duyệt 17/12/2026)
const TAKEN_TITLE = 'Khung giờ này đã được đặt';
const HELD_TITLE = 'Khung giờ đang được giữ chỗ';
const MANAGE = 'Quản lý lịch hẹn (mở trong tab mới)';
const VIEW = 'Xem lịch hẹn của tôi';
const RESELECT_SLOT = 'Chọn lại bác sĩ & giờ';
const RESELECT_SERVICE = 'Chọn lại dịch vụ';
const APPOINTMENTS = '/benh-nhan/lich-hen-cua-toi';
const STEP3 = '/dat-lich/nhom/1/dich-vu/20';
const CHOICE = { groupId: '1', serviceId: '20' };
const WITH_CHOICE = '/dat-lich/xac-nhan?khungGioId=5&nhomId=1&dichVuId=20';
const WITHOUT_CHOICE = '/dat-lich/xac-nhan?khungGioId=5';
const SLOT_CODES = [
  'KHUNG_GIO_KHONG_TON_TAI',
  'KHUNG_GIO_DA_DAT',
  'KHUNG_GIO_DANG_GIU',
  'KHUNG_GIO_DA_QUA',
  'KHUNG_GIO_KHONG_HOP_LE',
  'CHI_NHANH_CHUA_KHAI_BAO',
  'CHI_NHANH_NGHI',
  'CA_KHONG_TON_TAI',
  'NGOAI_GIO_HOAT_DONG',
  'BAC_SI_NGHI_PHEP',
  'BAC_SI_KHONG_KHA_DUNG',
  'KHUNG_GIO_NGOAI_LICH_MOI',
];
const OTHER_CODES = [
  'KHONG_TIM_THAY',
  'HO_SO_NGUOI_THAN_DA_NGUNG',
  'HE_THONG_DANG_BAN',
  'KHONG_DU_QUYEN',
  'HE_THONG_CHUA_CAU_HINH',
  'CHUA_DANG_NHAP',
  'MA_LA',
  'constructor',
  '',
];

const apiError = (maLoi: string) =>
  new ApiError(409, { maLoi, thongBao: 'câu của API' });
const failure = (maLoi: string) =>
  new Response(JSON.stringify({ maLoi, thongBao: 'câu của API' }), {
    status: 409,
    headers: { 'Content-Type': 'application/json' },
  });
const renderAt = (path: string, node: ReactNode) =>
  render(<MemoryRouter initialEntries={[path]}>{node}</MemoryRouter>);
const createNotice = (error: unknown, afterUncertain = false) => (
  <CreateFailureNotice
    failure={describeCreateFailure(error, { afterUncertain })}
    khungGioId="5"
  />
);
const linksIn = (element: HTMLElement) =>
  within(element)
    .queryAllByRole('link')
    .map((link) => [link.textContent, link.getAttribute('href')]);
function expectNoBlocker() {
  for (const title of [...Object.values(TITLE), TAKEN_TITLE, HELD_TITLE]) {
    expect(screen.queryByText(title)).toBeNull();
  }
  for (const name of [MANAGE, VIEW, RESELECT_SLOT]) {
    expect(screen.queryByRole('link', { name })).toBeNull();
  }
}

afterEach(() => {
  resetAuthForTest();
  vi.unstubAllGlobals();
  setApiAuthHooks(null);
});

describe('bảng nhóm lỗi chặn', () => {
  it('UI35-08 mỗi mã vào đúng nhóm; mười hai mã khung giờ là nhóm "Khung giờ không đặt được"', () => {
    expect(blockerOf('VUOT_SO_LICH_HEN_TOI_DA')).toBe('overLimit');
    expect(blockerOf('LICH_HEN_TRUNG_THOI_GIAN')).toBe('overlap');
    expect(blockerOf('DAT_LICH_BI_KHOA_NO_SHOW')).toBe('noShowLock');
    for (const code of SLOT_CODES) expect(blockerOf(code), code).toBe('slot');
  });

  it('UI35-09 mã ngoài bốn nhóm (kể cả tên trùng nguyên mẫu) không thuộc nhóm nào', () => {
    for (const code of OTHER_CODES) {
      expect(blockerOf(code), code).toBeUndefined();
    }
  });
});

describe('Bước 5: hộp lỗi tạo lịch', () => {
  it.each([
    ['VUOT_SO_LICH_HEN_TOI_DA', TITLE.overLimit],
    ['LICH_HEN_TRUNG_THOI_GIAN', TITLE.overlap],
  ])(
    'UI35-08 %s ⇒ tiêu đề, nút "Quản lý lịch hẹn" mở TAB MỚI, vẫn còn liên kết sửa người khám giữ nhóm và dịch vụ',
    (code, title) => {
      renderAt(WITH_CHOICE, createNotice(apiError(code)));
      const alert = screen.getByRole('alert');
      expect(alert.firstElementChild).toHaveTextContent(title);
      expect(linksIn(alert)).toEqual([
        [MANAGE, APPOINTMENTS],
        ['Sửa thông tin người khám', bookingInfoPath('5', CHOICE)],
      ]);
      const manage = screen.getByRole('link', { name: MANAGE });
      expect(manage).toHaveAttribute('target', '_blank');
      expect(manage).toHaveAttribute(
        'rel',
        expect.stringContaining('noopener'),
      );
    },
  );

  it('UI35-08 khoá vắng mặt ⇒ tiêu đề, một nút "Xem lịch hẹn của tôi" mở CÙNG tab, không có "Liên hệ CLINIX"', () => {
    renderAt(WITH_CHOICE, createNotice(apiError('DAT_LICH_BI_KHOA_NO_SHOW')));
    const alert = screen.getByRole('alert');
    expect(alert.firstElementChild).toHaveTextContent(TITLE.noShowLock);
    expect(linksIn(alert)).toEqual([[VIEW, APPOINTMENTS]]);
    expect(screen.getByRole('link', { name: VIEW })).not.toHaveAttribute(
      'target',
    );
    expect(alert).not.toHaveTextContent('Liên hệ CLINIX');
  });

  it.each([
    ['có nhóm và dịch vụ', WITH_CHOICE, RESELECT_SLOT, STEP3],
    ['không có', WITHOUT_CHOICE, RESELECT_SERVICE, '/dat-lich'],
  ])(
    'UI35-08 lỗi khung giờ, đường dẫn %s ⇒ tiêu đề và ĐÚNG MỘT nút chọn lại, đích đi cùng chữ; câu giữ nguyên',
    (_name, path, label, href) => {
      renderAt(path, createNotice(apiError('BAC_SI_NGHI_PHEP')));
      const alert = screen.getByRole('alert');
      expect(alert.firstElementChild).toHaveTextContent(TITLE.slot);
      expect(alert).toHaveTextContent(
        'Bác sĩ nghỉ vào thời gian này. Vui lòng chọn khung giờ khác.',
      );
      expect(linksIn(alert)).toEqual([[label, href]]);
      expect(screen.getByRole('link', { name: label })).toHaveClass(
        'bg-brand-strong',
        'w-full',
        'justify-center',
      );
      // Mẫu 17/12/2026: nút chính rộng hết hộp ở mọi cỡ màn hình
      expect(screen.getByRole('link', { name: label })).not.toHaveClass(
        'sm:w-auto',
      );
    },
  );

  it.each([
    [
      'KHUNG_GIO_DA_DAT',
      TAKEN_TITLE,
      'Nếu chính bạn vừa đặt, lịch đã nằm trong danh sách của bạn.',
    ],
    [
      'KHUNG_GIO_DANG_GIU',
      HELD_TITLE,
      'Chọn khung khác, hoặc thử lại sau ít phút.',
    ],
  ])(
    'GY-02 Bước 5 %s (chính mình có thể vừa đặt) ⇒ tiêu đề và câu riêng, nút chọn lại rồi "Lịch hẹn của tôi" mở CÙNG tab, mỗi đích một lần',
    (code, title, message) => {
      renderAt(WITH_CHOICE, createNotice(apiError(code)));
      const alert = screen.getByRole('alert');
      expect(alert.firstElementChild).toHaveTextContent(title);
      expect(alert).toHaveTextContent(message);
      expect(alert).not.toHaveTextContent(TITLE.slot);
      expect(linksIn(alert)).toEqual([
        [RESELECT_SLOT, STEP3],
        ['Lịch hẹn của tôi', APPOINTMENTS],
      ]);
      expect(
        within(alert).getByRole('link', { name: 'Lịch hẹn của tôi' }),
      ).not.toHaveAttribute('target');
    },
  );

  it('UI35-08 sau một lần "chưa rõ" mà khung giờ báo đang giữ ⇒ thứ tự: tiêu đề, câu, ghi chú, nút chọn lại, rồi "Lịch hẹn của tôi"', () => {
    renderAt(WITH_CHOICE, createNotice(apiError('KHUNG_GIO_DANG_GIU'), true));
    const text = screen.getByRole('alert').textContent ?? '';
    const places = [
      HELD_TITLE,
      'Chọn khung khác',
      'có thể chính là lịch bạn vừa đặt',
      RESELECT_SLOT,
      'Lịch hẹn của tôi (mở trong tab mới)',
    ].map((part) => text.indexOf(part));
    expect(places).not.toContain(-1);
    expect(places).toStrictEqual([...places].sort((a, b) => a - b));
  });

  it('GY-02 kiểu hộp chặn (mẫu 17/12/2026): nền trắng viền xám, biểu tượng "!" ẩn với trình đọc màn hình, hành động phụ thành một hàng căn giữa; lỗi ngoài bốn nhóm vẫn nền vàng', () => {
    const view = renderAt(
      WITH_CHOICE,
      createNotice(apiError('KHUNG_GIO_DA_DAT')),
    );
    const alert = screen.getByRole('alert');
    expect(alert).toHaveClass('bg-white', 'border-gray-200');
    expect(alert).not.toHaveClass('bg-warning-soft');
    expect(within(alert).getByText('!')).toHaveAttribute('aria-hidden', 'true');
    const row = within(alert).getByRole('link', {
      name: 'Lịch hẹn của tôi',
    }).parentElement;
    expect(row).toHaveClass('flex', 'justify-center');
    // Nút chính đứng riêng, không nằm trong hàng liên kết
    expect(row).not.toContainElement(
      screen.getByRole('link', { name: RESELECT_SLOT }),
    );
    view.unmount();

    renderAt(WITH_CHOICE, createNotice(apiError('HE_THONG_DANG_BAN')));
    expect(screen.getByRole('alert')).toHaveClass('bg-warning-soft');
  });

  it('UI35-08 nối đúng vào trang: tạo lịch bị trùng giờ thì hộp ở Bước 5 có tiêu đề và nút', async () => {
    const { api } = renderConfirmPanel();
    await screen.findByRole('region', { name: 'Chi tiết lịch hẹn' });
    api.failCreateNext(() => failure('LICH_HEN_TRUNG_THOI_GIAN'));
    const confirm = screen.getByRole('button', {
      name: 'Xác nhận và thanh toán cọc',
    });
    await waitFor(() => expect(confirm).toBeEnabled());
    fireEvent.click(confirm);
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(TITLE.overlap);
    expect(
      within(alert).getByRole('link', { name: MANAGE }),
    ).toBeInTheDocument();
  });

  it.each(OTHER_CODES.filter((code) => code !== ''))(
    'UI35-09 %s ⇒ không tiêu đề, không nút của bốn nhóm',
    (code) => {
      renderAt(WITH_CHOICE, createNotice(apiError(code)));
      expect(screen.getByRole('alert')).toBeInTheDocument();
      expectNoBlocker();
    },
  );

  it('UI35-09 404 giữ liên kết cũ "Chọn lại dịch vụ" về Bước 1 dù đường dẫn có nhóm và dịch vụ; "chưa rõ" cũng không có tiêu đề', () => {
    const view = renderAt(
      WITH_CHOICE,
      createNotice(apiError('KHONG_TIM_THAY')),
    );
    expect(linksIn(screen.getByRole('alert'))).toEqual([
      ['Sửa thông tin người khám', bookingInfoPath('5', CHOICE)],
      [RESELECT_SERVICE, '/dat-lich'],
    ]);
    view.unmount();

    renderAt(WITH_CHOICE, createNotice(new NetworkError()));
    expect(screen.getByRole('alert')).toHaveTextContent('Chưa rõ');
    expectNoBlocker();
  });
});

describe('Bước 4 và lần kiểm của Bước 5', () => {
  const signIn = () =>
    setAuthState({
      status: 'authenticated',
      user: {
        vaiTro: 'BenhNhan',
        hoTen: 'Người mẫu',
        taiKhoanId: '101',
        daXacMinhEmail: true,
      },
    });
  const profile = () => screen.getByRole('region', { name: 'Người đi khám' });
  const slotCard = () =>
    screen.getByRole('complementary', { name: 'Lịch hẹn đang chọn' });
  const openInfo = (code: string, path?: string) => {
    signIn();
    return renderInfoStep({
      path,
      before: (api) => {
        api.onCheck = () => failure(code);
      },
    });
  };

  it.each([
    ['VUOT_SO_LICH_HEN_TOI_DA', TITLE.overLimit],
    ['LICH_HEN_TRUNG_THOI_GIAN', TITLE.overlap],
  ])(
    'UI35-08 Bước 4 %s ⇒ hộp dưới thẻ hồ sơ có tiêu đề và nút; "Chọn người thân khác" giữ nguyên',
    async (code, title) => {
      openInfo(code);
      const alert = await within(profile()).findByRole('alert');
      expect(alert.firstElementChild).toHaveTextContent(title);
      expect(linksIn(alert)).toEqual([[MANAGE, APPOINTMENTS]]);
      expect(
        within(profile()).getByRole('button', {
          name: 'Chọn người thân khác',
        }),
      ).toBeEnabled();
    },
  );

  it('UI35-09 Bước 4 hồ sơ vừa ngừng ⇒ hộp dưới thẻ hồ sơ như cũ: một câu, không tiêu đề, không nút', async () => {
    openInfo('HO_SO_NGUOI_THAN_DA_NGUNG');
    const alert = await within(profile()).findByRole('alert');
    expect(alert.children).toHaveLength(1);
    expectNoBlocker();
  });

  it('UI35-08 Bước 4 khung giờ đang giữ ⇒ khối bên phải có tiêu đề, nút về Bước 3 và vẫn còn "Thử lại"', async () => {
    openInfo('KHUNG_GIO_DANG_GIU', bookingInfoPath('5', CHOICE));
    const alert = await within(slotCard()).findByRole('alert');
    expect(alert.firstElementChild).toHaveTextContent(HELD_TITLE);
    // GY-02: thêm "Lịch hẹn của tôi" (người vừa đặt rồi bấm Back về Bước 4 rơi vào đây)
    expect(linksIn(alert)).toEqual([
      [RESELECT_SLOT, STEP3],
      ['Lịch hẹn của tôi', APPOINTMENTS],
    ]);
    // Mẫu 17/12/2026: trong thẻ có sẵn thì không vẽ khung thứ hai; "Lịch hẹn của tôi" và "Thử lại" cùng một hàng
    expect(alert).not.toHaveClass('border');
    const retry = within(alert).getByRole('button', { name: 'Thử lại' });
    expect(retry.parentElement).toBe(
      within(alert).getByRole('link', { name: 'Lịch hẹn của tôi' })
        .parentElement,
    );
    expect(retry).toHaveClass('text-brand-strong', 'underline');
  });

  it('UI35-08 Bước 4 bị khoá ở lần kiểm ⇒ tiêu đề và "Xem lịch hẹn của tôi"', async () => {
    openInfo('DAT_LICH_BI_KHOA_NO_SHOW');
    const alert = await within(slotCard()).findByRole('alert');
    expect(alert.firstElementChild).toHaveTextContent(TITLE.noShowLock);
    expect(linksIn(alert)).toEqual([[VIEW, APPOINTMENTS]]);
  });

  it('UI35-08 lần kiểm của Bước 5 (`CheckFailure`) dùng cùng tiêu đề và nút', () => {
    renderAt(
      WITH_CHOICE,
      <CheckFailure
        main
        error={apiError('BAC_SI_NGHI_PHEP')}
        onRetry={() => undefined}
      />,
    );
    const alert = screen.getByRole('alert');
    // Đứng riêng trên trang thì có khung
    expect(alert).toHaveClass('border', 'bg-white');
    expect(alert.firstElementChild).toHaveTextContent(TITLE.slot);
    expect(linksIn(alert)).toEqual([[RESELECT_SLOT, STEP3]]);
  });

  it.each([
    ['lý do khoá vắng mặt', LOCKED, true],
    ['lý do lạ', { ...LOCKED, lyDo: 'KHUNG_GIO_DA_DAT' }, false],
    ['không có lý do', { ...LOCKED, lyDo: undefined }, false],
  ])(
    'UI35-08 UI35-09 cổng vào Bước 4, %s ⇒ chỉ khoá vắng mặt có tiêu đề và nút',
    async (_name, eligibility, blocked) => {
      const booking = createFakeBookingApi(createFakeAuthApi().fetch);
      booking.eligibility = eligibility;
      vi.stubGlobal('fetch', vi.fn(booking.fetch));
      renderAt(
        '/dat-lich/thong-tin?khungGioId=5',
        <EligibilityGate>
          <p>Thân Bước 4</p>
        </EligibilityGate>,
      );
      const alert = await screen.findByRole('alert');
      expect(linksIn(alert)).toEqual(blocked ? [[VIEW, APPOINTMENTS]] : []);
      expect(screen.queryByText(TITLE.noShowLock) !== null).toBe(blocked);
      expect(screen.queryByText(TITLE.slot)).toBeNull();
    },
  );
});

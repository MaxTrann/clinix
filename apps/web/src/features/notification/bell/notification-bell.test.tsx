import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { VaiTro } from '../../auth';
import { setAuthState } from '../../auth/auth-store';
import { patientAppointmentDetailPath } from '../../../shared/routes/booking-paths';
import { PATIENT_NOTIFICATIONS_PATH } from '../../../shared/routes/notification-paths';
import {
  apiError,
  cleanUpFakeNotificationApi,
  installFakeNotificationApi,
  notice,
} from '../testing/fake-notification-api';
import {
  getUnreadSnapshot,
  resetUnreadStore,
  setUnreadCount,
} from '../unread/unread-store';
import { NotificationBell } from './notification-bell';
import { PublicNotificationBell } from './public-notification-bell';

// Chuông có hộp thả xuống (Q10, Q14 đổi 15/12/2026, Đại đồng ý): 5 thông báo mới nhất, "Xem tất cả", bấm một thông báo thì đánh dấu đã đọc rồi tới trang liên quan.
// API giả (không gọi backend thật), dữ liệu giả. Mã ca NBL-nn là [đề xuất].
const PATH = PATIENT_NOTIFICATIONS_PATH;
let api: ReturnType<typeof installFakeNotificationApi>;

function signedInAs(vaiTro: VaiTro | null) {
  setAuthState(
    vaiTro === null
      ? { status: 'unauthenticated', user: null }
      : {
          status: 'authenticated',
          user: {
            vaiTro,
            hoTen: 'Người dùng mẫu',
            taiKhoanId: '101',
            daXacMinhEmail: true,
          },
        },
  );
}

/** `count` thông báo, id giảm dần (mới nhất trước); `unreadIds` là các id chưa đọc. */
function seed(count: number, unreadIds: string[] = []) {
  for (let i = count; i >= 1; i -= 1)
    api.inbox.push(
      notice({
        id: String(i),
        tieuDe: `Tiêu đề ${i}`,
        noiDung: `Nội dung ${i}`,
        daDoc: !unreadIds.includes(String(i)),
        lienKet: null,
      }),
    );
}

function renderBell(element = <NotificationBell to={PATH} />) {
  const router = createMemoryRouter(
    [
      {
        path: '/',
        element: (
          <>
            {element}
            <button type="button">Chỗ khác</button>
          </>
        ),
      },
      { path: '*', element: <p>Trang đích</p> },
    ],
    { initialEntries: ['/'] },
  );
  render(<RouterProvider router={router} />);
  return router;
}

const bell = (name: RegExp = /^Thông báo, \d+ chưa đọc$/) =>
  screen.getByRole('button', { name });
const panel = () => screen.findByRole('region', { name: 'Thông báo mới nhất' });
const listCalls = () => api.callsTo('GET', '/notifications');

beforeEach(() => {
  api = installFakeNotificationApi();
  resetUnreadStore();
  signedInAs('BenhNhan');
});

afterEach(() => {
  // Gỡ cây trước khi trả `fetch` thật: thăm dò hay đánh dấu đang chạy dở không được gọi ra mạng
  cleanup();
  cleanUpFakeNotificationApi();
  resetUnreadStore();
});

describe('chuông thả xuống (NotificationBell)', () => {
  it('NBL-01 nút có số chưa đọc; bấm mới tải và hiện ĐÚNG 5 thông báo mới nhất (pageSize 5) cùng "Xem tất cả"', async () => {
    seed(7, ['7', '6']);
    setUnreadCount(2);
    renderBell();
    const trigger = bell(/^Thông báo, 2 chưa đọc$/);
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).toHaveTextContent('2');
    // Chưa mở thì không tải danh sách
    expect(listCalls()).toHaveLength(0);

    fireEvent.click(trigger);
    const region = await panel();
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(trigger).toHaveAttribute('aria-controls', region.id);
    const rows = await within(region).findAllByRole('listitem');
    expect(rows.map((row) => row.textContent)).toEqual(
      ['7', '6', '5', '4', '3'].map((id) =>
        expect.stringContaining(`Tiêu đề ${id}`),
      ),
    );
    expect(within(region).getByText('2 chưa đọc')).toBeInTheDocument();
    const url = new URL(
      String(api.fetchMock.mock.calls.at(-1)?.[0]),
      'http://web.invalid',
    );
    expect(url.searchParams.get('pageSize')).toBe('5');
    expect(url.searchParams.get('page')).toBe('1');
    expect(url.searchParams.get('trangThaiDoc')).toBe('tat-ca');
    expect(
      within(region).getByRole('link', { name: 'Xem tất cả' }),
    ).toHaveAttribute('href', PATH);
  });

  it('NBL-02 bấm thông báo chưa đọc có liên kết lịch hẹn ⇒ đánh dấu đã đọc, số chuông giảm, đóng hộp, tới trang lịch hẹn', async () => {
    api.inbox.push(
      notice({
        id: '9',
        tieuDe: 'Đặt lịch thành công',
        daDoc: false,
        lienKet: { kieu: 'LichHen', maLichHen: 'LH001' },
      }),
    );
    setUnreadCount(1);
    const router = renderBell();
    fireEvent.click(bell());
    fireEvent.click(
      await within(await panel()).findByRole('button', {
        name: /Đặt lịch thành công/,
      }),
    );
    expect(router.state.location.pathname).toBe(
      patientAppointmentDetailPath('LH001'),
    );
    expect(
      screen.queryByRole('region', { name: 'Thông báo mới nhất' }),
    ).not.toBeInTheDocument();
    await waitFor(() => expect(getUnreadSnapshot().unread).toBe(0));
    expect(api.callsTo('POST', '/notifications/9/read')).toHaveLength(1);
  });

  it.each([
    ['RutTienChoDuyet', '/admin/yeu-cau-rut-tien', ''],
    ['NapViCanXuLy', '/admin/yeu-cau-rut-tien', '?tab=nap-vi-chua-cong'],
  ])(
    'WTB-11 TDT-11 web: Quản trị viên bấm thông báo %s ở chuông ⇒ tới %s%s',
    async (loai, pathname, search) => {
      signedInAs('QuanTriVien');
      api.inbox.push(notice({ id: '9', loai, tieuDe: 'Thông báo ví' }));
      const router = renderBell();
      fireEvent.click(bell());
      fireEvent.click(
        await within(await panel()).findByRole('button', {
          name: /Thông báo ví/,
        }),
      );
      expect(router.state.location.pathname).toBe(pathname);
      expect(router.state.location.search).toBe(search);
    },
  );

  it('NBL-03 thông báo đã đọc và không có liên kết ⇒ KHÔNG gọi đánh dấu lại, tới trang Thông báo', async () => {
    seed(1);
    const router = renderBell();
    fireEvent.click(bell());
    fireEvent.click(
      await within(await panel()).findByRole('button', { name: /Tiêu đề 1/ }),
    );
    expect(router.state.location.pathname).toBe(PATH);
    expect(api.callsTo('POST', '/notifications/1/read')).toHaveLength(0);
  });

  it('NBL-04 ca âm: đánh dấu đã đọc lỗi ⇒ vẫn đi tới trang đích, số chưa đọc giữ nguyên, không văng lỗi', async () => {
    seed(1, ['1']);
    setUnreadCount(1);
    api.replyNext('POST /notifications/1/read', apiError(500, 'LOI_HE_THONG'));
    const router = renderBell();
    fireEvent.click(bell());
    fireEvent.click(
      await within(await panel()).findByRole('button', { name: /Tiêu đề 1/ }),
    );
    expect(router.state.location.pathname).toBe(PATH);
    await waitFor(() =>
      expect(api.callsTo('POST', '/notifications/1/read')).toHaveLength(1),
    );
    expect(getUnreadSnapshot().unread).toBe(1);
  });

  it('NBL-05 rỗng ⇒ câu "chưa có thông báo"; lỗi mạng ⇒ câu lỗi và "Thử lại" tải lại được', async () => {
    renderBell();
    fireEvent.click(bell());
    expect(
      await within(await panel()).findByText('Bạn chưa có thông báo nào.'),
    ).toBeInTheDocument();
    fireEvent.click(bell());

    api.replyNext('GET /notifications', { network: true });
    seed(1);
    fireEvent.click(bell());
    const region = await panel();
    expect(await within(region).findByRole('alert')).toHaveTextContent(
      'Không tải được thông báo. Kiểm tra kết nối rồi thử lại.',
    );
    fireEvent.click(within(region).getByRole('button', { name: 'Thử lại' }));
    expect(
      await within(region).findByRole('button', { name: /Tiêu đề 1/ }),
    ).toBeInTheDocument();
  });

  it('NBL-06 Esc đóng và trả tiêu điểm về chuông; bấm ra ngoài cũng đóng', async () => {
    seed(1);
    renderBell();
    fireEvent.click(bell());
    await panel();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(
      screen.queryByRole('region', { name: 'Thông báo mới nhất' }),
    ).not.toBeInTheDocument();
    expect(bell()).toHaveFocus();

    fireEvent.click(bell());
    await panel();
    fireEvent.mouseDown(screen.getByRole('button', { name: 'Chỗ khác' }));
    expect(
      screen.queryByRole('region', { name: 'Thông báo mới nhất' }),
    ).not.toBeInTheDocument();
  });

  it('NBL-07 hộp đang mở mà thăm dò thấy số TĂNG ⇒ tự tải lại, thông báo mới hiện ngay', async () => {
    seed(1);
    setUnreadCount(0);
    renderBell();
    fireEvent.click(bell());
    const region = await panel();
    await within(region).findByRole('button', { name: /Tiêu đề 1/ });
    api.inbox.unshift(notice({ id: '2', tieuDe: 'Tiêu đề 2', daDoc: false }));
    act(() => setUnreadCount(1));
    expect(
      await within(region).findByRole('button', { name: /Tiêu đề 2/ }),
    ).toBeInTheDocument();
  });
});

describe('chuông ở header công khai (PublicNotificationBell)', () => {
  it.each([
    ['khách vãng lai', null],
    ['Lễ tân', 'LeTan'],
    ['Quản trị viên', 'QuanTriVien'],
  ] as const)(
    'NBL-08 %s ⇒ không có chuông và KHÔNG thăm dò số chưa đọc',
    async (_label, vaiTro) => {
      signedInAs(vaiTro);
      renderBell(<PublicNotificationBell />);
      // Chờ một nhịp để effect (nếu có) kịp gọi API
      await act(async () => {
        await Promise.resolve();
      });
      expect(
        screen.queryByRole('button', { name: /^Thông báo/ }),
      ).not.toBeInTheDocument();
      expect(api.callsTo('GET', '/notifications/unread-count')).toHaveLength(0);
    },
  );

  it('NBL-09 Bệnh nhân ⇒ chuông có số lấy từ thăm dò; "Xem tất cả" tới trang Thông báo của Bệnh nhân', async () => {
    api.replies.push({ body: { soChuaDoc: 4 } });
    renderBell(<PublicNotificationBell />);
    const trigger = await screen.findByRole('button', {
      name: 'Thông báo, 4 chưa đọc',
    });
    expect(api.callsTo('GET', '/notifications/unread-count')).toHaveLength(1);
    fireEvent.click(trigger);
    expect(
      within(await panel()).getByRole('link', { name: 'Xem tất cả' }),
    ).toHaveAttribute('href', PATH);
  });
});

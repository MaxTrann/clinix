import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import {
  NETWORK_ERROR_MESSAGE,
  TIMEOUT_ERROR_MESSAGE,
} from '../../../shared/api/error-message';
import { apiError } from '../../../test/fake-auth-api';
import { login, LOGIN_PATH, logout } from '../../auth';
import {
  avatarButton,
  avatarInput,
  imageFile,
  pickFile,
  renderAvatarPage,
  shownImage,
  storedImage,
  trackObjectUrls,
} from '../testing/avatar-harness';
import { hang, json, SAMPLE_RELATIVES } from '../testing/fake-profile-api';

// Ảnh đại diện ở ba trang "Thông tin cá nhân" (ảnh đại diện PR2; kế hoạch mục 5). Mã ca PW-nn là [đề xuất].
const SAVED = 'Đã cập nhật ảnh đại diện.';
const PREVIEW = 'Ảnh xem trước — chưa lưu';
const WRONG_TYPE = 'Chỉ chấp nhận ảnh JPG, PNG hoặc WebP.';
const TOO_BIG = 'Ảnh không được vượt quá 5 MB.';
const TOO_MANY = 'Bạn đã đổi ảnh quá nhiều lần. Vui lòng thử lại sau ít phút.';
const SYSTEM = 'Hệ thống đang gặp sự cố. Vui lòng thử lại sau.';
const FIVE_MB = 5 * 1024 * 1024;
const ACCEPTED = { anhDaiDien: 'profile/avatar' };

const saveButton = () => screen.getByRole('button', { name: 'Lưu ảnh' });
// Trang còn nút "Hủy" của khối đổi mật khẩu và của form hồ sơ: chỉ lấy nút trong thanh xem trước
const cancelButton = () =>
  within(screen.getByText(PREVIEW).parentElement!).getByRole('button', {
    name: 'Hủy',
  });
const removeButton = () => screen.queryByRole('button', { name: 'Bỏ ảnh' });
const findRemoveButton = () => screen.findByRole('button', { name: 'Bỏ ảnh' });
// Trang đã tải xong hồ sơ (nút đổi ảnh nằm ở thẻ có tên)
const ready = () => avatarButton();
// Cho chuỗi promise của lời gọi ảnh chạy hết rồi mới khẳng định "không có gì đổi"
const flush = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
const htmlPage = (status: number) =>
  new Response('<html>lỗi</html>', {
    status,
    headers: { 'Content-Type': 'text/html' },
  });
const imageResponse = (blob: Blob) =>
  new Response(blob, {
    status: 200,
    headers: { 'Content-Type': 'image/webp' },
  });

async function expectFocus(button: () => Element | Promise<Element>) {
  await waitFor(async () =>
    expect(document.activeElement).toBe(await button()),
  );
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('xem ảnh hiện tại', () => {
  it('PW-58 chưa có ảnh: đúng một GET /profile/avatar có Authorization; nút "Đổi ảnh đại diện" giữ chữ viết tắt; không có "Bỏ ảnh"', async () => {
    const { profile } = await renderAvatarPage();
    const button = await avatarButton();
    await waitFor(() => expect(profile.avatar.count('GET')).toBe(1));
    await flush();

    expect(profile.avatar.requests[0].headers.get('Authorization')).toMatch(
      /^Bearer tok-/,
    );
    expect(button).toHaveTextContent('NV');
    expect(button.querySelector('img')).toBeNull();
    expect(removeButton()).toBeNull();
    expect(await avatarInput()).toHaveAttribute(
      'accept',
      'image/jpeg,image/png,image/webp',
    );
  });

  it('PW-59 đã có ảnh: nút hiện ảnh từ byte của máy chủ (alt rỗng), có "Bỏ ảnh"', async () => {
    const urls = trackObjectUrls();
    await renderAvatarPage({ stored: storedImage(3) });
    await findRemoveButton();

    const image = await shownImage();
    expect(image).toHaveAttribute('alt', '');
    expect(urls.blobOf(image)?.size).toBe(3);
  });

  it.each([
    ['mất mạng', () => Promise.reject(new TypeError('Failed to fetch'))],
    ['500', () => apiError(500, 'LOI_HE_THONG')],
    ['200 nhưng không phải ảnh', () => json(200, { ok: true })],
  ])(
    'PW-71 GET ảnh %s ⇒ giữ chữ viết tắt, không báo lỗi, trang vẫn dùng được',
    async (_name, respond) => {
      const { profile } = await renderAvatarPage({
        stored: storedImage(),
        before: (api) => api.profile.avatar.failNext('GET', respond),
      });
      await ready();
      await waitFor(() => expect(profile.avatar.count('GET')).toBe(1));
      await flush();

      expect(await shownImage()).toBeNull();
      expect(await avatarButton()).toHaveTextContent('NV');
      expect(screen.queryByRole('alert')).toBeNull();
      expect(removeButton()).toBeNull();
      expect(
        screen.getByRole('button', { name: 'Chỉnh sửa' }),
      ).toBeInTheDocument();
    },
  );
});

describe('chọn, xem trước, hủy', () => {
  it('PW-60 chọn tệp hợp lệ ⇒ ảnh xem trước, "Hủy", "Lưu ảnh"; "Bỏ ảnh" ẩn; CHƯA gửi gì', async () => {
    const urls = trackObjectUrls();
    const { profile } = await renderAvatarPage({ stored: storedImage() });
    await findRemoveButton();

    const file = imageFile();
    await pickFile(file);

    expect(screen.getByText(PREVIEW)).toBeInTheDocument();
    expect(cancelButton()).toBeEnabled();
    expect(saveButton()).toBeEnabled();
    expect(urls.blobOf(await shownImage())).toBe(file);
    expect(removeButton()).toBeNull();
    expect(profile.avatar.count('PUT')).toBe(0);
    expect(profile.avatar.count('DELETE')).toBe(0);
  });

  it('PW-61 "Hủy" ⇒ về ảnh cũ, thu hồi object URL của ảnh xem trước, không gửi gì, focus về nút đổi ảnh', async () => {
    const urls = trackObjectUrls();
    const { profile } = await renderAvatarPage({ stored: storedImage(3) });
    await findRemoveButton();
    await pickFile(imageFile());
    const preview = (await shownImage())!.getAttribute('src')!;

    fireEvent.click(cancelButton());

    expect(screen.queryByText(PREVIEW)).toBeNull();
    expect(urls.blobOf(await shownImage())?.size).toBe(3);
    expect(urls.revoked).toContain(preview);
    expect(profile.avatar.count('PUT')).toBe(0);
    await expectFocus(avatarButton);
  });

  it.each([['image/gif'], ['image/svg+xml'], ['application/pdf'], ['']])(
    'PW-62 tệp loại "%s" ⇒ câu sai loại, không xem trước, không gửi',
    async (type) => {
      const { profile } = await renderAvatarPage();
      await ready();

      await pickFile(imageFile(4, type));

      expect(screen.getByRole('alert')).toHaveTextContent(WRONG_TYPE);
      expect(screen.queryByText(PREVIEW)).toBeNull();
      expect(profile.avatar.count('PUT')).toBe(0);
    },
  );

  it('PW-63 quá 5 MB một byte ⇒ câu dung lượng; đúng 5 MB ⇒ xem trước, câu lỗi biến mất', async () => {
    const { profile } = await renderAvatarPage();
    await ready();

    await pickFile(imageFile(FIVE_MB + 1));
    expect(screen.getByRole('alert')).toHaveTextContent(TOO_BIG);
    expect(screen.queryByText(PREVIEW)).toBeNull();

    await pickFile(imageFile(FIVE_MB));
    expect(screen.getByText(PREVIEW)).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(profile.avatar.count('PUT')).toBe(0);
  });

  it('PW-78 chọn tệp sai SAU một tệp đúng ⇒ báo lỗi, giữ ảnh xem trước cũ; "Lưu ảnh" gửi đúng tệp đúng', async () => {
    const urls = trackObjectUrls();
    const { profile } = await renderAvatarPage();
    await ready();
    const file = imageFile(6);
    await pickFile(file);

    await pickFile(imageFile(4, 'image/gif'));

    expect(screen.getByRole('alert')).toHaveTextContent(WRONG_TYPE);
    expect(urls.blobOf(await shownImage())).toBe(file);
    fireEvent.click(saveButton());
    await screen.findByText(SAVED);
    expect(profile.avatar.stored?.size).toBe(6);
  });

  it('PW-77 đang xem trước mà mở "Chỉnh sửa" hồ sơ thì ảnh xem trước vẫn còn', async () => {
    const urls = trackObjectUrls();
    await renderAvatarPage();
    await ready();
    const file = imageFile();
    await pickFile(file);

    fireEvent.click(screen.getByRole('button', { name: 'Chỉnh sửa' }));

    expect(screen.getByRole('textbox', { name: /Họ và tên/ })).toBeVisible();
    expect(screen.getByText(PREVIEW)).toBeInTheDocument();
    expect(urls.blobOf(await shownImage())).toBe(file);
  });

  it('PW-76 trang có người thân vẫn chỉ MỘT nút đổi ảnh: thẻ người thân giữ chữ viết tắt', async () => {
    await renderAvatarPage({ relatives: SAMPLE_RELATIVES });
    await ready();
    await screen.findAllByText(SAMPLE_RELATIVES[0].hoTen);

    expect(
      screen.getAllByRole('button', { name: 'Đổi ảnh đại diện' }),
    ).toHaveLength(1);
  });
});

describe('lưu ảnh', () => {
  it('PW-64 "Lưu ảnh" ⇒ một PUT multipart trường file; câu thành công, ảnh mới, có "Bỏ ảnh", focus về nút đổi ảnh, không GET lại', async () => {
    const urls = trackObjectUrls();
    const { profile } = await renderAvatarPage();
    await ready();
    await pickFile(imageFile(7, 'image/png', 'chan-dung.png'));

    fireEvent.click(saveButton());

    expect(await screen.findByText(SAVED)).toBeInTheDocument();
    expect(profile.avatar.count('PUT')).toBe(1);
    const put = profile.avatar.requests.find((r) => r.method === 'PUT')!;
    const form = put.body as FormData;
    expect([...form.keys()]).toEqual(['file']);
    expect((form.get('file') as File).name).toBe('chan-dung.png');
    expect((form.get('file') as File).size).toBe(7);
    expect(put.headers.get('Authorization')).toMatch(/^Bearer tok-/);
    // Trình duyệt tự đặt boundary: web không tự đặt Content-Type
    expect(put.headers.get('Content-Type')).toBeNull();
    expect(screen.queryByText(PREVIEW)).toBeNull();
    expect(urls.blobOf(await shownImage())?.size).toBe(7);
    expect(removeButton()).toBeInTheDocument();
    expect(profile.avatar.count('GET')).toBe(1);
    await expectFocus(avatarButton);
  });

  it('PW-65 đang lưu: khoá nút; hai cú bấm trong cùng một nhịp chỉ gửi một PUT', async () => {
    const { profile } = await renderAvatarPage();
    await ready();
    const release = profile.avatar.hold('PUT');
    await pickFile(imageFile());
    const button = saveButton();

    act(() => {
      button.click();
      button.click();
    });

    expect(profile.avatar.count('PUT')).toBe(1);
    expect(screen.getByRole('button', { name: 'Đang lưu…' })).toBeDisabled();
    expect(cancelButton()).toBeDisabled();
    expect(await avatarButton()).toBeDisabled();
    expect(await avatarInput()).toBeDisabled();

    await act(async () => release(json(200, ACCEPTED)));
    expect(await screen.findByText(SAVED)).toBeInTheDocument();
    expect(profile.avatar.count('PUT')).toBe(1);
  });

  it.each([
    [
      '400 ANH_KHONG_HOP_LE',
      () => apiError(400, 'ANH_KHONG_HOP_LE'),
      WRONG_TYPE,
    ],
    [
      '422 ANH_KHONG_THE_TOI_UU',
      () => apiError(422, 'ANH_KHONG_THE_TOI_UU'),
      WRONG_TYPE,
    ],
    ['413 DU_LIEU_QUA_LON', () => apiError(413, 'DU_LIEU_QUA_LON'), TOO_BIG],
    ['413 trang HTML của proxy', () => htmlPage(413), TOO_BIG],
    ['429', () => apiError(429, 'TAI_ANH_QUA_NHIEU'), TOO_MANY],
    ['503', () => apiError(503, 'LOI_HE_THONG'), SYSTEM],
    ['502 trang HTML', () => htmlPage(502), SYSTEM],
    [
      'mất mạng',
      () => Promise.reject(new TypeError('Failed to fetch')),
      NETWORK_ERROR_MESSAGE,
    ],
  ])(
    'PW-67 lưu gặp %s ⇒ đúng câu, giữ ảnh xem trước để thử lại',
    async (_name, respond, message) => {
      const { profile } = await renderAvatarPage();
      await ready();
      profile.avatar.failNext('PUT', respond);
      await pickFile(imageFile());

      fireEvent.click(saveButton());

      expect(await screen.findByRole('alert')).toHaveTextContent(message);
      expect(screen.getByText(PREVIEW)).toBeInTheDocument();
      expect(saveButton()).toBeEnabled();
      expect(screen.queryByText(SAVED)).toBeNull();
    },
  );

  it('PW-68 máy chủ không trả lời: chờ đủ 45 giây (hạn của lời gọi tải ảnh) rồi mới báo quá giờ', async () => {
    const { profile } = await renderAvatarPage();
    await ready();
    await pickFile(imageFile());
    vi.useFakeTimers();
    profile.avatar.failNext('PUT', (init) => hang(init));

    fireEvent.click(saveButton());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(44_999);
    });
    expect(screen.queryByRole('alert')).toBeNull();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });

    expect(screen.getByRole('alert')).toHaveTextContent(TIMEOUT_ERROR_MESSAGE);
    expect(screen.getByText(PREVIEW)).toBeInTheDocument();
  });

  it('PW-69 sau lỗi focus về "Lưu ảnh"; bấm lại thì gửi lần hai và thành công, câu lỗi biến mất', async () => {
    const { profile } = await renderAvatarPage();
    await ready();
    profile.avatar.failNext('PUT', () => apiError(503, 'LOI_HE_THONG'));
    await pickFile(imageFile());
    fireEvent.click(saveButton());
    await screen.findByRole('alert');
    await expectFocus(saveButton);

    fireEvent.click(saveButton());

    expect(await screen.findByText(SAVED)).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(profile.avatar.count('PUT')).toBe(2);
  });

  it('PW-79 câu thành công biến mất khi chọn tệp khác', async () => {
    await renderAvatarPage();
    await ready();
    await pickFile(imageFile());
    fireEvent.click(saveButton());
    await screen.findByText(SAVED);

    await pickFile(imageFile());

    expect(screen.queryByText(SAVED)).toBeNull();
    expect(screen.getByText(PREVIEW)).toBeInTheDocument();
  });

  it('PW-73 lưu xong khi GET đầu chưa về: câu trả lời muộn của GET không đè ảnh vừa lưu', async () => {
    const urls = trackObjectUrls();
    let release!: (response: Response) => void;
    await renderAvatarPage({
      before: (api) => {
        release = api.profile.avatar.hold('GET');
      },
    });
    await ready();
    await pickFile(imageFile(7));
    fireEvent.click(saveButton());
    await screen.findByText(SAVED);

    await act(async () => release(imageResponse(storedImage(3))));
    await flush();

    expect(urls.blobOf(await shownImage())?.size).toBe(7);
  });

  it('PW-74 rời trang giữa lúc lưu: PUT không bị huỷ; quay lại thấy ảnh mới mà không GET lại', async () => {
    const urls = trackObjectUrls();
    const { profile, router, path } = await renderAvatarPage();
    await ready();
    let signal: AbortSignal | null | undefined;
    let release!: (response: Response) => void;
    profile.avatar.failNext('PUT', (init) => {
      signal = init?.signal;
      return new Promise<Response>((resolve) => {
        release = resolve;
      });
    });
    await pickFile(imageFile(7));
    fireEvent.click(saveButton());

    await act(() => router.navigate('/benh-nhan'));
    expect(signal?.aborted).toBe(false);
    await act(async () => release(json(200, ACCEPTED)));
    await flush();
    await act(() => router.navigate(path));

    await findRemoveButton();
    expect(urls.blobOf(await shownImage())?.size).toBe(7);
    expect(profile.avatar.count('GET')).toBe(1);
  });
});

describe('bỏ ảnh', () => {
  it('PW-66 "Bỏ ảnh" ⇒ một DELETE (cả khi bấm hai lần cùng nhịp), về chữ viết tắt, câu thành công, thu hồi object URL, focus', async () => {
    const urls = trackObjectUrls();
    const { profile } = await renderAvatarPage({ stored: storedImage() });
    const remove = await findRemoveButton();
    const shown = (await shownImage())!.getAttribute('src')!;

    act(() => {
      remove.click();
      remove.click();
    });

    expect(profile.avatar.count('DELETE')).toBe(1);
    expect(await screen.findByText(SAVED)).toBeInTheDocument();
    expect(removeButton()).toBeNull();
    expect(await shownImage()).toBeNull();
    expect(await avatarButton()).toHaveTextContent('NV');
    expect(urls.revoked).toContain(shown);
    await expectFocus(avatarButton);
  });

  it('PW-70 "Bỏ ảnh" gặp 503 ⇒ giữ ảnh và nút, báo lỗi, focus lại "Bỏ ảnh"', async () => {
    const { profile } = await renderAvatarPage({ stored: storedImage() });
    const remove = await findRemoveButton();
    profile.avatar.failNext('DELETE', () => apiError(503, 'LOI_HE_THONG'));

    fireEvent.click(remove);

    expect(await screen.findByRole('alert')).toHaveTextContent(SYSTEM);
    expect(await shownImage()).not.toBeNull();
    expect(removeButton()).toBeEnabled();
    expect(screen.queryByText(SAVED)).toBeNull();
    await expectFocus(() => removeButton()!);
  });
});

describe('đổi người dùng', () => {
  it('PW-72 đăng xuất rồi người khác đăng nhập (GET ảnh của họ lỗi): không thấy ảnh cũ; object URL cũ đã thu hồi', async () => {
    const urls = trackObjectUrls();
    const { profile, router, path } = await renderAvatarPage({
      stored: storedImage(),
    });
    await findRemoveButton();
    const old = (await shownImage())!.getAttribute('src')!;

    await act(async () => {
      await logout();
    });
    expect(urls.revoked).toContain(old);
    expect(urls.live()).toEqual([]);

    profile.avatar.failNext('GET', () =>
      Promise.reject(new TypeError('Failed to fetch')),
    );
    // Đợi từng bước điều hướng (trang đăng nhập, rồi trang chủ của Bệnh nhân) để kết quả không tuỳ nhịp
    await waitFor(() =>
      expect(router.state.location.pathname).toBe(LOGIN_PATH),
    );
    await act(async () => {
      await login('nguoi-sau@example.invalid', 'khong-phai-mat-khau-that-1!');
    });
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    await act(async () => {
      await router.navigate(path);
    });
    await avatarButton();
    await waitFor(() => expect(profile.avatar.count('GET')).toBe(2));
    await flush();

    expect(await shownImage()).toBeNull();
    expect(removeButton()).toBeNull();
    expect(document.querySelector('img[src^="blob:"]')).toBeNull();
  });
});

describe('thanh bên', () => {
  const sidebarImage = (name: string) =>
    screen
      .getByRole('complementary', { name })
      .querySelector('img[src^="blob:"]');

  it.each([
    ['BenhNhan', 'Điều hướng Bệnh nhân'],
    ['LeTan', 'Điều hướng Lễ tân'],
    ['QuanTriVien', 'Điều hướng Admin'],
  ] as const)(
    'PW-81 thanh bên của %s đổi theo ngay sau khi lưu và sau khi bỏ ảnh',
    async (vaiTro, name) => {
      const urls = trackObjectUrls();
      await renderAvatarPage({ vaiTro });
      await ready();
      expect(sidebarImage(name)).toBeNull();

      await pickFile(imageFile(7));
      // Ảnh xem trước chưa lưu thì thanh bên chưa đổi
      expect(sidebarImage(name)).toBeNull();
      fireEvent.click(saveButton());
      await screen.findByText(SAVED);
      expect(urls.blobOf(sidebarImage(name))?.size).toBe(7);

      fireEvent.click(await findRemoveButton());
      await waitFor(() => expect(sidebarImage(name)).toBeNull());
    },
  );
});

describe('Lễ tân và Quản trị viên', () => {
  it.each([
    ['LeTan', 'LT'],
    ['QuanTriVien', 'AC'],
  ] as const)(
    'PW-75 trang của %s: chọn, xem trước, lưu, rồi bỏ ảnh',
    async (vaiTro, initials) => {
      const urls = trackObjectUrls();
      const { profile } = await renderAvatarPage({ vaiTro });
      expect(await avatarButton()).toHaveTextContent(initials);
      expect(
        screen.getAllByRole('button', { name: 'Đổi ảnh đại diện' }),
      ).toHaveLength(1);

      await pickFile(imageFile(7));
      expect(screen.getByText(PREVIEW)).toBeInTheDocument();
      expect(profile.avatar.count('PUT')).toBe(0);
      fireEvent.click(saveButton());
      await screen.findByText(SAVED);
      expect(urls.blobOf(await shownImage())?.size).toBe(7);

      fireEvent.click(await findRemoveButton());
      await waitFor(async () => expect(await shownImage()).toBeNull());
      expect(await avatarButton()).toHaveTextContent(initials);
      expect(profile.avatar.count('DELETE')).toBe(1);
    },
  );
});

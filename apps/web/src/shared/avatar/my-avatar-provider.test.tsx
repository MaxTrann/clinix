import { act, fireEvent, render, screen } from '@testing-library/react';
import { useEffect, useState } from 'react';
import { useMyAvatar } from './my-avatar-context';
import { MyAvatarProvider } from './my-avatar-provider';

// Nơi giữ "ảnh của tôi" (ảnh đại diện PR2; kế hoạch mục 5.3). Mã ca PW-nn là [đề xuất].
function Probe() {
  const { image } = useMyAvatar();
  return <p>{image ? `ảnh ${image.size} byte` : 'không có ảnh'}</p>;
}

const tree = (signedIn: boolean) => (
  <MyAvatarProvider signedIn={signedIn}>
    <Probe />
  </MyAvatarProvider>
);

const imageResponse = (bytes: number) =>
  new Response(new Blob([new Uint8Array(bytes)], { type: 'image/webp' }), {
    status: 200,
    headers: { 'Content-Type': 'image/webp' },
  });

const flush = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });

function stubFetch(
  respond: (init?: RequestInit) => Response | Promise<Response>,
) {
  const fetch = vi.fn((_input: RequestInfo | URL, init?: RequestInit) =>
    Promise.resolve(respond(init)),
  );
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

// Chờ NGOÀI act (đồng hồ thật), như lúc mạng trả lời hay phiên đăng xuất xong giữa chừng một test
const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 50));

// Cảnh báo act của React có dạng "An update to %s inside a test was not wrapped in act(...)": tên thành phần là đối số thứ hai
function actWarningsOf(
  spy: { mock: { calls: unknown[][] } },
  component: string,
) {
  return spy.mock.calls.filter(
    (args) =>
      String(args[0]).includes('not wrapped in act') && args[1] === component,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('MyAvatarProvider', () => {
  it('PW-82 đã đăng nhập nhưng không nơi nào hiện ảnh (trang công khai) ⇒ không gọi API; có nơi hiện thì mới tải, đúng một lần', async () => {
    const fetch = stubFetch(() => imageResponse(3));
    const view = render(
      <MyAvatarProvider signedIn>
        <p>trang công khai</p>
      </MyAvatarProvider>,
    );
    await flush();
    expect(fetch).not.toHaveBeenCalled();

    view.rerender(
      <MyAvatarProvider signedIn>
        <Probe />
        <Probe />
      </MyAvatarProvider>,
    );
    expect(await screen.findAllByText('ảnh 3 byte')).toHaveLength(2);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('PW-85 chưa đăng nhập ⇒ không gọi API nào, không có ảnh', async () => {
    const fetch = stubFetch(() => imageResponse(3));
    render(tree(false));
    await flush();

    expect(fetch).not.toHaveBeenCalled();
    expect(screen.getByText('không có ảnh')).toBeInTheDocument();
  });

  it('PW-86 đăng nhập ⇒ đúng một GET /api/profile/avatar; đăng xuất ⇒ bỏ ảnh ngay; đăng nhập lại (204) không còn ảnh cũ', async () => {
    let next = () => imageResponse(3);
    const fetch = stubFetch(() => next());
    const view = render(tree(true));
    expect(await screen.findByText('ảnh 3 byte')).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch.mock.calls[0][0]).toBe('/api/profile/avatar');

    view.rerender(tree(false));
    expect(screen.getByText('không có ảnh')).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledTimes(1);

    next = () => new Response(null, { status: 204 });
    view.rerender(tree(true));
    await flush();
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(screen.getByText('không có ảnh')).toBeInTheDocument();
  });

  it('PW-87 đăng xuất khi GET còn đang bay ⇒ huỷ lời gọi, kết quả về muộn không được áp dụng', async () => {
    let release!: (response: Response) => void;
    let signal: AbortSignal | null | undefined;
    stubFetch((init) => {
      signal = init?.signal;
      return new Promise<Response>((resolve) => {
        release = resolve;
      });
    });
    const view = render(tree(true));

    view.rerender(tree(false));
    expect(signal?.aborted).toBe(true);
    await act(async () => release(imageResponse(3)));
    await flush();

    expect(screen.getByText('không có ảnh')).toBeInTheDocument();
  });

  it('PW-88 không có Provider ⇒ không có ảnh và không gọi API', async () => {
    const fetch = stubFetch(() => imageResponse(3));
    render(<Probe />);
    await flush();

    expect(fetch).not.toHaveBeenCalled();
    expect(screen.getByText('không có ảnh')).toBeInTheDocument();
  });

  // Ổn định cảnh báo act (14/12/2026): sau khi Provider đã có một lần cập nhật (setWanted), React không "bỏ sớm" được
  // `setImage(null)` lúc đang null (fiber bản kia còn dấu việc cũ), nên nó xếp một lần cập nhật thừa; rơi ra ngoài act thì in cảnh báo.
  it('PW-89 GET "chưa có ảnh" (204) về SAU khi act đã xong ⇒ không đặt lại state (không cảnh báo act của Provider), vẫn không có ảnh', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    let release!: (response: Response) => void;
    const fetch = stubFetch(
      () =>
        new Promise<Response>((resolve) => {
          release = resolve;
        }),
    );
    render(tree(true));
    await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));

    release(new Response(null, { status: 204 }));
    await settle();

    expect(actWarningsOf(errors, 'MyAvatarProvider')).toEqual([]);
    expect(screen.getByText('không có ảnh')).toBeInTheDocument();
  });

  it('PW-90 đăng xuất NGOÀI act, cùng lượt vẽ với hai lần ghi ảnh (ra null) ⇒ bước dọn của effect không đặt state thừa (không cảnh báo act của Provider)', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    stubFetch(() => new Response(null, { status: 204 }));
    let setSignedIn!: (value: boolean) => void;
    let replaceImage!: (image: Blob | null) => void;
    function Grab() {
      const avatar = useMyAvatar();
      useEffect(() => {
        replaceImage = avatar.replaceImage;
      }, [avatar.replaceImage]);
      return null;
    }
    function Harness() {
      const [signedIn, set] = useState(true);
      useEffect(() => {
        setSignedIn = set;
      }, [set]);
      return (
        <MyAvatarProvider signedIn={signedIn}>
          <Grab />
          <p>{signedIn ? 'đã đăng nhập' : 'đã đăng xuất'}</p>
        </MyAvatarProvider>
      );
    }
    render(<Harness />);
    await flush();

    // Ba lần gọi đồng bộ, không bọc act, rồi bật lại cờ ngay: React vẽ sau (Scheduler) nên bước dọn của effect chạy khi cờ đã bật.
    // Hai lần ghi ảnh (ra null) làm Provider còn lượt cập nhật chờ, nên React không "bỏ sớm" được `setImage(null)` ở bước dọn.
    const actEnv = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
    actEnv.IS_REACT_ACT_ENVIRONMENT = false;
    try {
      replaceImage(new Blob([new Uint8Array(2)], { type: 'image/webp' }));
      replaceImage(null);
      setSignedIn(false);
    } finally {
      actEnv.IS_REACT_ACT_ENVIRONMENT = true;
    }
    await vi.waitFor(() =>
      expect(screen.getByText('đã đăng xuất')).toBeInTheDocument(),
    );
    await settle();

    expect(actWarningsOf(errors, 'MyAvatarProvider')).toEqual([]);
    expect(screen.queryByText(/ảnh \d+ byte/)).not.toBeInTheDocument();
  });

  it('PW-91 ảnh vừa lưu (replaceImage) rồi đăng xuất ⇒ bỏ ngay; đăng nhập lại (204) không còn ảnh cũ', async () => {
    stubFetch(() => new Response(null, { status: 204 }));
    const saved = new Blob([new Uint8Array(5)], { type: 'image/webp' });
    function Saver() {
      const { replaceImage } = useMyAvatar();
      return <button onClick={() => replaceImage(saved)}>lưu ảnh</button>;
    }
    const withSaver = (signedIn: boolean) => (
      <MyAvatarProvider signedIn={signedIn}>
        <Probe />
        <Saver />
      </MyAvatarProvider>
    );
    const view = render(withSaver(true));
    await flush();

    fireEvent.click(screen.getByRole('button', { name: 'lưu ảnh' }));
    expect(screen.getByText('ảnh 5 byte')).toBeInTheDocument();

    view.rerender(withSaver(false));
    expect(screen.getByText('không có ảnh')).toBeInTheDocument();
    view.rerender(withSaver(true));
    await flush();
    expect(screen.getByText('không có ảnh')).toBeInTheDocument();
  });
});

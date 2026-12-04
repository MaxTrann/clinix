import { act, render, screen } from '@testing-library/react';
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

afterEach(() => {
  vi.unstubAllGlobals();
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
});

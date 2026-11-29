import { setApiAuthHooks } from '../../../shared/api/auth-hooks';
import { LONG_TIMEOUT_MS } from '../../../shared/api/client';
import {
  ApiError,
  RequestAbortedError,
  UnexpectedResponseError,
} from '../../../shared/api/errors';
import { makeDetail } from '../testing/article-fixtures';
import { httpArticleApi } from './article-api';
import { parseArticleImageUpload } from './parse-article';

// article F4, ABI-10: hàm `uploadArticleImage` của `httpArticleApi` đúng hợp đồng B4 đã merge (PLAN 5.14, TRACKING 3.10): POST multipart, một trường `file`,
// route của Quản trị viên nên CÓ Authorization (khác route công khai), không tự đặt `Content-Type` (trình duyệt tự thêm ranh giới), hẹn giờ dài. Nếp `article-rating-api.test.ts`.
const fetchMock = vi.fn<typeof fetch>();
const SESSION_ACCESS = `acc-${Math.random().toString(36).slice(2)}`;
const U1 = '11111111-1111-4111-8111-111111111111';
const UPLOAD = {
  uploadId: U1,
  url: 'https://anh.example.test/articles/a.jpg',
  expiresAt: '2026-11-29T03:00:00.000Z',
};

function reply(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function lastCall() {
  const [url, init] = fetchMock.mock.calls.at(-1)!;
  const parsed = new URL(String(url), 'http://localhost');
  return {
    path: parsed.pathname,
    search: parsed.search,
    method: init?.method,
    body: init?.body,
    headers: new Headers(init?.headers),
  };
}

const picture = () =>
  new File([new Uint8Array([1, 2, 3])], 'anh.jpg', { type: 'image/jpeg' });

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  setApiAuthHooks({
    getAccessToken: () => SESSION_ACCESS,
    recoverFromUnauthorized: async () => false,
  });
});

afterEach(() => {
  setApiAuthHooks(null);
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('httpArticleApi.uploadArticleImage (ABI-10)', () => {
  it('ABI-10 POST /api/admin/uploads/article-image, thân FormData có ĐÚNG MỘT trường `file` là tệp đã chọn, CÓ Authorization, không tự đặt Content-Type', async () => {
    fetchMock.mockResolvedValueOnce(reply(UPLOAD, 201));
    const file = picture();
    await httpArticleApi.uploadArticleImage(file);

    const call = lastCall();
    expect(call.path).toBe('/api/admin/uploads/article-image');
    expect(call.search).toBe('');
    expect(call.method).toBe('POST');
    expect(call.headers.get('Authorization')).toBe(`Bearer ${SESSION_ACCESS}`);
    // trình duyệt tự thêm `multipart/form-data; boundary=…`: đặt tay là làm hỏng ranh giới
    expect(call.headers.get('Content-Type')).toBeNull();
    expect(call.body).toBeInstanceOf(FormData);
    const form = call.body as FormData;
    expect([...form.keys()]).toEqual(['file']);
    expect(form.get('file')).toBeInstanceOf(File);
    expect((form.get('file') as File).name).toBe('anh.jpg');
    expect((form.get('file') as File).size).toBe(3);
  });

  it('ABI-10 trả `uploadId` và `url`; khoá `expiresAt` và khoá lạ bị bỏ (web không dùng)', async () => {
    fetchMock.mockResolvedValueOnce(
      reply({ ...UPLOAD, publicId: 'bi-mat' }, 201),
    );
    const result = await httpArticleApi.uploadArticleImage(picture());
    expect(result).toStrictEqual({ uploadId: U1, url: UPLOAD.url });
  });

  it('ABI-10 hẹn giờ DÀI (45 giây, không phải 15 giây mặc định) vì máy chủ xử lý ảnh', async () => {
    const timers = vi.spyOn(globalThis, 'setTimeout');
    fetchMock.mockResolvedValueOnce(reply(UPLOAD, 201));
    await httpArticleApi.uploadArticleImage(picture());
    expect(LONG_TIMEOUT_MS).toBe(45_000);
    expect(timers.mock.calls.map((call) => call[1])).toContain(LONG_TIMEOUT_MS);
  });

  it('ABI-10 `signal` của nơi gọi huỷ được lời gọi (RequestAbortedError, không gửi nếu đã huỷ)', async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(
      httpArticleApi.uploadArticleImage(picture(), controller.signal),
    ).rejects.toBeInstanceOf(RequestAbortedError);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('ABI-10 401 ⇒ phiên làm mới được thì gửi lại ĐÚNG MỘT lần, vẫn là FormData với đúng tệp và token mới', async () => {
    const seen: string[] = [];
    let token = 'cu';
    setApiAuthHooks({
      getAccessToken: () => token,
      recoverFromUnauthorized: async () => {
        token = 'moi';
        return true;
      },
    });
    fetchMock
      .mockResolvedValueOnce(
        reply({ maLoi: 'CHUA_DANG_NHAP', thongBao: 'x' }, 401),
      )
      .mockResolvedValueOnce(reply(UPLOAD, 201));
    await expect(
      httpArticleApi.uploadArticleImage(picture()),
    ).resolves.toMatchObject({ uploadId: U1 });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    for (const [, init] of fetchMock.mock.calls) {
      seen.push(new Headers(init?.headers).get('Authorization') ?? '');
      expect(init?.body).toBeInstanceOf(FormData);
      expect(((init?.body as FormData).get('file') as File).name).toBe(
        'anh.jpg',
      );
    }
    expect(seen).toEqual(['Bearer cu', 'Bearer moi']);
  });

  it.each([
    [400, 'ANH_KHONG_HOP_LE'],
    [403, 'KHONG_DU_QUYEN'],
    [413, 'DU_LIEU_QUA_LON'],
    [422, 'ANH_KHONG_THE_TOI_UU'],
    [422, 'XU_LY_ANH_HET_THOI_GIAN'],
    [503, 'LOI_HE_THONG'],
    [504, 'LOI_HE_THONG'],
  ])('ABI-10 lỗi %i giữ nguyên mã %s của máy chủ', async (status, maLoi) => {
    fetchMock.mockResolvedValueOnce(reply({ maLoi, thongBao: 'x' }, status));
    const error = await httpArticleApi
      .uploadArticleImage(picture())
      .catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status, maLoi });
  });

  it.each([
    [[]],
    [null],
    [{}],
    [{ url: 'https://a.example.test/x.jpg' }],
    [{ uploadId: U1 }],
    [{ uploadId: '', url: 'https://a.example.test/x.jpg' }],
    [{ uploadId: U1, url: '' }],
    [{ uploadId: 1, url: 'https://a.example.test/x.jpg' }],
    [{ uploadId: U1, url: null }],
  ])(
    'ABI-10 thân thành công sai hình dạng %j ⇒ UnexpectedResponseError',
    async (body) => {
      fetchMock.mockResolvedValueOnce(reply(body, 201));
      await expect(
        httpArticleApi.uploadArticleImage(picture()),
      ).rejects.toBeInstanceOf(UnexpectedResponseError);
    },
  );
});

describe('parseArticleImageUpload (ABI-10)', () => {
  it('ABI-10 chỉ lấy hai khoá cần; khoá thừa bỏ qua', () => {
    expect(parseArticleImageUpload({ ...UPLOAD, thua: 1 })).toStrictEqual({
      uploadId: U1,
      url: UPLOAD.url,
    });
  });
});

describe('create và update mang khoá `imageUploadId` (ABI-10)', () => {
  const detail = makeDetail({ anhDaiDien: 'https://anh.example.test/x.jpg' });

  it('ABI-10 POST bài kèm mã tải lên: thân JSON có `imageUploadId`; không đụng thì không có khoá', async () => {
    // mỗi lời gọi cần MỘT Response mới (thân chỉ đọc được một lần)
    fetchMock.mockImplementation(async () => reply(detail, 201));
    await httpArticleApi.create({
      tieuDe: 'A',
      noiDung: '',
      hashtag: [],
      trangThai: 'BanNhap',
      imageUploadId: U1,
    });
    expect(JSON.parse(String(lastCall().body))).toStrictEqual({
      tieuDe: 'A',
      noiDung: '',
      hashtag: [],
      trangThai: 'BanNhap',
      imageUploadId: U1,
    });

    await httpArticleApi.create({
      tieuDe: 'A',
      noiDung: '',
      hashtag: [],
      trangThai: 'BanNhap',
    });
    expect(JSON.parse(String(lastCall().body))).not.toHaveProperty(
      'imageUploadId',
    );
  });

  it('ABI-10 PATCH: `imageUploadId: null` được GỬI đi (gỡ ảnh) chứ không bị bỏ như `undefined`; mã thì gửi nguyên văn', async () => {
    fetchMock.mockImplementation(async () => reply(detail));
    await httpArticleApi.update('1', { imageUploadId: null });
    expect(lastCall().body).toBe('{"imageUploadId":null}');
    expect(lastCall().path).toBe('/api/admin/articles/1');
    expect(lastCall().method).toBe('PATCH');

    await httpArticleApi.update('1', { imageUploadId: U1 });
    expect(lastCall().body).toBe(`{"imageUploadId":"${U1}"}`);

    await httpArticleApi.update('1', { tieuDe: 'B' });
    expect(lastCall().body).toBe('{"tieuDe":"B"}');
  });
});

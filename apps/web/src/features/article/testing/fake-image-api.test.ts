import type { ArticleInput } from '../api/article-types';
import { makeDetail, makePublished } from './article-fixtures';
import { createFakeArticleApi } from './fake-article-api';
import { makePicture, TEN_MIB } from './image-files';

// article F4, ABI-11: bản giả phần ảnh phải TỪ CHỐI đúng như máy chủ B4 đã merge (PLAN 5.14, TRACKING 3.10): khách 401, vai khác và Quản trị viên Chi nhánh 403,
// tệp sai 400, quá 10 MiB 413 `DU_LIEU_QUA_LON`, ảnh không hợp lệ khi gắn 400 `ANH_TAI_LEN_KHONG_HOP_LE` (bài không đổi), khoá lạ 400. Nhờ vậy test của ô ảnh
// bắt được lỗi "web gửi sai"; một bản giả dễ dãi sẽ che lỗi đó.
const signal = () => new AbortController().signal;
const NEW_ARTICLE: ArticleInput = {
  tieuDe: 'Bài ảnh',
  noiDung: '',
  hashtag: [],
  trangThai: 'BanNhap',
};

async function rejection(promise: Promise<unknown>) {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  throw new Error('phải bị từ chối nhưng đã thành công');
}

function admin() {
  const api = createFakeArticleApi();
  api.signInAs('QuanTriVien', 'qt-1');
  return api;
}

describe('createFakeArticleApi: quyền tải ảnh (ABI-11)', () => {
  it('ABI-11 KHÁCH (mặc định) ⇒ 401 CHUA_DANG_NHAP, không ghi dòng ảnh nào', async () => {
    const api = createFakeArticleApi();
    expect(
      await rejection(api.uploadArticleImage(makePicture())),
    ).toMatchObject({ status: 401, maLoi: 'CHUA_DANG_NHAP' });
    expect(api.images()).toEqual([]);
  });

  it.each(['BenhNhan', 'BacSi', 'LeTan'] as const)(
    'ABI-11 vai %s ⇒ 403 KHONG_DU_QUYEN, kể cả khi tệp cũng sai (quyền chạy trước kiểm tệp)',
    async (vaiTro) => {
      const api = createFakeArticleApi();
      api.signInAs(vaiTro, 'u-1');
      for (const file of [makePicture(), makePicture({ type: 'text/plain' })]) {
        expect(await rejection(api.uploadArticleImage(file))).toMatchObject({
          status: 403,
          maLoi: 'KHONG_DU_QUYEN',
        });
      }
      expect(api.images()).toEqual([]);
    },
  );

  it('ABI-11 Quản trị viên CHI NHÁNH ⇒ 403 KHONG_DU_QUYEN (chỉ Toàn hệ thống được tải ảnh)', async () => {
    const api = createFakeArticleApi();
    api.signInAsBranchAdmin('cn-1');
    expect(
      await rejection(api.uploadArticleImage(makePicture())),
    ).toMatchObject({ status: 403, maLoi: 'KHONG_DU_QUYEN' });
    expect(api.images()).toEqual([]);
  });

  it('ABI-11 đăng xuất rồi gọi lại ⇒ lại là khách (401)', async () => {
    const api = admin();
    await api.uploadArticleImage(makePicture());
    api.signOut();
    expect(
      await rejection(api.uploadArticleImage(makePicture())),
    ).toMatchObject({ status: 401 });
  });
});

describe('createFakeArticleApi: kiểm tệp khi tải (ABI-11)', () => {
  it.each([
    ['không phải ảnh (văn bản)', makePicture({ type: 'text/plain' })],
    ['GIF', makePicture({ type: 'image/gif' })],
    ['không khai loại', makePicture({ type: '' })],
    ['0 byte', makePicture({ size: 0 })],
  ])(
    'ABI-11 %s ⇒ 400 ANH_KHONG_HOP_LE, không ghi dòng ảnh nào',
    async (_n, file) => {
      const api = admin();
      expect(await rejection(api.uploadArticleImage(file))).toMatchObject({
        status: 400,
        maLoi: 'ANH_KHONG_HOP_LE',
      });
      expect(api.images()).toEqual([]);
    },
  );

  it('ABI-11 biên 10 MiB: đúng 10 MiB qua; 10 MiB + 1 byte ⇒ 413 `DU_LIEU_QUA_LON` (KHÔNG phải ANH_QUA_DUNG_LUONG), kể cả khi tệp cũng sai loại (multer chặn trước)', async () => {
    const api = admin();
    await expect(
      api.uploadArticleImage(makePicture({ size: TEN_MIB })),
    ).resolves.toBeDefined();
    for (const type of ['image/png', 'application/pdf']) {
      expect(
        await rejection(
          api.uploadArticleImage(makePicture({ type, size: TEN_MIB + 1 })),
        ),
      ).toMatchObject({ status: 413, maLoi: 'DU_LIEU_QUA_LON' });
    }
    expect(api.images()).toHaveLength(1);
  });

  it('ABI-11 thành công: mã UUID mới mỗi lần, URL `https`, dòng ảnh `ChuaGan` của người gọi, chưa gắn bài nào', async () => {
    const api = admin();
    const first = await api.uploadArticleImage(
      makePicture({ type: 'image/webp' }),
    );
    const second = await api.uploadArticleImage(makePicture());
    expect(first.uploadId).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-/);
    expect(first.uploadId).not.toBe(second.uploadId);
    expect(first.url.startsWith('https://')).toBe(true);
    expect(Object.keys(first).sort()).toEqual(['uploadId', 'url']);
    expect(api.images()).toEqual([
      expect.objectContaining({
        uploadId: first.uploadId,
        ownerId: 'qt-1',
        state: 'ChuaGan',
        articleId: null,
      }),
      expect.objectContaining({ uploadId: second.uploadId, state: 'ChuaGan' }),
    ]);
  });

  it('ABI-11 lời gọi được ghi lại kèm tệp; `hold` giữ lơ lửng; đã huỷ thì RequestAbortedError và KHÔNG ghi ảnh', async () => {
    const api = admin();
    const file = makePicture();
    const gate = api.hold('uploadArticleImage');
    const pending = api.uploadArticleImage(file);
    expect(api.callsTo('uploadArticleImage')[0].args[0]).toBe(file);
    expect(api.images()).toEqual([]);
    gate.release();
    await pending;
    expect(api.images()).toHaveLength(1);

    const controller = new AbortController();
    const gate2 = api.hold('uploadArticleImage');
    const aborted = api.uploadArticleImage(makePicture(), controller.signal);
    controller.abort();
    gate2.release();
    expect((await rejection(aborted)) as Error).toHaveProperty(
      'name',
      'RequestAbortedError',
    );
    expect(api.images()).toHaveLength(1);
  });

  it('ABI-11 `failNext` làm lời gọi kế tiếp hỏng một lần (dựng lỗi 422, 503, mạng)', async () => {
    const api = admin();
    api.failNext('uploadArticleImage', new Error('hỏng'));
    await expect(api.uploadArticleImage(makePicture())).rejects.toThrow('hỏng');
    await expect(api.uploadArticleImage(makePicture())).resolves.toBeDefined();
    expect(api.images()).toHaveLength(1);
  });
});

describe('createFakeArticleApi: gắn ảnh khi tạo bài (ABI-11)', () => {
  it('ABI-11 gắn đúng: bài có `anhDaiDien` là URL, ảnh thành `DaGan` trỏ về bài', async () => {
    const api = admin();
    const up = await api.uploadArticleImage(makePicture());
    const saved = await api.create({
      ...NEW_ARTICLE,
      imageUploadId: up.uploadId,
    });
    expect(saved.anhDaiDien).toBe(up.url);
    expect(api.images()[0]).toMatchObject({
      state: 'DaGan',
      articleId: saved.baiVietId,
    });
  });

  it('ABI-11 không gửi khoá ⇒ bài không ảnh; khách vẫn tạo được bài khi KHÔNG đụng ảnh (test của F1 không phải đăng nhập)', async () => {
    const api = createFakeArticleApi();
    const saved = await api.create(NEW_ARTICLE);
    expect(saved.anhDaiDien).toBeNull();
  });

  it.each([
    ['khách', null, 401, 'CHUA_DANG_NHAP'],
    ['Bác sĩ', 'BacSi', 403, 'KHONG_DU_QUYEN'],
    ['Chi nhánh', 'chi-nhanh', 403, 'KHONG_DU_QUYEN'],
  ] as const)(
    'ABI-11 %s gắn ảnh ⇒ %i %s và KHÔNG có bài mới (kể cả `imageUploadId: null`)',
    async (_name, who, status, maLoi) => {
      const api = createFakeArticleApi();
      if (who === 'chi-nhanh') api.signInAsBranchAdmin('cn-1');
      else if (who !== null) api.signInAs(who, 'u-1');
      for (const imageUploadId of [
        null,
        '33333333-3333-4333-8333-333333333333',
      ]) {
        expect(
          await rejection(
            api.create({ ...NEW_ARTICLE, imageUploadId } as never),
          ),
        ).toMatchObject({ status, maLoi });
      }
      expect(api.articles()).toEqual([]);
    },
  );

  it.each([
    ['không tồn tại', async () => '99999999-9999-4999-8999-999999999999'],
    [
      'của quản trị viên khác',
      async (api: ReturnType<typeof admin>) => {
        const up = await api.uploadArticleImage(makePicture());
        api.signInAs('QuanTriVien', 'qt-2');
        return up.uploadId;
      },
    ],
    [
      'đã gắn bài khác',
      async (api: ReturnType<typeof admin>) => {
        const up = await api.uploadArticleImage(makePicture());
        await api.create({ ...NEW_ARTICLE, imageUploadId: up.uploadId });
        return up.uploadId;
      },
    ],
    [
      'đã hết hạn',
      async (api: ReturnType<typeof admin>) => {
        const up = await api.uploadArticleImage(makePicture());
        api.expireImage(up.uploadId);
        return up.uploadId;
      },
    ],
  ])(
    'ABI-11 ảnh %s ⇒ 400 ANH_TAI_LEN_KHONG_HOP_LE Ở GỐC (không `loi[]`) và KHÔNG có bài mới',
    async (_name, prepare) => {
      const api = admin();
      const id = await prepare(api);
      const before = api.articles().length;
      const error = await rejection(
        api.create({ ...NEW_ARTICLE, imageUploadId: id }),
      );
      expect(error).toMatchObject({
        status: 400,
        maLoi: 'ANH_TAI_LEN_KHONG_HOP_LE',
      });
      expect((error as { loi?: unknown }).loi).toBeUndefined();
      expect(api.articles()).toHaveLength(before);
    },
  );

  it.each(['abc', '', '123', '11111111-1111-4111-8111-11111111111'])(
    'ABI-11 mã %j không phải UUID ⇒ 400 DU_LIEU_KHONG_HOP_LE kèm loi[{ imageUploadId, ANH_TAI_LEN_KHONG_HOP_LE }]; không có bài mới',
    async (imageUploadId) => {
      const api = admin();
      expect(
        await rejection(api.create({ ...NEW_ARTICLE, imageUploadId })),
      ).toMatchObject({
        status: 400,
        maLoi: 'DU_LIEU_KHONG_HOP_LE',
        loi: [{ truong: 'imageUploadId', ma: 'ANH_TAI_LEN_KHONG_HOP_LE' }],
      });
      expect(api.articles()).toEqual([]);
    },
  );

  it.each(['anhDaiDien', 'anhTaiLenId'])(
    'ABI-11 thân có khoá lạ `%s` ⇒ 400 TRUONG_KHONG_DUOC_PHEP, không ghi gì (URL ảnh do máy chủ đặt)',
    async (key) => {
      const api = admin();
      await api.uploadArticleImage(makePicture());
      expect(
        await rejection(
          api.create({
            ...NEW_ARTICLE,
            [key]: 'https://x.example.test/a.jpg',
          } as never),
        ),
      ).toMatchObject({ status: 400, maLoi: 'TRUONG_KHONG_DUOC_PHEP' });
      expect(api.articles()).toEqual([]);
      expect(api.images()[0].state).toBe('ChuaGan');
    },
  );

  it('ABI-11 thứ tự lỗi của máy chủ: lỗi ô (thẻ) thắng lỗi ảnh; ảnh vẫn `ChuaGan` để thử lại', async () => {
    const api = admin();
    const up = await api.uploadArticleImage(makePicture());
    api.expireImage(up.uploadId);
    expect(
      await rejection(
        api.create({
          ...NEW_ARTICLE,
          hashtag: ['!!!'],
          imageUploadId: up.uploadId,
        }),
      ),
    ).toMatchObject({ maLoi: 'DU_LIEU_KHONG_HOP_LE' });
    expect(api.images()[0].state).toBe('ChuaGan');
  });
});

describe('createFakeArticleApi: gắn, thay, gỡ khi sửa bài (ABI-11)', () => {
  async function withImage() {
    const api = admin();
    const first = await api.uploadArticleImage(makePicture());
    const saved = await api.create({
      ...NEW_ARTICLE,
      imageUploadId: first.uploadId,
    });
    return { api, saved, first };
  }

  it('ABI-11 thay ảnh: ảnh mới `DaGan`, ảnh cũ `ChoXoa`, `anhDaiDien` là URL mới', async () => {
    const { api, saved, first } = await withImage();
    const second = await api.uploadArticleImage(makePicture());
    const updated = await api.update(saved.baiVietId, {
      imageUploadId: second.uploadId,
    });
    expect(updated.anhDaiDien).toBe(second.url);
    const states = Object.fromEntries(
      api.images().map((image) => [image.uploadId, image.state]),
    );
    expect(states).toEqual({
      [first.uploadId]: 'ChoXoa',
      [second.uploadId]: 'DaGan',
    });
  });

  it('ABI-11 gỡ ảnh (`null`): `anhDaiDien` null, ảnh cũ `ChoXoa`; gỡ khi chưa có ảnh vẫn 200', async () => {
    const { api, saved, first } = await withImage();
    const removed = await api.update(saved.baiVietId, { imageUploadId: null });
    expect(removed.anhDaiDien).toBeNull();
    expect(api.images().find((i) => i.uploadId === first.uploadId)?.state).toBe(
      'ChoXoa',
    );
    await expect(
      api.update(saved.baiVietId, { imageUploadId: null }),
    ).resolves.toMatchObject({ anhDaiDien: null });
  });

  it('ABI-11 vắng khoá ⇒ GIỮ ảnh; gửi lại đúng ảnh đang gắn ⇒ không đổi gì (vẫn `DaGan`, không `ChoXoa`)', async () => {
    const { api, saved, first } = await withImage();
    const kept = await api.update(saved.baiVietId, { tieuDe: 'Tên khác' });
    expect(kept.anhDaiDien).toBe(first.url);
    const again = await api.update(saved.baiVietId, {
      imageUploadId: first.uploadId,
    });
    expect(again.anhDaiDien).toBe(first.url);
    expect(api.images()[0].state).toBe('DaGan');
  });

  it('ABI-11 gắn ảnh khi sửa: ảnh của người khác ⇒ 400 và bài, ảnh cũ KHÔNG đổi', async () => {
    const { api, saved, first } = await withImage();
    const other = await api.uploadArticleImage(makePicture());
    api.signInAs('QuanTriVien', 'qt-2');
    expect(
      await rejection(
        api.update(saved.baiVietId, { imageUploadId: other.uploadId }),
      ),
    ).toMatchObject({ status: 400, maLoi: 'ANH_TAI_LEN_KHONG_HOP_LE' });
    api.signInAs('QuanTriVien', 'qt-1');
    expect((await api.get(saved.baiVietId, signal())).anhDaiDien).toBe(
      first.url,
    );
  });

  it('ABI-11 nguyên tử: ảnh hợp lệ nhưng lưu hỏng (tiêu đề sai, hay xuất bản không nội dung) ⇒ ảnh mới vẫn `ChuaGan`, ảnh cũ vẫn `DaGan`', async () => {
    const { api, saved, first } = await withImage();
    const next = await api.uploadArticleImage(makePicture());
    for (const patch of [{ tieuDe: '' }, { trangThai: 'DaXuatBan' as const }]) {
      await rejection(
        api.update(saved.baiVietId, { ...patch, imageUploadId: next.uploadId }),
      );
    }
    const states = Object.fromEntries(
      api.images().map((image) => [image.uploadId, image.state]),
    );
    expect(states).toEqual({
      [first.uploadId]: 'DaGan',
      [next.uploadId]: 'ChuaGan',
    });
    expect((await api.get(saved.baiVietId, signal())).anhDaiDien).toBe(
      first.url,
    );
  });

  it('ABI-11 `anhDaiDien` hay `anhTaiLenId` trong thân sửa ⇒ 400 TRUONG_KHONG_DUOC_PHEP; quyền: khách 401, Chi nhánh 403 khi có khoá ảnh', async () => {
    const { api, saved } = await withImage();
    expect(
      await rejection(
        api.update(saved.baiVietId, {
          anhDaiDien: 'https://x.example.test/a',
        } as never),
      ),
    ).toMatchObject({ status: 400, maLoi: 'TRUONG_KHONG_DUOC_PHEP' });
    api.signOut();
    expect(
      await rejection(api.update(saved.baiVietId, { imageUploadId: null })),
    ).toMatchObject({ status: 401 });
    api.signInAsBranchAdmin('cn-1');
    expect(
      await rejection(api.update(saved.baiVietId, { imageUploadId: null })),
    ).toMatchObject({ status: 403 });
  });
});

describe('createFakeArticleApi: đầu ra công khai của ảnh (ABI-11)', () => {
  it('ABI-11 bài đã xuất bản có ảnh ⇒ danh sách và chi tiết công khai đọc `anhDaiDien`; không lộ mã ảnh; bài chưa có ảnh ⇒ null', async () => {
    const api = admin();
    const up = await api.uploadArticleImage(makePicture());
    const saved = await api.create({
      ...NEW_ARTICLE,
      noiDung: 'Nội dung',
      trangThai: 'DaXuatBan',
      imageUploadId: up.uploadId,
    });
    const page = await api.listPublic({ page: 1 }, signal());
    expect(page.items[0].anhDaiDien).toBe(up.url);
    // danh sách trắng khoá của B2: không có `anhTaiLenId`, `uploadId`, `publicId` (URL thì có thể chứa mã vì `public_id` nằm trong đường dẫn Cloudinary)
    expect(Object.keys(page.items[0]).sort()).toEqual([
      'anhDaiDien',
      'baiVietId',
      'hashtag',
      'moTaNgan',
      'thoiDiemXuatBan',
      'tieuDe',
    ]);
    const detail = await api.getPublic(saved.baiVietId, signal());
    expect(detail.anhDaiDien).toBe(up.url);
    expect(Object.keys(detail)).not.toEqual(
      expect.arrayContaining(['uploadId', 'anhTaiLenId', 'publicId']),
    );
    expect(Object.keys(detail)).toHaveLength(9);

    const plain = createFakeArticleApi([makePublished({ baiVietId: '5' })]);
    expect((await plain.getPublic('5', signal())).anhDaiDien).toBeNull();
  });

  it('ABI-11 bài có sẵn ảnh cũ (URL từ cột cũ, không có dòng ảnh): sửa không đụng ảnh thì giữ; gỡ bằng `null` được', async () => {
    const api = createFakeArticleApi([
      makeDetail({
        baiVietId: '7',
        anhDaiDien: 'https://cu.example.test/a.jpg',
      }),
    ]);
    api.signInAs('QuanTriVien', 'qt-1');
    expect((await api.update('7', { tieuDe: 'Mới' })).anhDaiDien).toBe(
      'https://cu.example.test/a.jpg',
    );
    expect(
      (await api.update('7', { imageUploadId: null })).anhDaiDien,
    ).toBeNull();
  });
});

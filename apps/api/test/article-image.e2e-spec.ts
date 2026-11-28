import 'reflect-metadata';
import { ServiceUnavailableException } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import sharp from 'sharp';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { AdminFixtures } from '../src/admin/testing/admin-fixtures.js';
import { ArticleFixtures } from '../src/article/testing/article-fixtures.js';
import { insertTaiKhoan } from '../src/auth/entities/testing/auth-fixtures.js';
import type { LoaiTaiKhoan } from '../src/auth/entities/enums.js';
import { SessionService } from '../src/auth/session/session.service.js';
import { expectErrorResponse } from '../src/common/testing/error-assertions.js';
import { ImageProvider } from '../src/common/upload/image-provider.js';
import { SPECIALTY_IMAGE_POLICY as P } from '../src/common/upload/upload-policy.js';
import { resetTables } from '../src/database/testing/test-database.js';

// article B4 — HTTP qua AppModule + auth + rbac + MySQL thật (PLAN article 7.11): ABI-02 (route tải ảnh `POST admin/uploads/article-image`) và ABI-07 (`anhDaiDien` ở quản trị và công khai; khoá ảnh ở thân).
// `ImageProvider` được THAY bằng bản giả (không Cloudinary, không mạng); bộ xử lý ảnh (sharp) và MySQL là thật. Chỉ chạy ở TZ=Asia/Ho_Chi_Minh (AppModule từ chối TZ khác, bài học B1).
// Đồng hồ giả chỉ giả `Date`: phiên đăng nhập tạo SAU khi đặt giờ giả.
const NOW = new Date('2026-11-05T09:30:45.678Z');
const EXPIRES = '2026-11-06T09:30:45.000Z';
const UPLOAD_PATH = '/admin/uploads/article-image';
const SPECIALTY_UPLOAD_PATH = '/admin/uploads/specialty-image';

describe('article B4 — ảnh đại diện bài viết (HTTP)', () => {
  let app: NestExpressApplication;
  let db: DataSource;
  let fx: AdminFixtures;
  let af: ArticleFixtures;
  let sessions: SessionService;
  let png: Buffer;
  let systemId: string;
  const tokens = {} as Record<
    'system' | 'otherSystem' | 'branch' | 'patient' | 'doctor' | 'reception',
    string
  >;
  // Bản giả: ghi lại public_id, trả URL cố định theo public_id (kiểm thư mục Cloudinary)
  const provider = {
    configured: true,
    prefix: 'test/specialties',
    articlePrefix: 'test/articles',
    upload: vi.fn(),
    delete: vi.fn(),
  };

  beforeAll(async () => {
    png = await sharp({
      create: {
        width: 64,
        height: 32,
        channels: 4,
        background: { r: 20, g: 140, b: 220, alpha: 0.5 },
      },
    })
      .png()
      .toBuffer();
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(ImageProvider)
      .useValue(provider)
      .compile();
    app = module.createNestApplication<NestExpressApplication>();
    configureApp(app);
    await app.init();
    db = app.get(DataSource);
    fx = new AdminFixtures(db);
    af = new ArticleFixtures(db);
    sessions = app.get(SessionService);
  });
  beforeEach(async () => {
    await resetTables(db);
    provider.upload.mockReset();
    provider.delete.mockReset();
    provider.upload.mockImplementation((_data: Buffer, publicId: string) =>
      Promise.resolve(`https://example.test/${publicId}.webp`),
    );
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
    const branch = await fx.branch();
    systemId = (await fx.admin()).account.taiKhoanId;
    tokens.system = (await sessions.create(systemId)).accessToken;
    tokens.otherSystem = (
      await sessions.create((await fx.admin()).account.taiKhoanId)
    ).accessToken;
    tokens.branch = (
      await sessions.create((await fx.admin(branch)).account.taiKhoanId)
    ).accessToken;
    for (const [key, role] of [
      ['patient', 'BenhNhan'],
      ['doctor', 'BacSi'],
      ['reception', 'LeTan'],
    ] as const satisfies readonly [keyof typeof tokens, LoaiTaiKhoan][]) {
      const account = await insertTaiKhoan(db, {
        loaiTaiKhoan: role,
        daXacMinhEmail: true,
      });
      tokens[key] = (await sessions.create(account.taiKhoanId)).accessToken;
    }
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });
  afterAll(async () => app?.close());

  type Method = 'get' | 'post' | 'patch';
  const send = (
    method: Method,
    path: string,
    token: string | null = tokens.system,
    body?: object,
  ) => {
    const req = request(app.getHttpServer())[method](path);
    if (token) req.auth(token, { type: 'bearer' });
    return body === undefined ? req : req.send(body);
  };
  const upload = (
    token: string | null,
    file: Buffer | null = png,
    name = 'anh.png',
    path = UPLOAD_PATH,
  ) => {
    const req = request(app.getHttpServer()).post(path);
    if (token) req.auth(token, { type: 'bearer' });
    return file ? req.attach('file', file, name) : req;
  };
  /** Tải một ảnh bài viết hợp lệ bằng `token` (Toàn hệ thống), trả mã và URL. */
  const uploaded = async (
    token = tokens.system,
  ): Promise<{ uploadId: string; url: string }> => {
    const body = (await upload(token).expect(201)).body as {
      uploadId: string;
      url: string;
    };
    return body;
  };
  const draft = (over: object = {}) => ({
    tieuDe: 'Sốt xuất huyết',
    moTaNgan: 'Cách phòng bệnh',
    noiDung: 'Nội dung bài viết',
    hashtag: ['ho'],
    trangThai: 'DaXuatBan',
    ...over,
  });
  const imageRows = async (): Promise<
    {
      id: string;
      mucDich: string;
      trangThai: string;
      publicId: string;
      owner: string;
    }[]
  > =>
    db.query(
      'SELECT anh_tai_len_id AS id, muc_dich AS mucDich, trang_thai AS trangThai, public_id AS publicId, CAST(nguoi_tai_len_id AS CHAR) AS owner FROM anh_tai_len ORDER BY tao_luc, anh_tai_len_id',
    );

  describe('route tải ảnh (ABI-02)', () => {
    it('ABI-02: khách 401; Bệnh nhân, Bác sĩ, Lễ tân và Quản trị viên Chi nhánh 403 (trước khi xử lý ảnh); bản giả không bị gọi, không ghi dòng ảnh nào', async () => {
      expectErrorResponse(await upload(null), 401, 'CHUA_DANG_NHAP');
      for (const role of ['patient', 'doctor', 'reception', 'branch'] as const)
        expectErrorResponse(await upload(tokens[role]), 403, 'KHONG_DU_QUYEN');
      expect(provider.upload).not.toHaveBeenCalled();
      expect(await imageRows()).toEqual([]);
    });

    it('ABI-02: Toàn hệ thống 201 { uploadId, url, expiresAt }; dòng sổ cái muc_dich BaiViet, ChuaGan, đã xác nhận, hạn gắn 24 giờ; ảnh nằm ở thư mục RIÊNG …/articles', async () => {
      const res = await upload(tokens.system).expect(201);
      expect(Object.keys(res.body as object).sort()).toEqual([
        'expiresAt',
        'uploadId',
        'url',
      ]);
      const body = res.body as {
        uploadId: string;
        url: string;
        expiresAt: string;
      };
      expect(body.expiresAt).toBe(EXPIRES);
      expect(provider.upload).toHaveBeenCalledOnce();
      const publicId = provider.upload.mock.calls[0]![1] as string;
      expect(publicId).toBe(`test/articles/${body.uploadId}`);
      expect(publicId.startsWith('test/specialties/')).toBe(false);
      expect(body.url).toBe(`https://example.test/${publicId}.webp`);
      expect(await imageRows()).toEqual([
        {
          id: body.uploadId,
          mucDich: 'BaiViet',
          trangThai: 'ChuaGan',
          publicId,
          owner: systemId,
        },
      ]);
      // Driver trả kết quả `IS NOT NULL` dạng chuỗi ('1' hay '0'): so bằng Number (đo ở article B4, 28/11/2026)
      const rows: { confirmed: string | number; url: string }[] =
        await db.query(
          'SELECT upload_xac_nhan_luc IS NOT NULL AS confirmed, secure_url AS url FROM anh_tai_len WHERE anh_tai_len_id = ?',
          [body.uploadId],
        );
      expect(
        rows.map((row) => ({ confirmed: Number(row.confirmed), url: row.url })),
      ).toEqual([{ confirmed: 1, url: body.url }]);
    });

    it('ABI-02: hồi quy chuyên khoa: route specialty-image vẫn đi thư mục chuyên khoa và mục đích ChuyenKhoa', async () => {
      const res = await upload(
        tokens.system,
        png,
        'anh.png',
        SPECIALTY_UPLOAD_PATH,
      );
      expect(res.status).toBe(201);
      const publicId = provider.upload.mock.calls[0]![1] as string;
      expect(publicId.startsWith('test/specialties/')).toBe(true);
      expect((await imageRows())[0]).toMatchObject({
        mucDich: 'ChuyenKhoa',
        publicId,
      });
    });

    it('ABI-02: không phải ảnh (văn bản đặt tên .png), thiếu tệp, tệp 0 byte ⇒ 400 ANH_KHONG_HOP_LE; không gọi bản giả, không ghi dòng ảnh nào', async () => {
      expectErrorResponse(
        await upload(
          tokens.system,
          Buffer.from('đây là văn bản, không phải ảnh'),
        ),
        400,
        'ANH_KHONG_HOP_LE',
      );
      expectErrorResponse(
        await upload(tokens.system, null),
        400,
        'ANH_KHONG_HOP_LE',
      );
      expectErrorResponse(
        await upload(tokens.system, Buffer.alloc(0)),
        400,
        'ANH_KHONG_HOP_LE',
      );
      expect(provider.upload).not.toHaveBeenCalled();
      expect(await imageRows()).toEqual([]);
    });

    it('ABI-02: biên 10 MB: đúng 10 MiB (không phải ảnh) qua được multer và bị bộ xử lý ảnh từ chối 400; 10 MiB + 1 byte ⇒ 413 do multer chặn, maLoi thật là DU_LIEU_QUA_LON (KHÔNG phải ANH_QUA_DUNG_LUONG, mã này chỉ phát khi gọi bộ xử lý ảnh trực tiếp)', async () => {
      expectErrorResponse(
        await upload(tokens.system, Buffer.alloc(P.inputBytes)),
        400,
        'ANH_KHONG_HOP_LE',
      );
      expectErrorResponse(
        await upload(tokens.system, Buffer.alloc(P.inputBytes + 1)),
        413,
        'DU_LIEU_QUA_LON',
      );
      expect(provider.upload).not.toHaveBeenCalled();
      expect(await imageRows()).toEqual([]);
    });

    it('ABI-02: nhà cung cấp lỗi (503) ⇒ 503 LOI_HE_THONG, dòng sổ cái còn đó (ChuaGan, chưa xác nhận) để kiểm tra thủ công, không gắn được vào bài', async () => {
      provider.upload.mockRejectedValueOnce(new ServiceUnavailableException());
      expectErrorResponse(await upload(tokens.system), 503, 'LOI_HE_THONG');
      const rows = await imageRows();
      expect(rows).toHaveLength(1);
      const confirmed: { confirmed: string | number }[] = await db.query(
        'SELECT upload_xac_nhan_luc IS NOT NULL AS confirmed FROM anh_tai_len',
      );
      expect(confirmed.map((row) => Number(row.confirmed))).toEqual([0]);
      expectErrorResponse(
        await send('post', '/admin/articles', tokens.system, {
          ...draft(),
          imageUploadId: rows[0]!.id,
        }),
        400,
        'ANH_TAI_LEN_KHONG_HOP_LE',
      );
    });
  });

  describe('anhDaiDien và khoá ảnh ở thân (ABI-07)', () => {
    it('ABI-07: luồng đủ: tải ảnh, tạo bài kèm imageUploadId ⇒ anhDaiDien là URL ở quản trị (tạo, chi tiết, danh sách) và công khai (chi tiết, danh sách); công khai không lộ mã ảnh hay public_id', async () => {
      const image = await uploaded();
      const created = await send('post', '/admin/articles', tokens.system, {
        ...draft(),
        imageUploadId: image.uploadId,
      }).expect(201);
      const id = (created.body as { baiVietId: string }).baiVietId;
      expect((created.body as { anhDaiDien: string }).anhDaiDien).toBe(
        image.url,
      );

      const detail = await send('get', `/admin/articles/${id}`).expect(200);
      expect((detail.body as { anhDaiDien: string }).anhDaiDien).toBe(
        image.url,
      );
      const list = await send('get', '/admin/articles').expect(200);
      expect(
        (list.body as { items: { anhDaiDien: string }[] }).items[0]?.anhDaiDien,
      ).toBe(image.url);

      const publicList = await send('get', '/public/articles', null).expect(
        200,
      );
      const item = (publicList.body as { items: Record<string, unknown>[] })
        .items[0]!;
      expect(item.anhDaiDien).toBe(image.url);
      expect(Object.keys(item).sort()).toEqual([
        'anhDaiDien',
        'baiVietId',
        'hashtag',
        'moTaNgan',
        'thoiDiemXuatBan',
        'tieuDe',
      ]);
      const publicDetail = await send(
        'get',
        `/public/articles/${id}`,
        null,
      ).expect(200);
      expect((publicDetail.body as { anhDaiDien: string }).anhDaiDien).toBe(
        image.url,
      );
      expect(Object.keys(publicDetail.body as object).sort()).toEqual([
        'anhDaiDien',
        'baiVietId',
        'hashtag',
        'luotKhongThich',
        'luotThich',
        'moTaNgan',
        'noiDung',
        'thoiDiemXuatBan',
        'tieuDe',
      ]);
      // Chỉ cấm TÊN khoá nội bộ: URL ảnh hợp lệ có chứa mã tải lên (bản giả dựng URL từ public_id) nên không cấm giá trị
      expect(
        JSON.stringify(publicList.body) + JSON.stringify(publicDetail.body),
      ).not.toMatch(/public_id|publicId|anhTaiLenId|imageUploadId|uploadId/);
    });

    it('ABI-07: bài chưa có ảnh ⇒ anhDaiDien null ở quản trị và công khai', async () => {
      const id = (
        (await send('post', '/admin/articles', tokens.system, draft())
          .expect(201)
          .then((res) => res.body)) as { baiVietId: string }
      ).baiVietId;
      expect(
        (
          (await send('get', `/admin/articles/${id}`)).body as {
            anhDaiDien: unknown;
          }
        ).anhDaiDien,
      ).toBeNull();
      expect(
        (
          (await send('get', `/public/articles/${id}`, null)).body as {
            anhDaiDien: unknown;
          }
        ).anhDaiDien,
      ).toBeNull();
    });

    it('ABI-07: dữ liệu cũ: URL ở cột anh_dai_dien vẫn hiện khi chưa có ảnh mới; thay bằng PATCH thì ảnh mới thắng và cột cũ về NULL; PATCH null gỡ ảnh, ảnh cũ ChoXoa và URL cũ KHÔNG hiện lại', async () => {
      const id = await af.published({ tacGiaId: systemId, tieuDe: 'Bài cũ' });
      await af.setLegacyImage(id, 'https://cu.example.test/anh.png');
      const publicUrl = async () =>
        (
          (await send('get', `/public/articles/${id}`, null)).body as {
            anhDaiDien: string | null;
          }
        ).anhDaiDien;
      expect(await publicUrl()).toBe('https://cu.example.test/anh.png');

      const image = await uploaded();
      const patched = await send(
        'patch',
        `/admin/articles/${id}`,
        tokens.system,
        {
          imageUploadId: image.uploadId,
        },
      ).expect(200);
      expect((patched.body as { anhDaiDien: string }).anhDaiDien).toBe(
        image.url,
      );
      expect(await publicUrl()).toBe(image.url);
      expect((await af.articleImage(id)).anhDaiDien).toBeNull();

      const removed = await send(
        'patch',
        `/admin/articles/${id}`,
        tokens.system,
        {
          imageUploadId: null,
        },
      ).expect(200);
      expect((removed.body as { anhDaiDien: unknown }).anhDaiDien).toBeNull();
      expect(await publicUrl()).toBeNull();
      expect((await af.imageRow(image.uploadId))?.trangThai).toBe('ChoXoa');
    });

    it('ABI-07: thay ảnh bằng PATCH: ảnh cũ ChoXoa, ảnh mới DaGan, công khai thấy URL mới ngay', async () => {
      const first = await uploaded();
      const id = (
        (
          await send('post', '/admin/articles', tokens.system, {
            ...draft(),
            imageUploadId: first.uploadId,
          }).expect(201)
        ).body as { baiVietId: string }
      ).baiVietId;
      const second = await uploaded();
      await send('patch', `/admin/articles/${id}`, tokens.system, {
        imageUploadId: second.uploadId,
      }).expect(200);
      expect((await af.imageRow(first.uploadId))?.trangThai).toBe('ChoXoa');
      expect((await af.imageRow(second.uploadId))?.trangThai).toBe('DaGan');
      expect(
        (
          (await send('get', `/public/articles/${id}`, null)).body as {
            anhDaiDien: string;
          }
        ).anhDaiDien,
      ).toBe(second.url);
    });

    it('ABI-07: thân có anhDaiDien (URL do máy chủ đặt) hay anhTaiLenId (tên cột) ⇒ 400 TRUONG_KHONG_DUOC_PHEP ở POST và PATCH, KHÔNG ghi gì (không bài mới, ảnh vẫn ChuaGan)', async () => {
      const image = await uploaded();
      const id = (
        (
          await send(
            'post',
            '/admin/articles',
            tokens.system,
            draft({ tieuDe: 'Có sẵn' }),
          ).expect(201)
        ).body as { baiVietId: string }
      ).baiVietId;
      const before = await af.articleState(id, [image.uploadId]);
      for (const key of ['anhDaiDien', 'anhTaiLenId']) {
        const created = await send('post', '/admin/articles', tokens.system, {
          ...draft(),
          imageUploadId: image.uploadId,
          [key]: 'https://anh.example.test/x.png',
        });
        expect(
          expectErrorResponse(created, 400, 'DU_LIEU_KHONG_HOP_LE').loi,
          key,
        ).toEqual([{ truong: key, ma: 'TRUONG_KHONG_DUOC_PHEP' }]);
        const patched = await send(
          'patch',
          `/admin/articles/${id}`,
          tokens.system,
          {
            imageUploadId: image.uploadId,
            [key]: 'x',
          },
        );
        expect(
          expectErrorResponse(patched, 400, 'DU_LIEU_KHONG_HOP_LE').loi,
          key,
        ).toEqual([{ truong: key, ma: 'TRUONG_KHONG_DUOC_PHEP' }]);
      }
      expect(await af.articleState(id, [image.uploadId])).toEqual(before);
    });

    it('ABI-07: imageUploadId sai dạng (rác, số, rỗng) ⇒ 400 DU_LIEU_KHONG_HOP_LE, loi ANH_TAI_LEN_KHONG_HOP_LE ở trường imageUploadId; không ghi gì', async () => {
      const counts = await af.rowCounts();
      for (const bad of ['abc', '', 12, true]) {
        const res = await send('post', '/admin/articles', tokens.system, {
          ...draft(),
          imageUploadId: bad,
        });
        expect(
          expectErrorResponse(res, 400, 'DU_LIEU_KHONG_HOP_LE').loi,
          String(bad),
        ).toEqual([
          { truong: 'imageUploadId', ma: 'ANH_TAI_LEN_KHONG_HOP_LE' },
        ]);
      }
      expect(await af.rowCounts()).toEqual(counts);
    });

    it('ABI-07: ảnh KHÔNG hợp lệ ⇒ 400 ANH_TAI_LEN_KHONG_HOP_LE (maLoi ở gốc), bài không được tạo: ảnh của quản trị viên khác, ảnh chuyên khoa, UUID không tồn tại, ảnh đã gắn bài khác', async () => {
      const other = await uploaded(tokens.otherSystem);
      const specialtyImage = (
        (
          await upload(
            tokens.system,
            png,
            'anh.png',
            SPECIALTY_UPLOAD_PATH,
          ).expect(201)
        ).body as { uploadId: string }
      ).uploadId;
      const taken = await uploaded();
      await send('post', '/admin/articles', tokens.system, {
        ...draft({ tieuDe: 'Giữ ảnh' }),
        imageUploadId: taken.uploadId,
      }).expect(201);
      const counts = await af.rowCounts();
      for (const imageUploadId of [
        other.uploadId,
        specialtyImage,
        '7f3c2a10-5b1e-4d7a-9c11-2b6f0a9d8e44',
        taken.uploadId,
      ])
        expectErrorResponse(
          await send('post', '/admin/articles', tokens.system, {
            ...draft({ hashtag: ['the-moi'] }),
            imageUploadId,
          }),
          400,
          'ANH_TAI_LEN_KHONG_HOP_LE',
        );
      expect(await af.rowCounts()).toEqual(counts);
      expect((await af.imageRow(other.uploadId))?.trangThai).toBe('ChuaGan');
      expect((await af.imageRow(specialtyImage))?.trangThai).toBe('ChuaGan');
    });

    it('ABI-07: Quản trị viên Chi nhánh gắn ảnh ⇒ 403 (POST và PATCH), ảnh vẫn ChuaGan; không đăng nhập ⇒ 401', async () => {
      const image = await uploaded();
      const id = (
        (
          await send('post', '/admin/articles', tokens.system, draft()).expect(
            201,
          )
        ).body as { baiVietId: string }
      ).baiVietId;
      expectErrorResponse(
        await send('post', '/admin/articles', tokens.branch, {
          ...draft(),
          imageUploadId: image.uploadId,
        }),
        403,
        'KHONG_DU_QUYEN',
      );
      expectErrorResponse(
        await send('patch', `/admin/articles/${id}`, tokens.branch, {
          imageUploadId: image.uploadId,
        }),
        403,
        'KHONG_DU_QUYEN',
      );
      expectErrorResponse(
        await send('patch', `/admin/articles/${id}`, null, {
          imageUploadId: image.uploadId,
        }),
        401,
        'CHUA_DANG_NHAP',
      );
      expect((await af.imageRow(image.uploadId))?.trangThai).toBe('ChuaGan');
    });
  });
});

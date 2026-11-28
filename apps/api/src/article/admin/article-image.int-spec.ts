import type { DataSource } from 'typeorm';
import { AdminFixtures } from '../../admin/testing/admin-fixtures.js';
import { T0 } from '../../auth/testing/otp-int-helpers.js';
import { useIntegrationHooks } from '../../auth/testing/int-hooks.js';
import type { UploadPurpose } from '../../common/upload/anh-tai-len.entity.js';
import { UploadRepository } from '../../common/upload/upload.repository.js';
import type { AdminScope } from '../../rbac/admin-scope.js';
import { BranchAccessPolicy } from '../../rbac/branch-access.policy.js';
import { PublicArticleListQueryDto } from '../public/public-article.dto.js';
import { PublicArticleRepository } from '../public/public-article.repository.js';
import { PublicArticleService } from '../public/public-article.service.js';
import {
  ArticleFixtures,
  mysqlErrno,
  rejection,
} from '../testing/article-fixtures.js';
import {
  ArticleListQueryDto,
  CreateArticleDto,
  UpdateArticleDto,
} from './article-admin.dto.js';
import { ArticleAdminRepository } from './article-admin.repository.js';
import { ArticleAdminService } from './article-admin.service.js';
import { HashtagRepository } from './hashtag.repository.js';

// article B4 — tích hợp trên MySQL 8.4 THẬT cho ảnh đại diện của bài viết (PLAN article 7.11): ABI-01 (ràng buộc thật sau migration ALTER), ABI-03 (gắn ảnh trong giao dịch lưu bài),
// ABI-04 (thay, gỡ, giữ), ABI-05 (mục đích ảnh), ABI-06 (dọn ảnh: HAI hàng rào tham chiếu của `UploadRepository`), ABI-07 (đọc `anhDaiDien`, phần service). Chạy ở CẢ TZ=UTC và TZ=Asia/Ho_Chi_Minh.
// Đồng hồ giả của `useIntegrationHooks` đặt ở T0 = 08:00 ngày 02/11/2026 giờ Việt Nam; ảnh dựng bằng SQL thuần (không Cloudinary, không mạng).
// HAI CA ÂM CỦA ABI-06 DỰNG TRẠNG THÁI BẰNG SQL: luồng thường không bao giờ cho ra "ảnh ChoXoa (hay ChuaGan hết hạn) mà bài viết còn trỏ tới" (gắn thì DaGan, thay hay gỡ thì bỏ tham chiếu),
// nhưng hàng rào phải đúng cả khi dữ liệu lệch vì lỗi hay thao tác tay: vì hàng rào là thứ DUY NHẤT giữ ảnh thật trên Cloudinary (khóa ngoại RESTRICT chỉ chặn bước xóa dòng DB, xảy ra SAU khi ảnh đã bị xóa).
let db: DataSource;
let fx: AdminFixtures;
let af: ArticleFixtures;
let service: ArticleAdminService;
let articles: ArticleAdminRepository;
let images: UploadRepository;
let publicArticles: PublicArticleService;
let adminId: string;
let otherId: string;
useIntegrationHooks((d) => {
  db = d;
  fx = new AdminFixtures(d);
  af = new ArticleFixtures(d);
  articles = new ArticleAdminRepository(d);
  images = new UploadRepository(d);
  service = new ArticleAdminService(
    articles,
    new HashtagRepository(d),
    new BranchAccessPolicy(),
    images,
  );
  publicArticles = new PublicArticleService(new PublicArticleRepository(d));
});
beforeEach(async () => {
  adminId = (await fx.admin()).account.taiKhoanId;
  otherId = (await fx.admin()).account.taiKhoanId;
});

const SYSTEM: AdminScope = { kind: 'ToanHeThong' };
const INVALID_IMAGE = 'ANH_TAI_LEN_KHONG_HOP_LE';
const DAY_MS = 86_400_000;
/** Mốc dọn ảnh: đủ xa để ảnh `ChuaGan` mặc định (hạn T0 + 24 giờ) đã hết hạn. */
const CLEANUP_AT = new Date(T0.getTime() + 2 * DAY_MS);

const create = (over: Partial<CreateArticleDto> = {}): CreateArticleDto =>
  Object.assign(new CreateArticleDto(), {
    tieuDe: 'Sốt xuất huyết',
    noiDung: 'Nội dung',
    hashtag: [] as string[],
    trangThai: 'BanNhap' as const,
    ...over,
  });
const patch = (over: Partial<UpdateArticleDto>): UpdateArticleDto =>
  Object.assign(new UpdateArticleDto(), over);
const make = (over: Partial<CreateArticleDto> = {}) =>
  service.create(SYSTEM, adminId, create(over));
const edit = (id: string, over: Partial<UpdateArticleDto>) =>
  service.update(SYSTEM, adminId, id, patch(over));
/** Lỗi gắn ảnh: 400 `ANH_TAI_LEN_KHONG_HOP_LE` (ném ở `UploadRepository`, hoàn tác cả giao dịch lưu bài). */
async function expectInvalidImage(work: Promise<unknown>): Promise<void> {
  const error = await rejection(work);
  expect(error.maLoi).toBe(INVALID_IMAGE);
  expect(error.getStatus()).toBe(400);
}

/** Sáu cách một ảnh KHÔNG hợp lệ để gắn vào bài của `adminId` (ba cách đầu là ba trường hợp của PLAN ABI-03) cùng biên hạn. */
const INVALID_IMAGES: readonly [string, () => Promise<string>][] = [
  ['của người khác', () => af.image({ uploaderId: otherId })],
  [
    'hết hạn',
    () =>
      af.image({
        uploaderId: adminId,
        hetHanGanLuc: new Date(T0.getTime() - 1000),
      }),
  ],
  [
    'hết hạn đúng bằng thời điểm lưu (biên: hạn <= bây giờ là hết hạn)',
    () => af.image({ uploaderId: adminId, hetHanGanLuc: T0 }),
  ],
  [
    'đã gắn bài khác',
    async () => {
      const taken = await af.image({ uploaderId: adminId });
      await make({ tieuDe: 'Bài giữ ảnh', imageUploadId: taken });
      return taken;
    },
  ],
  [
    'chưa xác nhận upload',
    () => af.image({ uploaderId: adminId, confirmed: false }),
  ],
  [
    'đang chờ xóa (ChoXoa)',
    () => af.image({ uploaderId: adminId, trangThai: 'ChoXoa' }),
  ],
  [
    'không tồn tại',
    () => Promise.resolve('7f3c2a10-5b1e-4d7a-9c11-2b6f0a9d8e44'),
  ],
];

describe('gắn ảnh khi lưu bài (ABI-03)', () => {
  it('ABI-03: tạo bài kèm ảnh hợp lệ: ChuaGan sang DaGan, bài trỏ ảnh, anhDaiDien là secure_url, cột URL cũ NULL', async () => {
    const imageId = await af.image({ uploaderId: adminId });
    const view = await make({ imageUploadId: imageId });
    expect(view.anhDaiDien).toBe(ArticleFixtures.imageUrl(imageId));
    expect(await af.imageRow(imageId)).toMatchObject({
      trangThai: 'DaGan',
      mucDich: 'BaiViet',
    });
    expect(await af.articleImage(view.baiVietId)).toMatchObject({
      anhTaiLenId: imageId,
      anhDaiDien: null,
    });
  });

  it('ABI-03: sửa bài chưa có ảnh bằng PATCH chỉ có imageUploadId (không bị coi là thân rỗng): gắn được, tiêu đề và thẻ giữ nguyên', async () => {
    const view = await make({ tieuDe: 'Giữ nguyên', hashtag: ['ho'] });
    const imageId = await af.image({ uploaderId: adminId });
    const updated = await edit(view.baiVietId, { imageUploadId: imageId });
    expect(updated.anhDaiDien).toBe(ArticleFixtures.imageUrl(imageId));
    expect(updated.tieuDe).toBe('Giữ nguyên');
    expect(updated.hashtag).toEqual(['ho']);
    expect((await af.imageRow(imageId))?.trangThai).toBe('DaGan');
  });

  it('ABI-03: biên hạn: ảnh còn hạn thêm đúng 1 giây thì gắn được', async () => {
    const imageId = await af.image({
      uploaderId: adminId,
      hetHanGanLuc: new Date(T0.getTime() + 1000),
    });
    expect((await make({ imageUploadId: imageId })).anhDaiDien).toBe(
      ArticleFixtures.imageUrl(imageId),
    );
  });

  it.each(INVALID_IMAGES)(
    'ABI-03: TẠO bài với ảnh %s ⇒ 400 ANH_TAI_LEN_KHONG_HOP_LE; không có bài, không có thẻ mới, ảnh không đổi',
    async (_name, seed) => {
      const imageId = await seed();
      const counts = await af.rowCounts();
      const image = await af.imageRow(imageId);
      await expectInvalidImage(
        make({ hashtag: ['the-moi'], imageUploadId: imageId }),
      );
      expect(await af.rowCounts()).toEqual(counts);
      expect(await af.imageRow(imageId)).toEqual(image);
    },
  );

  it.each(INVALID_IMAGES)(
    'ABI-03: SỬA bài với ảnh %s ⇒ 400 ANH_TAI_LEN_KHONG_HOP_LE; bài, thẻ, ảnh và số dòng bốn bảng KHÔNG đổi',
    async (_name, seed) => {
      const view = await make({ hashtag: ['cu'] });
      const imageId = await seed();
      const before = await af.articleState(view.baiVietId, [imageId]);
      await expectInvalidImage(
        edit(view.baiVietId, {
          tieuDe: 'Bị đổi',
          hashtag: ['cu', 'moi'],
          imageUploadId: imageId,
        }),
      );
      expect(await af.articleState(view.baiVietId, [imageId])).toEqual(before);
    },
  );

  it('ABI-03: thứ tự khóa bài, rồi thẻ, rồi ảnh (ảnh là tầng CUỐI): khi thẻ (409 THE_TRUNG_KHONG_DAU) và ảnh (400) cùng sai thì lỗi của THẺ thắng, ảnh không bị đổi (tạo và sửa)', async () => {
    await make({ tieuDe: 'Có thẻ mắt', hashtag: ['mắt'] });
    const badImage = await af.image({ uploaderId: otherId });
    const counts = await af.rowCounts();
    const created = await rejection(
      make({ hashtag: ['mặt'], imageUploadId: badImage }),
    );
    expect(created.maLoi).toBe('THE_TRUNG_KHONG_DAU');
    expect(await af.rowCounts()).toEqual(counts);

    const view = await make({ tieuDe: 'Bài khác' });
    const before = await af.articleState(view.baiVietId, [badImage]);
    const updated = await rejection(
      edit(view.baiVietId, { hashtag: ['mặt'], imageUploadId: badImage }),
    );
    expect(updated.maLoi).toBe('THE_TRUNG_KHONG_DAU');
    expect(await af.articleState(view.baiVietId, [badImage])).toEqual(before);
  });

  it('ABI-03: lỗi SAU bước gắn ảnh hoàn tác cả ảnh: ảnh vẫn ChuaGan, bài không trỏ ảnh (tạo rồi sửa)', async () => {
    const imageId = await af.image({ uploaderId: adminId });
    // Lần đọc lại sau khi gắn ảnh (create) hỏng
    vi.spyOn(articles, 'get').mockRejectedValueOnce(new Error('hỏng sau gắn'));
    await expect(make({ imageUploadId: imageId })).rejects.toThrow(
      'hỏng sau gắn',
    );
    expect((await af.imageRow(imageId))?.trangThai).toBe('ChuaGan');
    expect((await af.rowCounts()).bai_viet).toBe(0);

    const view = await make({ tieuDe: 'Gốc' });
    // Câu UPDATE bài (sau bước gắn ảnh) hỏng
    vi.spyOn(articles, 'update').mockRejectedValueOnce(
      new Error('hỏng UPDATE'),
    );
    await expect(
      edit(view.baiVietId, { tieuDe: 'Đổi', imageUploadId: imageId }),
    ).rejects.toThrow('hỏng UPDATE');
    expect((await af.imageRow(imageId))?.trangThai).toBe('ChuaGan');
    expect((await af.articleImage(view.baiVietId)).anhTaiLenId).toBeNull();
    expect((await af.articleRow(view.baiVietId))?.tieuDe).toBe('Gốc');
  });

  it('ABI-03: hai bài gắn CÙNG MỘT ảnh cùng lúc: đúng một thành công, bên kia 400, ảnh chỉ trỏ một bài (5 vòng)', async () => {
    for (let round = 0; round < 5; round++) {
      const imageId = await af.image({ uploaderId: adminId });
      const settled = await Promise.allSettled([
        make({ tieuDe: `Đua A ${round}`, imageUploadId: imageId }),
        make({ tieuDe: `Đua B ${round}`, imageUploadId: imageId }),
      ]);
      expect(
        settled.filter((one) => one.status === 'fulfilled'),
        `vòng ${round}`,
      ).toHaveLength(1);
      const lost = settled.find(
        (one): one is PromiseRejectedResult => one.status === 'rejected',
      );
      expect(lost, `vòng ${round}`).toBeDefined();
      expect((lost!.reason as { maLoi?: string }).maLoi).toBe(INVALID_IMAGE);
      const owners: unknown[] = await db.query(
        'SELECT bai_viet_id FROM bai_viet WHERE anh_tai_len_id = ?',
        [imageId],
      );
      expect(owners, `vòng ${round}`).toHaveLength(1);
      expect((await af.imageRow(imageId))?.trangThai).toBe('DaGan');
    }
  });
});

describe('thay, gỡ và giữ ảnh (ABI-04)', () => {
  it('ABI-04: thay ảnh: ảnh cũ ChoXoa kèm thu_xoa_lai_luc là giây của đồng hồ (08:00:00 giờ Việt Nam), ảnh mới DaGan, bài trỏ ảnh mới', async () => {
    const first = await af.image({ uploaderId: adminId });
    const view = await make({ imageUploadId: first });
    const second = await af.image({ uploaderId: adminId });
    const updated = await edit(view.baiVietId, { imageUploadId: second });
    expect(updated.anhDaiDien).toBe(ArticleFixtures.imageUrl(second));
    expect(await af.imageRow(first)).toMatchObject({
      trangThai: 'ChoXoa',
      thuXoaLaiLuc: '2026-11-02 08:00:00',
    });
    expect((await af.imageRow(second))?.trangThai).toBe('DaGan');
    expect((await af.articleImage(view.baiVietId)).anhTaiLenId).toBe(second);
  });

  it('ABI-04: gỡ ảnh (null): ảnh cũ ChoXoa, bài không còn tham chiếu, anhDaiDien null', async () => {
    const imageId = await af.image({ uploaderId: adminId });
    const view = await make({ imageUploadId: imageId });
    const updated = await edit(view.baiVietId, { imageUploadId: null });
    expect(updated.anhDaiDien).toBeNull();
    expect((await af.imageRow(imageId))?.trangThai).toBe('ChoXoa');
    expect((await af.articleImage(view.baiVietId)).anhTaiLenId).toBeNull();
  });

  it('ABI-04: không gửi khoá ảnh ⇒ giữ nguyên ảnh và trạng thái của nó dù sửa tiêu đề, thẻ, trạng thái bài', async () => {
    const imageId = await af.image({ uploaderId: adminId });
    const view = await make({ imageUploadId: imageId });
    const updated = await edit(view.baiVietId, {
      tieuDe: 'Đã sửa',
      hashtag: ['moi'],
      trangThai: 'DaXuatBan',
    });
    expect(updated.anhDaiDien).toBe(ArticleFixtures.imageUrl(imageId));
    expect((await af.imageRow(imageId))?.trangThai).toBe('DaGan');
    expect((await af.articleImage(view.baiVietId)).anhTaiLenId).toBe(imageId);
  });

  it('ABI-04: gửi lại ĐÚNG ảnh đang gắn: không ghi gì (ảnh, bài, cap_nhat_lan_cuoi giữ nguyên), không lỗi và không bị coi là thân rỗng', async () => {
    const imageId = await af.image({ uploaderId: adminId });
    const view = await make({ imageUploadId: imageId });
    const before = await af.articleState(view.baiVietId, [imageId]);
    vi.setSystemTime(new Date(T0.getTime() + 5 * 60_000));
    const again = await edit(view.baiVietId, { imageUploadId: imageId });
    expect(again.anhDaiDien).toBe(ArticleFixtures.imageUrl(imageId));
    expect(await af.articleState(view.baiVietId, [imageId])).toEqual(before);
  });

  it('ABI-04: đổi ảnh mà không đổi gì khác vẫn cập nhật cap_nhat_lan_cuoi theo đồng hồ ứng dụng (không theo đồng hồ MySQL)', async () => {
    const first = await af.image({ uploaderId: adminId });
    const view = await make({ imageUploadId: first });
    expect((await af.articleImage(view.baiVietId)).capNhatLanCuoi).toBe(
      '2026-11-02 08:00:00',
    );
    vi.setSystemTime(new Date(T0.getTime() + 5 * 60_000));
    const second = await af.image({ uploaderId: adminId });
    await edit(view.baiVietId, { imageUploadId: second });
    expect((await af.articleImage(view.baiVietId)).capNhatLanCuoi).toBe(
      '2026-11-02 08:05:00',
    );
  });

  it('ABI-04: gỡ ảnh khi bài chưa có ảnh: không lỗi và không ảnh nào đổi; ảnh đã bị thay (ChoXoa) không gắn lại được', async () => {
    const bystander = await af.image({ uploaderId: adminId });
    const view = await make();
    await edit(view.baiVietId, { imageUploadId: null });
    expect(await af.imageRow(bystander)).toMatchObject({
      trangThai: 'ChuaGan',
    });

    const first = await af.image({ uploaderId: adminId });
    await edit(view.baiVietId, { imageUploadId: first });
    await edit(view.baiVietId, {
      imageUploadId: await af.image({ uploaderId: adminId }),
    });
    expect((await af.imageRow(first))?.trangThai).toBe('ChoXoa');
    await expectInvalidImage(edit(view.baiVietId, { imageUploadId: first }));
  });
});

describe('mục đích ảnh (ABI-05)', () => {
  it('ABI-05: ảnh ChuyenKhoa gắn vào bài (tạo và sửa) ⇒ 400, bài và ảnh không đổi', async () => {
    const foreign = await af.image({
      uploaderId: adminId,
      purpose: 'ChuyenKhoa',
    });
    const counts = await af.rowCounts();
    await expectInvalidImage(make({ imageUploadId: foreign }));
    expect(await af.rowCounts()).toEqual(counts);

    const view = await make();
    const before = await af.articleState(view.baiVietId, [foreign]);
    await expectInvalidImage(edit(view.baiVietId, { imageUploadId: foreign }));
    expect(await af.articleState(view.baiVietId, [foreign])).toEqual(before);
    expect((await af.imageRow(foreign))?.trangThai).toBe('ChuaGan');
  });

  it('ABI-05: ảnh BaiViet gắn vào chuyên khoa (assignSpecialty) ⇒ 400 ANH_TAI_LEN_KHONG_HOP_LE, ảnh vẫn ChuaGan', async () => {
    const articleImage = await af.image({ uploaderId: adminId });
    const specialtyId = await af.specialty();
    await expectInvalidImage(
      db.transaction((tx) =>
        images.assignSpecialty(tx, specialtyId, adminId, articleImage, T0),
      ),
    );
    expect((await af.imageRow(articleImage))?.trangThai).toBe('ChuaGan');
  });

  it('ABI-05: đối chứng dương: ảnh ChuyenKhoa vẫn gắn được vào chuyên khoa và ảnh BaiViet gắn được vào bài (hai mục đích chạy song song, không lẫn)', async () => {
    const forSpecialty = await af.image({
      uploaderId: adminId,
      purpose: 'ChuyenKhoa',
    });
    const specialtyId = await af.specialty();
    await db.transaction((tx) =>
      images.assignSpecialty(tx, specialtyId, adminId, forSpecialty, T0),
    );
    const forArticle = await af.image({ uploaderId: adminId });
    const view = await make({ imageUploadId: forArticle });
    expect((await af.imageRow(forSpecialty))?.trangThai).toBe('DaGan');
    expect((await af.imageRow(forArticle))?.trangThai).toBe('DaGan');
    expect(view.anhDaiDien).toBe(ArticleFixtures.imageUrl(forArticle));
  });
});

describe('dọn ảnh: hai hàng rào tham chiếu (ABI-06)', () => {
  /** Mã các ảnh `claimCleanup` nhận việc ở `CLEANUP_AT`. */
  const claimedIds = async (): Promise<string[]> =>
    (await images.claimCleanup(CLEANUP_AT)).map((item) => item.id);

  it('ABI-06 (i): ảnh DaGan của bài KHÔNG bị nhận việc dù đã quá hạn gắn; đối chứng: ảnh ChoXoa không ai dùng thì được nhận', async () => {
    const used = await af.image({ uploaderId: adminId });
    await make({ imageUploadId: used });
    const free = await af.image({ uploaderId: adminId, trangThai: 'ChoXoa' });
    const claimed = await claimedIds();
    expect(claimed).toContain(free);
    expect(claimed).not.toContain(used);
    expect(await af.imageRow(used)).toMatchObject({
      trangThai: 'DaGan',
      khoaDonToken: null,
    });
  });

  it('ABI-06 (ii) HÀNG RÀO 1 (claimCleanup): ảnh ChoXoa mà bài viết còn trỏ tới (dựng bằng SQL) KHÔNG được nhận việc, không bị đặt khóa dọn', async () => {
    const stale = await af.image({ uploaderId: adminId, trangThai: 'ChoXoa' });
    const view = await make();
    await af.pointArticleAt(view.baiVietId, stale);
    const free = await af.image({ uploaderId: adminId, trangThai: 'ChoXoa' });
    const claimed = await claimedIds();
    expect(claimed).toContain(free);
    expect(claimed).not.toContain(stale);
    expect(await af.imageRow(stale)).toMatchObject({
      trangThai: 'ChoXoa',
      khoaDonToken: null,
    });
  });

  it('ABI-06 (iii) HÀNG RÀO 1: ảnh ChuaGan đã hết hạn mà bài viết còn trỏ tới (dựng bằng SQL) cũng KHÔNG được nhận việc', async () => {
    const expired = await af.image({
      uploaderId: adminId,
      hetHanGanLuc: new Date(T0.getTime() + 1000),
    });
    const view = await make();
    await af.pointArticleAt(view.baiVietId, expired);
    const free = await af.image({
      uploaderId: adminId,
      hetHanGanLuc: new Date(T0.getTime() + 1000),
    });
    const claimed = await claimedIds();
    expect(claimed).toContain(free);
    expect(claimed).not.toContain(expired);
    expect((await af.imageRow(expired))?.khoaDonToken).toBeNull();
  });

  it('ABI-06 (iv) HÀNG RÀO 2 (cleanupOwned): ảnh đã nhận việc rồi mới có bài trỏ tới ⇒ cleanupOwned false (không được xóa trên Cloudinary); gỡ tham chiếu thì true', async () => {
    const image = await af.image({ uploaderId: adminId, trangThai: 'ChoXoa' });
    const [item] = await images.claimCleanup(CLEANUP_AT);
    expect(item?.id).toBe(image);
    expect(item).toBeDefined();
    const view = await make();
    await af.pointArticleAt(view.baiVietId, image);
    expect(await images.cleanupOwned(item!, CLEANUP_AT)).toBe(false);
    await af.pointArticleAt(view.baiVietId, null);
    expect(await images.cleanupOwned(item!, CLEANUP_AT)).toBe(true);
    await images.cleanupDone(item!);
    expect(await af.imageRow(image)).toBeUndefined();
  });

  it('ABI-06 (v): hồi quy chuyên khoa: ảnh chuyên khoa còn chuyên khoa trỏ tới vẫn bị chặn ở CẢ HAI chỗ (UNION ALL không làm mất hàng rào cũ)', async () => {
    const stale = await af.image({
      uploaderId: adminId,
      purpose: 'ChuyenKhoa',
      trangThai: 'ChoXoa',
    });
    await af.specialty(stale);
    const owned = await af.image({
      uploaderId: adminId,
      purpose: 'ChuyenKhoa',
      trangThai: 'ChoXoa',
    });
    const claimed = await images.claimCleanup(CLEANUP_AT);
    expect(claimed.map((item) => item.id)).toEqual([owned]);
    const specialtyId = await af.specialty();
    await db.query(
      'UPDATE chuyen_khoa SET anh_tai_len_id = ? WHERE chuyen_khoa_id = ?',
      [owned, specialtyId],
    );
    expect(await images.cleanupOwned(claimed[0]!, CLEANUP_AT)).toBe(false);
  });
});

describe('ràng buộc thật sau migration ALTER (ABI-01)', () => {
  it('ABI-01: CHECK mục đích: BaiViet và ChuyenKhoa được; mục đích lạ bị MySQL từ chối (3819)', async () => {
    await af.image({ uploaderId: adminId, purpose: 'ChuyenKhoa' });
    await af.image({ uploaderId: adminId, purpose: 'BaiViet' });
    expect(
      await mysqlErrno(
        af.image({ uploaderId: adminId, purpose: 'Khac' as UploadPurpose }),
      ),
    ).toBe(3819);
  });

  it('ABI-01: UNIQUE: hai bài cùng một ảnh bị chặn (1062); khóa ngoại RESTRICT: xóa ảnh đang gắn (1451) và gắn ảnh không tồn tại (1452) đều bị chặn', async () => {
    const imageId = await af.image({ uploaderId: adminId });
    const a = await make({ tieuDe: 'A' });
    const b = await make({ tieuDe: 'B' });
    await af.pointArticleAt(a.baiVietId, imageId);
    expect(await mysqlErrno(af.pointArticleAt(b.baiVietId, imageId))).toBe(
      1062,
    );
    expect(
      await mysqlErrno(
        db.query('DELETE FROM anh_tai_len WHERE anh_tai_len_id = ?', [imageId]),
      ),
    ).toBe(1451);
    expect(
      await mysqlErrno(
        af.pointArticleAt(b.baiVietId, '00000000-0000-4000-8000-000000000000'),
      ),
    ).toBe(1452);
    await af.pointArticleAt(a.baiVietId, null);
    await db.query('DELETE FROM anh_tai_len WHERE anh_tai_len_id = ?', [
      imageId,
    ]);
  });

  it('ABI-01: cấu trúc: cột anh_tai_len_id char(36) ascii_bin NULL được, UNIQUE uq_bai_viet_anh, khóa ngoại fk_bai_viet_anh RESTRICT tới anh_tai_len; cột cũ anh_dai_dien varchar(255) còn nguyên', async () => {
    const column: { type: string; nullable: string; collation: string }[] =
      await db.query(
        `SELECT COLUMN_TYPE AS type, IS_NULLABLE AS nullable, COLLATION_NAME AS collation FROM information_schema.COLUMNS
          WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'bai_viet' AND COLUMN_NAME = 'anh_tai_len_id'`,
      );
    expect(column).toEqual([
      { type: 'char(36)', nullable: 'YES', collation: 'ascii_bin' },
    ]);
    const legacy: { type: string }[] = await db.query(
      `SELECT COLUMN_TYPE AS type FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'bai_viet' AND COLUMN_NAME = 'anh_dai_dien'`,
    );
    expect(legacy).toEqual([{ type: 'varchar(255)' }]);
    const unique: { column: string; nonUnique: number }[] = await db.query(
      `SELECT COLUMN_NAME AS \`column\`, NON_UNIQUE AS nonUnique FROM information_schema.STATISTICS
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'bai_viet' AND INDEX_NAME = 'uq_bai_viet_anh'`,
    );
    expect(unique.map((row) => [row.column, Number(row.nonUnique)])).toEqual([
      ['anh_tai_len_id', 0],
    ]);
    const foreign: { rule: string; target: string }[] = await db.query(
      `SELECT DELETE_RULE AS rule, REFERENCED_TABLE_NAME AS target FROM information_schema.REFERENTIAL_CONSTRAINTS
        WHERE CONSTRAINT_SCHEMA = DATABASE() AND TABLE_NAME = 'bai_viet' AND CONSTRAINT_NAME = 'fk_bai_viet_anh'`,
    );
    expect(foreign).toEqual([{ rule: 'RESTRICT', target: 'anh_tai_len' }]);
  });
});

describe('đọc anhDaiDien (ABI-07, phần service)', () => {
  const firstPublicItem = async () => {
    const page = await publicArticles.list(new PublicArticleListQueryDto());
    return page.items[0];
  };

  it('ABI-07: quản trị và công khai trả secure_url của ảnh; bài chưa có ảnh trả null (cả danh sách lẫn chi tiết)', async () => {
    const imageId = await af.image({ uploaderId: adminId });
    const withImage = await make({
      tieuDe: 'Có ảnh',
      trangThai: 'DaXuatBan',
      imageUploadId: imageId,
    });
    const plain = await make({ tieuDe: 'Không ảnh', trangThai: 'DaXuatBan' });
    const url = ArticleFixtures.imageUrl(imageId);

    const adminList = await service.list(SYSTEM, new ArticleListQueryDto());
    const byId = Object.fromEntries(
      adminList.items.map((item) => [item.baiVietId, item.anhDaiDien]),
    );
    expect(byId[withImage.baiVietId]).toBe(url);
    expect(byId[plain.baiVietId]).toBeNull();
    expect((await service.get(SYSTEM, withImage.baiVietId)).anhDaiDien).toBe(
      url,
    );

    const publicList = await publicArticles.list(
      new PublicArticleListQueryDto(),
    );
    const publicById = Object.fromEntries(
      publicList.items.map((item) => [item.baiVietId, item.anhDaiDien]),
    );
    expect(publicById[withImage.baiVietId]).toBe(url);
    expect(publicById[plain.baiVietId]).toBeNull();
    expect((await publicArticles.detail(withImage.baiVietId)).anhDaiDien).toBe(
      url,
    );
    expect(
      (await publicArticles.detail(plain.baiVietId)).anhDaiDien,
    ).toBeNull();
  });

  it('ABI-07: dữ liệu cũ: bài chỉ có URL ở cột cũ anh_dai_dien thì vẫn hiện URL đó; gắn ảnh mới thì ảnh mới thắng và cột cũ về NULL; gỡ ảnh thì URL cũ KHÔNG hiện lại', async () => {
    const id = await af.published({ tacGiaId: adminId, tieuDe: 'Bài cũ' });
    await af.setLegacyImage(id, 'https://cu.example.test/anh.png');
    expect((await service.get(SYSTEM, id)).anhDaiDien).toBe(
      'https://cu.example.test/anh.png',
    );
    expect((await publicArticles.detail(id)).anhDaiDien).toBe(
      'https://cu.example.test/anh.png',
    );
    expect((await firstPublicItem())?.anhDaiDien).toBe(
      'https://cu.example.test/anh.png',
    );

    const imageId = await af.image({ uploaderId: adminId });
    await edit(id, { imageUploadId: imageId });
    expect((await af.articleImage(id)).anhDaiDien).toBeNull();
    expect((await publicArticles.detail(id)).anhDaiDien).toBe(
      ArticleFixtures.imageUrl(imageId),
    );

    await edit(id, { imageUploadId: null });
    expect((await service.get(SYSTEM, id)).anhDaiDien).toBeNull();
    expect((await publicArticles.detail(id)).anhDaiDien).toBeNull();
  });

  it('ABI-07: dữ liệu lệch có CẢ ảnh mới lẫn URL cũ ở cột anh_dai_dien: ảnh mới thắng (COALESCE ưu tiên secure_url) ở quản trị và công khai, cả danh sách lẫn chi tiết', async () => {
    const id = await af.published({ tacGiaId: adminId, tieuDe: 'Lệch' });
    const imageId = await af.image({ uploaderId: adminId });
    await edit(id, { imageUploadId: imageId });
    await af.setLegacyImage(id, 'https://cu.example.test/anh.png');
    const url = ArticleFixtures.imageUrl(imageId);
    expect((await service.get(SYSTEM, id)).anhDaiDien).toBe(url);
    expect(
      (await service.list(SYSTEM, new ArticleListQueryDto())).items[0]
        ?.anhDaiDien,
    ).toBe(url);
    expect((await publicArticles.detail(id)).anhDaiDien).toBe(url);
    expect((await firstPublicItem())?.anhDaiDien).toBe(url);
  });

  it('ABI-07: JOIN ảnh không nhân đôi hay làm mất dòng: số bài ở danh sách quản trị và công khai đúng, mỗi bài đúng một lần', async () => {
    const withImage = await make({
      tieuDe: 'Ảnh 1',
      trangThai: 'DaXuatBan',
      imageUploadId: await af.image({ uploaderId: adminId }),
    });
    await make({ tieuDe: 'Trơn', trangThai: 'DaXuatBan' });
    const adminList = await service.list(SYSTEM, new ArticleListQueryDto());
    const publicList = await publicArticles.list(
      new PublicArticleListQueryDto(),
    );
    expect(adminList.total).toBe(2);
    expect(adminList.items).toHaveLength(2);
    expect(publicList.total).toBe(2);
    expect(publicList.items).toHaveLength(2);
    expect(
      publicList.items.filter((item) => item.baiVietId === withImage.baiVietId),
    ).toHaveLength(1);
  });
});

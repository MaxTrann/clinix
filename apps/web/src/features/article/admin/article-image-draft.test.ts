import { makeDetail } from '../testing/article-fixtures';
import {
  buildCreateBody,
  buildPatch,
  changedKeys,
  draftFromArticle,
  EMPTY_DRAFT,
  imageUploadIdToSend,
  type ArticleDraft,
  type ArticleImageDraft,
} from './article-form-rules';

// article F4, ABI-12 (phần bản nháp): ba trạng thái của khoá `imageUploadId` (PLAN 5.7, 5.14): KHÔNG đụng ⇒ không gửi khoá (giữ ảnh hiện có);
// gỡ ảnh đang có ⇒ `null`; chọn tệp mới ⇒ mã tải lên. Hàm thuần: không gọi máy chủ.
const U1 = '11111111-1111-4111-8111-111111111111';
const U2 = '22222222-2222-4222-8222-222222222222';
const URL_OLD = 'https://anh.example.test/cu.jpg';
const URL_NEW = 'https://anh.example.test/moi.jpg';

const withImage = (
  base: ArticleDraft,
  anh: ArticleImageDraft,
): ArticleDraft => ({ ...base, anh });
const BARE = draftFromArticle(makeDetail({ anhDaiDien: null }));
const HAS = draftFromArticle(makeDetail({ anhDaiDien: URL_OLD }));

describe('draftFromArticle và EMPTY_DRAFT (ABI-12)', () => {
  it('ABI-12 mốc từ bài: url là anhDaiDien, uploadId là undefined (chưa đụng); bài mới: không ảnh', () => {
    expect(HAS.anh).toEqual({ url: URL_OLD, uploadId: undefined });
    expect(BARE.anh).toEqual({ url: null, uploadId: undefined });
    expect(EMPTY_DRAFT.anh).toEqual({ url: null, uploadId: undefined });
  });
});

describe('imageUploadIdToSend: bảng ba trạng thái (ABI-12)', () => {
  it('ABI-12 mốc KHÔNG ảnh: không đụng ⇒ không gửi', () => {
    expect(imageUploadIdToSend(BARE, BARE)).toBeUndefined();
  });

  it('ABI-12 mốc KHÔNG ảnh: chọn tệp ⇒ gửi mã', () => {
    const draft = withImage(BARE, { url: URL_NEW, uploadId: U1 });
    expect(imageUploadIdToSend(BARE, draft)).toBe(U1);
  });

  it('ABI-12 mốc KHÔNG ảnh: chọn rồi gỡ ⇒ cuối cùng vẫn không ảnh ⇒ KHÔNG gửi khoá (không gửi null thừa)', () => {
    const draft = withImage(BARE, { url: null, uploadId: null });
    expect(imageUploadIdToSend(BARE, draft)).toBeUndefined();
  });

  it('ABI-12 mốc CÓ ảnh: không đụng ⇒ không gửi (giữ ảnh hiện có)', () => {
    expect(imageUploadIdToSend(HAS, HAS)).toBeUndefined();
  });

  it('ABI-12 mốc CÓ ảnh: "Gỡ ảnh" ⇒ gửi null', () => {
    const draft = withImage(HAS, { url: null, uploadId: null });
    expect(imageUploadIdToSend(HAS, draft)).toBeNull();
  });

  it('ABI-12 mốc CÓ ảnh: chọn tệp mới ⇒ gửi mã mới (thay)', () => {
    const draft = withImage(HAS, { url: URL_NEW, uploadId: U1 });
    expect(imageUploadIdToSend(HAS, draft)).toBe(U1);
  });

  it('ABI-12 mốc CÓ ảnh: gỡ rồi chọn lại ⇒ gửi mã của lần chọn sau cùng; chọn rồi gỡ ⇒ gửi null (đúng trạng thái cuối)', () => {
    expect(
      imageUploadIdToSend(HAS, withImage(HAS, { url: URL_NEW, uploadId: U2 })),
    ).toBe(U2);
    expect(
      imageUploadIdToSend(HAS, withImage(HAS, { url: null, uploadId: null })),
    ).toBeNull();
  });

  it('ABI-12 ảnh cũ chép từ cột cũ (URL bất kỳ, kể cả không https) vẫn tính là "có ảnh": gỡ thì gửi null', () => {
    const legacy = draftFromArticle(
      makeDetail({ anhDaiDien: 'http://cu.example.test/a.jpg' }),
    );
    expect(
      imageUploadIdToSend(
        legacy,
        withImage(legacy, { url: null, uploadId: null }),
      ),
    ).toBeNull();
  });
});

describe('changedKeys với ảnh (ABI-12)', () => {
  it('ABI-12 không đụng ảnh ⇒ không có khoá `anh` (không làm bẩn bản nháp)', () => {
    expect(changedKeys(HAS, { ...HAS })).toEqual([]);
    expect(changedKeys(BARE, { ...BARE })).toEqual([]);
  });

  it('ABI-12 chọn, thay, gỡ ảnh đang có ⇒ có khoá `anh`; chọn rồi gỡ ở bài chưa có ảnh ⇒ KHÔNG', () => {
    expect(
      changedKeys(BARE, withImage(BARE, { url: URL_NEW, uploadId: U1 })),
    ).toEqual(['anh']);
    expect(
      changedKeys(HAS, withImage(HAS, { url: URL_NEW, uploadId: U1 })),
    ).toEqual(['anh']);
    expect(
      changedKeys(HAS, withImage(HAS, { url: null, uploadId: null })),
    ).toEqual(['anh']);
    expect(
      changedKeys(BARE, withImage(BARE, { url: null, uploadId: null })),
    ).toEqual([]);
  });
});

describe('buildPatch với ảnh (ABI-12)', () => {
  it('ABI-12 CHỈ đổi ảnh ⇒ thân PATCH có ĐÚNG MỘT khoá `imageUploadId`; không lọt `trangThai`, `tieuDe`', () => {
    expect(
      buildPatch(HAS, withImage(HAS, { url: null, uploadId: null })),
    ).toStrictEqual({ imageUploadId: null });
    expect(
      buildPatch(HAS, withImage(HAS, { url: URL_NEW, uploadId: U1 })),
    ).toStrictEqual({ imageUploadId: U1 });
    expect(
      buildPatch(BARE, withImage(BARE, { url: URL_NEW, uploadId: U2 })),
    ).toStrictEqual({ imageUploadId: U2 });
  });

  it('ABI-12 đổi ảnh VÀ một ô khác ⇒ đúng hai khoá, không thừa khoá nào', () => {
    const draft = withImage(
      { ...HAS, tieuDe: 'Tiêu đề mới' },
      { url: null, uploadId: null },
    );
    expect(buildPatch(HAS, draft)).toStrictEqual({
      tieuDe: 'Tiêu đề mới',
      imageUploadId: null,
    });
    const draft2 = withImage(
      { ...HAS, trangThai: 'LuuTruAn' },
      { url: URL_NEW, uploadId: U1 },
    );
    expect(buildPatch(HAS, draft2)).toStrictEqual({
      trangThai: 'LuuTruAn',
      imageUploadId: U1,
    });
  });

  it('ABI-12 không đụng ảnh mà đổi ô khác ⇒ thân KHÔNG có `imageUploadId`; chọn rồi gỡ ở bài chưa có ảnh ⇒ thân rỗng', () => {
    expect(buildPatch(HAS, { ...HAS, tieuDe: 'Khác' })).toStrictEqual({
      tieuDe: 'Khác',
    });
    expect(
      buildPatch(BARE, withImage(BARE, { url: null, uploadId: null })),
    ).toStrictEqual({});
  });

  it('ABI-12 chỉ đổi trạng thái vẫn chỉ gửi `trangThai` (nhánh tường minh, ảnh không kéo theo khoá thừa)', () => {
    expect(buildPatch(HAS, { ...HAS, trangThai: 'DaXuatBan' })).toStrictEqual({
      trangThai: 'DaXuatBan',
    });
  });
});

describe('buildCreateBody với ảnh (ABI-12)', () => {
  const draft = (anh: ArticleImageDraft): ArticleDraft => ({
    ...EMPTY_DRAFT,
    tieuDe: 'Bài mới',
    anh,
  });

  it('ABI-12 tạo bài chưa chọn ảnh ⇒ thân KHÔNG có `imageUploadId`', () => {
    expect(
      buildCreateBody(draft({ url: null, uploadId: undefined })),
    ).not.toHaveProperty('imageUploadId');
  });

  it('ABI-12 tạo bài đã chọn ảnh ⇒ thân có mã tải lên', () => {
    expect(
      buildCreateBody(draft({ url: URL_NEW, uploadId: U1 })).imageUploadId,
    ).toBe(U1);
  });

  it('ABI-12 tạo bài chọn rồi gỡ ảnh ⇒ KHÔNG gửi khoá (cũng không gửi null)', () => {
    expect(
      buildCreateBody(draft({ url: null, uploadId: null })),
    ).not.toHaveProperty('imageUploadId');
  });
});

import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { makeDetail } from '../testing/article-fixtures';
import { createFakeArticleApi } from '../testing/fake-article-api';
import { clickSave, field, fill } from '../testing/form-helpers';
import { imageGroup, makePicture, pickImage } from '../testing/image-files';
import { renderArticlePages } from '../testing/render-article-pages';

// article F4, ABI-08 (phần LƯU): ba trạng thái của khoá `imageUploadId` (PLAN 5.7): không đụng ô ảnh ⇒ KHÔNG gửi khoá; "Gỡ ảnh" ⇒ `null`; chọn tệp ⇒ mã tải lên.
// Gỡ rồi chọn lại và chọn rồi gỡ ⇒ đúng trạng thái cuối. Lỗi lưu giữ nguyên nội dung đã nhập; lỗi ảnh gắn dưới ô ảnh và đưa tiêu điểm vào ô đó.
// Bản giả từ chối như máy chủ B4 nên ca nào web gửi sai khoá (hay sai quyền) sẽ đỏ.
const OLD_URL = 'https://anh.example.test/articles/cu.jpg';
const previewIn = () =>
  within(imageGroup()).queryByRole('img', { name: 'Xem trước ảnh đại diện' });
const button = (name: string) =>
  within(imageGroup()).queryByRole('button', { name })!;
const stringify = (value: unknown) => JSON.parse(JSON.stringify(value));

function create() {
  const api = createFakeArticleApi();
  api.signInAs('QuanTriVien', 'qt-1');
  const view = renderArticlePages({ api, path: '/admin/bai-viet/moi' });
  return { api, ...view };
}

async function edit(overrides = {}) {
  const api = createFakeArticleApi([
    makeDetail({
      baiVietId: '1',
      tieuDe: 'Sốt xuất huyết',
      noiDung: 'Nội dung cũ',
      ...overrides,
    }),
  ]);
  api.signInAs('QuanTriVien', 'qt-1');
  const view = renderArticlePages({ api, path: '/admin/bai-viet/1' });
  await screen.findByRole('heading', { name: 'Sửa bài viết' });
  return { api, ...view };
}

const patchBodies = (api: ReturnType<typeof createFakeArticleApi>) =>
  api.callsTo('update').map((call) => stringify(call.args[1]));
// Chờ ảnh thứ n đã được tải VÀ đã hiện ở ô xem trước (nghĩa là bản nháp đã nhận mã): bấm Lưu trước lúc đó sẽ đọc bản nháp cũ
const uploaded = (api: ReturnType<typeof createFakeArticleApi>, n = 1) =>
  waitFor(() => {
    expect(api.images()).toHaveLength(n);
    expect(previewIn()).toHaveAttribute('src', api.images()[n - 1].url);
  });

describe('tạo bài mới có ảnh (ABI-08)', () => {
  it('ABI-08 chọn ảnh rồi Lưu ⇒ MỘT lời gọi tạo có `imageUploadId` là mã vừa tải; chuyển sang trang sửa và vẫn thấy ảnh đã lưu', async () => {
    const { api, router } = create();
    fill('Tiêu đề', 'Bài có ảnh');
    pickImage();
    await uploaded(api);
    clickSave();

    await waitFor(() =>
      expect(router.state.location.pathname).toBe('/admin/bai-viet/1'),
    );
    expect(api.callsTo('create').map((call) => call.args[0])).toEqual([
      {
        tieuDe: 'Bài có ảnh',
        noiDung: '',
        hashtag: [],
        trangThai: 'BanNhap',
        imageUploadId: api.images()[0].uploadId,
      },
    ]);
    await screen.findByText('Đã lưu bài viết.');
    expect(previewIn()).toHaveAttribute('src', api.images()[0].url);
    expect(api.images()[0].state).toBe('DaGan');
    expect(api.articles()[0].anhDaiDien).toBe(api.images()[0].url);
  });

  it('ABI-08 không đụng ô ảnh ⇒ thân tạo KHÔNG có khoá `imageUploadId`', async () => {
    const { api } = create();
    fill('Tiêu đề', 'Bài không ảnh');
    clickSave();
    await waitFor(() => expect(api.callsTo('create')).toHaveLength(1));
    expect(api.callsTo('create')[0].args[0]).not.toHaveProperty(
      'imageUploadId',
    );
    expect(api.articles()[0].anhDaiDien).toBeNull();
  });

  it('ABI-08 chọn rồi gỡ ảnh ⇒ thân tạo KHÔNG có khoá (cũng không gửi null)', async () => {
    const { api } = create();
    fill('Tiêu đề', 'Bài');
    pickImage();
    await uploaded(api);
    fireEvent.click(button('Gỡ ảnh'));
    clickSave();
    await waitFor(() => expect(api.callsTo('create')).toHaveLength(1));
    expect(api.callsTo('create')[0].args[0]).not.toHaveProperty(
      'imageUploadId',
    );
    expect(api.articles()[0].anhDaiDien).toBeNull();
  });

  it('ABI-08 chọn ảnh hai lần ⇒ gửi mã của lần chọn SAU; ảnh trước vẫn `ChuaGan` (web không xoá)', async () => {
    const { api } = create();
    fill('Tiêu đề', 'Bài');
    pickImage();
    await uploaded(api);
    pickImage();
    await uploaded(api, 2);
    clickSave();
    await waitFor(() => expect(api.callsTo('create')).toHaveLength(1));
    const [first, second] = api.images();
    expect(api.callsTo('create')[0].args[0]).toMatchObject({
      imageUploadId: second.uploadId,
    });
    expect(first.state).toBe('ChuaGan');
    expect(second.state).toBe('DaGan');
  });

  it('ABI-08 bấm đúp "Lưu" khi có ảnh ⇒ một lời gọi tạo', async () => {
    const { api } = create();
    fill('Tiêu đề', 'Bài');
    pickImage();
    await uploaded(api);
    const save = screen.getByRole('button', { name: 'Lưu' });
    fireEvent.click(save);
    fireEvent.click(save);
    await waitFor(() => expect(api.callsTo('create')).toHaveLength(1));
  });
});

describe('sửa bài: ba trạng thái (ABI-08)', () => {
  it('ABI-08 KHÔNG đụng ảnh, chỉ đổi tiêu đề ⇒ thân sửa KHÔNG có khoá ảnh; ảnh hiện có được giữ', async () => {
    const { api } = await edit({ anhDaiDien: OLD_URL });
    fill('Tiêu đề', 'Tên mới');
    clickSave();
    await screen.findByText('Đã lưu bài viết.');
    expect(patchBodies(api)).toStrictEqual([{ tieuDe: 'Tên mới' }]);
    expect(api.articles()[0].anhDaiDien).toBe(OLD_URL);
    expect(previewIn()).toHaveAttribute('src', OLD_URL);
  });

  it('ABI-08 "Gỡ ảnh" rồi Lưu ⇒ thân sửa CHỈ có `imageUploadId: null` (không thừa `trangThai`, `tieuDe`); xem trước biến mất; lưu lại ⇒ không còn thay đổi', async () => {
    const { api } = await edit({ anhDaiDien: OLD_URL });
    fireEvent.click(button('Gỡ ảnh'));
    clickSave();
    await screen.findByText('Đã lưu bài viết.');
    expect(patchBodies(api)).toStrictEqual([{ imageUploadId: null }]);
    expect(api.articles()[0].anhDaiDien).toBeNull();
    expect(previewIn()).toBeNull();
    expect(button('Chọn ảnh')).toBeVisible();

    clickSave();
    expect(
      await screen.findByText('Không có thay đổi nào để lưu.'),
    ).toBeVisible();
    expect(api.callsTo('update')).toHaveLength(1);
  });

  it('ABI-08 chọn tệp mới (thay) rồi Lưu ⇒ thân sửa CHỈ có mã mới; ảnh cũ `ChoXoa` ở phía máy chủ; xem trước là ảnh mới', async () => {
    const { api } = await edit({ anhDaiDien: null });
    pickImage();
    await uploaded(api);
    clickSave();
    await screen.findByText('Đã lưu bài viết.');
    expect(patchBodies(api)).toStrictEqual([
      { imageUploadId: api.images()[0].uploadId },
    ]);
    expect(previewIn()).toHaveAttribute('src', api.images()[0].url);

    // thay ảnh vừa lưu bằng ảnh khác
    pickImage();
    await uploaded(api, 2);
    clickSave();
    await waitFor(() => expect(api.callsTo('update')).toHaveLength(2));
    const [first, second] = api.images();
    expect(patchBodies(api)[1]).toStrictEqual({
      imageUploadId: second.uploadId,
    });
    await screen.findByText('Đã lưu bài viết.');
    expect(first.state).toBe('ChoXoa');
    expect(second.state).toBe('DaGan');
  });

  it('ABI-08 đổi cả ảnh và tiêu đề ⇒ thân sửa có đúng hai khoá', async () => {
    const { api } = await edit({ anhDaiDien: OLD_URL });
    fill('Tiêu đề', 'Tên khác');
    fireEvent.click(button('Gỡ ảnh'));
    clickSave();
    await screen.findByText('Đã lưu bài viết.');
    expect(patchBodies(api)).toStrictEqual([
      { tieuDe: 'Tên khác', imageUploadId: null },
    ]);
  });

  it('ABI-08 gỡ rồi chọn lại ⇒ gửi mã của lần chọn; chọn rồi gỡ ⇒ gửi null (đúng trạng thái cuối)', async () => {
    const { api } = await edit({ anhDaiDien: OLD_URL });
    fireEvent.click(button('Gỡ ảnh'));
    pickImage();
    await uploaded(api);
    clickSave();
    await screen.findByText('Đã lưu bài viết.');
    expect(patchBodies(api)[0]).toStrictEqual({
      imageUploadId: api.images()[0].uploadId,
    });

    pickImage();
    await uploaded(api, 2);
    fireEvent.click(button('Gỡ ảnh'));
    clickSave();
    await waitFor(() => expect(api.callsTo('update')).toHaveLength(2));
    expect(patchBodies(api)[1]).toStrictEqual({ imageUploadId: null });
  });

  it('ABI-08 bài chưa có ảnh: chọn rồi gỡ ⇒ "Không có thay đổi nào để lưu." và KHÔNG gọi sửa', async () => {
    const { api } = await edit({ anhDaiDien: null });
    pickImage();
    await uploaded(api);
    fireEvent.click(button('Gỡ ảnh'));
    clickSave();
    expect(
      await screen.findByText('Không có thay đổi nào để lưu.'),
    ).toBeVisible();
    expect(api.callsTo('update')).toHaveLength(0);
  });

  it('ABI-08 chỉ đổi trạng thái ⇒ thân chỉ có `trangThai`, ảnh không kéo theo khoá nào', async () => {
    const { api } = await edit({ anhDaiDien: OLD_URL });
    fireEvent.change(field('Trạng thái'), { target: { value: 'DaXuatBan' } });
    fill('Nội dung', 'Có nội dung');
    clickSave();
    await screen.findByText('Đã lưu bài viết.');
    expect(patchBodies(api)).toStrictEqual([
      { noiDung: 'Có nội dung', trangThai: 'DaXuatBan' },
    ]);
  });

  it('ABI-08 ảnh cũ chép từ cột cũ (không `https`): "Gỡ ảnh" vẫn gửi null', async () => {
    const { api } = await edit({ anhDaiDien: 'http://cu.example.test/a.jpg' });
    fireEvent.click(button('Gỡ ảnh'));
    clickSave();
    await screen.findByText('Đã lưu bài viết.');
    expect(patchBodies(api)).toStrictEqual([{ imageUploadId: null }]);
  });

  it('ABI-08 chọn ảnh khiến biểu mẫu "bẩn": rời trang bị hỏi "Rời khỏi trang?"; không có thay đổi thì rời thẳng', async () => {
    const { api, router } = await edit({ anhDaiDien: null });
    pickImage();
    await uploaded(api);
    void router.navigate('/admin/bai-viet');
    expect(
      await screen.findByRole('dialog', { name: 'Rời khỏi trang?' }),
    ).toBeVisible();
    expect(router.state.location.pathname).toBe('/admin/bai-viet/1');
  });
});

describe('lỗi khi lưu có ảnh (ABI-08)', () => {
  it('ABI-08 ảnh hết hạn (`ANH_TAI_LEN_KHONG_HOP_LE`) ⇒ câu riêng DƯỚI Ô ẢNH, nội dung đã nhập GIỮ NGUYÊN, tiêu điểm vào ô ảnh, không bài mới; chọn ảnh khác rồi lưu được', async () => {
    const { api } = create();
    fill('Tiêu đề', 'Bài nhập dở');
    fill('Nội dung', 'Nội dung nhập dở');
    pickImage();
    await uploaded(api);
    api.expireImage(api.images()[0].uploadId);
    clickSave();

    const alert = await within(imageGroup()).findByText(
      'Ảnh đã tải lên không còn dùng được. Hãy chọn lại ảnh.',
    );
    expect(alert).toBeVisible();
    expect(field('Tiêu đề')).toHaveValue('Bài nhập dở');
    expect(field('Nội dung')).toHaveValue('Nội dung nhập dở');
    expect(api.articles()).toEqual([]);
    expect(document.activeElement).toBe(button('Đổi ảnh'));
    expect(button('Đổi ảnh')).toHaveAttribute('aria-invalid', 'true');
    // lỗi thuộc ô ảnh nên KHÔNG hiện thêm dải báo chung cạnh nút Lưu
    expect(screen.queryByRole('alert')).toBeNull();

    pickImage();
    await uploaded(api, 2);
    expect(within(imageGroup()).queryByText(/không còn dùng được/)).toBeNull();
    expect(button('Đổi ảnh')).not.toHaveAttribute('aria-invalid');
    clickSave();
    await waitFor(() => expect(api.callsTo('create')).toHaveLength(2));
    expect(api.articles()[0].anhDaiDien).toBe(api.images()[1].url);
  });

  it('ABI-08 sửa bài: ảnh vừa tải rồi hết hạn ⇒ cùng câu; ảnh đang có của bài KHÔNG đổi ở máy chủ', async () => {
    const { api } = await edit({ anhDaiDien: OLD_URL });
    pickImage();
    await uploaded(api);
    api.expireImage(api.images()[0].uploadId);
    clickSave();
    await within(imageGroup()).findByText(
      'Ảnh đã tải lên không còn dùng được. Hãy chọn lại ảnh.',
    );
    expect(api.articles()[0].anhDaiDien).toBe(OLD_URL);
    expect(screen.getByText('Có thay đổi chưa lưu.')).toBeVisible();
  });

  it('ABI-08 mất quyền giữa chừng (Chi nhánh) ⇒ dải báo chung cạnh nút Lưu "Bạn không có quyền sửa bài viết.", nội dung giữ nguyên, ô ảnh không bị đánh dấu lỗi', async () => {
    const { api } = create();
    fill('Tiêu đề', 'Bài');
    pickImage();
    await uploaded(api);
    api.signInAsBranchAdmin('cn-1');
    clickSave();
    expect(
      await screen.findByText('Bạn không có quyền sửa bài viết.'),
    ).toBeVisible();
    expect(field('Tiêu đề')).toHaveValue('Bài');
    expect(button('Đổi ảnh')).not.toHaveAttribute('aria-invalid');
    expect(api.articles()).toEqual([]);
  });

  it('ABI-08 lưu lỗi vì ô khác (tiêu đề trống) ⇒ ảnh đã chọn vẫn còn, lần lưu sau gửi đúng mã đó', async () => {
    const { api } = create();
    pickImage();
    await uploaded(api);
    clickSave();
    await screen.findByText('Tiêu đề không được để trống và tối đa 255 ký tự.');
    expect(previewIn()).not.toBeNull();
    expect(api.callsTo('create')).toHaveLength(0);
    fill('Tiêu đề', 'Đã có tiêu đề');
    clickSave();
    await waitFor(() => expect(api.callsTo('create')).toHaveLength(1));
    expect(api.callsTo('create')[0].args[0]).toMatchObject({
      imageUploadId: api.images()[0].uploadId,
    });
  });

  it('ABI-08 khách (mất phiên) lưu có ảnh ⇒ dải báo chung, không trắng trang, nội dung giữ nguyên', async () => {
    const { api } = create();
    fill('Tiêu đề', 'Bài');
    pickImage();
    await uploaded(api);
    api.signOut();
    clickSave();
    await waitFor(() => expect(screen.getByRole('alert')).toBeVisible());
    expect(field('Tiêu đề')).toHaveValue('Bài');
    expect(api.articles()).toEqual([]);
  });

  it('ABI-08 tệp tải đúng tên người dùng chọn (không đổi tên)', async () => {
    const { api } = create();
    pickImage(
      makePicture({ name: 'phong-sot-xuat-huyet.png', type: 'image/png' }),
    );
    await uploaded(api);
    expect((api.callsTo('uploadArticleImage')[0].args[0] as File).name).toBe(
      'phong-sot-xuat-huyet.png',
    );
  });
});

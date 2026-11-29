import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import {
  ApiError,
  NetworkError,
  TimeoutError,
} from '../../../shared/api/errors';
import { makeDetail } from '../testing/article-fixtures';
import { createFakeArticleApi } from '../testing/fake-article-api';
import { clickSave, field, fill } from '../testing/form-helpers';
import {
  fileInput,
  imageGroup,
  makePicture,
  pickImage,
  TEN_MIB,
  UPLOADING_TEXT,
} from '../testing/image-files';
import { renderArticlePages } from '../testing/render-article-pages';

// article F4, ABI-08: ô "Ảnh đại diện" của biểu mẫu (PLAN 5.14, 2.4.55 b2): chọn tệp, kiểm LOẠI và DUNG LƯỢNG tại chỗ (sai thì báo ngay và KHÔNG gọi API),
// xem trước, gỡ ảnh, lỗi theo `maLoi`. Lỗi giữ nguyên nội dung đã nhập. Bản giả từ chối như máy chủ B4; dữ liệu giả.
const OLD_URL = 'https://anh.example.test/articles/cu.jpg';
const previewIn = (group: HTMLElement) =>
  within(group).queryByRole('img', { name: 'Xem trước ảnh đại diện' });
const button = (name: string | RegExp) =>
  within(imageGroup()).queryByRole('button', { name });
const choose = () => button(/^(Chọn ảnh|Đổi ảnh)$/)!;

function create() {
  const api = createFakeArticleApi();
  api.signInAs('QuanTriVien', 'qt-1');
  const view = renderArticlePages({ api, path: '/admin/bai-viet/moi' });
  return { api, ...view };
}

async function edit(overrides = {}) {
  const api = createFakeArticleApi([
    makeDetail({ baiVietId: '1', tieuDe: 'Sốt xuất huyết', ...overrides }),
  ]);
  api.signInAs('QuanTriVien', 'qt-1');
  const view = renderArticlePages({ api, path: '/admin/bai-viet/1' });
  await screen.findByRole('heading', { name: 'Sửa bài viết' });
  return { api, ...view };
}

describe('ô ảnh: trạng thái ban đầu (ABI-08)', () => {
  it('ABI-08 bài mới: nhóm "Ảnh đại diện" có gợi ý định dạng, nút "Chọn ảnh", KHÔNG có xem trước và KHÔNG có "Gỡ ảnh"; ô tệp chỉ nhận ba loại', () => {
    create();
    const group = imageGroup();
    expect(
      within(group).getByText(
        'JPG, PNG hoặc WebP, tối đa 10 MB. Không bắt buộc.',
      ),
    ).toBeVisible();
    expect(button('Chọn ảnh')).toBeVisible();
    expect(button('Gỡ ảnh')).toBeNull();
    expect(group.querySelector('img')).toBeNull();
    expect(fileInput()).toHaveAttribute('type', 'file');
    expect(fileInput()).toHaveAttribute(
      'accept',
      'image/jpeg,image/png,image/webp',
    );
    expect(screen.queryByText(UPLOADING_TEXT)).toBeNull();
  });

  it('ABI-08 bài đang sửa CÓ ảnh: xem trước ảnh hiện có (https), nút "Đổi ảnh" và "Gỡ ảnh"; chưa "có thay đổi chưa lưu"', async () => {
    await edit({ anhDaiDien: OLD_URL });
    const group = imageGroup();
    expect(previewIn(group)).toHaveAttribute('src', OLD_URL);
    expect(previewIn(group)).toHaveAttribute('loading', 'lazy');
    expect(button('Đổi ảnh')).toBeVisible();
    expect(button('Gỡ ảnh')).toBeVisible();
    expect(screen.getByText('Chưa có thay đổi nào.')).toBeVisible();
  });

  it('ABI-08 bài đang sửa CHƯA có ảnh: như bài mới', async () => {
    await edit({ anhDaiDien: null });
    expect(button('Chọn ảnh')).toBeVisible();
    expect(imageGroup().querySelector('img')).toBeNull();
  });

  it('ABI-08 ảnh hiện có không phải `https` (dữ liệu cũ) hay lỗi tải: khung dự phòng nhưng VẪN gỡ và đổi được', async () => {
    await edit({ anhDaiDien: 'http://cu.example.test/a.jpg' });
    expect(imageGroup().querySelector('img')).toBeNull();
    expect(button('Đổi ảnh')).toBeVisible();
    expect(button('Gỡ ảnh')).toBeVisible();
  });

  it('ABI-08 ảnh hiện có bị lỗi tải ⇒ khung dự phòng, nút vẫn còn', async () => {
    await edit({ anhDaiDien: OLD_URL });
    fireEvent.error(previewIn(imageGroup())!);
    expect(imageGroup().querySelector('img')).toBeNull();
    expect(button('Gỡ ảnh')).toBeVisible();
  });

  it('ABI-08 nhãn và mô tả: nhóm có tên "Ảnh đại diện"; nút chọn được mô tả bởi dòng gợi ý', () => {
    create();
    const describedBy = choose().getAttribute('aria-describedby') ?? '';
    const hint = within(imageGroup()).getByText(/^JPG, PNG hoặc WebP/);
    expect(describedBy.split(' ')).toContain(hint.id);
  });
});

describe('ô ảnh: chọn tệp và xem trước (ABI-08)', () => {
  it('ABI-08 chọn tệp hợp lệ ⇒ tải NGAY (một lời gọi, đúng tệp), xem trước đúng ảnh máy chủ trả về, hiện "Đổi ảnh" và "Gỡ ảnh", biểu mẫu thành "có thay đổi chưa lưu"', async () => {
    const { api } = create();
    const file = makePicture({ name: 'sot.jpg' });
    pickImage(file);

    await waitFor(() => expect(previewIn(imageGroup())).not.toBeNull());
    expect(api.callsTo('uploadArticleImage')).toHaveLength(1);
    expect(api.callsTo('uploadArticleImage')[0].args[0]).toBe(file);
    expect(previewIn(imageGroup())).toHaveAttribute('src', api.images()[0].url);
    expect(button('Đổi ảnh')).toBeVisible();
    expect(button('Gỡ ảnh')).toBeVisible();
    expect(screen.queryByText(UPLOADING_TEXT)).toBeNull();
    expect(screen.getByText('Có thay đổi chưa lưu.')).toBeVisible();
  });

  it('ABI-08 trong lúc tải: hiện "Đang tải ảnh lên…", khoá nút chọn, "Gỡ ảnh" và ô tệp, khoá nút Lưu; tải xong thì mở lại', async () => {
    const { api } = await edit({ anhDaiDien: OLD_URL });
    const gate = api.hold('uploadArticleImage');
    pickImage();

    expect(await screen.findByText(UPLOADING_TEXT)).toBeVisible();
    expect(choose()).toBeDisabled();
    expect(button('Gỡ ảnh')).toBeDisabled();
    expect(fileInput()).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Lưu' })).toBeDisabled();
    // trong lúc chờ vẫn là ảnh cũ
    expect(previewIn(imageGroup())).toHaveAttribute('src', OLD_URL);

    await act(async () => gate.release());
    await waitFor(() => expect(screen.queryByText(UPLOADING_TEXT)).toBeNull());
    expect(choose()).toBeEnabled();
    expect(button('Gỡ ảnh')).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Lưu' })).toBeEnabled();
    expect(previewIn(imageGroup())).toHaveAttribute('src', api.images()[0].url);
  });

  it('ABI-08 đổi ảnh: tệp mới thay xem trước cũ', async () => {
    const { api } = await edit({ anhDaiDien: OLD_URL });
    pickImage();
    await waitFor(() =>
      expect(previewIn(imageGroup())).not.toHaveAttribute('src', OLD_URL),
    );
    expect(previewIn(imageGroup())).toHaveAttribute('src', api.images()[0].url);
  });

  it('ABI-08 chọn lại liên tiếp: hai lần tải ⇒ xem trước là ảnh của lần sau', async () => {
    const { api } = create();
    pickImage(makePicture({ name: 'a.jpg' }));
    await waitFor(() => expect(previewIn(imageGroup())).not.toBeNull());
    pickImage(makePicture({ name: 'b.jpg' }));
    await waitFor(() =>
      expect(previewIn(imageGroup())).toHaveAttribute(
        'src',
        api.images()[1].url,
      ),
    );
    expect(api.callsTo('uploadArticleImage')).toHaveLength(2);
  });

  it('ABI-08 ảnh vừa tải mà trình duyệt không hiển thị được ⇒ khung dự phòng, vẫn gỡ được', async () => {
    create();
    pickImage();
    await waitFor(() => expect(previewIn(imageGroup())).not.toBeNull());
    fireEvent.error(previewIn(imageGroup())!);
    expect(imageGroup().querySelector('img')).toBeNull();
    expect(button('Gỡ ảnh')).toBeVisible();
  });

  it('ABI-08 bấm nút "Chọn ảnh" mở hộp chọn tệp (gọi `click` của ô tệp ẩn)', () => {
    create();
    const click = vi.spyOn(fileInput(), 'click');
    fireEvent.click(choose());
    expect(click).toHaveBeenCalledTimes(1);
  });
});

describe('ô ảnh: kiểm tại chỗ KHÔNG gọi API (ABI-08)', () => {
  it.each([
    ['GIF', makePicture({ type: 'image/gif' })],
    ['PDF', makePicture({ name: 'a.pdf', type: 'application/pdf' })],
    ['không khai loại', makePicture({ type: '' })],
  ])(
    'ABI-08 tệp %s ⇒ báo ngay dưới ô "Chỉ nhận ảnh JPG, PNG hoặc WebP.", 0 lời gọi tải, ô ảnh không đổi',
    (_name, file) => {
      const { api } = create();
      pickImage(file);
      expect(within(imageGroup()).getByRole('alert')).toHaveTextContent(
        'Chỉ nhận ảnh JPG, PNG hoặc WebP.',
      );
      expect(api.callsTo('uploadArticleImage')).toHaveLength(0);
      expect(screen.queryByText(UPLOADING_TEXT)).toBeNull();
      expect(imageGroup().querySelector('img')).toBeNull();
      expect(button('Chọn ảnh')).toBeEnabled();
    },
  );

  it('ABI-08 quá 10 MB (10 MiB + 1 byte) ⇒ "Ảnh không được vượt quá 10 MB.", 0 lời gọi; đúng 10 MiB thì tải', async () => {
    const { api } = create();
    pickImage(makePicture({ size: TEN_MIB + 1 }));
    expect(within(imageGroup()).getByRole('alert')).toHaveTextContent(
      'Ảnh không được vượt quá 10 MB.',
    );
    expect(api.callsTo('uploadArticleImage')).toHaveLength(0);

    pickImage(makePicture({ size: TEN_MIB }));
    await waitFor(() => expect(previewIn(imageGroup())).not.toBeNull());
    expect(api.callsTo('uploadArticleImage')).toHaveLength(1);
    expect(within(imageGroup()).queryByRole('alert')).toBeNull();
  });

  it('ABI-08 lỗi tại chỗ không làm mất ảnh đang có và không làm bẩn biểu mẫu', async () => {
    const { api } = await edit({ anhDaiDien: OLD_URL });
    pickImage(makePicture({ type: 'image/gif' }));
    expect(previewIn(imageGroup())).toHaveAttribute('src', OLD_URL);
    expect(screen.getByText('Chưa có thay đổi nào.')).toBeVisible();
    expect(api.callsTo('uploadArticleImage')).toHaveLength(0);
  });

  it('ABI-08 chọn tệp đúng sau lần sai ⇒ lỗi cũ biến mất', async () => {
    create();
    pickImage(makePicture({ type: 'image/gif' }));
    expect(within(imageGroup()).getByRole('alert')).toBeVisible();
    pickImage();
    await waitFor(() => expect(previewIn(imageGroup())).not.toBeNull());
    expect(within(imageGroup()).queryByRole('alert')).toBeNull();
  });
});

describe('ô ảnh: gỡ ảnh (ABI-08)', () => {
  it('ABI-08 "Gỡ ảnh" ở bài có ảnh ⇒ mất xem trước, còn nút "Chọn ảnh", tiêu điểm về nút chọn, biểu mẫu thành "có thay đổi chưa lưu"; KHÔNG gọi API nào', async () => {
    const { api } = await edit({ anhDaiDien: OLD_URL });
    fireEvent.click(button('Gỡ ảnh')!);
    expect(previewIn(imageGroup())).toBeNull();
    expect(button('Gỡ ảnh')).toBeNull();
    expect(button('Chọn ảnh')).toBeVisible();
    expect(document.activeElement).toBe(button('Chọn ảnh'));
    expect(screen.getByText('Có thay đổi chưa lưu.')).toBeVisible();
    expect(api.calls.filter((call) => call.method !== 'get')).toEqual([]);
  });

  it('ABI-08 gỡ ảnh vừa chọn ở bài chưa có ảnh ⇒ trở về như chưa từng chọn, KHÔNG "có thay đổi chưa lưu"', async () => {
    await edit({ anhDaiDien: null });
    pickImage();
    await waitFor(() => expect(previewIn(imageGroup())).not.toBeNull());
    expect(screen.getByText('Có thay đổi chưa lưu.')).toBeVisible();
    fireEvent.click(button('Gỡ ảnh')!);
    expect(screen.getByText('Chưa có thay đổi nào.')).toBeVisible();
  });

  it('ABI-08 gỡ ảnh xoá luôn lỗi đang hiện của ô', async () => {
    const { api } = await edit({ anhDaiDien: OLD_URL });
    api.failNext('uploadArticleImage', new NetworkError());
    pickImage();
    await within(imageGroup()).findByRole('alert');
    fireEvent.click(button('Gỡ ảnh')!);
    expect(within(imageGroup()).queryByRole('alert')).toBeNull();
  });

  it('ABI-08 gỡ rồi chọn lại ảnh khác ⇒ xem trước là ảnh mới', async () => {
    const { api } = await edit({ anhDaiDien: OLD_URL });
    fireEvent.click(button('Gỡ ảnh')!);
    pickImage();
    await waitFor(() => expect(previewIn(imageGroup())).not.toBeNull());
    expect(previewIn(imageGroup())).toHaveAttribute('src', api.images()[0].url);
  });
});

describe('ô ảnh: lỗi theo `maLoi` (ABI-08)', () => {
  const failures: [string, unknown, string][] = [
    [
      'ANH_KHONG_HOP_LE',
      new ApiError(400, { maLoi: 'ANH_KHONG_HOP_LE', thongBao: 'x' }),
      'Ảnh phải là JPEG, PNG hoặc WebP tĩnh, tối đa 10 MB và 25 megapixel.',
    ],
    [
      'DU_LIEU_QUA_LON (413)',
      new ApiError(413, { maLoi: 'DU_LIEU_QUA_LON', thongBao: 'x' }),
      'Ảnh không được vượt quá 10 MB.',
    ],
    [
      'ANH_KHONG_THE_TOI_UU (422)',
      new ApiError(422, { maLoi: 'ANH_KHONG_THE_TOI_UU', thongBao: 'x' }),
      'Không thể tối ưu ảnh xuống 2 MB trong giới hạn chất lượng. Hãy chọn ảnh khác.',
    ],
    [
      'XU_LY_ANH_HET_THOI_GIAN (422)',
      new ApiError(422, { maLoi: 'XU_LY_ANH_HET_THOI_GIAN', thongBao: 'x' }),
      'Xử lý ảnh quá lâu. Hãy chọn ảnh nhỏ hơn.',
    ],
    [
      'LOI_HE_THONG (503)',
      new ApiError(503, { maLoi: 'LOI_HE_THONG', thongBao: 'x' }),
      'Tính năng tải ảnh hiện chưa sẵn sàng. Vui lòng thử lại sau hoặc lưu bài viết không kèm ảnh.',
    ],
    [
      'KHONG_DU_QUYEN (403)',
      new ApiError(403, { maLoi: 'KHONG_DU_QUYEN', thongBao: 'x' }),
      'Bạn không có quyền tải ảnh lên.',
    ],
    [
      'mất mạng',
      new NetworkError(),
      'Không có kết nối mạng. Vui lòng kiểm tra và thử lại.',
    ],
    [
      'hết giờ',
      new TimeoutError(),
      'Yêu cầu mất quá nhiều thời gian. Vui lòng thử lại.',
    ],
    [
      'mã lạ',
      new ApiError(400, { maLoi: 'MA_LA', thongBao: 'x' }),
      'Không tải được ảnh lên. Vui lòng thử lại.',
    ],
  ];

  it.each(failures)(
    'ABI-08 %s ⇒ câu riêng dưới ô, GIỮ NGUYÊN nội dung đã nhập, ảnh cũ không đổi, thử lại được',
    async (_name, error, text) => {
      const { api } = await edit({
        anhDaiDien: OLD_URL,
        noiDung: 'Nội dung đã nhập',
      });
      fill('Tiêu đề', 'Tiêu đề đang gõ dở');
      api.failNext('uploadArticleImage', error);
      pickImage();

      const alert = await within(imageGroup()).findByRole('alert');
      expect(alert).toHaveTextContent(text);
      expect(field('Tiêu đề')).toHaveValue('Tiêu đề đang gõ dở');
      expect(field('Nội dung')).toHaveValue('Nội dung đã nhập');
      expect(previewIn(imageGroup())).toHaveAttribute('src', OLD_URL);
      expect(screen.queryByText(UPLOADING_TEXT)).toBeNull();
      expect(choose()).toBeEnabled();
      expect(screen.getByRole('button', { name: 'Lưu' })).toBeEnabled();

      pickImage();
      await waitFor(() =>
        expect(previewIn(imageGroup())).not.toHaveAttribute('src', OLD_URL),
      );
      expect(within(imageGroup()).queryByRole('alert')).toBeNull();
    },
  );

  it('ABI-08 lỗi tải ở bài mới: ô vẫn trống, không có xem trước, không "Gỡ ảnh"', async () => {
    const { api } = create();
    api.failNext(
      'uploadArticleImage',
      new ApiError(400, { maLoi: 'ANH_KHONG_HOP_LE', thongBao: 'x' }),
    );
    pickImage();
    await within(imageGroup()).findByRole('alert');
    expect(imageGroup().querySelector('img')).toBeNull();
    expect(button('Gỡ ảnh')).toBeNull();
    expect(button('Chọn ảnh')).toBeEnabled();
  });

  it('ABI-08 bản giả từ chối thật như máy chủ: khách (401) và Chi nhánh (403) nhận câu theo mã, không câu của thao tác lưu', async () => {
    const { api } = create();
    api.signInAsBranchAdmin('cn-1');
    pickImage();
    expect(await within(imageGroup()).findByRole('alert')).toHaveTextContent(
      'Bạn không có quyền tải ảnh lên.',
    );
    api.signOut();
    pickImage();
    await waitFor(() =>
      expect(within(imageGroup()).getByRole('alert')).toHaveTextContent(
        'Không tải được ảnh lên. Vui lòng thử lại.',
      ),
    );
  });
});

describe('ô ảnh: chống chạy đua và khoá (ABI-08)', () => {
  it('ABI-08 hai lần chọn trong MỘT khung hình (chốt đồng bộ) ⇒ đúng một lời gọi tải', async () => {
    const { api } = create();
    const gate = api.hold('uploadArticleImage');
    pickImage(makePicture({ name: 'a.jpg' }));
    pickImage(makePicture({ name: 'b.jpg' }));
    await act(async () => gate.release());
    await waitFor(() => expect(previewIn(imageGroup())).not.toBeNull());
    expect(api.callsTo('uploadArticleImage')).toHaveLength(1);
    expect((api.callsTo('uploadArticleImage')[0].args[0] as File).name).toBe(
      'a.jpg',
    );
  });

  it('ABI-08 gửi biểu mẫu (phím Enter) trong lúc tải ảnh ⇒ KHÔNG lưu', async () => {
    const { api, container } = create();
    fill('Tiêu đề', 'Bài có ảnh');
    const gate = api.hold('uploadArticleImage');
    pickImage();
    await screen.findByText(UPLOADING_TEXT);
    fireEvent.submit(container.querySelector('form')!);
    expect(api.callsTo('create')).toHaveLength(0);
    await act(async () => gate.release());
    await waitFor(() => expect(screen.queryByText(UPLOADING_TEXT)).toBeNull());
  });

  it('ABI-08 rời trang giữa lúc tải ⇒ lời gọi bị huỷ, kết quả muộn bị bỏ: không ghi ảnh, không báo lỗi', async () => {
    const { api, unmount } = create();
    const gate = api.hold('uploadArticleImage');
    pickImage();
    await screen.findByText(UPLOADING_TEXT);
    unmount();
    await act(async () => gate.release());
    expect(api.images()).toEqual([]);
  });

  it('ABI-08 đang LƯU (giữ lời gọi bằng `hold`) ⇒ nút "Chọn ảnh", "Đổi ảnh", "Gỡ ảnh" và ô tệp đều bị khoá; lưu xong thì mở lại', async () => {
    const { api } = await edit({ anhDaiDien: OLD_URL });
    fill('Tiêu đề', 'Tên mới');
    const gate = api.hold('update');
    clickSave();
    await screen.findByRole('button', { name: 'Đang lưu…' });

    expect(choose()).toBeDisabled();
    expect(button('Gỡ ảnh')).toBeDisabled();
    expect(fileInput()).toBeDisabled();
    // bấm vào nút đã khoá không làm gì
    fireEvent.click(button('Gỡ ảnh')!);
    expect(previewIn(imageGroup())).toHaveAttribute('src', OLD_URL);

    await act(async () => gate.release());
    await screen.findByText('Đã lưu bài viết.');
    expect(choose()).toBeEnabled();
    expect(button('Gỡ ảnh')).toBeEnabled();
    expect(fileInput()).toBeEnabled();
  });

  it('ABI-08 đang LƯU bài mới (`create` giữ lơ lửng) ⇒ ô ảnh bị khoá', async () => {
    const { api } = create();
    fill('Tiêu đề', 'Bài mới');
    const gate = api.hold('create');
    clickSave();
    await screen.findByRole('button', { name: 'Đang lưu…' });
    expect(choose()).toBeDisabled();
    expect(fileInput()).toBeDisabled();
    await act(async () => gate.release());
  });
});

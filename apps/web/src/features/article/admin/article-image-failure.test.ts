import {
  ApiError,
  NetworkError,
  RequestAbortedError,
  TimeoutError,
  UnexpectedResponseError,
} from '../../../shared/api/errors';
import { errorMessageFor } from '../../../shared/api/error-message';
import { describeImageFailure } from './article-image-failure';

// article F4, ABI-08 (phần chữ lỗi tải ảnh): MỖI `maLoi` một câu riêng, chọn theo MÃ (không theo `thongBao` hay mã HTTP). Chữ theo bảng đã duyệt (PLAN 5.8, TRACKING 3.11).
const api = (status: number, maLoi: string, thongBao = 'bất kỳ') =>
  new ApiError(status, { maLoi, thongBao });

const EXPECTED: [string, number, string][] = [
  [
    'ANH_KHONG_HOP_LE',
    400,
    'Ảnh phải là JPEG, PNG hoặc WebP tĩnh, tối đa 10 MB và 25 megapixel.',
  ],
  ['DU_LIEU_QUA_LON', 413, 'Ảnh không được vượt quá 10 MB.'],
  [
    'ANH_KHONG_THE_TOI_UU',
    422,
    'Không thể tối ưu ảnh xuống 2 MB trong giới hạn chất lượng. Hãy chọn ảnh khác.',
  ],
  ['XU_LY_ANH_HET_THOI_GIAN', 422, 'Xử lý ảnh quá lâu. Hãy chọn ảnh nhỏ hơn.'],
  [
    'LOI_HE_THONG',
    503,
    'Tính năng tải ảnh hiện chưa sẵn sàng. Vui lòng thử lại sau hoặc lưu bài viết không kèm ảnh.',
  ],
  ['KHONG_DU_QUYEN', 403, 'Bạn không có quyền tải ảnh lên.'],
];

describe('describeImageFailure (ABI-08)', () => {
  it.each(EXPECTED)(
    'ABI-08 %s (HTTP %i) ⇒ đúng câu đã duyệt',
    (code, status, text) => {
      expect(describeImageFailure(api(status, code))).toBe(text);
    },
  );

  it('ABI-08 413 `DU_LIEU_QUA_LON` KHÔNG ra chữ của mã khác (cụ thể không phải chữ của ANH_KHONG_HOP_LE, và khác mọi câu còn lại)', () => {
    const tooBig = describeImageFailure(api(413, 'DU_LIEU_QUA_LON'));
    const others = EXPECTED.filter(([code]) => code !== 'DU_LIEU_QUA_LON').map(
      ([code, status]) => describeImageFailure(api(status, code)),
    );
    expect(others).not.toContain(tooBig);
    expect(tooBig).toContain('10 MB');
    expect(tooBig).not.toContain('megapixel');
  });

  it('ABI-08 `ANH_QUA_DUNG_LUONG` (không phát qua HTTP nhưng PLAN 5.8 có liệt kê) cùng câu "quá 10 MB" với 413', () => {
    expect(describeImageFailure(api(413, 'ANH_QUA_DUNG_LUONG'))).toBe(
      describeImageFailure(api(413, 'DU_LIEU_QUA_LON')),
    );
  });

  it('ABI-08 mọi câu của MÃ khác nhau đều riêng biệt (trừ cặp 10 MB ở trên)', () => {
    const texts = EXPECTED.map(([code, status]) =>
      describeImageFailure(api(status, code)),
    );
    expect(new Set(texts).size).toBe(EXPECTED.length);
  });

  it('ABI-08 503 và 504 cùng mã `LOI_HE_THONG` ⇒ cùng câu (chọn theo mã, không theo mã HTTP)', () => {
    expect(describeImageFailure(api(504, 'LOI_HE_THONG'))).toBe(
      describeImageFailure(api(503, 'LOI_HE_THONG')),
    );
  });

  it('ABI-08 chọn theo MÃ, không theo `thongBao` của máy chủ', () => {
    expect(
      describeImageFailure(api(413, 'DU_LIEU_QUA_LON', 'Câu của máy chủ')),
    ).toBe('Ảnh không được vượt quá 10 MB.');
  });

  it('ABI-08 mạng và hết giờ dùng câu chung của `shared/`', () => {
    expect(describeImageFailure(new NetworkError())).toBe(
      errorMessageFor(new NetworkError()),
    );
    expect(describeImageFailure(new TimeoutError())).toBe(
      errorMessageFor(new TimeoutError()),
    );
    expect(describeImageFailure(new NetworkError())).not.toBe(
      describeImageFailure(new TimeoutError()),
    );
  });

  it.each([
    ['mã lạ', api(400, 'MA_LA')],
    ['mã trùng tên thuộc tính của đối tượng', api(400, 'constructor')],
    ['mã trùng `__proto__`', api(400, '__proto__')],
    ['thân sai hình dạng', new UnexpectedResponseError(502)],
    ['Error thường', new Error('x')],
    ['chuỗi', 'lỗi'],
    ['undefined', undefined],
    ['bị huỷ', new RequestAbortedError()],
  ])('ABI-08 %s ⇒ câu chung "Không tải được ảnh lên"', (_name, error) => {
    expect(describeImageFailure(error)).toBe(
      'Không tải được ảnh lên. Vui lòng thử lại.',
    );
  });
});

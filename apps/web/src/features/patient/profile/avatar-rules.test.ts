import {
  GENERIC_ERROR_MESSAGE,
  NETWORK_ERROR_MESSAGE,
  TIMEOUT_ERROR_MESSAGE,
} from '../../../shared/api/error-message';
import {
  ApiError,
  NetworkError,
  RequestAbortedError,
  TimeoutError,
  UnexpectedResponseError,
} from '../../../shared/api/errors';
import { checkAvatarFile, describeAvatarError } from './avatar-rules';
import { SYSTEM_MESSAGE } from './profile-errors';

// Luật tệp và câu lỗi của ảnh đại diện (ảnh đại diện PR2; kế hoạch mục 5.1). Mã ca PW-nn là [đề xuất].
const FIVE_MB = 5 * 1024 * 1024;
const apiFailure = (status: number, maLoi: string) =>
  new ApiError(status, { maLoi, thongBao: 'câu của API' });

describe('checkAvatarFile', () => {
  it.each(['image/jpeg', 'image/png', 'image/webp'])(
    'PW-89 %s tối đa đúng 5 MB thì qua',
    (type) => {
      expect(checkAvatarFile({ type, size: FIVE_MB })).toBeNull();
      expect(checkAvatarFile({ type, size: FIVE_MB + 1 })).toBe(
        'Ảnh không được vượt quá 5 MB.',
      );
    },
  );

  it('PW-89 sai loại báo trước dung lượng', () => {
    expect(checkAvatarFile({ type: 'image/gif', size: FIVE_MB + 1 })).toBe(
      'Chỉ chấp nhận ảnh JPG, PNG hoặc WebP.',
    );
  });
});

describe('describeAvatarError', () => {
  it('PW-90 bị huỷ hoặc 401 ⇒ không báo gì (phiên đã hết, nơi khác xử lý)', () => {
    expect(describeAvatarError(new RequestAbortedError())).toBeNull();
    expect(
      describeAvatarError(apiFailure(401, 'PHIEN_HET_HIEU_LUC')),
    ).toBeNull();
  });

  it.each([
    ['400 mã khác', apiFailure(400, 'MA_LA'), GENERIC_ERROR_MESSAGE],
    ['500', apiFailure(500, 'LOI_HE_THONG'), SYSTEM_MESSAGE],
    ['504 HTML', new UnexpectedResponseError(504), SYSTEM_MESSAGE],
    [
      '200 không phải JSON',
      new UnexpectedResponseError(200),
      GENERIC_ERROR_MESSAGE,
    ],
    ['mất mạng', new NetworkError(), NETWORK_ERROR_MESSAGE],
    ['quá giờ', new TimeoutError(), TIMEOUT_ERROR_MESSAGE],
    ['lỗi lạ', new Error('x'), GENERIC_ERROR_MESSAGE],
  ])('PW-90 %s', (_name, error, message) => {
    expect(describeAvatarError(error)).toBe(message);
  });
});

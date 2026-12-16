import { ServerCrash, WifiOff } from 'lucide-react';
import {
  ApiError,
  NetworkError,
  RequestAbortedError,
  TimeoutError,
  UnexpectedResponseError,
} from '../api/errors';
import {
  ERROR_VARIANTS,
  errorVariantOf,
  isSystemFailure,
  pageFailureOf,
  pageMessageFor,
} from './error-variant';

// DUX4-01 đến 07 (doctor UX4, G18, T9): chọn biến thể chữ của màn lỗi 500 theo LOẠI lỗi (`instanceof`), không đọc thông điệp.
// Hai biến thể theo T9: sự cố hệ thống; mất kết nối HOẶC quá thời gian (cùng một tiêu đề, câu khác nhau).

describe('errorVariantOf', () => {
  it('DUX4-01 NetworkError là biến thể mạng', () => {
    expect(errorVariantOf(new NetworkError())).toBe('connection');
  });

  it('DUX4-02 TimeoutError cũng là biến thể mạng (cùng tiêu đề với mất kết nối)', () => {
    expect(errorVariantOf(new TimeoutError())).toBe('connection');
  });

  it('DUX4-03 lỗi phía máy chủ (5xx, LOI_HE_THONG, mã lạ, phản hồi không phải JSON) là sự cố hệ thống', () => {
    const body = { thongBao: 'bí mật', requestId: 'r-1' };
    expect(
      errorVariantOf(new ApiError(500, { maLoi: 'LOI_HE_THONG', ...body })),
    ).toBe('system');
    expect(errorVariantOf(new ApiError(418, { maLoi: 'MA_LA', ...body }))).toBe(
      'system',
    );
    expect(errorVariantOf(new UnexpectedResponseError(502))).toBe('system');
  });

  it('DUX4-04 lỗi không phân loại được (Error thường, chuỗi, số, null, undefined, đối tượng trơn) là sự cố hệ thống', () => {
    for (const value of [
      new Error('x'),
      new TypeError('Failed to fetch dynamically imported module'),
      'chuỗi',
      42,
      null,
      undefined,
      {},
      { message: 'SELECT 1' },
    ]) {
      expect(errorVariantOf(value)).toBe('system');
    }
  });

  it('DUX4-05 RequestAbortedError không phải lỗi mạng (khối lỗi nhỏ tự bỏ qua nó, màn cả trang coi như lỗi hệ thống)', () => {
    expect(errorVariantOf(new RequestAbortedError())).toBe('system');
  });
});

describe('ERROR_VARIANTS', () => {
  it('DUX4-06 hai biến thể có icon và tiêu đề riêng, đúng chữ đã duyệt (T9: sự cố hệ thống; mất kết nối hoặc quá thời gian)', () => {
    const { system, connection } = ERROR_VARIANTS;
    expect(system.icon).toBe(ServerCrash);
    expect(connection.icon).toBe(WifiOff);
    expect(system.title).toBe('Hệ thống đang gặp sự cố');
    expect(connection.title).toBe('Không kết nối được tới hệ thống');
  });
});

describe('pageMessageFor', () => {
  it('DUX4-07 ba câu trên màn cả trang (hệ thống, mất mạng, quá thời gian) khác nhau và không rỗng; không in thông điệp của lỗi', () => {
    const system = pageMessageFor(
      new ApiError(500, {
        maLoi: 'LOI_HE_THONG',
        thongBao: 'SELECT * FROM tai_khoan',
      }),
    );
    const network = pageMessageFor(new NetworkError());
    const timeout = pageMessageFor(new TimeoutError());

    for (const text of [system, network, timeout]) {
      expect(text.trim()).not.toBe('');
      expect(text).not.toMatch(/SELECT|tai_khoan|LOI_HE_THONG/);
    }
    expect(new Set([system, network, timeout]).size).toBe(3);
    // Ghim câu nào ứng với lỗi nào (nếu chỉ so "khác nhau" thì hoán hai câu vẫn qua)
    expect(system).toMatch(/thử lại sau ít phút/);
    expect(network).toMatch(/kết nối mạng/);
    expect(timeout).toMatch(/quá nhiều thời gian/);
    expect(pageMessageFor(new Error('bất kỳ'))).toBe(system);
    expect(pageMessageFor(null)).toBe(system);
  });
});

// MLB-06, MLB-07 [đề xuất] (chốt 16/12/2026): lỗi nào đủ nặng để thay cả vùng nội dung bằng màn lỗi lớn.
const apiError = (status: number, maLoi: string) =>
  new ApiError(status, { maLoi, thongBao: 'x' });

describe('isSystemFailure', () => {
  it('MLB-06 mất mạng, quá thời gian, 5xx, LOI_HE_THONG, phản hồi lạ là lỗi hệ thống hay kết nối', () => {
    for (const error of [
      new NetworkError(),
      new TimeoutError(),
      new UnexpectedResponseError(200),
      apiError(500, 'LOI_HE_THONG'),
      apiError(503, 'MA_LA'),
      apiError(400, 'LOI_HE_THONG'),
    ])
      expect(isSystemFailure(error)).toBe(true);
  });

  it('MLB-06 lỗi nghiệp vụ (4xx theo maLoi), yêu cầu đã huỷ và lỗi lạ thì KHÔNG', () => {
    for (const value of [
      apiError(400, 'DU_LIEU_KHONG_HOP_LE'),
      apiError(401, 'PHIEN_HET_HAN'),
      apiError(403, 'KHONG_DU_QUYEN'),
      apiError(404, 'KHONG_TIM_THAY'),
      apiError(429, 'QUA_NHIEU_YEU_CAU'),
      new RequestAbortedError(),
      new Error('x'),
      null,
      undefined,
    ])
      expect(isSystemFailure(value)).toBe(false);
  });
});

describe('pageFailureOf', () => {
  const failed = (error: unknown) => ({ status: 'error' as const, error });
  const offline = new NetworkError();

  it('MLB-07 MỌI nguồn hỏng vì hệ thống hay kết nối ⇒ lỗi của nguồn đầu', () => {
    expect(
      pageFailureOf([failed(offline), failed(apiError(500, 'LOI_HE_THONG'))]),
    ).toEqual({ error: offline });
  });

  it('MLB-07 còn một nguồn đang tải, đã có dữ liệu hay lỗi nghiệp vụ, hoặc không có nguồn nào ⇒ null', () => {
    for (const other of [
      { status: 'loading' as const },
      { status: 'ready' as const, data: 0 },
      failed(apiError(403, 'KHONG_DU_QUYEN')),
    ]) {
      expect(pageFailureOf([failed(offline), other])).toBeNull();
      expect(pageFailureOf([other, failed(offline)])).toBeNull();
    }
    expect(pageFailureOf([])).toBeNull();
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  BOOKING_RETURN_KEY,
  BOOKING_RETURN_MAX_AGE_MS,
  clearBookingReturn,
  isSameOwner,
  ownerLabel,
  readBookingReturn,
  readBookingReturnPath,
  rememberBookingReturn,
  type BookingReturnInput,
} from './booking-return';

// Đường quay lại đặt lịch sau khi nạp ví (13/12/2026; 14/12/2026: về THẲNG Bước 5, nhớ cả hồ sơ người khám và lý do khám): mô-đun nhớ ở `sessionStorage`.
// Mã ca QLN-xx là [đề xuất] (chưa có trong PLAN). Kho coi là dữ liệu KHÔNG TIN ĐƯỢC khi đọc.
const NOW = Date.parse('2026-12-13T03:00:00.000Z');
const CHOICE = { groupId: '3', serviceId: '17' };
const HO_TEN = 'Nguyễn Thị Bệnh Nhân Mẫu';
const LY_DO = 'đau ngực dữ dội, khó thở về đêm';
const LABEL = ownerLabel(HO_TEN) ?? '';
const STEP5 = '/dat-lich/xac-nhan?khungGioId=5&nhomId=3&dichVuId=17';
const stored = () => window.sessionStorage.getItem(BOOKING_RETURN_KEY);

const input = (
  patch: Partial<BookingReturnInput> = {},
): BookingReturnInput => ({
  khungGioId: '5',
  choice: CHOICE,
  hoSoNguoiThanId: null,
  lyDoKham: null,
  hoTen: HO_TEN,
  ...patch,
});
const remember = (patch: Partial<BookingReturnInput> = {}, nowMs = NOW) =>
  rememberBookingReturn(input(patch), nowMs);

// Ghi tay thẳng vào kho, như người dùng sửa bằng công cụ của trình duyệt
const tamper = (value: unknown) =>
  window.sessionStorage.setItem(
    BOOKING_RETURN_KEY,
    typeof value === 'string' ? value : JSON.stringify(value),
  );
const valid = (patch: Record<string, unknown> = {}) => ({
  khungGioId: '5',
  nhomId: '3',
  dichVuId: '17',
  hoSoNguoiThanId: null,
  lyDoKham: null,
  chuSoHuu: LABEL,
  luuLuc: NOW,
  ...patch,
});
// Bản hợp lệ nhưng thiếu hẳn một khoá
const without = (key: string) =>
  Object.fromEntries(Object.entries(valid()).filter(([name]) => name !== key));

// Kho giả đếm lời gọi (thay `window.sessionStorage` bằng getter giả): chứng minh "không ghi, không xoá" chắc chắn hơn việc chỉ nhìn `length`, và không đụng nguyên mẫu `Storage` của happy-dom
function stubStorage(
  items: Record<string, string> = {},
  overrides: Partial<Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>> = {},
) {
  const api = {
    getItem: vi.fn((key: string) => items[key] ?? null),
    setItem: vi.fn((key: string, value: string) => {
      items[key] = value;
    }),
    removeItem: vi.fn((key: string) => {
      delete items[key];
    }),
    ...overrides,
  };
  vi.spyOn(window, 'sessionStorage', 'get').mockReturnValue(
    api as unknown as Storage,
  );
  return api;
}

beforeEach(() => window.sessionStorage.clear());
afterEach(() => {
  vi.restoreAllMocks();
  window.sessionStorage.clear();
});

describe('QLN-01 ghi rồi đọc ra đúng đường dẫn Bước 5', () => {
  it('QLN-01 có nhóm và dịch vụ ⇒ `/dat-lich/xac-nhan?khungGioId=5&nhomId=3&dichVuId=17` (Bước 5, KHÔNG phải Bước 4)', () => {
    remember();
    expect(readBookingReturnPath(HO_TEN, NOW)).toBe(STEP5);
  });

  it('QLN-01 lối vào không qua Bước 3 (không có lựa chọn) ⇒ chỉ `khungGioId`', () => {
    remember({ choice: null });
    expect(readBookingReturnPath(HO_TEN, NOW)).toBe(
      '/dat-lich/xac-nhan?khungGioId=5',
    );
  });

  it('QLN-01 chưa ghi gì ⇒ null và KHÔNG chạm kho (không ghi, không xoá)', () => {
    const storage = stubStorage();
    expect(readBookingReturnPath(HO_TEN, NOW)).toBeNull();
    expect(readBookingReturn(NOW)).toEqual({ status: 'none' });
    expect(storage.getItem).toHaveBeenCalledWith(BOOKING_RETURN_KEY);
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(storage.removeItem).not.toHaveBeenCalled();
  });

  it('QLN-01 id lớn (19 chữ số) giữ nguyên dạng chuỗi, không qua số (không mất chính xác)', () => {
    remember({ khungGioId: '9007199254740993', choice: null });
    expect(readBookingReturnPath(HO_TEN, NOW)).toBe(
      '/dat-lich/xac-nhan?khungGioId=9007199254740993',
    );
  });
});

describe('QLN-02 / QLN-50 nội dung kho: đủ năm trường dữ liệu, nhãn tài khoản và mốc giờ, không thứ gì khác', () => {
  it('QLN-02 một khoá duy nhất, đúng bảy trường (khung giờ, nhóm, dịch vụ, hồ sơ, lý do khám, nhãn tài khoản, mốc giờ)', () => {
    remember({ hoSoNguoiThanId: '101', lyDoKham: LY_DO });
    expect(window.sessionStorage.length).toBe(1);
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.key(0)).toBe('clinix.quayLaiDatLich');
    expect(JSON.parse(stored() ?? '')).toStrictEqual({
      khungGioId: '5',
      nhomId: '3',
      dichVuId: '17',
      hoSoNguoiThanId: '101',
      lyDoKham: LY_DO,
      chuSoHuu: LABEL,
      luuLuc: NOW,
    });
  });

  it('QLN-02 bản thân và không nhập lý do (`null`, `null`) vẫn ghi đủ bảy trường; không lựa chọn ⇒ nhomId và dichVuId là null', () => {
    remember({ choice: null });
    expect(JSON.parse(stored() ?? '')).toStrictEqual({
      khungGioId: '5',
      nhomId: null,
      dichVuId: null,
      hoSoNguoiThanId: null,
      lyDoKham: null,
      chuSoHuu: LABEL,
      luuLuc: NOW,
    });
  });

  it('QLN-50 kho KHÔNG chứa họ tên nguyên văn, chỉ một nhãn băm 8 chữ số hex; không chứa tên, SĐT, số dư, mã lịch', () => {
    remember({ lyDoKham: LY_DO });
    const raw = stored() ?? '';
    expect(raw).not.toContain(HO_TEN);
    expect(raw).not.toContain('Nguyễn');
    expect(raw).not.toMatch(/hoTen|soDienThoai|soDu|maLichHen|email/);
    expect(LABEL).toMatch(/^[0-9a-f]{8}$/);
    expect(JSON.parse(raw).chuSoHuu).toBe(LABEL);
  });
});

describe('QLN-03 hạn 30 phút', () => {
  it('QLN-03 đúng 30 phút vẫn còn; chậm hơn 1 ms thì hết hạn, bị XOÁ khỏi kho và coi như không có', () => {
    remember();
    expect(BOOKING_RETURN_MAX_AGE_MS).toBe(30 * 60 * 1000);
    expect(
      readBookingReturnPath(HO_TEN, NOW + BOOKING_RETURN_MAX_AGE_MS),
    ).not.toBeNull();
    expect(stored()).not.toBeNull();
    expect(
      readBookingReturnPath(HO_TEN, NOW + BOOKING_RETURN_MAX_AGE_MS + 1),
    ).toBeNull();
    expect(stored()).toBeNull();
  });

  it('QLN-03 mốc giờ ở TƯƠNG LAI (sửa tay để không bao giờ hết hạn) ⇒ không hợp lệ, bị xoá', () => {
    tamper(valid({ luuLuc: NOW + 1 }));
    expect(readBookingReturnPath(HO_TEN, NOW)).toBeNull();
    expect(stored()).toBeNull();
  });
});

describe('QLN-04 kho bị sửa tay: mọi dạng sai ⇒ coi như không có và xoá', () => {
  it.each<[string, unknown]>([
    ['khungGioId là chữ', valid({ khungGioId: 'abc' })],
    [
      'khungGioId là địa chỉ ngoài (`//evil.com`)',
      valid({ khungGioId: '//evil.com' }),
    ],
    [
      'khungGioId có chữ số rồi chữ (`5/../x`)',
      valid({ khungGioId: '5/../x' }),
    ],
    ['khungGioId bắt đầu bằng 0', valid({ khungGioId: '05' })],
    ['khungGioId bằng 0', valid({ khungGioId: '0' })],
    ['khungGioId dài 20 chữ số', valid({ khungGioId: '12345678901234567890' })],
    ['khungGioId là số, không phải chuỗi', valid({ khungGioId: 5 })],
    ['khungGioId là chuỗi rỗng', valid({ khungGioId: '' })],
    ['khungGioId chèn tham số (`5&x=1`)', valid({ khungGioId: '5&x=1' })],
    ['nhomId là chữ', valid({ nhomId: 'evil' })],
    ['dichVuId là địa chỉ ngoài', valid({ dichVuId: 'https://evil.com' })],
    ['chỉ có nhomId, thiếu dichVuId (null)', valid({ dichVuId: null })],
    ['chỉ có dichVuId, thiếu nhomId (null)', valid({ nhomId: null })],
    ['thiếu hẳn khoá nhomId', without('nhomId')],
    ['thiếu hẳn khoá khungGioId', without('khungGioId')],
    ['thiếu hẳn khoá luuLuc', without('luuLuc')],
    ['luuLuc là chữ', valid({ luuLuc: 'hôm qua' })],
    ['luuLuc là chuỗi số', valid({ luuLuc: String(NOW) })],
    ['luuLuc là null', valid({ luuLuc: null })],
    ['hoSoNguoiThanId là chữ', valid({ hoSoNguoiThanId: 'abc' })],
    ['hoSoNguoiThanId là số', valid({ hoSoNguoiThanId: 101 })],
    ['hoSoNguoiThanId bằng 0', valid({ hoSoNguoiThanId: '0' })],
    ['hoSoNguoiThanId bắt đầu bằng 0', valid({ hoSoNguoiThanId: '07' })],
    ['hoSoNguoiThanId là chuỗi rỗng', valid({ hoSoNguoiThanId: '' })],
    [
      'hoSoNguoiThanId là địa chỉ ngoài',
      valid({ hoSoNguoiThanId: '//evil.com' }),
    ],
    ['thiếu hẳn khoá hoSoNguoiThanId', without('hoSoNguoiThanId')],
    ['lyDoKham là số', valid({ lyDoKham: 5 })],
    ['lyDoKham là mảng', valid({ lyDoKham: ['đau'] })],
    ['lyDoKham là chuỗi rỗng (đúng ra phải là null)', valid({ lyDoKham: '' })],
    ['thiếu hẳn khoá lyDoKham', without('lyDoKham')],
    ['chuSoHuu là số', valid({ chuSoHuu: 12345678 })],
    ['chuSoHuu là chuỗi rỗng', valid({ chuSoHuu: '' })],
    ['chuSoHuu là null', valid({ chuSoHuu: null })],
    ['thiếu hẳn khoá chuSoHuu', without('chuSoHuu')],
    ['gốc JSON là mảng', [valid()]],
    ['gốc JSON là null', null],
    ['gốc JSON là số', 5],
    ['gốc JSON là chuỗi', '"//evil.com"'],
    ['JSON hỏng', '{khungGioId:'],
    ['chuỗi rỗng', ''],
  ])('QLN-04 %s', (_name, value) => {
    tamper(value);
    expect(readBookingReturnPath(HO_TEN, NOW)).toBeNull();
    expect(stored()).toBeNull();
  });

  it('QLN-04 khoá lạ thêm vào (`duongDan`, `to`) bị BỎ QUA: đường dẫn vẫn dựng lại từ id đã kiểm, không dùng chuỗi trong kho', () => {
    tamper(
      valid({ duongDan: '//evil.com', to: '//evil.com', lyDoKham: LY_DO }),
    );
    const path = readBookingReturnPath(HO_TEN, NOW);
    expect(path).toBe(STEP5);
    expect(path).not.toContain('evil');
    expect(path).not.toContain('đau');
  });

  it('QLN-04 đường dẫn trả ra luôn bắt đầu bằng `/dat-lich/xac-nhan?` và chỉ chứa id đã kiểm (không bao giờ là địa chỉ ngoài)', () => {
    for (const id of ['1', '42', '9223372036854775807']) {
      remember({ khungGioId: id, choice: null });
      expect(readBookingReturnPath(HO_TEN, NOW)).toMatch(
        /^\/dat-lich\/xac-nhan\?khungGioId=[1-9]\d*$/,
      );
    }
  });
});

describe('QLN-05 chỉ ghi dữ liệu hợp lệ', () => {
  it.each<[string, Partial<BookingReturnInput>]>([
    ['khungGioId sai', { khungGioId: 'x', choice: null }],
    ['khungGioId rỗng', { khungGioId: '', choice: null }],
    ['khungGioId chèn đường dẫn', { khungGioId: '//evil.com', choice: null }],
    ['nhóm sai', { choice: { groupId: 'x', serviceId: '17' } }],
    ['dịch vụ sai', { choice: { groupId: '3', serviceId: '1/2' } }],
    ['hoSoNguoiThanId sai', { hoSoNguoiThanId: 'x' }],
    ['hoSoNguoiThanId rỗng', { hoSoNguoiThanId: '' }],
    ['lyDoKham rỗng (đúng ra phải là null)', { lyDoKham: '' }],
    ['chưa biết họ tên (null)', { hoTen: null }],
    ['chưa biết họ tên (undefined)', { hoTen: undefined }],
    ['họ tên rỗng', { hoTen: '' }],
  ])('QLN-05 %s ⇒ không ghi gì', (_name, patch) => {
    remember(patch);
    expect(window.sessionStorage.length).toBe(0);
  });

  it('QLN-05 ghi lần sau ĐÈ lần trước (vẫn một khoá)', () => {
    remember();
    remember({ khungGioId: '8', choice: null }, NOW + 1000);
    expect(window.sessionStorage.length).toBe(1);
    expect(readBookingReturnPath(HO_TEN, NOW + 1000)).toBe(
      '/dat-lich/xac-nhan?khungGioId=8',
    );
  });
});

describe('QLN-06 xoá', () => {
  it('QLN-06 `clearBookingReturn` xoá khoá; xoá khi chưa có cũng không lỗi', () => {
    remember();
    clearBookingReturn();
    expect(stored()).toBeNull();
    expect(readBookingReturnPath(HO_TEN, NOW)).toBeNull();
    expect(() => clearBookingReturn()).not.toThrow();
  });

  it('QLN-06 chỉ xoá khoá của mình, không đụng khoá khác của trang', () => {
    window.sessionStorage.setItem('khac', 'giu-nguyen');
    remember();
    clearBookingReturn();
    expect(window.sessionStorage.getItem('khac')).toBe('giu-nguyen');
  });
});

describe('QLN-07 kho trình duyệt bị chặn hay đầy không làm hỏng luồng', () => {
  // Như trình duyệt chặn kho (cookie tắt, chế độ riêng tư): chỉ TRUY CẬP `window.sessionStorage` đã ném `SecurityError`
  const blockStorage = () =>
    vi.spyOn(window, 'sessionStorage', 'get').mockImplementation(() => {
      throw new DOMException('bị chặn', 'SecurityError');
    });

  it('QLN-07 `setItem` ném lỗi (đầy) ⇒ ghi âm thầm bỏ qua, kho cũ còn nguyên', () => {
    const storage = stubStorage(
      {},
      {
        setItem: vi.fn(() => {
          throw new DOMException('đầy', 'QuotaExceededError');
        }),
      },
    );
    expect(() => remember()).not.toThrow();
    expect(storage.setItem).toHaveBeenCalledTimes(1);
  });

  it('QLN-07 kho bị chặn hẳn ⇒ ghi, đọc, đọc thuần và xoá đều không ném; đọc trả null / none', () => {
    const blocked = blockStorage();
    expect(() => remember({ lyDoKham: LY_DO })).not.toThrow();
    expect(readBookingReturnPath(HO_TEN, NOW)).toBeNull();
    expect(readBookingReturn(NOW)).toEqual({ status: 'none' });
    expect(() => clearBookingReturn()).not.toThrow();
    expect(blocked).toHaveBeenCalled();
  });

  it('QLN-07 kho ĐÃ có dữ liệu nhưng sau đó bị chặn ⇒ vẫn không ném, đọc trả none (không lộ dữ liệu)', () => {
    remember({ lyDoKham: LY_DO });
    blockStorage();
    expect(readBookingReturn(NOW)).toEqual({ status: 'none' });
    expect(readBookingReturnPath(HO_TEN, NOW)).toBeNull();
  });
});

describe('QLN-51 nhãn tài khoản (`chuSoHuu`) chỉ là nhãn so sánh, không phải xác thực', () => {
  it('QLN-51 cùng họ tên ⇒ cùng nhãn; chuẩn hoá NFC trước khi băm (gõ rời dấu hay liền dấu đều cùng nhãn)', () => {
    const composed = 'Nguyễn Văn Ân';
    const decomposed = composed.normalize('NFD');
    expect(decomposed).not.toBe(composed);
    expect(ownerLabel(decomposed)).toBe(ownerLabel(composed));
    expect(ownerLabel(composed)).toBe(ownerLabel(composed));
  });

  it('QLN-51 họ tên khác ⇒ nhãn khác (mẫu); chưa biết tên hay tên rỗng ⇒ null, không có nhãn', () => {
    const names = ['Nguyễn Văn An', 'Nguyễn Văn Ân', 'Trần Thị B', 'Lê C', 'A'];
    const labels = names.map((name) => ownerLabel(name));
    expect(new Set(labels).size).toBe(names.length);
    expect(ownerLabel(null)).toBeNull();
    expect(ownerLabel(undefined)).toBeNull();
    expect(ownerLabel('')).toBeNull();
  });

  it('QLN-51 ★ khác họ tên ⇒ chặn: đọc đường dẫn trả null và XOÁ khoá (trang Ví không hiện dải, trang kết quả không có "Quay lại đặt lịch")', () => {
    remember({ lyDoKham: LY_DO });
    expect(readBookingReturnPath('Một Người Khác', NOW)).toBeNull();
    expect(stored()).toBeNull();
  });

  it('QLN-51 chưa biết họ tên của người đang đăng nhập ⇒ coi là khác, xoá khoá', () => {
    remember();
    expect(readBookingReturnPath(undefined, NOW)).toBeNull();
    expect(stored()).toBeNull();
    remember();
    expect(readBookingReturnPath(null, NOW)).toBeNull();
    expect(stored()).toBeNull();
  });

  it('QLN-51 ★ GIỚI HẠN ĐÃ NÊU (không chặn tuyệt đối): hai tài khoản TRÙNG họ tên vẫn được coi là cùng một người; muốn chặt hơn cần `taiKhoanId` ở /auth/me (PR riêng)', () => {
    remember({ lyDoKham: LY_DO });
    const read = readBookingReturn(NOW);
    expect(read.status).toBe('ok');
    if (read.status !== 'ok') return;
    // Cùng họ tên (có thể là hai người khác nhau) ⇒ cùng nhãn ⇒ khôi phục được
    expect(isSameOwner(read.saved, HO_TEN)).toBe(true);
    expect(isSameOwner(read.saved, HO_TEN.normalize('NFD'))).toBe(true);
    // Khác họ tên ⇒ chặn
    expect(isSameOwner(read.saved, 'Người Khác')).toBe(false);
    expect(isSameOwner(read.saved, null)).toBe(false);
    expect(isSameOwner(read.saved, undefined)).toBe(false);
    expect(readBookingReturnPath(HO_TEN, NOW)).toBe(STEP5);
  });
});

describe('QLN-52 `readBookingReturn` là hàm đọc THUẦN', () => {
  it('QLN-52 kho hợp lệ ⇒ trả đủ năm trường dữ liệu đã kiểm và KHÔNG xoá kho', () => {
    remember({ hoSoNguoiThanId: '101', lyDoKham: LY_DO });
    expect(readBookingReturn(NOW)).toEqual({
      status: 'ok',
      saved: {
        khungGioId: '5',
        nhomId: '3',
        dichVuId: '17',
        hoSoNguoiThanId: '101',
        lyDoKham: LY_DO,
        chuSoHuu: LABEL,
      },
    });
    expect(stored()).not.toBeNull();
  });

  it('QLN-52 kho sai hay hết hạn ⇒ `invalid` và KHÔNG tự xoá (việc xoá do nơi gọi quyết, chạy trong effect chứ không trong lúc render)', () => {
    tamper(valid({ khungGioId: '//evil.com' }));
    expect(readBookingReturn(NOW)).toEqual({ status: 'invalid' });
    expect(stored()).not.toBeNull();
    window.sessionStorage.clear();
    remember();
    expect(readBookingReturn(NOW + BOOKING_RETURN_MAX_AGE_MS + 1)).toEqual({
      status: 'invalid',
    });
    expect(stored()).not.toBeNull();
  });

  it('QLN-52 nhóm và dịch vụ cùng null ⇒ trả null cho cả hai (lối vào không qua Bước 3)', () => {
    remember({ choice: null });
    const read = readBookingReturn(NOW);
    expect(read.status).toBe('ok');
    if (read.status === 'ok') {
      expect(read.saved.nhomId).toBeNull();
      expect(read.saved.dichVuId).toBeNull();
    }
  });
});

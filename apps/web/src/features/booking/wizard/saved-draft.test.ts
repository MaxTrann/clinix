import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { rememberBookingReturn } from '../../payment';
import { lookupSavedDraft } from './saved-draft';

// Khôi phục bản nháp từ chỗ nhớ "quay lại đặt lịch" (Đại duyệt 14/12/2026). Mã ca QLN-5x là [đề xuất] (chưa có trong PLAN). Hàm thuần: KHÔNG xoá, KHÔNG ghi (việc xoá ở `use-restored-draft.ts`).
// Kho coi là dữ liệu KHÔNG TIN ĐƯỢC: mỗi ca sửa tay một thứ rồi khẳng định KHÔNG khôi phục.
const NOW = Date.parse('2026-12-14T03:00:00.000Z');
const KEY = 'clinix.quayLaiDatLich';
// Id GIẢ của tài khoản đang đăng nhập và của một tài khoản khác (chủ sở hữu kho là `taiKhoanId`, không phải họ tên)
const TK = '101';
const TK_KHAC = '202';
const LY_DO = 'đau ngực dữ dội, khó thở về đêm';

function save(
  patch: { hoSoNguoiThanId?: string | null; lyDoKham?: string | null } = {},
) {
  rememberBookingReturn(
    {
      khungGioId: '5',
      choice: { groupId: '3', serviceId: '17' },
      hoSoNguoiThanId: null,
      lyDoKham: null,
      taiKhoanId: TK,
      ...patch,
    },
    NOW,
  );
}
// Sửa tay một vài trường của bản đã ghi (như người dùng dùng công cụ của trình duyệt)
function tamper(patch: Record<string, unknown>) {
  const raw = window.sessionStorage.getItem(KEY);
  window.sessionStorage.setItem(
    KEY,
    JSON.stringify({ ...JSON.parse(raw ?? '{}'), ...patch }),
  );
}
const lookup = (
  khungGioId = '5',
  taiKhoanId: string | null = TK,
  nowMs = NOW,
) => lookupSavedDraft(khungGioId, taiKhoanId, nowMs);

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

describe('QLN-53 khôi phục đúng khi đủ điều kiện', () => {
  it('QLN-53 ★ có hồ sơ người thân và lý do khám ⇒ bản nháp ĐÚNG (khung giờ trên URL, hồ sơ, lý do); không ghi, không xoá kho', () => {
    save({ hoSoNguoiThanId: '101', lyDoKham: LY_DO });
    const storage = stubStorage({
      [KEY]: window.sessionStorage.getItem(KEY) ?? '',
    });
    expect(lookup()).toEqual({
      kind: 'restored',
      draft: { khungGioId: '5', hoSoNguoiThanId: '101', lyDoKham: LY_DO },
    });
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(storage.removeItem).not.toHaveBeenCalled();
    expect(storage.getItem(KEY)).not.toBeNull();
  });

  it('QLN-53 ★ bản thân và không nhập lý do (`null`, `null`) vẫn khôi phục', () => {
    save();
    expect(lookup()).toEqual({
      kind: 'restored',
      draft: { khungGioId: '5', hoSoNguoiThanId: null, lyDoKham: null },
    });
  });

  it('QLN-53 lý do dài đúng 500 điểm mã (một emoji là một) vẫn khôi phục; có xuống dòng giữa chữ vẫn khôi phục', () => {
    const emoji500 = '🙂'.repeat(500);
    save({ lyDoKham: emoji500 });
    expect(lookup()).toEqual({
      kind: 'restored',
      draft: { khungGioId: '5', hoSoNguoiThanId: null, lyDoKham: emoji500 },
    });
    window.sessionStorage.clear();
    save({ lyDoKham: 'dòng một\ndòng hai' });
    expect(lookup().kind).toBe('restored');
  });

  it('QLN-53 chưa ghi gì ⇒ `none` và KHÔNG chạm kho (ca XNS-08)', () => {
    const storage = stubStorage();
    expect(lookup()).toEqual({ kind: 'none' });
    expect(storage.getItem).toHaveBeenCalledTimes(1);
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(storage.removeItem).not.toHaveBeenCalled();
  });
});

describe('QLN-54 không đủ điều kiện ⇒ KHÔNG khôi phục (`rejected`)', () => {
  it('QLN-54 khung giờ trên URL khác khung giờ trong kho', () => {
    save({ lyDoKham: LY_DO });
    expect(lookup('6')).toEqual({ kind: 'rejected' });
  });

  it('QLN-54 ★ khác tài khoản (khác taiKhoanId), kể cả khi chưa biết taiKhoanId (null, rỗng, sai dạng)', () => {
    save({ lyDoKham: LY_DO });
    expect(lookup('5', TK_KHAC)).toEqual({ kind: 'rejected' });
    expect(lookup('5', null)).toEqual({ kind: 'rejected' });
    expect(lookup('5', '')).toEqual({ kind: 'rejected' });
    expect(lookup('5', 'abc')).toEqual({ kind: 'rejected' });
  });

  it('QLN-54 kho do bản trước ghi (nhãn băm họ tên ở khoá `chuSoHuu`, không có `taiKhoanId`) ⇒ loại, không khôi phục', () => {
    window.sessionStorage.setItem(
      KEY,
      JSON.stringify({
        khungGioId: '5',
        nhomId: '3',
        dichVuId: '17',
        hoSoNguoiThanId: null,
        lyDoKham: LY_DO,
        chuSoHuu: 'a1b2c3d4',
        luuLuc: NOW,
      }),
    );
    expect(lookup()).toEqual({ kind: 'rejected' });
  });

  it('QLN-54 hết hạn (chậm hơn 30 phút 1 ms) bị loại; đúng 30 phút còn dùng được', () => {
    save({ lyDoKham: LY_DO });
    const limit = NOW + 30 * 60 * 1000;
    expect(lookup('5', TK, limit).kind).toBe('restored');
    expect(lookup('5', TK, limit + 1)).toEqual({ kind: 'rejected' });
  });

  it.each<[string, unknown]>([
    ['dài 501 điểm mã', 'a'.repeat(501)],
    [
      '501 emoji (mỗi emoji hai đơn vị UTF-16 nhưng một điểm mã)',
      '🙂'.repeat(501),
    ],
    ['có phím Tab (ký tự điều khiển)', 'đau\tđầu'],
    ['có ký tự NUL', 'đau\u0000đầu'],
    ['thừa khoảng trắng đầu (chưa chuẩn hoá)', ' đau đầu'],
    ['thừa xuống dòng cuối (chưa chuẩn hoá)', 'đau đầu\n'],
    ['chưa chuẩn hoá NFC (chữ rời dấu)', 'đau đầu'.normalize('NFD')],
    ['chuỗi rỗng (đúng ra phải là null)', ''],
    ['chuỗi chỉ có khoảng trắng', '   '],
    ['là số', 5],
    ['là mảng', ['đau']],
    ['là đối tượng', { a: 1 }],
  ])('QLN-54 lý do khám hỏng: %s', (_name, lyDoKham) => {
    save({ lyDoKham: LY_DO });
    tamper({ lyDoKham });
    expect(lookup()).toEqual({ kind: 'rejected' });
  });

  it.each<[string, unknown]>([
    ['là chữ', 'abc'],
    ['là số', 101],
    ['bằng 0', '0'],
    ['bắt đầu bằng 0', '07'],
    ['là chuỗi rỗng', ''],
    ['là địa chỉ ngoài', '//evil.com'],
    ['dài 20 chữ số', '12345678901234567890'],
  ])('QLN-54 id hồ sơ người khám hỏng: %s', (_name, hoSoNguoiThanId) => {
    save({ hoSoNguoiThanId: '101' });
    tamper({ hoSoNguoiThanId });
    expect(lookup()).toEqual({ kind: 'rejected' });
  });

  it('QLN-54 ★ khung giờ sửa tay thành `//evil.com` hay `5/../x`: không bao giờ thành bản nháp, cả khi URL cũng viết đúng chuỗi đó', () => {
    for (const khungGioId of ['//evil.com', '5/../x', 'https://evil.com']) {
      save({ lyDoKham: LY_DO });
      tamper({ khungGioId });
      expect(lookup('5')).toEqual({ kind: 'rejected' });
      expect(lookup(khungGioId)).toEqual({ kind: 'rejected' });
    }
  });

  it('QLN-54 JSON hỏng hay không phải đối tượng ⇒ loại', () => {
    for (const raw of ['{khungGioId:', '[]', 'null', '"x"', '5', '']) {
      window.sessionStorage.setItem(KEY, raw);
      expect(lookup()).toEqual({ kind: 'rejected' });
    }
  });

  it('QLN-54 kho bị chặn (truy cập `sessionStorage` ném `SecurityError`) ⇒ `none`, không ném, Bước 5 rơi về Bước 4', () => {
    save({ lyDoKham: LY_DO });
    const blocked = vi
      .spyOn(window, 'sessionStorage', 'get')
      .mockImplementation(() => {
        throw new DOMException('bị chặn', 'SecurityError');
      });
    expect(() => lookup()).not.toThrow();
    expect(lookup()).toEqual({ kind: 'none' });
    expect(blocked).toHaveBeenCalled();
  });

  it('QLN-54 khoá lạ trong kho (như `lyDoKhamKhac`, `duongDan`) bị bỏ qua: bản nháp chỉ có đúng ba trường', () => {
    save({ lyDoKham: LY_DO });
    tamper({ duongDan: '//evil.com', ghiChu: 'x' });
    expect(lookup()).toEqual({
      kind: 'restored',
      draft: { khungGioId: '5', hoSoNguoiThanId: null, lyDoKham: LY_DO },
    });
  });
});

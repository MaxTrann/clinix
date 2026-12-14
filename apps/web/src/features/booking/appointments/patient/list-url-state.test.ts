import { describe, expect, it } from 'vitest';
import { APPOINTMENT_STATES } from '../common/appointment-status';
import { EMPTY_FILTERS, type ListFilters } from './list-query-state';
import {
  LIST_QUERY_KEYS,
  readListFilters,
  writeListFilters,
} from './list-url-state';

// booking F1, đảo một phần quyết định 12/11/2026 (Đại chốt 14/12/2026): bộ lọc và trang của "Lịch hẹn của tôi" trên URL, hàm thuần. Mã LHL-25 là [đề xuất]; theo tiền lệ AQL-17 của Admin.
// Dữ liệu giả. URL là dữ liệu người dùng sửa được nên mọi giá trị đọc ra phải được kiểm lại.
const read = (search: string) => readListFilters(new URLSearchParams(search));

describe('readListFilters', () => {
  it('LHL-25 URL trống ⇒ mặc định (không lọc, trang 1)', () => {
    expect(read('')).toEqual(EMPTY_FILTERS);
  });

  it('LHL-25 đọc đủ các khoá hợp lệ; id lớn hơn 2^53 (đến 19 chữ số) giữ NGUYÊN chuỗi', () => {
    expect(
      read(
        'trangThai=HoanThanh&hoSoNguoiThanId=12&bacSiId=9007199254740993&chuyenKhoaId=3&tuNgay=2026-10-01&denNgay=2026-10-31&trang=2',
      ),
    ).toEqual<ListFilters>({
      status: 'HoanThanh',
      profile: '12',
      doctor: '9007199254740993',
      specialty: '3',
      from: '2026-10-01',
      to: '2026-10-31',
      page: 2,
    });
    expect(read('hoSoNguoiThanId=BanThan').profile).toBe('BanThan');
    expect(read('bacSiId=9223372036854775807').doctor).toBe(
      '9223372036854775807',
    );
  });

  it.each(APPOINTMENT_STATES)(
    'LHL-25 chấp nhận trạng thái `%s` của thẻ lọc',
    (state) => {
      expect(read(`trangThai=${state}`).status).toBe(state);
    },
  );

  it.each([
    ['trangThai', 'XoaTatCa', 'status'],
    ['trangThai', 'DaDoiLich', 'status'],
    ['trangThai', 'dahuy', 'status'],
    ['trangThai', 'DaHuy,VangMat', 'status'],
    ['trangThai', '', 'status'],
    ['hoSoNguoiThanId', 'banthan', 'profile'],
    ['hoSoNguoiThanId', '0', 'profile'],
    ['hoSoNguoiThanId', '012', 'profile'],
    ['hoSoNguoiThanId', '-3', 'profile'],
    ['hoSoNguoiThanId', '1e3', 'profile'],
    ['hoSoNguoiThanId', '12345678901234567890', 'profile'],
    ['bacSiId', '0', 'doctor'],
    ['bacSiId', '1e3', 'doctor'],
    ['bacSiId', ' 5', 'doctor'],
    ['bacSiId', 'BanThan', 'doctor'],
    ['bacSiId', '12345678901234567890', 'doctor'],
    ['chuyenKhoaId', '-1', 'specialty'],
    ['chuyenKhoaId', 'abc', 'specialty'],
    ['chuyenKhoaId', '1.5', 'specialty'],
    ['tuNgay', '2026-13-45', 'from'],
    ['tuNgay', '2026-02-30', 'from'],
    ['tuNgay', '2026-1-5', 'from'],
    ['tuNgay', '<script>', 'from'],
    ['denNgay', 'abc', 'to'],
    ['denNgay', '2026-10-31T00:00', 'to'],
    ['trang', '0', 'page'],
    ['trang', '-1', 'page'],
    ['trang', 'abc', 'page'],
    ['trang', '1.5', 'page'],
    ['trang', '01', 'page'],
    ['trang', '100000', 'page'],
    ['trang', '99999999999', 'page'],
  ] as const)(
    'LHL-25 %s=%j sai dạng ⇒ bỏ như không có (không gọi API với giá trị lạ)',
    (key, value, field) => {
      const params = new URLSearchParams({ [key]: value });
      expect(readListFilters(params)[field]).toEqual(EMPTY_FILTERS[field]);
    },
  );

  it('LHL-25 biên của trang: 1 và 99999 nhận, 100000 (6 chữ số) bỏ', () => {
    expect(read('trang=1').page).toBe(1);
    expect(read('trang=99999').page).toBe(99999);
    expect(read('trang=100000').page).toBe(1);
  });

  it('LHL-25 `denNgay` trước `tuNgay` ⇒ bỏ CẢ HAI (không có khoảng hợp lệ); một đầu hay hai ngày bằng nhau thì giữ', () => {
    expect(read('tuNgay=2026-10-20&denNgay=2026-10-10')).toMatchObject({
      from: '',
      to: '',
    });
    expect(read('tuNgay=2026-10-20')).toMatchObject({
      from: '2026-10-20',
      to: '',
    });
    expect(read('denNgay=2026-10-20')).toMatchObject({
      from: '',
      to: '2026-10-20',
    });
    expect(read('tuNgay=2026-10-20&denNgay=2026-10-20')).toMatchObject({
      from: '2026-10-20',
      to: '2026-10-20',
    });
    // Một ngày sai dạng thì chỉ ngày đó bị bỏ, ngày kia giữ
    expect(read('tuNgay=2026-13-45&denNgay=2026-10-20')).toMatchObject({
      from: '',
      to: '2026-10-20',
    });
  });

  it('LHL-25 khoá lạ (`q`, `page`, `pageSize`, `hoTen`) bị bỏ qua, không ảnh hưởng bộ lọc: `q` KHÔNG BAO GIỜ được đọc từ URL', () => {
    expect(
      read('q=CP2026&page=7&pageSize=999&hoTen=A&trangThai=DaHuy'),
    ).toEqual({ ...EMPTY_FILTERS, status: 'DaHuy' });
  });
});

describe('writeListFilters', () => {
  it('LHL-25 chỉ ghi khoá KHÁC mặc định, thứ tự cố định; mặc định cho URL sạch; trang 1 không ghi', () => {
    expect(writeListFilters(EMPTY_FILTERS).toString()).toBe('');
    expect(writeListFilters({ ...EMPTY_FILTERS, page: 1 }).toString()).toBe('');
    expect(
      writeListFilters({
        page: 3,
        to: '2026-10-31',
        from: '2026-10-01',
        specialty: '2',
        doctor: '5',
        profile: 'BanThan',
        status: 'DaHuy',
      }).toString(),
    ).toBe(
      'trangThai=DaHuy&hoSoNguoiThanId=BanThan&bacSiId=5&chuyenKhoaId=2&tuNgay=2026-10-01&denNgay=2026-10-31&trang=3',
    );
    expect(
      writeListFilters({ ...EMPTY_FILTERS, status: 'VangMat' }).toString(),
    ).toBe('trangThai=VangMat');
  });

  it('LHL-25 KHÔNG có khoá nào cho `q`: tập khoá của URL chỉ gồm bảy khoá đã chốt', () => {
    expect(Object.values(LIST_QUERY_KEYS).sort()).toEqual([
      'bacSiId',
      'chuyenKhoaId',
      'denNgay',
      'hoSoNguoiThanId',
      'trang',
      'trangThai',
      'tuNgay',
    ]);
    const all = writeListFilters({
      status: 'HoanThanh',
      profile: '12',
      doctor: '5',
      specialty: '2',
      from: '2026-10-01',
      to: '2026-10-31',
      page: 2,
    });
    expect([...all.keys()].sort()).toEqual(
      Object.values(LIST_QUERY_KEYS).sort(),
    );
    expect(all.has('q')).toBe(false);
  });

  it('LHL-25 ghi rồi đọc lại cho đúng bộ lọc ban đầu (vòng khép kín), kể cả id lớn hơn 2^53', () => {
    const filters: ListFilters = {
      status: 'ChoThanhToan',
      profile: '9007199254740993',
      doctor: '9223372036854775807',
      specialty: '4',
      from: '2026-02-28',
      to: '2026-03-01',
      page: 12,
    };
    expect(readListFilters(writeListFilters(filters))).toEqual(filters);
    expect(readListFilters(writeListFilters(EMPTY_FILTERS))).toEqual(
      EMPTY_FILTERS,
    );
  });
});

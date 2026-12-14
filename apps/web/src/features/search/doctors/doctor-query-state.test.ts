import { describe, expect, it } from 'vitest';
import {
  doctorFiltersKey,
  readDoctorDate,
  readDoctorQuery,
  writeDoctorDate,
  writeDoctorQuery,
  type DoctorFilters,
  type DoctorQuery,
} from './doctor-query-state';

// Đợt "giữ bộ lọc và ngày khám trên URL" (14/12/2026; Đại chốt theo góp ý của người dùng thử). Mã ca TBS-23 đến TBS-27 là [đề xuất] (PLAN search mục 7.4 mới có TBS-01 đến TBS-22):
// hàm thuần đọc/ghi `URLSearchParams`; URL là dữ liệu người dùng sửa được nên mọi giá trị đọc ra phải được kiểm lại, sai dạng thì bỏ như không có.
const read = (search: string, withSpecialty = true) =>
  readDoctorQuery(new URLSearchParams(search), withSpecialty);

const FILTERS: DoctorFilters = {
  chiNhanhId: '2',
  chuyenKhoaId: '10',
  q: 'tim',
  giaTu: '100000',
  giaDen: '500000',
  diemTu: '4.5',
  sapXep: 'giaTangDan',
};

describe('doctor-query-state: đọc và ghi', () => {
  it('TBS-23 URL trống ⇒ mặc định (chi nhánh null = theo kho chung, trang 1, không có ngày); ghi mặc định ra URL trống', () => {
    const query = read('');
    expect(query).toEqual({
      filters: {
        chiNhanhId: null,
        chuyenKhoaId: '',
        q: '',
        giaTu: '',
        giaDen: '',
        diemTu: '',
        sapXep: 'kinhNghiem',
      },
      page: 1,
      date: null,
    });
    expect(
      writeDoctorQuery(query, new URLSearchParams(), true).toString(),
    ).toBe('');
  });

  it('TBS-23 ghi rồi đọc lại ra đúng giá trị; chỉ ghi khoá KHÁC mặc định, đúng thứ tự cố định', () => {
    const query: DoctorQuery = {
      filters: FILTERS,
      page: 3,
      date: '2026-11-20',
    };
    const written = writeDoctorQuery(query, new URLSearchParams(), true);
    expect(written.toString()).toBe(
      'chiNhanhId=2&chuyenKhoaId=10&q=tim&giaTu=100000&giaDen=500000&diemTu=4.5&sapXep=giaTangDan&ngay=2026-11-20&trang=3',
    );
    expect(readDoctorQuery(written, true)).toEqual(query);
    // Sắp xếp mặc định và trang 1 không được ghi
    const lean = writeDoctorQuery(
      { filters: { ...FILTERS, sapXep: 'kinhNghiem' }, page: 1, date: null },
      new URLSearchParams(),
      true,
    );
    expect(lean.has('sapXep')).toBe(false);
    expect(lean.has('trang')).toBe(false);
    expect(lean.has('ngay')).toBe(false);
  });

  it('TBS-24 giá trị bậy trên URL bị bỏ như không có (id không phải số, sắp xếp lạ, giá âm hay thập phân, đánh giá lạ, ngày sai dạng, trang quá lớn hay không dương)', () => {
    const query = read(
      'chiNhanhId=abc&chuyenKhoaId=1e3&sapXep=xoa-het&giaTu=-5&giaDen=1.5&diemTu=9&ngay=20/11/2026&trang=99999999999',
    );
    expect(query).toEqual({
      filters: {
        chiNhanhId: null,
        chuyenKhoaId: '',
        q: '',
        giaTu: '',
        giaDen: '',
        diemTu: '',
        sapXep: 'kinhNghiem',
      },
      page: 1,
      date: null,
    });
    for (const bad of ['0', '-1', '1.5', 'abc', '', '012', '100000']) {
      expect(read(`trang=${bad}`).page).toBe(1);
    }
    expect(read('trang=99999').page).toBe(99999);
    // Id có số 0 đứng đầu, id dài quá 19 chữ số, khoảng trắng: không phải id
    for (const bad of ['0', '01', '1 ', ' 1', '12345678901234567890', '1;2']) {
      expect(
        read(`chiNhanhId=${encodeURIComponent(bad)}`).filters.chiNhanhId,
      ).toBe(null);
    }
    expect(read('chiNhanhId=9223372036854775807').filters.chiNhanhId).toBe(
      '9223372036854775807',
    );
  });

  it('TBS-24 ngày chỉ nhận đúng dạng YYYY-MM-DD (việc có nằm trong dải 7 ngày do hook kiểm); giá từ lớn hơn giá đến thì bỏ cả hai', () => {
    expect(read('ngay=2026-11-20').date).toBe('2026-11-20');
    for (const bad of ['2026-1-2', '2026/11/20', '20-11-2026', 'hom-nay', '']) {
      expect(read(`ngay=${bad}`).date).toBeNull();
    }
    expect(readDoctorDate(new URLSearchParams('ngay=2026-11-20'))).toBe(
      '2026-11-20',
    );
    expect(readDoctorDate(new URLSearchParams('ngay=xx'))).toBeNull();
    const swapped = read('giaTu=900&giaDen=100').filters;
    expect([swapped.giaTu, swapped.giaDen]).toEqual(['', '']);
    const ordered = read('giaTu=100&giaDen=100').filters;
    expect([ordered.giaTu, ordered.giaDen]).toEqual(['100', '100']);
    // Giá quá 12 chữ số (API từ chối) cũng bỏ
    expect(read('giaTu=1234567890123').filters.giaTu).toBe('');
  });

  it('TBS-24 từ khoá: cắt khoảng trắng hai đầu và tối đa 100 ký tự; khoá lặp lấy giá trị đầu', () => {
    expect(read('q=%20%20tim%20mach%20%20').filters.q).toBe('tim mach');
    expect(read(`q=${'a'.repeat(150)}`).filters.q).toHaveLength(100);
    expect(read('q=a&q=b').filters.q).toBe('a');
  });

  it('TBS-25 chi nhánh: khoá vắng = theo kho chung (null), `tat-ca` = tự chọn "Tất cả chi nhánh" (chuỗi rỗng), id = chi nhánh đó; ghi đúng ngược lại', () => {
    expect(read('').filters.chiNhanhId).toBeNull();
    expect(read('chiNhanhId=tat-ca').filters.chiNhanhId).toBe('');
    expect(read('chiNhanhId=7').filters.chiNhanhId).toBe('7');
    const write = (chiNhanhId: string | null) =>
      writeDoctorQuery(
        {
          filters: { ...FILTERS, chuyenKhoaId: '', chiNhanhId },
          page: 1,
          date: null,
        },
        new URLSearchParams('chiNhanhId=zzz'),
        true,
      ).get('chiNhanhId');
    expect(write(null)).toBeNull();
    expect(write('')).toBe('tat-ca');
    expect(write('7')).toBe('7');
    // Id sai dạng không được ghi (khoá cũ cũng bị xoá, không để lại giá trị bậy)
    expect(write('abc')).toBeNull();
  });

  it('TBS-26 trang không có ô chọn chuyên khoa (chi tiết chuyên khoa, Bước 3 đặt lịch) bỏ qua `chuyenKhoaId` khi đọc và không ghi nó', () => {
    expect(read('chuyenKhoaId=11', false).filters.chuyenKhoaId).toBe('');
    expect(read('chuyenKhoaId=11', true).filters.chuyenKhoaId).toBe('11');
    const base = new URLSearchParams('chuyenKhoaId=11');
    const next = writeDoctorQuery(
      { filters: { ...FILTERS, chuyenKhoaId: '99' }, page: 1, date: null },
      base,
      false,
    );
    // Không đụng khoá ấy: giữ nguyên giá trị đang có trên URL
    expect(next.get('chuyenKhoaId')).toBe('11');
    const fresh = writeDoctorQuery(
      { filters: { ...FILTERS, chuyenKhoaId: '99' }, page: 1, date: null },
      new URLSearchParams(),
      false,
    );
    expect(fresh.has('chuyenKhoaId')).toBe(false);
  });

  it('TBS-27 giữ nguyên khoá khác của URL (`dichVuKhamId` của liên kết từ ô tìm trang chủ, khoá lạ) và không đụng tên khoá của luồng đặt lịch', () => {
    const base = new URLSearchParams(
      'dichVuKhamId=20&khungGioId=5&nhomId=1&dichVuId=2&x=1',
    );
    const next = writeDoctorQuery(
      { filters: FILTERS, page: 2, date: '2026-11-20' },
      base,
      true,
    );
    for (const [key, value] of base) expect(next.get(key)).toBe(value);
    expect(next.get('trang')).toBe('2');
    // Không khoá nào của bộ lọc trùng khoá của luồng đặt lịch
    const own = [
      ...writeDoctorQuery(
        { filters: FILTERS, page: 2, date: '2026-11-20' },
        new URLSearchParams(),
        true,
      ).keys(),
    ];
    for (const taken of ['khungGioId', 'nhomId', 'dichVuId', 'dichVuKhamId']) {
      expect(own).not.toContain(taken);
    }
    // Ghi ngày riêng: chỉ đổi `ngay`
    const dated = writeDoctorDate(
      new URLSearchParams('q=tim&trang=2'),
      '2026-11-21',
    );
    expect(dated.toString()).toBe('q=tim&trang=2&ngay=2026-11-21');
    expect(writeDoctorDate(dated, null).toString()).toBe('q=tim&trang=2');
    expect(writeDoctorDate(dated, 'bậy').toString()).toBe('q=tim&trang=2');
  });

  it('TBS-27 `doctorFiltersKey` so đúng RIÊNG các ô lọc: bỏ qua khoảng trắng thừa của từ khoá, trang, ngày; khác khi có ô lọc khác', () => {
    expect(doctorFiltersKey({ ...FILTERS, q: 'tim ' }, true)).toBe(
      doctorFiltersKey({ ...FILTERS, q: 'tim' }, true),
    );
    expect(doctorFiltersKey({ ...FILTERS, giaTu: '1' }, true)).not.toBe(
      doctorFiltersKey(FILTERS, true),
    );
    // Trang không có ô chuyên khoa: chuyên khoa không làm khoá khác đi
    expect(doctorFiltersKey({ ...FILTERS, chuyenKhoaId: '99' }, false)).toBe(
      doctorFiltersKey(FILTERS, false),
    );
  });
});

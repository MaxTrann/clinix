import { describe, expect, it } from 'vitest';
import {
  activePreset,
  defaultRange,
  filterFromSearch,
  filterToSearch,
  lastDays,
  PERIOD_PRESETS,
  presetRange,
  rangeProblem,
} from './filter';

// dashboard F1 — phần hàm thuần của DWB-04 (kiểm tại chỗ), DWB-05 (Chi nhánh không gửi `chiNhanhId`), DWB-10 (khôi phục từ URL) và bốn nút kỳ
// (PLAN dashboard 5.5, 5.11, 7.6; 16/12/2026: nút "Hôm nay" là mặc định, bỏ "Năm nay").

const params = (query: string) => new URLSearchParams(query);

describe('dashboard F1 — bộ lọc (hàm thuần)', () => {
  it('DWB-04: kiểm tại chỗ thiếu một đầu, đảo ngược, quá 366 ngày, ngày không có thật; 366 ngày và một ngày hợp lệ', () => {
    expect(rangeProblem('', '2026-12-07')).toBe('THIEU_NGAY');
    expect(rangeProblem('2026-12-01', '')).toBe('THIEU_NGAY');
    expect(rangeProblem('2026-12-07', '2026-12-01')).toBe('DAO_NGUOC');
    expect(rangeProblem('2027-02-28', '2028-02-29')).toBe('QUA_DAI');
    expect(rangeProblem('2026-02-30', '2026-03-05')).toBe('NGAY_SAI');
    expect(rangeProblem('2027-03-01', '2028-02-29')).toBeNull();
    expect(rangeProblem('2026-12-04', '2026-12-04')).toBeNull();
  });

  it('DWB-10: URL đủ hai ngày hợp lệ và id chi nhánh ⇒ khôi phục; tham số hỏng ⇒ bỏ (dùng mặc định)', () => {
    expect(
      filterFromSearch(
        params('tuNgay=2026-12-01&denNgay=2026-12-07&chiNhanhId=7'),
        true,
      ),
    ).toStrictEqual({
      tuNgay: '2026-12-01',
      denNgay: '2026-12-07',
      chiNhanhId: '7',
    });
    for (const broken of [
      'tuNgay=2026-12-01',
      'tuNgay=2026-12-07&denNgay=2026-12-01',
      'tuNgay=2026-02-30&denNgay=2026-03-01',
      'tuNgay=abc&denNgay=2026-03-01',
      'chiNhanhId=abc',
      'chiNhanhId=0',
      'chiNhanhId=-1',
    ])
      expect(filterFromSearch(params(broken), true)).toStrictEqual({
        tuNgay: null,
        denNgay: null,
        chiNhanhId: null,
      });
  });

  it('DWB-05: Quản trị viên Chi nhánh không bao giờ gửi `chiNhanhId`, kể cả khi URL có', () => {
    expect(
      filterFromSearch(params('chiNhanhId=7'), false).chiNhanhId,
    ).toBeNull();
  });

  it('URL ⇔ bộ lọc: bỏ giá trị null; chỉ ghi ngày khi đủ cặp', () => {
    expect(
      filterToSearch({
        tuNgay: null,
        denNgay: null,
        chiNhanhId: null,
      }).toString(),
    ).toBe('');
    expect(
      filterToSearch({
        tuNgay: '2026-12-01',
        denNgay: '2026-12-07',
        chiNhanhId: '7',
      }).toString(),
    ).toBe('tuNgay=2026-12-01&denNgay=2026-12-07&chiNhanhId=7');
  });

  it('DWB-21: bốn nút kỳ Hôm nay (mặc định), 7 ngày, 30 ngày, Tháng này đều kết thúc ở hôm nay; qua đầu năm vẫn đúng', () => {
    const today = '2026-12-04';
    expect(PERIOD_PRESETS.map((preset) => preset.label)).toStrictEqual([
      'Hôm nay',
      '7 ngày',
      '30 ngày',
      'Tháng này',
    ]);
    expect(presetRange('hom-nay', today)).toStrictEqual({
      tuNgay: today,
      denNgay: today,
    });
    expect(defaultRange(today)).toStrictEqual(presetRange('hom-nay', today));
    expect(presetRange('7-ngay', today)).toStrictEqual({
      tuNgay: '2026-11-28',
      denNgay: today,
    });
    expect(presetRange('30-ngay', today)).toStrictEqual({
      tuNgay: '2026-11-05',
      denNgay: today,
    });
    expect(presetRange('thang-nay', today)).toStrictEqual({
      tuNgay: '2026-12-01',
      denNgay: today,
    });
    expect(presetRange('7-ngay', '2027-01-03').tuNgay).toBe('2026-12-28');
    // Cửa sổ 30 ngày của hai biểu đồ, qua ranh năm
    expect(lastDays('2027-01-15', 30)).toStrictEqual({
      tuNgay: '2026-12-17',
      denNgay: '2027-01-15',
    });
  });

  it('nút kỳ đang sáng: khớp đúng khoảng; khoảng tự chọn thì không nút nào sáng', () => {
    const today = '2026-12-20';
    expect(activePreset(defaultRange(today), today)).toBe('hom-nay');
    expect(activePreset(presetRange('30-ngay', today), today)).toBe('30-ngay');
    // Mùng 1: "Tháng này" trùng "Hôm nay", sáng nút đứng trước
    const first = '2026-12-01';
    expect(activePreset(presetRange('thang-nay', first), first)).toBe(
      'hom-nay',
    );
    expect(
      activePreset({ tuNgay: '2026-12-02', denNgay: '2026-12-05' }, today),
    ).toBeNull();
  });
});

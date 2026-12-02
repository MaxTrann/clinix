import { afterEach, describe, expect, it, vi } from 'vitest';
import { UnexpectedResponseError } from '../../../shared/api/errors';
import {
  cleanUpFakeTopupApi,
  heldItem,
  installFakeTopupApi,
} from '../testing/fake-topup-api';
import {
  getHeldAppointment,
  parseHeldCandidates,
  pickNearestHeld,
} from './held-appointment-api';

// TT-07 (Đại chốt 02/12/2026): tìm lịch đang giữ chỗ để quay lại thanh toán. UITT-12 là [đề xuất]. Mốc "bây giờ" truyền vào hàm thuần nên không cần đồng hồ giả.
const NOW = Date.parse('2026-12-02T03:00:00.000Z');
const at = (minutes: number) => new Date(NOW + minutes * 60_000).toISOString();
const candidate = (maLichHen: string, hanThanhToan: string | null) => ({
  maLichHen,
  hanThanhToan,
});

afterEach(cleanUpFakeTopupApi);

describe('pickNearestHeld (UITT-12)', () => {
  it('UITT-12 lấy lịch có hạn GẦN NHẤT, không phụ thuộc thứ tự trong danh sách', () => {
    const list = [
      candidate('XA', at(20)),
      candidate('XB', at(5)),
      candidate('XC', at(50)),
    ];
    expect(pickNearestHeld(list, NOW)).toEqual({
      maLichHen: 'XB',
      hanThanhToan: at(5),
    });
    expect(pickNearestHeld([...list].reverse(), NOW)?.maLichHen).toBe('XB');
  });

  it('UITT-12 bằng hạn ⇒ lấy lịch đứng trước trong danh sách (kết quả ổn định)', () => {
    const list = [candidate('XA', at(10)), candidate('XB', at(10))];
    expect(pickNearestHeld(list, NOW)?.maLichHen).toBe('XA');
    expect(pickNearestHeld([...list].reverse(), NOW)?.maLichHen).toBe('XB');
  });

  it('UITT-12 bỏ lịch không có hạn và lịch đã quá hạn; lịch gần nhất đã hết hạn thì lấy lịch còn hạn kế tiếp (không phải lịch xa nhất)', () => {
    const list = [
      candidate('KHONG-HAN', null),
      candidate('DA-HET', at(-1)),
      candidate('XA', at(30)),
      candidate('XB', at(8)),
      candidate('XC', at(90)),
    ];
    expect(pickNearestHeld(list, NOW)?.maLichHen).toBe('XB');
  });

  it('UITT-12 biên: đúng hạn là hết (hạn là mốc nửa mở), hơn một mili giây là còn', () => {
    expect(pickNearestHeld([candidate('XA', at(0))], NOW)).toBeNull();
    expect(
      pickNearestHeld([candidate('XA', new Date(NOW + 1).toISOString())], NOW),
    ).not.toBeNull();
  });

  it('UITT-12 không có lịch nào dùng được ⇒ null (danh sách rỗng, chỉ lịch không hạn, chỉ lịch quá hạn)', () => {
    expect(pickNearestHeld([], NOW)).toBeNull();
    expect(pickNearestHeld([candidate('XA', null)], NOW)).toBeNull();
    expect(pickNearestHeld([candidate('XA', at(-30))], NOW)).toBeNull();
  });
});

describe('parseHeldCandidates (UITT-12)', () => {
  it('UITT-12 chỉ đọc mã lịch và hạn; bỏ qua dòng không phải ChoThanhToan (lưới an toàn khi máy chủ lọc sai)', () => {
    const rows = parseHeldCandidates({
      items: [
        heldItem('XA', at(5)),
        heldItem('XB', at(6), { trangThai: 'DaXacNhan' }),
        heldItem('XC', null),
      ],
      total: 3,
    });
    expect(rows).toEqual([
      { maLichHen: 'XA', hanThanhToan: at(5) },
      { maLichHen: 'XC', hanThanhToan: null },
    ]);
  });

  it.each<[string, unknown]>([
    ['thân không phải đối tượng', 'x'],
    ['thân là null', null],
    ['thiếu `items`', { total: 0 }],
    ['`items` không phải mảng', { items: {} }],
    ['một dòng không phải đối tượng', { items: [5] }],
    ['mã lịch rỗng', { items: [heldItem('', at(5))] }],
    ['mã lịch là số', { items: [heldItem('XA', at(5), { maLichHen: 7 })] }],
    ['hạn là số', { items: [heldItem('XA', at(5), { hanThanhToan: 1 })] }],
    ['hạn không phải ngày giờ', { items: [heldItem('XA', 'sắp tới')] }],
    [
      'thiếu khoá hạn',
      { items: [heldItem('XA', at(5), { hanThanhToan: undefined })] },
    ],
  ])('UITT-12 sai hình dạng ⇒ UnexpectedResponseError: %s', (_name, raw) => {
    expect(() => parseHeldCandidates(raw)).toThrow(UnexpectedResponseError);
  });
});

describe('getHeldAppointment (UITT-12)', () => {
  it('UITT-12 gọi ĐÚNG một lần `GET /patient/appointments` chỉ với page=1 và trangThai=ChoThanhToan, rồi chọn lịch gần hạn nhất theo đồng hồ máy', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
    const api = installFakeTopupApi();
    api.handlers.held = () => ({
      body: { items: [heldItem('XA', at(20)), heldItem('XB', at(7))] },
    });
    await expect(getHeldAppointment()).resolves.toEqual({
      maLichHen: 'XB',
      hanThanhToan: at(7),
    });
    expect(api.calls).toEqual([
      { method: 'GET', path: '/patient/appointments', body: undefined },
    ]);
    const url = String(api.fetchMock.mock.calls[0]?.[0]);
    expect(new URL(url, 'http://web.invalid').searchParams.toString()).toBe(
      'page=1&trangThai=ChoThanhToan',
    );
  });

  it('UITT-12 mọi lịch đã quá hạn theo đồng hồ máy ⇒ null', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
    const api = installFakeTopupApi();
    api.handlers.held = () => ({ body: { items: [heldItem('XA', at(-5))] } });
    await expect(getHeldAppointment()).resolves.toBeNull();
  });
});

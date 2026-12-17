import { randomInt } from 'node:crypto';
import { vi } from 'vitest';
import {
  APPOINTMENT_CODE_PATTERN,
  APPOINTMENT_CODE_SUFFIX_LENGTH,
  generateAppointmentCode,
  randomCodeSuffix,
} from './appointment-code.js';

// Task B8 — TAO-01 [đề xuất] (PLAN booking 7.1 DL-22 phần đơn vị, 5.11, Q13; TRACKING 3.21 B8-D): bộ sinh mã lịch hẹn `CLX-yyyyMMdd-XXXXX`. Hàm thuần nhận bộ sinh phần đuôi nên test ép được mọi kết quả;
// `crypto.randomInt` được bọc bằng `vi.fn` (mặc định gọi hàm thật) để kiểm "chọn đều trong 32 ký tự" mà không phụ thuộc xác suất.
vi.mock('node:crypto', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:crypto')>();
  return {
    ...actual,
    randomInt: vi.fn((max: number) => actual.randomInt(max)),
  };
});

const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const FIXED_SUFFIX = () => 'ABCDE';

describe('TAO-01 generateAppointmentCode: dạng và ngày', () => {
  it('đúng dạng CLX-yyyyMMdd-XXXXX và dùng đúng phần đuôi của bộ sinh truyền vào, gọi một lần với độ dài 5', () => {
    const random = vi.fn(FIXED_SUFFIX);

    const code = generateAppointmentCode(
      new Date('2026-11-10T01:00:00Z'),
      random,
    );

    expect(code).toBe('CLX-20261110-ABCDE');
    expect(code).toMatch(APPOINTMENT_CODE_PATTERN);
    expect(random).toHaveBeenCalledExactlyOnceWith(
      APPOINTMENT_CODE_SUFFIX_LENGTH,
    );
    expect(APPOINTMENT_CODE_SUFFIX_LENGTH).toBe(5);
  });

  it.each([
    [
      '16:59:59.999 UTC vẫn là ngày D ở Việt Nam',
      '2026-11-10T16:59:59.999Z',
      '20261110',
    ],
    [
      '17:00:00 UTC đã là ngày D+1 ở Việt Nam (không phải ngày UTC)',
      '2026-11-10T17:00:00.000Z',
      '20261111',
    ],
    [
      'qua năm: 31/12 17:00 UTC là 01/01 năm sau',
      '2026-12-31T17:00:00.000Z',
      '20270101',
    ],
    [
      '00:00 giờ Việt Nam (17:00 UTC ngày trước) là ngày D',
      '2026-11-09T17:00:00.000Z',
      '20261110',
    ],
  ])('ngày theo giờ Việt Nam: %s', (_name, instant, day) => {
    expect(generateAppointmentCode(new Date(instant), FIXED_SUFFIX)).toBe(
      `CLX-${day}-ABCDE`,
    );
  });

  it('không đổi `now` truyền vào', () => {
    const now = new Date('2026-11-10T01:00:00.789Z');

    generateAppointmentCode(now, FIXED_SUFFIX);

    expect(now.toISOString()).toBe('2026-11-10T01:00:00.789Z');
  });
});

describe('TAO-01 generateAppointmentCode: bộ sinh sai bị từ chối', () => {
  it.each([
    ['chứa I', () => 'ABCDI'],
    ['chứa L', () => 'ABCDL'],
    ['chứa O', () => 'ABCDO'],
    ['chứa U', () => 'ABCDU'],
    ['chữ thường', () => 'abcde'],
    ['thiếu một ký tự', () => 'ABCD'],
    ['thừa một ký tự', () => 'ABCDEF'],
    ['rỗng', () => ''],
    ['có dấu gạch (tiêm thêm phần mã)', () => 'AB-DE'],
  ])('%s ⇒ ném RangeError, không trả mã hỏng', (_name, random) => {
    expect(() =>
      generateAppointmentCode(new Date('2026-11-10T01:00:00Z'), random),
    ).toThrow(RangeError);
  });
});

describe('TAO-01 randomCodeSuffix: bảng Crockford 32 ký tự từ crypto.randomInt', () => {
  afterEach(async () => {
    // Trả `randomInt` về hàm thật cho ca sau
    const actual =
      await vi.importActual<typeof import('node:crypto')>('node:crypto');
    vi.mocked(randomInt).mockImplementation((max: number) =>
      actual.randomInt(max),
    );
  });

  it('chỉ số 0…31 cho ra đúng bảng, theo thứ tự, và mỗi lần chọn gọi randomInt(32): không lệch, không bỏ ký tự', () => {
    let next = 0;
    vi.mocked(randomInt).mockImplementation(() => next++);

    const text = randomCodeSuffix(32);

    expect(text).toBe(ALPHABET);
    expect(vi.mocked(randomInt).mock.calls).toHaveLength(32);
    expect(vi.mocked(randomInt).mock.calls.every(([max]) => max === 32)).toBe(
      true,
    );
  });

  it('bảng khớp với lớp ký tự của APPOINTMENT_CODE_PATTERN: cả 32 ký tự đều qua mẫu, và không ký tự I, L, O, U', () => {
    for (const letter of ALPHABET)
      expect(`CLX-20261110-AAAA${letter}`).toMatch(APPOINTMENT_CODE_PATTERN);
    expect(ALPHABET).toHaveLength(32);
    expect(ALPHABET).not.toMatch(/[ILOU]/);
    // mọi chữ hoa và chữ số còn lại đều có mặt (36 ký tự trừ bốn ký tự cấm)
    expect(
      '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'
        .split('')
        .filter((c) => !'ILOU'.includes(c))
        .join(''),
    ).toBe(ALPHABET);
  });

  it('10.000 phần đuôi thật: mọi mã khớp mẫu, độ dài đúng, và đủ đa dạng (không phải hằng)', () => {
    const codes = Array.from({ length: 10_000 }, () =>
      generateAppointmentCode(
        new Date('2026-11-10T01:00:00Z'),
        randomCodeSuffix,
      ),
    );

    expect(codes.every((code) => APPOINTMENT_CODE_PATTERN.test(code))).toBe(
      true,
    );
    expect(codes.every((code) => code.length === 18)).toBe(true);
    // 32^5 ≈ 33,5 triệu: 10.000 mã gần như không trùng (trùng nhiều là bộ sinh hỏng)
    expect(new Set(codes).size).toBeGreaterThan(9_900);
  });

  it('randomCodeSuffix(n) trả đúng n ký tự', () => {
    expect(randomCodeSuffix(0)).toBe('');
    expect(randomCodeSuffix(7)).toHaveLength(7);
  });
});

// Đóng Epic booking (16/12/2026) — BB-03 (PLAN booking 7.x "Bảo mật", H17): mã lịch hẹn KHÔNG tuần tự và có đủ không gian mỗi ngày, để biết một mã không đoán được mã kế tiếp.
describe('BB-03 mã lịch hẹn không tuần tự, entropy 5 ký tự mỗi ngày', () => {
  const NOW = new Date('2026-11-10T01:00:00Z');
  /** Giá trị số của phần đuôi theo cơ số 32 (thứ tự trong bảng Crockford) */
  const valueOf = (code: string) =>
    code
      .slice(-APPOINTMENT_CODE_SUFFIX_LENGTH)
      .split('')
      .reduce((total, char) => total * 32 + ALPHABET.indexOf(char), 0);

  it('không gian mỗi ngày là 32^5 = 33.554.432 mã (≈ 25 bit), phần ngày là CHUNG nên toàn bộ entropy nằm ở năm ký tự đuôi', () => {
    expect(ALPHABET.length ** APPOINTMENT_CODE_SUFFIX_LENGTH).toBe(33_554_432);
    expect(Math.log2(ALPHABET.length) * APPOINTMENT_CODE_SUFFIX_LENGTH).toBe(
      25,
    );
    const sameDay = Array.from({ length: 50 }, () =>
      generateAppointmentCode(NOW, randomCodeSuffix),
    );
    expect(new Set(sameDay.map((code) => code.slice(0, 13))).size).toBe(1);
  });

  it('2.000 mã sinh liên tiếp: không cặp kề nào là "mã trước + 1" hay "mã trước − 1", và hiệu giữa hai mã kề không cố định (không phải bộ đếm)', () => {
    const values = Array.from({ length: 2_000 }, () =>
      valueOf(generateAppointmentCode(NOW, randomCodeSuffix)),
    );
    const steps = values.slice(1).map((value, index) => value - values[index]!);

    expect(steps.filter((step) => Math.abs(step) === 1)).toHaveLength(0);
    // Bộ đếm (hay bộ đếm có bước cố định) cho đúng MỘT giá trị hiệu; ngẫu nhiên cho gần 2.000 giá trị khác nhau
    expect(new Set(steps).size).toBeGreaterThan(1_900);
  });

  it('32.000 phần đuôi thật: ở MỖI vị trí, mỗi ký tự xuất hiện gần đều (kỳ vọng 1.000 lần, chấp nhận 700 đến 1.300): không vị trí nào cố định hay lệch', () => {
    const suffixes = Array.from({ length: 32_000 }, () =>
      randomCodeSuffix(APPOINTMENT_CODE_SUFFIX_LENGTH),
    );
    for (
      let position = 0;
      position < APPOINTMENT_CODE_SUFFIX_LENGTH;
      position += 1
    ) {
      const counts = new Map<string, number>();
      for (const suffix of suffixes) {
        const char = suffix.charAt(position);
        counts.set(char, (counts.get(char) ?? 0) + 1);
      }
      expect(counts.size, `vị trí ${String(position)}`).toBe(32);
      for (const [char, count] of counts) {
        expect(
          count,
          `vị trí ${String(position)} ký tự ${char}`,
        ).toBeGreaterThanOrEqual(700);
        expect(
          count,
          `vị trí ${String(position)} ký tự ${char}`,
        ).toBeLessThanOrEqual(1_300);
      }
    }
  });
});

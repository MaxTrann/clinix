import {
  evaluatePasswordChecklist,
  isChecklistComplete,
  PASSWORD_CHECKLIST_ITEMS,
} from './password-checklist-rules';
import {
  checkPassword,
  PASSWORD_ISSUES,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  PASSWORD_SPECIAL_CHARACTERS,
} from './password-policy';

// Góp ý khảo sát 18/12/2026 (G4): bốn điều kiện mật khẩu tính từ giá trị đang gõ. Mã ca PCL-nn là [đề xuất]. Luật KHÔNG viết lại ở đây: mọi ca so với `checkPassword` và hằng của `password-policy.ts`.
// Glob thay cho import (cùng lý do với `password-policy.test.ts`): Docker build của web không có apps/api, glob chỉ chạy ở vitest.
interface PasswordVector {
  input: string;
  expected: string;
  note: string;
}
const files = import.meta.glob<PasswordVector[]>(
  '../../../../../api/src/auth/password/password-policy.vectors.json',
  { eager: true, import: 'default' },
);
const vectors = Object.values(files)[0] ?? [];

// Mật khẩu hợp lệ làm nền, đổi từng thứ một để thấy đúng MỘT dòng đổi trạng thái
const GOOD = 'Clinix@12';

describe('PCL-01 ô trống', () => {
  it('PCL-01 cả bốn dòng ở "chưa đạt" (kể cả dòng ký tự: ô trống chưa vi phạm gì)', () => {
    expect(evaluatePasswordChecklist('')).toStrictEqual({
      length: 'pending',
      digit: 'pending',
      special: 'pending',
      charset: 'pending',
    });
  });
});

describe('PCL-02 dòng 1: độ dài từ tối thiểu đến tối đa', () => {
  const pad = (length: number) => `Aa1!${'x'.repeat(length - 4)}`;

  it.each([
    [PASSWORD_MIN_LENGTH - 1, 'pending'],
    [PASSWORD_MIN_LENGTH, 'met'],
    [PASSWORD_MAX_LENGTH, 'met'],
    [PASSWORD_MAX_LENGTH + 1, 'pending'],
  ] as const)('PCL-02 độ dài %i ⇒ %s', (length, expected) => {
    expect(evaluatePasswordChecklist(pad(length)).length).toBe(expected);
  });

  it('PCL-02 dòng 1 chỉ xét độ dài: dài 8 mà thiếu chữ số và ký tự đặc biệt vẫn "đạt"', () => {
    const result = evaluatePasswordChecklist('abcdefgh');
    expect(result.length).toBe('met');
    expect(result.digit).toBe('pending');
    expect(result.special).toBe('pending');
  });

  it('PCL-02 dấu cách đầu và cuối được tính vào độ dài (không trim, như checkPassword)', () => {
    expect(evaluatePasswordChecklist(' abc1!x ').length).toBe('met');
    expect(evaluatePasswordChecklist(' abc1!').length).toBe('pending');
  });
});

describe('PCL-03 dòng 2: ít nhất một chữ số', () => {
  it('PCL-03 có chữ số 0 đến 9 ⇒ đạt; không có ⇒ chưa đạt', () => {
    for (const digit of '0123456789')
      expect(evaluatePasswordChecklist(`abc${digit}`).digit).toBe('met');
    expect(evaluatePasswordChecklist('Abcdef!x').digit).toBe('pending');
  });

  it('PCL-03 chữ số không phải ASCII không tính (như checkPassword dùng [0-9])', () => {
    // chữ số Ả Rập-Ấn Độ U+0663
    const result = evaluatePasswordChecklist('Abc\u0663ef!x');
    expect(result.digit).toBe('pending');
    expect(result.charset).toBe('violated');
  });
});

describe('PCL-04 dòng 3: ít nhất một ký tự đặc biệt', () => {
  it('PCL-04 MỌI ký tự trong PASSWORD_SPECIAL_CHARACTERS đều tính', () => {
    expect(PASSWORD_SPECIAL_CHARACTERS).toHaveLength(32);
    for (const char of PASSWORD_SPECIAL_CHARACTERS)
      expect(evaluatePasswordChecklist(`Abc1${char}`).special, char).toBe(
        'met',
      );
  });

  it('PCL-04 dấu cách, chữ và số KHÔNG phải ký tự đặc biệt', () => {
    expect(evaluatePasswordChecklist('abc 1234').special).toBe('pending');
    expect(evaluatePasswordChecklist('Abcdefg1').special).toBe('pending');
  });

  it('PCL-04 ví dụ trong câu "(ví dụ ! @ # $ % .)" đều thuộc bảng ký tự đặc biệt', () => {
    const special = PASSWORD_CHECKLIST_ITEMS.find(
      (item) => item.key === 'special',
    );
    const example = /\(ví dụ ([^)]*)\)/.exec(special?.text ?? '')?.[1] ?? '';
    const chars = example.split(' ');
    expect(chars.length).toBeGreaterThan(0);
    for (const char of chars)
      expect(PASSWORD_SPECIAL_CHARACTERS).toContain(char);
  });
});

describe('PCL-05 dòng 4: chỉ chữ không dấu, chữ số, dấu câu và dấu cách', () => {
  it('PCL-05 ASCII in được (0x20 đến 0x7E, gồm dấu cách và ~) ⇒ đạt', () => {
    expect(evaluatePasswordChecklist(GOOD).charset).toBe('met');
    expect(evaluatePasswordChecklist(' ~ ').charset).toBe('met');
  });

  it.each([
    ['chữ có dấu', 'Mậtkhẩu1!'],
    ['emoji', 'Abc1!😀xy'],
    ['khoảng trắng không ngắt U+00A0', 'Abc1!\u00a0xy'],
    ['ký tự điều khiển (tab)', 'Abc1!\txy'],
    ['xuống dòng', 'Abc1!\nxy'],
    ['DEL U+007F', 'Abc1!\u007fxy'],
  ])('PCL-05 %s ⇒ vi phạm', (_name, password) => {
    expect(evaluatePasswordChecklist(password).charset).toBe('violated');
  });

  it('PCL-05 chữ có dấu chỉ làm dòng 4 đỏ; ba dòng kia vẫn tính riêng', () => {
    // "Mậtkhẩu1!": 9 ký tự, có chữ số, có "!"
    expect(evaluatePasswordChecklist('Mậtkhẩu1!')).toStrictEqual({
      length: 'met',
      digit: 'met',
      special: 'met',
      charset: 'violated',
    });
  });
});

describe('PCL-06 khớp checkPassword', () => {
  it('PCL-06 bộ vector của API đọc được', () => {
    expect(vectors.length).toBeGreaterThan(0);
  });

  it('PCL-06 mọi vector: "bốn dòng đều đạt" ⇔ checkPassword trả null', () => {
    for (const { input, expected, note } of vectors) {
      const result = evaluatePasswordChecklist(input);
      expect(isChecklistComplete(result), note).toBe(expected === 'OK');
      expect(isChecklistComplete(result), note).toBe(
        checkPassword(input) === null,
      );
    }
  });

  it('PCL-06 vector báo ký tự không hợp lệ ⇒ dòng 4 vi phạm; vector báo sai độ dài, chữ số, ký tự đặc biệt ⇒ dòng 4 không vi phạm', () => {
    for (const { input, expected, note } of vectors) {
      const { charset } = evaluatePasswordChecklist(input);
      if (expected === PASSWORD_ISSUES.INVALID_CHARACTERS)
        expect(charset, note).toBe('violated');
      else expect(charset, note).not.toBe('violated');
    }
  });
});

describe('PCL-07 chữ của bốn dòng', () => {
  it('PCL-07 đúng thứ tự và chữ của phiếu; số 8 và 64 lấy từ hằng, không chép lại', () => {
    expect(PASSWORD_CHECKLIST_ITEMS.map((item) => item.key)).toStrictEqual([
      'length',
      'digit',
      'special',
      'charset',
    ]);
    expect(PASSWORD_CHECKLIST_ITEMS.map((item) => item.text)).toStrictEqual([
      `Từ ${PASSWORD_MIN_LENGTH} đến ${PASSWORD_MAX_LENGTH} ký tự`,
      'Có ít nhất một chữ số',
      'Có ít nhất một ký tự đặc biệt (ví dụ ! @ # $ % .)',
      'Chỉ dùng chữ không dấu, chữ số, dấu câu và dấu cách',
    ]);
  });
});

import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  PASSWORD_SPECIAL_CHARACTERS,
} from './password-policy';

// Bốn điều kiện mật khẩu tính từ giá trị ĐANG GÕ (góp ý khảo sát 18/12/2026, G4): danh sách dưới ô mật khẩu của trang đăng ký. HÀM THUẦN, không React.
// Luật KHÔNG viết lại ở đây: số 8 và 64, bảng ký tự đặc biệt lấy từ `password-policy.ts`; phần "ký tự in được ASCII" dùng đúng khoảng mà `checkPassword` dùng (0x20 đến 0x7E, đếm từng đơn vị mã UTF-16,
// không trim, không chuẩn hoá Unicode). Test `password-checklist-rules.test.ts` chạy cả bộ vector của API: "bốn dòng đều đạt" ⇔ `checkPassword` trả null.
// Mỗi dòng chỉ xét MỘT điều: dòng 1 chỉ độ dài, dòng 4 chỉ tập ký tự (nên mật khẩu có chữ có dấu vẫn có thể đạt dòng 1 đến 3 và chỉ dòng 4 đỏ).

export type ChecklistKey = 'length' | 'digit' | 'special' | 'charset';

/**
 * `pending` = chưa đạt (cả khi ô còn trống); `met` = đạt; `violated` = vi phạm, CHỈ dòng `charset` có (ký tự ngoài ASCII in được: chữ có dấu, emoji, U+00A0, ký tự điều khiển).
 * Ô trống không vi phạm gì nên dòng `charset` ở `pending`.
 */
export type ChecklistStatus = 'pending' | 'met' | 'violated';
export type ChecklistResult = Record<ChecklistKey, ChecklistStatus>;

// Chữ của bốn dòng theo phiếu 18/12/2026. Ví dụ "! @ # $ % ." chỉ là chữ minh hoạ (như `PASSWORD_RULE_MESSAGE`); test khoá mỗi ký tự ví dụ phải thuộc bảng thật.
export const PASSWORD_CHECKLIST_ITEMS: readonly {
  key: ChecklistKey;
  text: string;
}[] = [
  {
    key: 'length',
    text: `Từ ${PASSWORD_MIN_LENGTH} đến ${PASSWORD_MAX_LENGTH} ký tự`,
  },
  { key: 'digit', text: 'Có ít nhất một chữ số' },
  {
    key: 'special',
    text: 'Có ít nhất một ký tự đặc biệt (ví dụ ! @ # $ % .)',
  },
  {
    key: 'charset',
    text: 'Chỉ dùng chữ không dấu, chữ số, dấu câu và dấu cách',
  },
];

// Cùng khoảng với `checkPassword`: dấu cách đến dấu ngã
const PRINTABLE_ASCII_FIRST = 0x20;
const PRINTABLE_ASCII_LAST = 0x7e;

function isPrintableAscii(password: string): boolean {
  for (let i = 0; i < password.length; i++) {
    const code = password.charCodeAt(i);
    if (code < PRINTABLE_ASCII_FIRST || code > PRINTABLE_ASCII_LAST)
      return false;
  }
  return true;
}

export function evaluatePasswordChecklist(password: string): ChecklistResult {
  const empty = password === '';
  const lengthOk =
    password.length >= PASSWORD_MIN_LENGTH &&
    password.length <= PASSWORD_MAX_LENGTH;
  const digitOk = /[0-9]/.test(password);
  // `Array.from` tách theo ký tự (cặp thay thế của emoji là một); ký tự đặc biệt đều ASCII nên chỉ cần `includes` trên từng ký tự
  const specialOk = Array.from(password).some((char) =>
    PASSWORD_SPECIAL_CHARACTERS.includes(char),
  );
  const charsetOk = isPrintableAscii(password);
  return {
    length: lengthOk ? 'met' : 'pending',
    digit: digitOk ? 'met' : 'pending',
    special: specialOk ? 'met' : 'pending',
    charset: empty ? 'pending' : charsetOk ? 'met' : 'violated',
  };
}

/** Cả bốn dòng đạt ⇔ `checkPassword` trả null (được test bằng bộ vector của API). */
export function isChecklistComplete(result: ChecklistResult): boolean {
  return Object.values(result).every((status) => status === 'met');
}

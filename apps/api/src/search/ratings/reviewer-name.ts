// Tên người nhận xét hiện công khai (search BS-02; Đại chốt 04/12: "Nguyễn Văn An" ⇒ "Nguyễn A.").
// Chính sách họ tên chỉ đòi "có ít nhất một chữ cái" (auth/validation/full-name-policy.ts) nên trường này có thể chứa số điện thoại hay email:
// vì vậy chữ đầu chỉ được giữ nguyên khi nó trông như một chữ trong tên, không thì cũng rút còn chữ cái đầu.
const FALLBACK = 'Bệnh nhân';
const HAS_LETTER = /\p{L}/u;
// Chữ cái (kèm dấu), cho phép dấu nháy và gạch nối của tên nước ngoài
const NAME_WORD = /^[\p{L}\p{M}'’-]+$/u;

const initial = (word: string) =>
  `${(/\p{L}\p{M}*/u.exec(word)?.[0] ?? '').toUpperCase()}.`;

export function shortReviewerName(hoTen: string): string {
  // `\s` của Unicode gồm cả khoảng trắng không ngắt; chữ không có chữ cái nào (số, biểu tượng) bị bỏ
  const words = hoTen
    .normalize('NFC')
    .split(/\s+/u)
    .filter((word) => HAS_LETTER.test(word));
  const family = words[0];
  const given = words.at(-1);
  if (family === undefined || given === undefined) return FALLBACK;
  if (words.length === 1) return initial(given);
  return `${NAME_WORD.test(family) ? family : initial(family)} ${initial(given)}`;
}

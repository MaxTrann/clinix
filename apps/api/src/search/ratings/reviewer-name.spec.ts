import { shortReviewerName } from './reviewer-name.js';

// search BS-02 — tên người nhận xét hiện công khai (Đại chốt 04/12: "Nguyễn Văn An" ⇒ "Nguyễn A."). Mã ca DGC-01 `[đề xuất]`. Mọi giá trị mong đợi viết tay.
const NO_BREAK_SPACE = String.fromCodePoint(0x00a0);
const IDEOGRAPHIC_SPACE = String.fromCodePoint(0x3000);

describe('DGC-01 `[đề xuất]` họ + chữ cái đầu của tên', () => {
  it.each([
    ['Nguyễn Văn An', 'Nguyễn A.'],
    ['Trần Bình', 'Trần B.'],
    ['Lê Hoàng Minh Cường', 'Lê C.'],
    ['An', 'A.'],
    ['  Nguyễn    Văn   An  ', 'Nguyễn A.'],
    [`Nguyễn${NO_BREAK_SPACE}Văn${IDEOGRAPHIC_SPACE}An`, 'Nguyễn A.'],
    ['đỗ thị đào', 'đỗ Đ.'],
    ["O'Brien John", "O'Brien J."],
    ['Jean-Luc Picard', 'Jean-Luc P.'],
    ['Lan Anh 😀', 'Lan A.'],
    ['Nguyễn Văn An (con)', 'Nguyễn C.'],
  ])('%j ⇒ %j', (hoTen, expected) => {
    expect(shortReviewerName(hoTen)).toBe(expected);
  });

  it('đầu vào dạng tổ hợp (NFD) ra cùng một chuỗi NFC', () => {
    const short = shortReviewerName('Nguyễn Văn Ánh'.normalize('NFD'));
    expect(short).toBe('Nguyễn Á.'.normalize('NFC'));
    expect(short).toBe(short.normalize('NFC'));
  });
});

describe('DGC-01 `[đề xuất]` họ tên chứa thứ không phải tên (số điện thoại, email)', () => {
  it.each([
    ['0901234567 An', 'A.'],
    ['An 0901234567', 'A.'],
    ['abc@gmail.com An', 'A. A.'],
    ['an.nguyen@mail.vn', 'A.'],
    ['Nguyễn0901234567 Văn An', 'N. A.'],
  ])('%j ⇒ %j: không chép nguyên chữ đó ra ngoài', (hoTen, expected) => {
    expect(shortReviewerName(hoTen)).toBe(expected);
  });

  it.each(['', '   ', '0901 234 567', '😀 !!!'])(
    '%j không có chữ cái nào ⇒ "Bệnh nhân"',
    (hoTen) => {
      expect(shortReviewerName(hoTen)).toBe('Bệnh nhân');
    },
  );
});

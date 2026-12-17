import { endSentence } from './end-sentence.js';

// Sửa UI trước demo, mục 10 (B2): thông báo không được có hai dấu câu liền nhau ở cuối.
describe('NDL-06, CN-60, CN-93 endSentence', () => {
  it('chữ chưa có dấu kết câu: thêm một dấu chấm', () => {
    expect(endSentence('Theo yêu cầu')).toBe('Theo yêu cầu.');
    expect(endSentence('Phòng 2)')).toBe('Phòng 2).');
    expect(endSentence('Còn chờ,')).toBe('Còn chờ,.');
  });

  it.each(['.', '!', '?', '…'])(
    'chữ đã kết thúc bằng "%s": giữ nguyên',
    (mark) => {
      expect(endSentence(`Theo yêu cầu${mark}`)).toBe(`Theo yêu cầu${mark}`);
    },
  );
});

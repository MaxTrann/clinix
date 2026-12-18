// Đóng câu cho chữ người dùng nhập (lý do, ghi chú) trước khi ghép vào thông báo: đã kết thúc bằng dấu câu thì giữ nguyên, để không ra "..", "?." hay "….".
const SENTENCE_END = /[.!?…]$/;

export function endSentence(text: string): string {
  return SENTENCE_END.test(text) ? text : `${text}.`;
}

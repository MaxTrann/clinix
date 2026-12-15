import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { KEYWORD_MAX_LENGTH } from './doctors/doctor-filter-rules';

// Chữ tìm của hai trang danh sách công khai chỉ có một ô tìm (Chuyên khoa, Chi nhánh) nằm trên URL bằng khoá `q` (Đại chốt 14/12/2026, góp ý của người dùng thử: bấm Back từ trang chi tiết
// phải về đúng chữ đã tìm). Từ khoá tên chuyên khoa hay chi nhánh không phải dữ liệu cá nhân và KHÔNG ghi `localStorage`, `sessionStorage`, cookie. Cùng khoá `q` với trang bác sĩ.
export const KEYWORD_PARAM = 'q';

// Chữ đã chuẩn hoá: cắt khoảng trắng hai đầu (như trước đây) và tối đa `KEYWORD_MAX_LENGTH` = 100 ký tự, đúng giới hạn của API (`SEARCH_QUERY_MAX_LENGTH`: quá dài thì 400 `TU_KHOA_KHONG_HOP_LE`).
// Ô tìm của hai trang này không có `maxLength` nên chữ gõ dài hơn cũng được cắt ở đây, cả khi đọc URL lẫn khi ghi, để URL và truy vấn luôn là cùng một chữ.
export function normalizeKeyword(raw: string): string {
  return raw.trim().slice(0, KEYWORD_MAX_LENGTH);
}

// URL là dữ liệu NGƯỜI DÙNG SỬA ĐƯỢC: chữ đọc ra luôn được chuẩn hoá lại; khoá vắng thì là chuỗi rỗng
export function readKeyword(params: URLSearchParams): string {
  return normalizeKeyword(params.get(KEYWORD_PARAM) ?? '');
}

/**
 * Ô tìm có chữ đã áp dụng (`q`) trên URL. Chữ đang gõ (`input`) là state; sau `debounceMs` kể từ lần gõ cuối thì chữ đã chuẩn hoá thành `q` và được ghi lên URL bằng `replace` (không ghi từng phím,
 * không thêm mục lịch sử). Mở liên kết có `?q=` thì ô hiện đúng chữ và truy vấn dùng chữ đó ngay. URL đổi từ ngoài (nút Back, liên kết) thì ô và `q` theo URL; các khoá khác trên URL giữ nguyên.
 * `q` là state của trang (URL chỉ phản chiếu) để truy vấn đổi cùng lúc với chi nhánh ở "Xoá bộ lọc": URL do router cập nhật bằng `startTransition` nên chậm hơn state một nhịp.
 */
export function useUrlKeyword(debounceMs: number) {
  const [params, setParams] = useSearchParams();
  const urlKeyword = readKeyword(params);
  const [input, setInput] = useState(urlKeyword);
  const [q, setQ] = useState(urlKeyword);

  // URL đổi từ ngoài (không phải do chính mình ghi: lúc đó nó đã bằng `q`) thì `q` và ô theo URL
  const [seenUrlKeyword, setSeenUrlKeyword] = useState(urlKeyword);
  if (seenUrlKeyword !== urlKeyword) {
    setSeenUrlKeyword(urlKeyword);
    if (urlKeyword !== q) {
      setQ(urlKeyword);
      setInput(urlKeyword);
    }
  }

  // Ghi chữ lên URL bằng `replace`, rỗng thì bỏ khoá; giữ nguyên các khoá khác
  const writeKeyword = useCallback(
    (keyword: string) =>
      setParams(
        (previous) => {
          const next = new URLSearchParams(previous);
          if (keyword === '') next.delete(KEYWORD_PARAM);
          else next.set(KEYWORD_PARAM, keyword);
          return next;
        },
        { replace: true },
      ),
    [setParams],
  );

  // Tự tìm sau `debounceMs` kể từ lần gõ cuối; chữ chuẩn hoá bằng chữ đã áp dụng thì không làm gì
  useEffect(() => {
    const typed = normalizeKeyword(input);
    if (typed === q) return;
    const timer = setTimeout(() => {
      setQ(typed);
      writeKeyword(typed);
    }, debounceMs);
    return () => clearTimeout(timer);
  }, [input, q, debounceMs, writeKeyword]);

  // "Xoá bộ lọc": xoá chữ trong ô, chữ đã áp dụng và khoá trên URL cùng lúc
  const clear = () => {
    setInput('');
    setQ('');
    writeKeyword('');
  };

  return { input, setInput, q, clear };
}

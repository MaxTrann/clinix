import type { ReactNode } from 'react';
import { COMMON_LIST_TEXT } from './list-text';

// Bố cục thẻ lọc dùng chung của ba trang danh sách lịch hẹn (Quản trị viên, Lễ tân, Bác sĩ; Đại duyệt hình 11/12/2026). Yêu cầu: ở mọi bề rộng KHÔNG dòng nào để trống một khoảng.
// Điểm ngắt theo BỀ RỘNG CỦA THẺ (container query), không theo cửa sổ: cùng một màn hình, trang có thanh bên và không có thanh bên cho thẻ rộng khác nhau.
export function FilterCard(props: { children: ReactNode }) {
  return (
    <div className="@container mt-4 rounded-xl border border-gray-200 bg-white p-4">
      {props.children}
    </div>
  );
}

// Hàng chính, đúng thứ tự: Tìm kiếm, Thời gian khám, Từ ngày, Đến ngày, Ca khám, (Sắp xếp), Đặt lại. Ba mức:
//  - thẻ hẹp: mỗi ô một dòng, riêng Từ/Đến (và Sắp xếp/Đặt lại) đi đôi khi đủ chỗ;
//  - thẻ vừa: hai dòng kín [Tìm kiếm | Thời gian] và [Từ | Đến | Ca | (Sắp xếp) | Đặt lại];
//  - thẻ đủ rộng: một dòng (hai khối con thành `contents` nên mọi ô cùng nằm trong một lưới).
// Cột chứa nhóm nút dùng `minmax(max-content, …)` để các nút không bị xuống dòng khi còn chỗ. Hai bộ lớp viết nguyên chuỗi vì Tailwind chỉ sinh CSS cho lớp đọc được nguyên văn trong mã.
// Ngưỡng là bề rộng NỘI DUNG của thẻ (đã trừ đệm và viền), chọn từ số đo thật để không ô nào bị cắt chữ: ô ngày cần từ 177 px, ô tìm của Lễ tân (chữ gợi ý dài) cần 455 px.
const LAYOUT = {
  plain: {
    outer:
      '@min-[1600px]:grid-cols-[minmax(455px,1.8fr)_minmax(max-content,1.8fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(max-content,1.3fr)_auto]',
    top: '@min-[920px]:grid-cols-2 @min-[1600px]:contents',
    bottom:
      '@min-[920px]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(max-content,1.5fr)_auto] @min-[1600px]:contents',
    dates: '@min-[920px]:contents',
    shift: 'col-span-2 @min-[920px]:col-span-1',
    // Không có Sắp xếp: nút đặt lại chiếm cả dòng ở thẻ hẹp
    reset: 'col-span-2 @min-[920px]:col-span-1',
    spacer: 'hidden @min-[920px]:block',
    sort: '',
  },
  sorted: {
    outer:
      '@min-[1790px]:grid-cols-[minmax(0,1.5fr)_minmax(max-content,2.6fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(max-content,1.5fr)_minmax(0,1fr)_auto]',
    top: '@min-[900px]:grid-cols-[minmax(0,1fr)_minmax(max-content,1.3fr)] @min-[1790px]:contents',
    bottom:
      '@min-[960px]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(max-content,1.25fr)_minmax(0,1fr)_auto] @min-[1790px]:contents',
    dates: '@min-[960px]:contents',
    shift: 'col-span-2 @min-[960px]:col-span-1',
    // Sắp xếp và nút đặt lại đi đôi, trừ thẻ quá hẹp (nửa dòng không đủ chữ của nút)
    reset: 'col-span-2 @min-[420px]:col-span-1',
    spacer: 'hidden @min-[420px]:block',
    sort: 'col-span-2 @min-[420px]:col-span-1',
  },
} as const;

export function FilterMainRow(props: {
  search: ReactNode;
  period: ReactNode;
  // Hai ô `Từ ngày`, `Đến ngày` (`DateRangeFields`)
  dates: ReactNode;
  shift: ReactNode;
  sort?: ReactNode;
  reset: ReactNode;
}) {
  const layout = props.sort === undefined ? LAYOUT.plain : LAYOUT.sorted;
  return (
    <div className={`grid grid-cols-1 gap-3 ${layout.outer}`}>
      <div className={`grid grid-cols-1 gap-3 ${layout.top}`}>
        <div>
          <p
            aria-hidden="true"
            className="mb-1 text-xs font-medium text-gray-700"
          >
            {COMMON_LIST_TEXT.searchCaption}
          </p>
          {props.search}
        </div>
        {props.period}
      </div>
      <div className={`grid grid-cols-2 gap-3 ${layout.bottom}`}>
        {/* Thẻ hẹp (điện thoại): Từ và Đến xếp dọc để ngày không bị cắt */}
        <div
          className={`col-span-2 grid grid-cols-1 gap-3 @min-[370px]:grid-cols-2 ${layout.dates}`}
        >
          {props.dates}
        </div>
        <div className={layout.shift}>{props.shift}</div>
        {props.sort !== undefined && (
          <div className={layout.sort}>{props.sort}</div>
        )}
        <div className={layout.reset}>
          {/* Chỗ trống cao bằng một dòng nhãn để nút thẳng hàng với các ô bên cạnh */}
          <p aria-hidden="true" className={`mb-1 text-xs ${layout.spacer}`}>
            &nbsp;
          </p>
          {props.reset}
        </div>
      </div>
    </div>
  );
}

// Hàng các ô chọn: chia đều, thiếu chỗ thì xuống dòng và ô còn lại giãn ra cho kín dòng
export function FilterSelectRow(props: { children: ReactNode }) {
  return (
    <div className="mt-3 flex flex-wrap items-start gap-3 border-t border-gray-100 pt-3 *:min-w-44 *:flex-1">
      {props.children}
    </div>
  );
}

import type { ReactNode } from 'react';
import { COMMON_LIST_TEXT } from './list-text';

// Bố cục thẻ lọc dùng chung của ba trang danh sách lịch hẹn (Quản trị viên, Lễ tân, Bác sĩ). Quy tắc Đại duyệt hình 11/12/2026 (lần hai, thay quy tắc "không dòng nào để trống một khoảng"):
// MỖI Ô RỘNG VỪA NỘI DUNG của nó, chỉ ô tìm co giãn (tối đa 480 px), "Đặt lại bộ lọc" đứng ngay sau ô cuối, CHẤP NHẬN chỗ trống ở cuối hàng.
// Điểm ngắt theo BỀ RỘNG NỘI DUNG CỦA THẺ (container query), không theo cửa sổ. Thẻ hẹp hơn 430 px (điện thoại: cửa sổ tới 480 px thì thẻ rộng nhất 418 px): ô rộng hết dòng hoặc đi đôi.
// Các bộ lớp viết nguyên chuỗi vì Tailwind chỉ sinh CSS cho lớp đọc được nguyên văn trong mã.
export function FilterCard(props: { children: ReactNode }) {
  return (
    <div className="@container mt-4 rounded-xl border border-gray-200 bg-white p-4">
      {props.children}
    </div>
  );
}

// Ô nút đặt lại. Chỗ trống cao bằng một dòng nhãn để nút thẳng hàng với các ô bên cạnh; ở thẻ hẹp nút chiếm riêng một dòng nên không cần.
export function ResetCell(props: { children: ReactNode }) {
  return (
    <div className="w-full @min-[430px]:w-auto">
      <p aria-hidden="true" className="mb-1 hidden text-xs @min-[430px]:block">
        &nbsp;
      </p>
      {props.children}
    </div>
  );
}

// Ô tìm có nhãn "Tìm kiếm": ô DUY NHẤT co giãn. Tối thiểu 296 px: chữ gợi ý dài nhất (Quản trị viên) cần 294 px. Dòng báo lỗi dưới ô tự xuống dòng trong bề rộng này.
// `besideButton` (Bệnh nhân dưới 1024 px): ô đứng cùng dòng với nút "Bộ lọc" kể cả trên điện thoại, nên không chiếm hết dòng.
export function FilterSearchCell(props: {
  children: ReactNode;
  besideButton?: boolean;
}) {
  return (
    <div
      className={
        props.besideButton
          ? 'min-w-0 max-w-[480px] flex-1'
          : 'w-full @min-[430px]:w-auto @min-[430px]:max-w-[480px] @min-[430px]:min-w-0 @min-[430px]:flex-[1_1_296px]'
      }
    >
      <p aria-hidden="true" className="mb-1 text-xs font-medium text-gray-700">
        {COMMON_LIST_TEXT.searchCaption}
      </p>
      {props.children}
    </div>
  );
}

// Hàng chính, đúng thứ tự: Tìm kiếm, Thời gian khám, Từ ngày, Đến ngày, Ca khám. Trang Bác sĩ không có hàng ô chọn nên thêm `tail` (Sắp xếp, Đặt lại) ở cuối hàng này.
// Các ô đi cùng nhau được gom CỤM, thiếu chỗ thì cả cụm xuống dòng:
//  - Quản trị viên, Lễ tân: (Từ, Đến, Ca khám), để Ca khám không đứng một mình một dòng;
//  - Bác sĩ: (Từ, Đến) và (Ca khám, Sắp xếp, Đặt lại), để nút đặt lại không đứng lẻ.
export function FilterMainRow(props: {
  search: ReactNode;
  period: ReactNode;
  // Hai ô `Từ ngày`, `Đến ngày` (`DateRangeFields`)
  dates: ReactNode;
  shift: ReactNode;
  tail?: { sort: ReactNode; reset: ReactNode };
}) {
  // Điện thoại rất hẹp: Từ và Đến xếp dọc để ngày không bị cắt. Cột cố định (ngày cần tối thiểu 129 px) nên câu báo lỗi dưới ô không làm cột rộng ra
  const dates = (
    <div className="grid w-full grid-cols-1 gap-3 @min-[370px]:grid-cols-2 @min-[430px]:w-auto @min-[430px]:grid-cols-[140px_140px]">
      {props.dates}
    </div>
  );
  return (
    <div className="flex flex-wrap items-start gap-3">
      <FilterSearchCell>{props.search}</FilterSearchCell>
      <div className="w-full @min-[430px]:w-auto">{props.period}</div>
      {props.tail === undefined ? (
        <div className="flex w-full flex-col gap-3 @min-[430px]:w-auto @min-[430px]:flex-row @min-[430px]:flex-wrap @min-[430px]:items-start">
          {dates}
          <div>{props.shift}</div>
        </div>
      ) : (
        <>
          {dates}
          {/* Điện thoại: Ca khám một dòng, Sắp xếp và Đặt lại đi đôi khi đủ chỗ */}
          <div className="grid w-full grid-cols-1 gap-3 @min-[420px]:grid-cols-2 @min-[430px]:flex @min-[430px]:w-auto @min-[430px]:flex-wrap @min-[430px]:items-start">
            <div className="@min-[420px]:col-span-2">{props.shift}</div>
            <div className="@min-[430px]:w-[180px]">{props.tail.sort}</div>
            <ResetCell>{props.tail.reset}</ResetCell>
          </div>
        </>
      )}
    </div>
  );
}

// Một ô của hàng ô chọn. Thẻ rộng: tới 190 px (ô ngắn như Trạng thái: 180 px), co được tới 140 px khi hàng chật; tên dài bị cắt trong ô, không làm ô rộng ra (`min-w-0`).
// Điện thoại: ô rộng hết dòng hoặc đi đôi.
const SELECT_CELL = {
  normal:
    'min-w-44 flex-1 @min-[430px]:max-w-[190px] @min-[430px]:min-w-0 @min-[430px]:flex-[1_1_140px]',
  short:
    'min-w-44 flex-1 @min-[430px]:max-w-[180px] @min-[430px]:min-w-0 @min-[430px]:flex-[1_1_140px]',
} as const;

export function FilterSelectCell(props: {
  short?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={SELECT_CELL[props.short ? 'short' : 'normal']}>
      {props.children}
    </div>
  );
}

// Hàng các ô chọn (`FilterSelectCell`), "Đặt lại bộ lọc" đứng ngay sau ô cuối
export function FilterSelectRow(props: {
  children: ReactNode;
  reset: ReactNode;
}) {
  return (
    <div className="mt-3 flex flex-wrap items-start gap-3 border-t border-gray-100 pt-3">
      {props.children}
      <ResetCell>{props.reset}</ResetCell>
    </div>
  );
}

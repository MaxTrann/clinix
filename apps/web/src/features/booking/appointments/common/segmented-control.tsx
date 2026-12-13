// Nhóm nút liền khối "chọn một" của thẻ lọc lịch hẹn (Đại duyệt hình 11/12/2026): "Thời gian khám" và "Ca khám". Nút đang chọn nền `brand-strong` chữ trắng (ADR 0004),
// các nút khác chữ xám trên nền xám. Là nhóm nút `aria-pressed` (không `tablist`: không có `tabpanel`). Nhãn nhìn thấy cũng là tên của nhóm. Thẻ rộng: nút ôm sát chữ (đệm ngang 13 px; 14 px thì thẻ của Lễ tân ở cửa sổ 1536 px không đủ một hàng chính);
// điện thoại (thẻ hẹp hơn 430 px): nhóm rộng hết dòng, các nút chia đều (`flex-1`) và xuống dòng trong cùng khối nền khi thiếu chỗ.
export interface SegmentedOption<T extends string> {
  id: T;
  label: string;
}

export function SegmentedControl<T extends string>(props: {
  caption: string;
  options: readonly SegmentedOption<T>[];
  // `null`: giá trị hiện tại không khớp nút nào (ví dụ khoảng ngày tự gõ) nên không nút nào sáng
  selected: T | null;
  onSelect: (id: T) => void;
}) {
  return (
    <div>
      <p aria-hidden="true" className="mb-1 text-xs font-medium text-gray-700">
        {props.caption}
      </p>
      <div
        role="group"
        aria-label={props.caption}
        className="flex min-h-10 flex-wrap gap-1 rounded-xl bg-gray-100 p-1"
      >
        {props.options.map((option) => {
          const pressed = option.id === props.selected;
          return (
            <button
              key={option.id}
              type="button"
              aria-pressed={pressed}
              onClick={() => props.onSelect(option.id)}
              className={`min-h-8 flex-1 rounded-lg px-2.5 text-sm font-medium whitespace-nowrap @min-[430px]:flex-none @min-[430px]:px-[13px] ${
                pressed
                  ? 'bg-brand-strong text-white'
                  : 'text-gray-700 hover:bg-white'
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

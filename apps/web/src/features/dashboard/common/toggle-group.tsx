// Nhóm nút chọn một trong vài số liệu của một khối (F6, 02/12/2026; Make: "Doanh thu / Số lượt khám", "Theo lượt khám / Theo doanh thu"). Nút thật có
// `aria-pressed` để trình đọc màn hình biết nút đang chọn; vùng bấm tối thiểu 44 px (`min-h-11`); xuống dòng được khi hẹp.

export function ToggleGroup<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  /** Tên của nhóm cho trình đọc màn hình */
  label: string;
  options: readonly (readonly [T, string])[];
  value: T;
  onChange: (next: T) => void;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="flex flex-wrap gap-1 rounded-xl bg-gray-100 p-1 text-xs"
    >
      {options.map(([key, text]) => {
        const active = key === value;
        return (
          <button
            key={key}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(key)}
            className={`min-h-11 rounded-lg px-3 font-medium ${
              active
                ? 'bg-white text-gray-900 shadow-sm'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            {text}
          </button>
        );
      })}
    </div>
  );
}

import { ChevronDown, Search, X } from 'lucide-react';
import { useId, useLayoutEffect, useRef, useState } from 'react';
import { foldText } from '../../../shared/format/fold-text';
import type { ReceptionDoctor } from '../api/reception-api';

export interface DoctorComboboxProps {
  // Đã lọc theo chi nhánh, chuyên khoa và đã sắp theo bảng chữ cái
  doctors: readonly ReceptionDoctor[];
  value: string;
  // Giá trị của "Tất cả bác sĩ"
  allValue: string;
  onChange: (bacSiId: string) => void;
}

const ALL_LABEL = 'Tất cả bác sĩ';

// Ô lọc bác sĩ gõ tên để tìm, không cần dấu. Danh sách đã tải sẵn nên lọc ngay trên trình duyệt, không gọi thêm API.
export function DoctorCombobox({
  doctors,
  value,
  allValue,
  onChange,
}: DoctorComboboxProps) {
  const listId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);

  // Id từ URL không có trong danh sách (sửa URL): vẫn hiện để biết lưới đang lọc theo gì
  const selectedLabel =
    value === allValue
      ? ''
      : (doctors.find((d) => d.bacSiId === value)?.hoTen ?? `Bác sĩ #${value}`);
  const needle = foldText(query.trim());
  const options = [
    // Đang gõ thì không hiện "Tất cả": Enter chọn luôn bác sĩ khớp đầu tiên
    ...(needle === '' ? [{ id: allValue, name: ALL_LABEL, hint: '' }] : []),
    ...doctors
      .filter((d) => foldText(d.hoTen).includes(needle))
      .map((d) => ({
        id: d.bacSiId,
        name: d.hoTen,
        hint: `${d.chuyenKhoa.ten} · ${d.chiNhanh.ten}`,
      })),
  ];

  // Chọn xong hoặc bấm Esc mà ô còn focus: bôi đen chữ để gõ tiếp là thay luôn, không nối vào tên cũ
  useLayoutEffect(() => {
    if (!open && document.activeElement === input.current)
      input.current?.select();
  }, [open, selectedLabel]);

  function show() {
    setQuery('');
    setActive(0);
    setOpen(true);
  }

  function choose(id: string) {
    onChange(id);
    setOpen(false);
  }

  // Chỉ cuộn theo phím mũi tên; cuộn theo chuột sẽ làm danh sách tự trôi dưới con trỏ
  function move(step: number) {
    const next = Math.max(0, Math.min(active + step, options.length - 1));
    setActive(next);
    document
      .getElementById(`${listId}-${next}`)
      ?.scrollIntoView?.({ block: 'nearest' });
  }

  return (
    <div className="relative w-64">
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute top-3 left-3 size-4 text-gray-400"
      />
      <input
        ref={input}
        role="combobox"
        aria-label="Lọc theo bác sĩ"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-autocomplete="list"
        aria-activedescendant={
          open && options[active] ? `${listId}-${active}` : undefined
        }
        autoComplete="off"
        className="min-h-10 w-full rounded-lg border border-gray-200 bg-white pr-9 pl-9 text-sm text-gray-900 transition-colors placeholder:text-gray-500 hover:bg-gray-50"
        placeholder={open ? 'Tìm tên bác sĩ...' : ALL_LABEL}
        value={open ? query : selectedLabel}
        onFocus={show}
        onClick={() => {
          if (!open) show();
        }}
        onBlur={() => setOpen(false)}
        onChange={(event) => {
          setQuery(event.target.value);
          setActive(0);
          setOpen(true);
        }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            if (open) move(event.key === 'ArrowDown' ? 1 : -1);
            else show();
          } else if (event.key === 'Enter' && open && options[active]) {
            event.preventDefault();
            choose(options[active].id);
          } else if (event.key === 'Escape') {
            setOpen(false);
          }
        }}
      />
      {value !== allValue && !open ? (
        <button
          type="button"
          aria-label="Bỏ chọn bác sĩ"
          className="absolute top-2 right-2 inline-flex size-6 items-center justify-center rounded text-gray-500 hover:bg-gray-100"
          onClick={() => onChange(allValue)}
        >
          <X aria-hidden="true" className="size-4" />
        </button>
      ) : (
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute top-3 right-3 size-4 text-gray-500"
        />
      )}
      {open && (
        <ul
          id={listId}
          role="listbox"
          aria-label="Danh sách bác sĩ"
          // Giữ focus ở ô nhập khi bấm hoặc kéo thanh cuộn của danh sách
          onMouseDown={(event) => event.preventDefault()}
          className="absolute top-11 left-0 z-20 max-h-72 w-72 overflow-auto rounded-lg border border-gray-200 bg-white p-1 shadow-lg"
        >
          {options.map((option, index) => (
            <li
              key={option.id}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={option.id === value}
              className={`cursor-pointer rounded-md px-3 py-1.5 text-sm text-gray-900 ${index === active ? 'bg-cyan-50' : ''}`}
              onMouseMove={() => setActive(index)}
              onClick={() => choose(option.id)}
            >
              {option.name}
              {option.hint && (
                <span className="block text-xs text-gray-500">
                  {option.hint}
                </span>
              )}
            </li>
          ))}
          {options.length === 0 && (
            <li className="px-3 py-3 text-center text-sm text-gray-500">
              Không có bác sĩ nào phù hợp.
            </li>
          )}
        </ul>
      )}
    </div>
  );
}

import { COMMON_LIST_TEXT } from './list-text';
import { SegmentedControl } from './segmented-control';
import { SHIFT_CHOICES, type ShiftFilter } from './shift-filter';

// "Ca khám": Cả ngày (không lọc, `null`) / Sáng / Chiều
export function ShiftControl(props: {
  value: ShiftFilter | null;
  onChange: (value: ShiftFilter | null) => void;
}) {
  return (
    <SegmentedControl
      caption={COMMON_LIST_TEXT.shiftGroup}
      options={SHIFT_CHOICES}
      selected={props.value ?? 'all'}
      onSelect={(id) => props.onChange(id === 'all' ? null : id)}
    />
  );
}

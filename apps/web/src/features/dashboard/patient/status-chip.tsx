import { appointmentStateLabel } from '../common/labels';

// Nhãn trạng thái của lịch hẹn trên trang Tổng quan BỆNH NHÂN (Figma 408:257 StatusBadge), dùng chung cho thẻ "Lịch khám gần nhất" và dòng thu gọn của
// "Lịch khác" (góp ý của Trung, 18/12/2026: dòng "Lịch khác" chỉ có chữ trạng thái, chưa đồng bộ với thẻ). Cố ý KHÔNG dùng `common/status-badge.tsx` của
// Bác sĩ, Lễ tân: bộ màu khác (Đã tiếp đón của Bệnh nhân là tím, của Bác sĩ, Lễ tân là xanh lơ) và gộp hai bộ là ngoài phạm vi. Lớp là HẰNG (Tailwind chỉ
// sinh lớp viết nguyên văn trong mã). Mã lạ: màu xám, chữ trung tính.
// Màu: xanh dương "Đã xác nhận", cam "Chờ thanh toán", tím "Đã tiếp đón".
const BADGE_CLASS = new Map<string, [string, string]>([
  ['DaXacNhan', ['bg-blue-100 text-blue-700', 'bg-blue-500']],
  ['ChoThanhToan', ['bg-orange-100 text-orange-700', 'bg-orange-500']],
  ['DaTiepDon', ['bg-violet-100 text-violet-700', 'bg-violet-500']],
]);
const BADGE_FALLBACK: [string, string] = [
  'bg-gray-100 text-gray-700',
  'bg-gray-400',
];

export function StatusChip({ state }: { state: string }) {
  const [badge, dot] = BADGE_CLASS.get(state) ?? BADGE_FALLBACK;
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.25px] font-medium ${badge}`}
    >
      <span aria-hidden="true" className={`size-1.5 rounded-full ${dot}`} />
      {appointmentStateLabel(state)}
    </span>
  );
}

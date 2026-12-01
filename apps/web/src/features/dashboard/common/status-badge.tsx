import { appointmentStateLabel } from './labels';

// Nhãn trạng thái lịch hẹn dạng viên có chấm màu (Figma 454:2, 477:2 StatusBadge; chỉnh 01/12/2026) cho danh sách lịch của trang Tổng quan Bác sĩ, Lễ tân.
// Lớp HẰNG (Tailwind chỉ sinh lớp viết nguyên văn trong mã). Mã lạ: màu xám, chữ trung tính.
const BADGE = new Map<string, [string, string]>([
  ['ChoThanhToan', ['bg-orange-100 text-orange-700', 'bg-orange-500']],
  ['DaXacNhan', ['bg-blue-100 text-blue-700', 'bg-blue-500']],
  ['DaTiepDon', ['bg-cyan-100 text-cyan-800', 'bg-cyan-500']],
  ['HoanThanh', ['bg-green-100 text-green-700', 'bg-green-500']],
  ['VangMat', ['bg-red-100 text-red-700', 'bg-red-500']],
  ['DaHuy', ['bg-gray-100 text-gray-700', 'bg-gray-400']],
]);
const FALLBACK: [string, string] = ['bg-gray-100 text-gray-700', 'bg-gray-400'];

export function StatusBadge({ state }: { state: string }) {
  const [badge, dot] = BADGE.get(state) ?? FALLBACK;
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.25px] font-medium whitespace-nowrap ${badge}`}
    >
      <span aria-hidden="true" className={`size-1.5 rounded-full ${dot}`} />
      {appointmentStateLabel(state)}
    </span>
  );
}

import { appointmentTotal, type AdminDashboard } from '../api/dashboard-api';
import { formatCount, formatPercent } from '../format';

// Khối "Tình trạng lịch hẹn" (Figma `507:615` cho vòng tròn và chú thích; 16/12/2026 thay khối "Kết quả lịch khám"). Vẽ bằng SVG tự viết, không thêm thư
// viện biểu đồ (Q8). Năm nhóm theo ngày khám: Hoàn thành, Đã tiếp đón, Chờ tiếp đón, Đã hủy, Vắng mặt; tổng bằng đúng thẻ "Lịch hẹn".
// Số chính là SỐ CA (không phải phần trăm); riêng vắng mặt ghi thêm tỷ lệ NGUYÊN số máy chủ trả (T5). Độ dài từng cung chỉ là hình vẽ.
// Tổng 0: như Make, thay vòng tròn bằng một câu (không vẽ vòng xám toàn số 0).

export const VISIT_RESULT_EMPTY_TEXT = 'Chưa có lịch hẹn trong khoảng đã chọn.';

const RADIUS = 60;
const STROKE = 20;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

interface Segment {
  key: string;
  label: string;
  count: number;
  /** Màu cung (lớp HẰNG cho `stroke`) và chấm chú thích (`bg`) */
  stroke: string;
  dot: string;
  /** Dòng phụ dưới nhãn */
  note?: string;
}

export function VisitResultCard({
  data,
  className = '',
}: {
  data: AdminDashboard;
  /** Lớp đặt chỗ trong lưới của trang (ví dụ `lg:col-span-7`) */
  className?: string;
}) {
  const counts = data.trongKhoang;
  const total = appointmentTotal(counts);
  const segments: Segment[] = [
    {
      key: 'hoan-thanh',
      label: 'Hoàn thành',
      count: counts.hoanThanh,
      stroke: 'stroke-emerald-500',
      dot: 'bg-emerald-500',
    },
    {
      key: 'da-tiep-don',
      label: 'Đã tiếp đón',
      count: counts.daTiepDon,
      stroke: 'stroke-cyan-300',
      dot: 'bg-cyan-300',
    },
    {
      key: 'cho-tiep-don',
      label: 'Chờ tiếp đón',
      count: counts.choTiepDon,
      stroke: 'stroke-blue-600',
      dot: 'bg-blue-600',
    },
    {
      key: 'da-huy',
      label: 'Đã hủy',
      count: counts.daHuy,
      stroke: 'stroke-orange-400',
      dot: 'bg-orange-400',
    },
    {
      key: 'vang-mat',
      label: 'Vắng mặt (no-show)',
      count: data.vangMat.tuSo,
      stroke: 'stroke-red-400',
      dot: 'bg-red-400',
      note:
        data.vangMat.phanTram === null
          ? undefined
          : `tỷ lệ ${formatPercent(data.vangMat.phanTram)}`,
    },
  ];

  // Cung thứ i bắt đầu ở tổng độ dài các cung trước nó
  const arcs = segments.map((segment, index) => ({
    segment,
    length: total > 0 ? (segment.count / total) * CIRCUMFERENCE : 0,
    start: segments
      .slice(0, index)
      .reduce(
        (sum, previous) =>
          sum + (total > 0 ? (previous.count / total) * CIRCUMFERENCE : 0),
        0,
      ),
  }));

  return (
    <section
      aria-labelledby="dashboard-visits-title"
      className={`min-w-0 rounded-2xl border border-gray-100 bg-white p-5 ${className}`}
    >
      <h2
        id="dashboard-visits-title"
        className="text-sm font-semibold text-text-primary"
      >
        Tình trạng lịch hẹn
      </h2>
      <p className="mt-0.5 text-xs text-text-muted">
        Lịch có ngày khám trong khoảng đã chọn.
      </p>
      {total === 0 ? (
        <p className="flex h-40 items-center justify-center text-center text-sm text-gray-500">
          {VISIT_RESULT_EMPTY_TEXT}
        </p>
      ) : (
        // Danh sách chú thích xuống dưới vòng tròn khi thẻ hẹp (`min-w-52`), ví dụ nửa bề ngang ở màn 1024 px
        <div className="mt-4 flex flex-col items-center gap-6 sm:flex-row sm:flex-wrap sm:justify-center">
          <div className="relative size-40 shrink-0">
            <svg
              viewBox="0 0 160 160"
              className="size-40 -rotate-90"
              aria-hidden="true"
            >
              <circle
                cx="80"
                cy="80"
                r={RADIUS}
                fill="none"
                strokeWidth={STROKE}
                className="stroke-gray-100"
              />
              {arcs
                .filter(({ length }) => length > 0)
                .map(({ segment, length, start }) => (
                  <circle
                    key={segment.key}
                    cx="80"
                    cy="80"
                    r={RADIUS}
                    fill="none"
                    strokeWidth={STROKE}
                    className={segment.stroke}
                    strokeDasharray={`${length} ${CIRCUMFERENCE - length}`}
                    strokeDashoffset={-start}
                  />
                ))}
            </svg>
            <p className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-[10px] text-text-muted">Tổng cộng</span>
              <span className="text-lg font-bold text-text-primary">
                {formatCount(total)}
              </span>
              <span className="text-[10px] text-text-muted">lịch hẹn</span>
            </p>
          </div>
          <ul className="grid w-full min-w-52 flex-1 grid-cols-2 gap-3 sm:w-auto">
            {segments.map((segment) => (
              <li key={segment.key} className="flex items-start gap-2">
                <span
                  aria-hidden="true"
                  className={`mt-1.5 size-2.5 shrink-0 rounded-full ${segment.dot}`}
                />
                <span className="min-w-0">
                  <span className="block text-lg font-bold text-text-primary">
                    {formatCount(segment.count)}
                  </span>
                  <span className="block text-xs font-medium text-gray-700">
                    {segment.label}
                  </span>
                  {segment.note && (
                    <span className="block text-xs text-text-muted">
                      {segment.note}
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

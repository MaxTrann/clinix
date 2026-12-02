import type { TrendSpan } from '../api/dashboard-api';
import { pointLabel, type TrendUnit } from './trend-scale';

// Bảng số thay thế cho biểu đồ theo thời gian (dashboard F2; PLAN 5.11, DBD-02): cùng dữ liệu, mọi điểm một hàng, có tiêu đề cột. F6 (02/12/2026): cột số
// do khối gọi truyền vào để biểu đồ ba nút và biểu đồ khung giờ dùng chung.
// Khung `overflow-x-auto` để bảng cuộn TRONG khung, không đẩy trang tràn ngang ở 375 px (DBD-04).

export interface TrendColumn {
  header: string;
  /** Chữ của ô ở điểm thứ `index` (đã định dạng) */
  cell: (index: number) => string;
}

export function TrendTable({
  id,
  caption,
  points,
  unit,
  columns,
  hidden,
}: {
  id: string;
  caption: string;
  points: readonly TrendSpan[];
  unit: TrendUnit;
  columns: readonly TrendColumn[];
  hidden: boolean;
}) {
  return (
    <div
      id={id}
      hidden={hidden}
      className="mt-3 max-h-72 overflow-auto rounded-xl border border-gray-100"
    >
      <table className="w-full text-left text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead className="sticky top-0 bg-gray-50 text-xs text-gray-600">
          <tr>
            <th scope="col" className="px-3 py-2 font-medium whitespace-nowrap">
              {unit === 'Ngay' ? 'Ngày' : 'Tuần'}
            </th>
            {columns.map((column) => (
              <th
                key={column.header}
                scope="col"
                className="px-3 py-2 text-right font-medium whitespace-nowrap"
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {points.map((point, index) => (
            <tr key={point.tuNgay} className="border-t border-gray-100">
              <th
                scope="row"
                className="px-3 py-1.5 font-normal whitespace-nowrap text-gray-700"
              >
                {pointLabel(point, unit)}
              </th>
              {columns.map((column) => (
                <td
                  key={column.header}
                  className="px-3 py-1.5 text-right font-medium whitespace-nowrap text-text-primary"
                >
                  {column.cell(index)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

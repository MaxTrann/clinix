import { useId, useState } from 'react';
import { formatVnd } from '../../../shared/money/format-vnd';
import type { AdminDashboard } from '../api/dashboard-api';
import { ToggleGroup } from '../common/toggle-group';
import { formatCount } from '../format';

// Khối "Dịch vụ được sử dụng nhiều" (dashboard F6, đề xuất mở L10 ngày 02/12/2026; Make `AdminDashboard`, Q24): thanh ngang, hai nút "Theo lượt khám" và
// "Theo tiền thu" (Make ghi "Theo doanh thu"; ở đây không dùng chữ "doanh thu" vì là tiền đã nhận, chưa trừ hoàn). Máy chủ đã nhóm theo dịch vụ đã lưu ở
// lịch, xếp và cắt tối đa 6 dòng; web chỉ vẽ. Độ dài thanh là hình vẽ (tỉ lệ với dòng đầu), số hiện bên phải là số máy chủ trả.
// Danh sách là `<ol>`: trình đọc màn hình đọc "tên: số" theo thứ tự hạng; thanh ẩn khỏi trình đọc màn hình.

type ServiceMetric = 'luotKham' | 'tienKham';

const OPTIONS = [
  ['luotKham', 'Theo lượt khám'],
  ['tienKham', 'Theo tiền thu'],
] as const;

export const SERVICES_EMPTY_VISITS =
  'Chưa có lượt khám hoàn thành trong khoảng đã chọn.';
export const SERVICES_EMPTY_FEES =
  'Chưa có khoản thu tiền khám trong khoảng đã chọn.';

interface Row {
  id: string;
  name: string;
  /** Chỉ để tính độ dài thanh */
  size: number;
  text: string;
}

export function TopServicesCard({
  services,
  className = '',
}: {
  services: AdminDashboard['dichVuNhieu'];
  className?: string;
}) {
  const [metric, setMetric] = useState<ServiceMetric>('luotKham');
  const titleId = useId();
  const rows: Row[] =
    metric === 'luotKham'
      ? services.theoLuotKham.map((row) => ({
          id: row.dichVuKhamId,
          name: row.ten,
          size: row.soLuong,
          text: `${formatCount(row.soLuong)} lượt`,
        }))
      : services.theoTienKham.map((row) => ({
          id: row.dichVuKhamId,
          name: row.ten,
          size: Number(row.tongTien),
          text: formatVnd(row.tongTien),
        }));
  const max = Math.max(0, ...rows.map((row) => row.size));

  return (
    <section
      aria-labelledby={titleId}
      className={`min-w-0 rounded-2xl border border-gray-100 bg-white p-5 ${className}`}
    >
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h2 id={titleId} className="text-sm font-semibold text-text-primary">
            Dịch vụ được sử dụng nhiều
          </h2>
          <p className="mt-0.5 text-xs text-text-muted">
            {metric === 'luotKham'
              ? 'Lượt khám hoàn thành theo dịch vụ đã đặt; tối đa 6 dịch vụ.'
              : 'Tiền khám đã thu theo dịch vụ đã đặt, tính theo ngày giao dịch; tối đa 6 dịch vụ.'}
          </p>
        </div>
        <ToggleGroup
          label="Xếp dịch vụ theo"
          options={OPTIONS}
          value={metric}
          onChange={setMetric}
        />
      </div>
      {rows.length === 0 ? (
        <p className="flex h-32 items-center justify-center text-center text-sm text-gray-500">
          {metric === 'luotKham' ? SERVICES_EMPTY_VISITS : SERVICES_EMPTY_FEES}
        </p>
      ) : (
        <ol className="space-y-2.5">
          {rows.map((row) => (
            <li
              key={row.id}
              data-testid="service-row"
              className="flex items-center gap-3"
            >
              <span
                title={row.name}
                className="w-28 shrink-0 truncate text-xs text-gray-600 sm:w-40"
              >
                {row.name}
                <span className="sr-only">: </span>
              </span>
              <span
                aria-hidden="true"
                className="h-5 min-w-0 flex-1 overflow-hidden rounded bg-gray-100"
              >
                <span
                  data-testid="service-bar"
                  className="block h-full rounded bg-blue-500"
                  style={{ width: `${max > 0 ? (row.size / max) * 100 : 0}%` }}
                />
              </span>
              <span className="shrink-0 text-right text-xs font-semibold whitespace-nowrap text-gray-700">
                {row.text}
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

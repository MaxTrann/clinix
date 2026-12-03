import { request } from '../../../shared/api/client';
import { UnexpectedResponseError } from '../../../shared/api/errors';
import { isDecimalAmount } from '../../../shared/money/format-vnd';

// Đúng sáu khoá của GET /api/doctor/profile: phần do Quản trị viên cập nhật, Bác sĩ chỉ xem.
export interface DoctorSelfProfile {
  chucDanh: string;
  hocVi: string;
  soNamKinhNghiem: number;
  chuyenKhoa: { ten: string };
  giaKham: string;
  moTaChuyenMon: string | null;
}

// Kiểm hình dạng trước khi vẽ: sai (ví dụ giá không phải số tiền) thì báo lỗi ở khối này thay vì làm vỡ cả trang
function isDoctorSelfProfile(value: unknown): value is DoctorSelfProfile {
  if (typeof value !== 'object' || value === null) return false;
  const data = value as Record<string, unknown>;
  const specialty = data.chuyenKhoa as Record<string, unknown> | null;
  return (
    typeof data.chucDanh === 'string' &&
    typeof data.hocVi === 'string' &&
    typeof data.soNamKinhNghiem === 'number' &&
    typeof specialty === 'object' &&
    typeof specialty?.ten === 'string' &&
    typeof data.giaKham === 'string' &&
    isDecimalAmount(data.giaKham) &&
    (data.moTaChuyenMon === null || typeof data.moTaChuyenMon === 'string')
  );
}

export async function getDoctorSelfProfile(
  signal: AbortSignal,
): Promise<DoctorSelfProfile> {
  const body = await request('/doctor/profile', { signal });
  if (!isDoctorSelfProfile(body)) throw new UnexpectedResponseError(200);
  return body;
}

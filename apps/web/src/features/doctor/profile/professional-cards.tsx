import type { RemoteState } from '../../../shared/hooks/use-remote';
import { formatVnd } from '../../../shared/money/format-vnd';
import { ErrorState } from '../../../shared/ui/error-state';
import { LoadingState } from '../../../shared/ui/loading-state';
import { InfoRows, ProfileRowsCard, isSessionEnded } from '../../patient';
import { degreeLabel } from './doctor-degree-labels';
import type { DoctorSelfProfile } from './doctor-self-profile-service';

// Chú thích của Make cạnh tiêu đề thẻ. gray-500 4,84:1 (Make dùng gray-400, dưới 3:1; ADR 0004)
function Note({ children }: { children: string }) {
  return <span className="text-right text-xs text-gray-500">{children}</span>;
}

const NO_BIO = 'Chưa có mô tả chuyên môn.';

export interface ProfessionalCardsProps {
  state: RemoteState<DoctorSelfProfile>;
  onRetry: () => void;
  // Từ GET /profile (đã có sẵn), không lấy lại ở API chuyên môn
  branchName?: string;
}

// Cột phải của trang Thông tin cá nhân của Bác sĩ: "Thông tin chuyên môn" và "Mô tả chuyên môn", CHỈ ĐỌC (Make).
// Lỗi ở đây không chặn cột thông tin cá nhân.
export function ProfessionalCards({
  state,
  onRetry,
  branchName,
}: ProfessionalCardsProps) {
  if (state.status === 'loading') return <LoadingState />;
  if (state.status === 'error') {
    // Phiên hết hiệu lực: ứng dụng tự chuyển sang đăng nhập, không báo lỗi tại chỗ
    return isSessionEnded(state.error) ? null : (
      <ErrorState error={state.error} onRetry={onRetry} />
    );
  }

  const doctor = state.data;
  const bio = doctor.moTaChuyenMon?.trim() ? doctor.moTaChuyenMon : null;
  return (
    <div className="space-y-5">
      <ProfileRowsCard
        title="Thông tin chuyên môn"
        action={<Note>Thông tin do quản trị viên cập nhật</Note>}
      >
        <InfoRows
          rows={[
            { label: 'Chuyên khoa', value: doctor.chuyenKhoa.ten },
            { label: 'Chi nhánh công tác', value: branchName },
            { label: 'Học vị', value: degreeLabel(doctor.hocVi) },
            { label: 'Kinh nghiệm', value: `${doctor.soNamKinhNghiem} năm` },
            { label: 'Giá khám', value: formatVnd(doctor.giaKham) },
          ]}
        />
      </ProfileRowsCard>
      <ProfileRowsCard
        title="Mô tả chuyên môn"
        action={<Note>Quản trị viên cập nhật</Note>}
      >
        {bio === null ? (
          <p className="px-5 py-4 text-sm text-gray-500">{NO_BIO}</p>
        ) : (
          <p className="px-5 py-4 text-sm leading-relaxed break-words whitespace-pre-wrap text-gray-700">
            {bio}
          </p>
        )}
      </ProfileRowsCard>
    </div>
  );
}

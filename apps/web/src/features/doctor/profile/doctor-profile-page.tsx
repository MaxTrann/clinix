import { doctorNameWithTitle } from '../../../shared/format/doctor-title';
import { useRemote } from '../../../shared/hooks/use-remote';
import { ROLE_LABELS } from '../../auth';
import { StackedProfilePage } from '../../patient';
import { getDoctorSelfProfile } from './doctor-self-profile-service';
import { ProfessionalCards } from './professional-cards';

// Như trang Lễ tân: người gọi được API thì tài khoản đang hoạt động (guard kiểm ở mỗi yêu cầu)
const ACTIVE_LABEL = 'Đang hoạt động';
const noExtraRows = () => [];
const noExtraReadOnly = () => null;

// Trang "Thông tin cá nhân" của Bác sĩ (ảnh đại diện PR2b; Make `DoctorProfile`). Phần cá nhân, ảnh đại diện và đổi mật khẩu
// là `StackedProfilePage` dùng chung với Lễ tân, Quản trị viên; ở đây chỉ thêm chức danh trước họ tên và cột chuyên môn chỉ đọc.
// Hai nguồn: GET /profile (trang dùng chung tự tải) và GET /doctor/profile (tải ở đây, lỗi chỉ ảnh hưởng cột phải).
export function DoctorProfilePage() {
  const { state, retry } = useRemote(getDoctorSelfProfile, []);
  const doctor = state.status === 'ready' ? state.data : null;

  return (
    <StackedProfilePage
      // 1100 px của Make
      widthClass="max-w-[73.3333rem]"
      intro="Quản lý thông tin hiển thị và liên hệ của bác sĩ"
      // Chưa có dữ liệu chuyên môn thì chỉ hiện họ tên và tên vai trò
      nameOf={(profile) =>
        doctor
          ? doctorNameWithTitle(doctor.chucDanh, profile.hoTen)
          : profile.hoTen
      }
      subtitleOf={() => doctor?.chuyenKhoa.ten ?? ROLE_LABELS.BacSi}
      statusLabel={ACTIVE_LABEL}
      extraRowsOf={noExtraRows}
      extraReadOnlyOf={noExtraReadOnly}
      asideOf={(profile) => (
        <ProfessionalCards
          state={state}
          onRetry={retry}
          branchName={profile.chiNhanh?.ten}
        />
      )}
    />
  );
}

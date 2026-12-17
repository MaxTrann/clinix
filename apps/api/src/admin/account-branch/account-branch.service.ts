import { Inject, Injectable } from '@nestjs/common';
import { AuditService } from '../../audit/audit.service.js';
import { AdminAccountNotifier } from '../notifications/admin-account-notifier.js';
import {
  notFoundError,
  invalidBranchError,
  sameBranchError,
  typeNotAllowedError,
} from './account-branch.errors.js';
import {
  AccountBranchRepository,
  type BranchHolder,
  type BranchTarget,
} from './account-branch.repository.js';

export interface AccountBranchResponse {
  taiKhoanId: string;
  loaiTaiKhoan: BranchHolder;
  chiNhanhId: string;
}

// Đổi chi nhánh làm việc của Lễ tân, hoặc chi nhánh quản lý của Quản trị viên Chi nhánh. Hai chi nhánh này được đọc từ CSDL ở
// MỖI yêu cầu nên có hiệu lực ngay, không phải thu hồi phiên. Bác sĩ đổi ở hồ sơ bác sĩ vì còn vướng lịch hẹn và ca làm.
@Injectable()
export class AccountBranchService {
  constructor(
    @Inject(AccountBranchRepository)
    private readonly repository: AccountBranchRepository,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(AdminAccountNotifier)
    private readonly notifier: AdminAccountNotifier,
  ) {}

  change(
    actorId: string,
    id: string,
    branchId: string,
  ): Promise<AccountBranchResponse> {
    return this.repository.transaction(async (manager) => {
      const target = await this.repository.lockTarget(manager, id);
      if (target === null) throw notFoundError();
      const holder = branchHolderOf(target);
      if (holder === null || target.chiNhanhId === null)
        throw typeNotAllowedError();
      if (!(await this.repository.branchExists(manager, branchId)))
        throw invalidBranchError();
      if (target.chiNhanhId === branchId) throw sameBranchError();

      await this.repository.setBranch(manager, holder, id, branchId);
      await this.notifier.notifyBranchTransferred(manager, id, branchId);
      await this.audit.record(manager, {
        actorId,
        branchId,
        action: 'DoiQuyen',
        targetType: 'tai_khoan',
        targetId: id,
        result: 'ThanhCong',
        changes: {
          truoc: { chi_nhanh_id: target.chiNhanhId },
          sau: { chi_nhanh_id: branchId },
        },
      });
      return { taiKhoanId: id, loaiTaiKhoan: holder, chiNhanhId: branchId };
    });
  }
}

// Quản trị viên Toàn hệ thống không có chi nhánh; đổi PHẠM VI (Chi nhánh ↔ Toàn hệ thống) không thuộc chức năng này.
function branchHolderOf(target: BranchTarget): BranchHolder | null {
  if (target.loaiTaiKhoan === 'LeTan') return 'LeTan';
  return target.loaiTaiKhoan === 'QuanTriVien' &&
    target.phamViQuanTri === 'ChiNhanh'
    ? 'QuanTriVien'
    : null;
}

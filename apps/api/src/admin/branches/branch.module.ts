import { Module } from '@nestjs/common';
import { NotificationModule } from '../../notification/notification.module.js';
import { RbacModule } from '../../rbac/rbac.module.js';
import { BranchController } from './branch.controller.js';
import { BranchRepository } from './branch.repository.js';
import { BranchService } from './branch.service.js';
import { BranchImpactService } from './impact/branch-impact.service.js';

@Module({
  // NotificationModule: báo Admin Toàn hệ thống khi có yêu cầu thay đổi mới (bổ sung Q9)
  imports: [RbacModule, NotificationModule],
  controllers: [BranchController],
  // BranchImpactService export để B10 (duyệt) và B11 (áp dụng) tính lại ảnh hưởng với mốc hieu_luc_tu;
  // BranchRepository export để job B11 khoá chi nhánh và ghi lịch/dịch vụ bằng đúng các câu SQL của B8 (không viết lần hai)
  providers: [BranchRepository, BranchService, BranchImpactService],
  exports: [BranchImpactService, BranchRepository],
})
export class BranchModule {}

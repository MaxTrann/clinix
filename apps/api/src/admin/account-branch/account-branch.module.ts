import { Module } from '@nestjs/common';
import { AuditModule } from '../../audit/audit.module.js';
import { RbacModule } from '../../rbac/rbac.module.js';
import { AccountBranchController } from './account-branch.controller.js';
import { AccountBranchRepository } from './account-branch.repository.js';
import { AccountBranchService } from './account-branch.service.js';
import { AdminAccountNotifier } from '../notifications/admin-account-notifier.js';

// Đổi chi nhánh Lễ tân và Quản trị viên Chi nhánh (UC 2.4.38, phần chi nhánh).
@Module({
  imports: [RbacModule, AuditModule],
  controllers: [AccountBranchController],
  providers: [
    AccountBranchRepository,
    AccountBranchService,
    AdminAccountNotifier,
  ],
})
export class AccountBranchModule {}

import { Module } from '@nestjs/common';
import { RbacModule } from '../rbac/rbac.module.js';
import { AdminDashboardController } from './admin/admin-dashboard.controller.js';
import { AdminDashboardService } from './admin/admin-dashboard.service.js';
import { ReceptionDashboardController } from './reception/reception-dashboard.controller.js';
import { ReceptionDashboardService } from './reception/reception-dashboard.service.js';

// Scope dashboard (PLAN dashboard 1.2, T1, T4): CHỈ ĐỌC, tự viết câu SQL của mình, không import service của module khác.
// Chỉ nhập `RbacModule` để có `AdminScopeGuard` (phạm vi Quản trị viên) và `ReceptionScopeService` (chi nhánh của Lễ tân, B3), cả hai đọc DB mỗi request.
@Module({
  imports: [RbacModule],
  controllers: [AdminDashboardController, ReceptionDashboardController],
  providers: [AdminDashboardService, ReceptionDashboardService],
})
export class DashboardModule {}

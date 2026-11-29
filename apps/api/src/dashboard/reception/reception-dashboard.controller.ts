import { Controller, Get, Header, Inject, Query } from '@nestjs/common';
import {
  CurrentUser,
  type AuthenticatedUser,
} from '../../auth/decorators/current-user.decorator.js';
import { Roles } from '../../auth/decorators/roles.decorator.js';
import { NoQueryPipe } from './no-query.pipe.js';
import type { ReceptionDashboard } from './reception-dashboard.dto.js';
import { ReceptionDashboardService } from './reception-dashboard.service.js';

// Tổng quan của LỄ TÂN (dashboard B3; PLAN dashboard 5.3, 5.7, 5.16; T14). Controller chỉ nhận và trả; logic ở `ReceptionDashboardService`.
//  - `@Roles('LeTan')` DUY NHẤT, trên route: khách 401; Bệnh nhân, Bác sĩ, Quản trị viên (cả hai phạm vi) 403 kể cả khi gửi query lạ (guard chạy trước pipe).
//  - Chi nhánh KHÔNG đến từ client: chỉ lấy tài khoản từ access token; mọi khoá query (kể cả `chiNhanhId`) là 400 `TRUONG_KHONG_DUOC_PHEP` (DLT-03).
//  - `@Header('Cache-Control', 'no-store')`: số liệu vận hành; Nest đặt header trước pipe nên cả 400 của `NoQueryPipe` cũng có.
@Controller('reception/dashboard')
export class ReceptionDashboardController {
  constructor(
    @Inject(ReceptionDashboardService)
    private readonly service: ReceptionDashboardService,
  ) {}

  @Get()
  @Roles('LeTan')
  @Header('Cache-Control', 'no-store')
  overview(
    @CurrentUser() user: AuthenticatedUser,
    @Query(NoQueryPipe) _query: undefined,
  ): Promise<ReceptionDashboard> {
    return this.service.overview(user.accountId);
  }
}

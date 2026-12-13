import { Body, Controller, Inject, Param, Patch } from '@nestjs/common';
import {
  CurrentUser,
  type AuthenticatedUser,
} from '../../auth/decorators/current-user.decorator.js';
import { Roles } from '../../auth/decorators/roles.decorator.js';
import { RequireAdminScope } from '../../rbac/decorators/require-admin-scope.decorator.js';
import { AccountIdDto } from '../accounts/account.dto.js';
import { AccountBranchDto } from './account-branch.dto.js';
import { AccountBranchService } from './account-branch.service.js';

// Chỉ Quản trị viên Toàn hệ thống (Quản trị viên Chi nhánh không tự chuyển người sang chi nhánh khác).
@Controller('admin/accounts')
@Roles('QuanTriVien')
@RequireAdminScope('ToanHeThong')
export class AccountBranchController {
  constructor(
    @Inject(AccountBranchService)
    private readonly branches: AccountBranchService,
  ) {}

  @Patch(':id/branch')
  change(
    @CurrentUser() user: AuthenticatedUser,
    @Param() params: AccountIdDto,
    @Body() body: AccountBranchDto,
  ) {
    return this.branches.change(user.accountId, params.id, body.chiNhanhId);
  }
}

import { Controller, Get, Inject, Res } from '@nestjs/common';
import type { Response } from 'express';
import {
  CurrentUser,
  type AuthenticatedUser,
} from '../../auth/decorators/current-user.decorator.js';
import { Roles } from '../../auth/decorators/roles.decorator.js';
import {
  DoctorSelfProfileService,
  type DoctorSelfProfile,
} from './doctor-self-profile.service.js';

// Hồ sơ chuyên môn của chính mình. Tài khoản CHỈ lấy từ access token: không khai @Query/@Param/@Body nên mã gửi kèm bị bỏ qua,
// không có đường nào đọc hồ sơ của bác sĩ khác.
@Controller('doctor/profile')
export class DoctorSelfProfileController {
  constructor(
    @Inject(DoctorSelfProfileService)
    private readonly service: DoctorSelfProfileService,
  ) {}

  @Get()
  @Roles('BacSi')
  async get(
    @CurrentUser() user: AuthenticatedUser,
    @Res({ passthrough: true }) res: Response,
  ): Promise<DoctorSelfProfile> {
    // Đặt trước khi gọi service để nhánh lỗi cũng có
    res.setHeader('Cache-Control', 'no-store');
    return this.service.get(user.accountId);
  }
}

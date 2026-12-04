import { Controller, Get, Header, Param, Query } from '@nestjs/common';
import { Public } from '../../auth/decorators/public.decorator.js';
import { PUBLIC_ROUTE_PREFIX } from '../search.constants.js';
import {
  PublicRatingQueryDto,
  type PublicDoctorRatings,
} from './public-rating.dto.js';
import { PublicRatingService } from './public-rating.service.js';

// Route công khai (search BS-02, đảo phần nhận xét của Q16): không đọc token, không `@Roles`, chỉ GET. Controller chỉ nhận và trả.
@Controller(`${PUBLIC_ROUTE_PREFIX}/doctors`)
@Public()
export class PublicRatingController {
  constructor(private readonly ratings: PublicRatingService) {}

  // Quản trị viên vừa ẩn một đánh giá thì lần đọc sau không được lấy từ bộ đệm: `no-store` (cùng cách với khung giờ công khai)
  @Get(':id/ratings')
  @Header('Cache-Control', 'no-store')
  list(
    @Param('id') id: string,
    @Query() query: PublicRatingQueryDto,
  ): Promise<PublicDoctorRatings> {
    return this.ratings.list(id, query);
  }
}

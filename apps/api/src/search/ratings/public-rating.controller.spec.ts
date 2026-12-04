import 'reflect-metadata';
import { RequestMethod } from '@nestjs/common';
import {
  HEADERS_METADATA,
  METHOD_METADATA,
  PATH_METADATA,
} from '@nestjs/common/constants.js';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { vi } from 'vitest';
import { SearchModule } from '../search.module.js';
import { auditPublicControllers } from '../testing/public-route-audit.js';
import { PublicRatingController } from './public-rating.controller.js';
import { PublicRatingQueryDto } from './public-rating.dto.js';
import { PublicRatingRepository } from './public-rating.repository.js';
import { PublicRatingService } from './public-rating.service.js';

// search BS-02 — DGC-04 `[đề xuất]`: route, header, đăng ký module và DTO của `GET /public/doctors/:id/ratings` (không cần DB).
const handlerOf = (name: 'list') => PublicRatingController.prototype[name];
const handler = handlerOf('list');
const metadata = (key: string): unknown[] =>
  (Reflect.getMetadata(key, SearchModule) as unknown[] | undefined) ?? [];

describe('DGC-04 `[đề xuất]` route nhận xét công khai', () => {
  it('GET public/doctors/:id/ratings, đạt kiểm route công khai (không đăng nhập, không @Roles)', () => {
    expect(Reflect.getMetadata(PATH_METADATA, PublicRatingController)).toBe(
      'public/doctors',
    );
    expect(Reflect.getMetadata(PATH_METADATA, handler)).toBe(':id/ratings');
    expect(Reflect.getMetadata(METHOD_METADATA, handler)).toBe(
      RequestMethod.GET,
    );
    expect(auditPublicControllers([PublicRatingController])).toEqual([]);
  });

  it('Cache-Control no-store: đánh giá vừa bị ẩn không còn nằm trong bộ đệm', () => {
    expect(Reflect.getMetadata(HEADERS_METADATA, handler)).toContainEqual({
      name: 'Cache-Control',
      value: 'no-store',
    });
  });

  it('SearchModule đăng ký controller, service, repository', () => {
    expect(metadata('controllers')).toContain(PublicRatingController);
    expect(metadata('providers')).toEqual(
      expect.arrayContaining([PublicRatingService, PublicRatingRepository]),
    );
  });

  it('controller chỉ chuyển id và query cho service', async () => {
    const list = vi.fn().mockResolvedValue('kết quả');
    const controller = new PublicRatingController({
      list,
    } as unknown as PublicRatingService);
    const query = new PublicRatingQueryDto();
    expect(await controller.list('12', query)).toBe('kết quả');
    expect(list).toHaveBeenCalledWith('12', query);
  });
});

const parse = (plain: Record<string, string>) =>
  plainToInstance(PublicRatingQueryDto, plain);

describe('DGC-04 `[đề xuất]` PublicRatingQueryDto', () => {
  it('mặc định trang 1, 5 nhận xét mỗi trang; offset theo trang', () => {
    const query = parse({});
    expect(validateSync(query)).toHaveLength(0);
    expect([query.page, query.pageSize, query.offset]).toEqual([1, 5, 0]);
    expect(parse({ page: '3' }).offset).toBe(10);
  });

  it('chuỗi số được đổi thành số; 100 là trần', () => {
    const query = parse({ page: '2', pageSize: '100' });
    expect(validateSync(query)).toHaveLength(0);
    expect([query.page, query.pageSize]).toEqual([2, 100]);
  });

  it.each([
    ['page', '0'],
    ['page', '-1'],
    ['page', '1.5'],
    ['page', 'abc'],
    ['pageSize', '0'],
    ['pageSize', '101'],
    ['pageSize', ''],
  ])('%s = "%s" bị từ chối', (field, value) => {
    const errors = validateSync(parse({ [field]: value }));
    expect(errors.map((error) => error.property)).toEqual([field]);
  });
});

import 'reflect-metadata';
import { Controller, Module, Post, UseInterceptors } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { UploadCapacityModule } from '../upload-capacity.js';
import { UploadCapacityInterceptor } from '../upload.controller.js';

// AVA-08: trần "tối đa 2 lượt xử lý ảnh cùng lúc" là của CẢ ỨNG DỤNG. Nest tạo MỘT bản interceptor cho MỖI module dùng nó,
// nên route nằm ở module khác (ảnh đại diện ở module patient) phải đếm chung với route của module upload.
let release: () => void = () => undefined;
let running = 0;
let waiting: Promise<void>;
async function hold(): Promise<{ ok: true }> {
  running++;
  await waiting;
  return { ok: true };
}

@Controller('mot')
class MotController {
  @Post()
  @UseInterceptors(UploadCapacityInterceptor)
  post() {
    return hold();
  }
}

@Controller('hai')
class HaiController {
  @Post()
  @UseInterceptors(UploadCapacityInterceptor)
  post() {
    return hold();
  }
}

// Nối dây như ở sản phẩm: module nào có route nhận ảnh thì import `UploadCapacityModule` (UploadModule export lại).
@Module({
  imports: [UploadCapacityModule],
  controllers: [MotController],
})
class MotModule {}

@Module({
  imports: [UploadCapacityModule],
  controllers: [HaiController],
})
class HaiModule {}

describe('AVA-08 — bộ đếm đồng thời dùng chung giữa các module', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [MotModule, HaiModule],
    }).compile();
    app = module.createNestApplication();
    await app.init();
  });
  afterAll(async () => {
    await app?.close();
  });
  beforeEach(() => {
    running = 0;
    waiting = new Promise<void>((resolve) => {
      release = resolve;
    });
  });

  const post = (path: string) =>
    request(app.getHttpServer())
      .post(path)
      .then((response) => response.status);

  it('AVA-08: hai lượt đang chạy ở module thứ nhất thì lượt ở module thứ hai nhận 503; xong thì lại nhận', async () => {
    const first = post('/mot');
    const second = post('/mot');
    await vi.waitFor(() => expect(running).toBe(2));
    const third = post('/hai');
    try {
      // nếu hai module đếm riêng, lượt thứ ba sẽ chạy (running thành 3) và treo: bắt bằng hạn ngắn thay vì chờ cả test
      await expect(
        Promise.race([
          third,
          vi
            .waitFor(() => expect(running).toBe(3))
            .then(() => 'lượt thứ ba vẫn được chạy'),
        ]),
      ).resolves.toBe(503);
    } finally {
      release();
      await Promise.all([first, second, third]);
    }
    waiting = Promise.resolve();
    expect(await post('/hai')).toBe(201);
  });
});

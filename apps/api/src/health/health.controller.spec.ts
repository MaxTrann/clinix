import { Logger, ServiceUnavailableException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import {
  HEALTH_DB_TIMEOUT_CODE,
  HEALTH_DB_TIMEOUT_MS,
  HealthController,
} from './health.controller.js';

// Phiếu vận hành staging 23/12/2026 (phần A: /health chạy SELECT 1). Mã test case [đề xuất], chưa có trong plan nào:
//   HLT-01 CSDL trả lời → 200 { status, db }          HLT-02 CSDL từ chối → 503, log chỉ có mã lỗi, không lộ thông điệp
//   HLT-03 CSDL treo → 503 đúng sau 3 giây (đồng hồ giả) HLT-04 bộ hẹn giờ không rò ở cả ba nhánh
//   HLT-05 lỗi không có mã hợp lệ → mã UNKNOWN trong log
const MYSQL_SECRET_MESSAGE =
  "Access denied for user 'clinix_app'@'10.1.2.3' (using password: YES)";

async function build(query: () => Promise<unknown>): Promise<{
  controller: HealthController;
  queryMock: ReturnType<typeof vi.fn>;
}> {
  const queryMock = vi.fn(query);
  const mod = await Test.createTestingModule({
    controllers: [HealthController],
    providers: [{ provide: DataSource, useValue: { query: queryMock } }],
  }).compile();
  return { controller: mod.get(HealthController), queryMock };
}

describe('HealthController', () => {
  let warn: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    warn = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('HLT-01: SELECT 1 thành công → { status: "ok", db: "up" } và đúng một lần gọi', async () => {
    const { controller, queryMock } = await build(() =>
      Promise.resolve([{ '1': 1 }]),
    );
    await expect(controller.check()).resolves.toEqual({
      status: 'ok',
      db: 'up',
    });
    expect(queryMock).toHaveBeenCalledTimes(1);
    expect(queryMock).toHaveBeenCalledWith('SELECT 1');
    expect(warn).not.toHaveBeenCalled();
  });

  it('HLT-02: query bị từ chối → 503, log chỉ có mã lỗi (không có thông điệp MySQL)', async () => {
    const { controller } = await build(() =>
      Promise.reject(
        Object.assign(new Error(MYSQL_SECRET_MESSAGE), {
          code: 'ECONNREFUSED',
        }),
      ),
    );
    const failure = await controller.check().catch((e: unknown) => e);
    expect(failure).toBeInstanceOf(ServiceUnavailableException);
    expect((failure as ServiceUnavailableException).getStatus()).toBe(503);
    // Thông điệp gốc không đi theo ngoại lệ ra ngoài
    expect(
      JSON.stringify((failure as ServiceUnavailableException).getResponse()),
    ).not.toContain('clinix_app');
    expect(warn).toHaveBeenCalledTimes(1);
    const logged = String(warn.mock.calls[0]?.[0]);
    expect(logged).toContain('ECONNREFUSED');
    expect(logged).not.toContain('clinix_app');
    expect(logged).not.toContain('10.1.2.3');
    expect(logged).not.toContain('password');
  });

  it('HLT-02b: query ném đồng bộ (không trả promise) cũng ra 503', async () => {
    const { controller } = await build(() => {
      throw Object.assign(new Error(MYSQL_SECRET_MESSAGE), {
        code: 'PROTOCOL_CONNECTION_LOST',
      });
    });
    await expect(controller.check()).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    expect(String(warn.mock.calls[0]?.[0])).toContain(
      'PROTOCOL_CONNECTION_LOST',
    );
  });

  it('HLT-03: query treo → vẫn chờ ở mốc 2.999 ms, 503 đúng ở mốc 3.000 ms (đồng hồ giả, không chờ thật)', async () => {
    vi.useFakeTimers();
    const { controller } = await build(() => new Promise(() => {}));
    let outcome: 'cho' | 'xong' = 'cho';
    const pending = controller.check().then(
      () => 'ok',
      (e: unknown) => {
        outcome = 'xong';
        return e;
      },
    );

    // Số 3.000 ms viết thẳng để đổi hạn chót là phải sửa test; phải nhỏ hơn 5 giây của HEALTHCHECK (apps/api/Dockerfile)
    expect(HEALTH_DB_TIMEOUT_MS).toBeLessThan(5000);
    await vi.advanceTimersByTimeAsync(2999);
    expect(outcome).toBe('cho');

    await vi.advanceTimersByTimeAsync(1);
    expect(outcome).toBe('xong');
    expect(await pending).toBeInstanceOf(ServiceUnavailableException);
    expect(String(warn.mock.calls[0]?.[0])).toContain(HEALTH_DB_TIMEOUT_CODE);
  });

  it('HLT-04: không để lại bộ hẹn giờ nào — thành công, bị từ chối và quá hạn', async () => {
    vi.useFakeTimers();

    const ok = await build(() => Promise.resolve([]));
    await ok.controller.check();
    expect(vi.getTimerCount()).toBe(0);

    const rejected = await build(() => Promise.reject(new Error('x')));
    await rejected.controller.check().catch(() => undefined);
    expect(vi.getTimerCount()).toBe(0);

    const hung = await build(() => new Promise(() => {}));
    const pending = hung.controller.check().catch(() => undefined);
    expect(vi.getTimerCount()).toBe(1); // đang chờ: đúng một bộ hẹn giờ
    await vi.advanceTimersByTimeAsync(3000);
    await pending;
    expect(vi.getTimerCount()).toBe(0);
  });

  it('HLT-04b: bộ hẹn giờ gọi unref() để không giữ tiến trình sống', async () => {
    // Node trả về đối tượng Timeout: theo dõi `unref` trên prototype của nó (hẹn giờ thật, đã dọn ngay)
    const probe = setTimeout(() => {}, 0);
    clearTimeout(probe);
    const unref = vi.spyOn(
      Object.getPrototypeOf(probe) as { unref(): unknown },
      'unref',
    );
    const { controller } = await build(() => Promise.resolve([]));
    await controller.check();
    expect(unref).toHaveBeenCalledTimes(1);
  });

  it('HLT-05: lỗi không có mã hợp lệ → log ghi UNKNOWN, không chép chữ tùy ý từ lỗi', async () => {
    for (const bad of [
      new Error(MYSQL_SECRET_MESSAGE), // không có `code`
      Object.assign(new Error('x'), { code: 'sai \n dòng log giả' }), // mã chứa ký tự lạ
      Object.assign(new Error('x'), { code: 42 }), // mã không phải chuỗi
    ]) {
      warn.mockClear();
      const { controller } = await build(() => Promise.reject(bad));
      await expect(controller.check()).rejects.toBeInstanceOf(
        ServiceUnavailableException,
      );
      const logged = String(warn.mock.calls[0]?.[0]);
      expect(logged).toContain('UNKNOWN');
      expect(logged).not.toContain('dòng log giả');
      expect(logged).not.toContain('clinix_app');
    }
  });
});

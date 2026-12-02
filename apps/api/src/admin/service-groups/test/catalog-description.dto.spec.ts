import 'reflect-metadata';
import { ValidationPipe, type Type } from '@nestjs/common';
import type {
  AppException,
  ErrorBody,
} from '../../../common/errors/app.exception.js';
import { validationExceptionFactory } from '../../../common/errors/validation-exception.js';
import {
  CreateServiceDto,
  UpdateServiceDto,
} from '../../services/service.dto.js';
import {
  CreateServiceGroupDto,
  UpdateServiceGroupDto,
} from '../service-group.dto.js';

// search B1-01 (MOTA-01, nhóm dịch vụ) và B2-01 (MOTA-02, dịch vụ khám): trường `moTa` không bắt buộc ở thân tạo và sửa. Một bảng ca chạy cho cả bốn DTO.
const pipe = new ValidationPipe({
  transform: true,
  whitelist: true,
  forbidNonWhitelisted: true,
  exceptionFactory: validationExceptionFactory,
});

const SERVICE = {
  nhomDichVuId: '1',
  ten: 'Mẫu',
  thoiLuong: 30,
  giaMacDinh: '100000',
};
const TARGETS: [string, Type<{ moTa?: string | null }>, object][] = [
  ['MOTA-01 tạo nhóm', CreateServiceGroupDto, { ten: 'Mẫu' }],
  ['MOTA-01 sửa nhóm', UpdateServiceGroupDto, {}],
  ['MOTA-02 tạo dịch vụ', CreateServiceDto, SERVICE],
  ['MOTA-02 sửa dịch vụ', UpdateServiceDto, {}],
];

describe.each(TARGETS)('%s: trường moTa', (_label, metatype, base) => {
  const parse = (body: object) =>
    pipe.transform(
      { ...base, ...body },
      { type: 'body', metatype },
    ) as Promise<{ moTa?: string | null }>;

  /** Danh sách lỗi theo ô của thân bị từ chối. */
  const fieldErrors = async (body: object) => {
    const failure = await parse(body).then(
      () => null,
      (error: AppException) => error,
    );
    expect(failure, JSON.stringify(body)).not.toBeNull();
    expect(failure!.maLoi).toBe('DU_LIEU_KHONG_HOP_LE');
    return (failure!.getResponse() as ErrorBody).loi;
  };

  it('cắt khoảng trắng hai đầu, giữ nguyên khoảng trắng và xuống dòng ở giữa', async () => {
    await expect(
      parse({ moTa: ' \t Khám với bác sĩ\n  theo từng bệnh lý \n' }),
    ).resolves.toMatchObject({ moTa: 'Khám với bác sĩ\n  theo từng bệnh lý' });
  });

  it.each(['', '   ', '\n\t ', null])(
    'rỗng hay null (%j) thành null',
    async (moTa) => {
      await expect(parse({ moTa })).resolves.toMatchObject({ moTa: null });
    },
  );

  it('không gửi khoá thì là undefined (khác null: sửa sẽ giữ nguyên)', async () => {
    expect((await parse({ ten: 'Mẫu' })).moTa).toBeUndefined();
  });

  it.each([5, true, ['a'], { a: 1 }])(
    'ca âm: không phải chuỗi (%j) ⇒ đúng MỘT lỗi MO_TA_KHONG_HOP_LE',
    async (moTa) => {
      expect(await fieldErrors({ moTa })).toEqual([
        { truong: 'moTa', ma: 'MO_TA_KHONG_HOP_LE' },
      ]);
    },
  );

  it.each([
    ['255 chữ ASCII', 'a'.repeat(255)],
    [
      '255 chữ kèm khoảng trắng hai đầu (đo sau khi cắt)',
      `  ${'a'.repeat(255)}  `,
    ],
    ['255 emoji (510 đơn vị UTF-16)', '😀'.repeat(255)],
    ['255 chữ tiếng Việt', 'ệ'.repeat(255)],
  ])('ca biên: nhận %s', async (_name, moTa) => {
    await expect(parse({ moTa })).resolves.toMatchObject({ moTa: moTa.trim() });
  });

  it.each([
    ['256 chữ ASCII', 'a'.repeat(256)],
    ['256 emoji', '😀'.repeat(256)],
    // `MaxLength(255)` của class-validator NHẬN chuỗi này (bỏ qua U+FE0F) trong khi cột varchar(255) không chứa nổi
    ['128 cặp chữ + U+FE0F = 256 điểm mã', 'a️'.repeat(128)],
  ])('ca biên: từ chối %s bằng MO_TA_QUA_DAI', async (_name, moTa) => {
    expect(await fieldErrors({ moTa })).toEqual([
      { truong: 'moTa', ma: 'MO_TA_QUA_DAI' },
    ]);
  });

  it('ca âm: tên cột DB (mo_ta) không phải khoá của hợp đồng', async () => {
    expect(await fieldErrors({ mo_ta: 'x' })).toEqual([
      { truong: 'mo_ta', ma: 'TRUONG_KHONG_DUOC_PHEP' },
    ]);
  });
});

import 'reflect-metadata';
import { DataSource, QueryFailedError, type EntityManager } from 'typeorm';
import { BranchAccessPolicy } from '../../../rbac/branch-access.policy.js';
import { ServiceListDto, type UpdateServiceDto } from '../service.dto.js';
import { ServiceRepository } from '../service.repository.js';
import { ServiceService } from '../service.service.js';

describe('B3 service — DV-08/14/15/16/20', () => {
  const repo = new ServiceRepository(new DataSource({ type: 'mysql' }));
  const service = new ServiceService(repo, new BranchAccessPolicy());
  const system = { kind: 'ToanHeThong' } as const;
  const branch = { kind: 'ChiNhanh', chiNhanhId: '1' } as const;
  const current = {
    dichVuKhamId: '5',
    nhomDichVuId: '1',
    ten: 'Khám tổng quát',
    thoiLuong: 30,
    // Dòng đọc từ DB: cột decimal(12,2) luôn trả hai số lẻ
    giaMacDinh: '100000.00',
    // payment B10: cọc hiện hành của dịch vụ (0 = không cọc, nên các ca DV-* cũ không bị nhánh GIA_DUOI_MUC_COC chạm tới)
    mucDatCoc: '0.00',
    moTa: null,
    chuyenKhoaId: null,
    tenChuyenKhoa: null,
  };
  const manager = {} as EntityManager;
  const transaction = () =>
    vi
      .spyOn(repo, 'transaction')
      .mockImplementation(async (work) => work(manager));

  afterEach(() => vi.restoreAllMocks());

  it('DV-16: Branch scope bị từ chối trước transaction cho POST/PATCH', () => {
    const run = vi.spyOn(repo, 'transaction');
    expect(() =>
      service.create(branch, {
        nhomDichVuId: '1',
        ten: 'Mới',
        thoiLuong: 30,
        giaMacDinh: '100000',
      }),
    ).toThrow('KHONG_DU_QUYEN');
    expect(() => service.update(branch, '5', { ten: 'Mới' })).toThrow(
      'KHONG_DU_QUYEN',
    );
    expect(run).not.toHaveBeenCalled();
  });

  it('DV-14: PATCH rỗng và offset không an toàn bị từ chối', () => {
    const run = vi.spyOn(repo, 'transaction');
    expect(() => service.update(system, '5', {})).toThrow(
      'DU_LIEU_KHONG_HOP_LE',
    );
    expect(() =>
      service.list(system, Object.assign(new ServiceListDto(), { page: 1e20 })),
    ).toThrow('DU_LIEU_KHONG_HOP_LE');
    expect(run).not.toHaveBeenCalled();
  });

  it('DV-14: đổi thời lượng bị chặn nếu có lịch hẹn hoạt động', async () => {
    transaction();
    vi.spyOn(repo, 'lock').mockResolvedValue(current);
    vi.spyOn(repo, 'lockGroup').mockResolvedValue(true);
    vi.spyOn(repo, 'nameExists').mockResolvedValue(false);
    vi.spyOn(repo, 'hasActiveAppointments').mockResolvedValue(true);
    const update = vi.spyOn(repo, 'update');

    await expect(
      service.update(system, '5', { thoiLuong: 45 }),
    ).rejects.toMatchObject({ status: 409, maLoi: 'THOI_LUONG_DANG_DUNG' });
    expect(update).not.toHaveBeenCalled();
  });

  it('DV-14: đổi thời lượng bị chặn nếu có khung giờ tương lai', async () => {
    transaction();
    vi.spyOn(repo, 'lock').mockResolvedValue(current);
    vi.spyOn(repo, 'lockGroup').mockResolvedValue(true);
    vi.spyOn(repo, 'nameExists').mockResolvedValue(false);
    vi.spyOn(repo, 'hasActiveAppointments').mockResolvedValue(false);
    vi.spyOn(repo, 'hasFutureSlots').mockResolvedValue(true);
    const update = vi.spyOn(repo, 'update');

    await expect(
      service.update(system, '5', { thoiLuong: 45 }),
    ).rejects.toMatchObject({ status: 409, maLoi: 'THOI_LUONG_DANG_DUNG' });
    expect(update).not.toHaveBeenCalled();
  });

  it('DV-14: cho sửa tên/giá khi thời lượng đang dùng', async () => {
    transaction();
    vi.spyOn(repo, 'lock').mockResolvedValue(current);
    vi.spyOn(repo, 'lockGroup').mockResolvedValue(true);
    vi.spyOn(repo, 'nameExists').mockResolvedValue(false);
    const active = vi.spyOn(repo, 'hasActiveAppointments');
    const future = vi.spyOn(repo, 'hasFutureSlots');
    vi.spyOn(repo, 'update').mockResolvedValue({
      ...current,
      tenNhom: 'Nhóm',
      ten: 'Tên mới',
      giaMacDinh: '200000.00',
    });

    await expect(
      service.update(system, '5', { ten: 'Tên mới', giaMacDinh: '200000' }),
    ).resolves.toMatchObject({ ten: 'Tên mới', giaMacDinh: '200000.00' });
    expect(active).not.toHaveBeenCalled();
    expect(future).not.toHaveBeenCalled();
  });

  it('DV-15/20: chỉ ánh xạ UNIQUE dịch vụ theo nhóm', async () => {
    const duplicate = (key: string) =>
      new QueryFailedError(
        'INSERT',
        [],
        Object.assign(new Error('test'), {
          code: 'ER_DUP_ENTRY',
          sqlMessage: `Duplicate entry 'Mẫu' for key '${key}'`,
        }),
      );
    vi.spyOn(repo, 'transaction').mockRejectedValue(
      duplicate('dich_vu_kham_index_nhom_ten'),
    );
    await expect(
      service.create(system, {
        nhomDichVuId: '1',
        ten: 'Mẫu',
        thoiLuong: 30,
        giaMacDinh: '100000',
      }),
    ).rejects.toMatchObject({ status: 409, maLoi: 'TEN_DICH_VU_TRUNG' });

    vi.restoreAllMocks();
    const unrelated = duplicate('PRIMARY');
    vi.spyOn(repo, 'transaction').mockRejectedValue(unrelated);
    await expect(
      service.create(system, {
        nhomDichVuId: '1',
        ten: 'Mẫu',
        thoiLuong: 30,
        giaMacDinh: '100000',
      }),
    ).rejects.toBe(unrelated);
  });

  it('DV-08: FK nhóm đã biết được ánh xạ lỗi nghiệp vụ', async () => {
    const error = new QueryFailedError(
      'INSERT',
      [],
      Object.assign(new Error('test'), {
        code: 'ER_NO_REFERENCED_ROW_2',
        sqlMessage:
          'Cannot add or update a child row: a foreign key constraint fails (`clinix_test`.`dich_vu_kham`, CONSTRAINT `fk_dich_vu_kham_nhom_dich_vu` FOREIGN KEY (`nhom_dich_vu_id`) REFERENCES `nhom_dich_vu` (`nhom_dich_vu_id`))',
      }),
    );
    vi.spyOn(repo, 'transaction').mockRejectedValue(error);
    await expect(
      service.create(system, {
        nhomDichVuId: '1',
        ten: 'Mẫu',
        thoiLuong: 30,
        giaMacDinh: '100000',
      }),
    ).rejects.toMatchObject({
      status: 400,
      maLoi: 'NHOM_DICH_VU_KHONG_TON_TAI',
    });
  });

  it('DV-13/14: chặn duration không ảnh hưởng update transaction shape', async () => {
    transaction();
    vi.spyOn(repo, 'lock').mockResolvedValue(current);
    vi.spyOn(repo, 'lockGroup').mockResolvedValue(true);
    vi.spyOn(repo, 'nameExists').mockResolvedValue(false);
    vi.spyOn(repo, 'hasActiveAppointments').mockResolvedValue(false);
    vi.spyOn(repo, 'hasFutureSlots').mockResolvedValue(false);
    const updated = {
      ...current,
      tenNhom: 'Nhóm',
      nhomDichVuId: '2',
      thoiLuong: 45,
    };
    const save = vi.spyOn(repo, 'update').mockResolvedValue(updated);
    await expect(
      service.update(system, '5', {
        nhomDichVuId: '2',
        thoiLuong: 45,
      } satisfies UpdateServiceDto),
    ).resolves.toEqual(updated);
    expect(save).toHaveBeenCalledWith(
      manager,
      '5',
      '2',
      { nhomDichVuId: '2', thoiLuong: 45 },
      'Khám tổng quát',
    );
  });

  it.each([{ moTa: 'Mô tả' }, { moTa: null }])(
    'MOTA-03: PATCH chỉ gửi %j không bị coi là thân rỗng và không kiểm thời lượng',
    async (body) => {
      transaction();
      vi.spyOn(repo, 'lock').mockResolvedValue(current);
      vi.spyOn(repo, 'lockGroup').mockResolvedValue(true);
      vi.spyOn(repo, 'nameExists').mockResolvedValue(false);
      const active = vi.spyOn(repo, 'hasActiveAppointments');
      const save = vi
        .spyOn(repo, 'update')
        .mockResolvedValue({ ...current, tenNhom: 'Nhóm', moTa: body.moTa });

      await service.update(system, '5', body);

      expect(save).toHaveBeenCalledWith(
        manager,
        '5',
        '1',
        body,
        'Khám tổng quát',
      );
      expect(active).not.toHaveBeenCalled();
    },
  );

  it('MOTA-03: Admin chi nhánh gửi mô tả vẫn bị chặn trước transaction', () => {
    const run = vi.spyOn(repo, 'transaction');
    expect(() => service.update(branch, '5', { moTa: 'x' })).toThrow(
      'KHONG_DU_QUYEN',
    );
    expect(run).not.toHaveBeenCalled();
  });

  // PR3-A02: sửa dịch vụ không đổi giá thì KHÔNG bắt nhập lại giá, và cũng không ghi đè giá cũ (có thể còn phần lẻ trong DB)
  it('PR3-A02: PATCH không gửi giá thì câu UPDATE không đụng gia_mac_dinh; có gửi thì ghi đúng chuỗi', async () => {
    const row = { ...current, tenNhom: 'Nhóm' };
    const query = vi.fn().mockResolvedValue([row]);
    const fake = { query } as unknown as EntityManager;

    await repo.update(fake, '5', '1', { ten: 'Tên mới' }, 'Tên mới');
    const [withoutPrice, withoutPriceParameters] = query.mock.calls[0] as [
      string,
      unknown[],
    ];
    expect(withoutPrice).not.toContain('gia_mac_dinh');
    expect(withoutPriceParameters).toEqual(['1', 'Tên mới', '5']);

    query.mockClear();
    await repo.update(fake, '5', '1', { giaMacDinh: '150000' }, 'Khám');
    const [withPrice, withPriceParameters] = query.mock.calls[0] as [
      string,
      unknown[],
    ];
    expect(withPrice).toContain('gia_mac_dinh=?');
    expect(withPriceParameters).toEqual(['1', '150000', '5']);
  });
});

describe('dịch vụ khám theo chuyên khoa: đặt chuyên khoa cho dịch vụ', () => {
  const repo = new ServiceRepository(new DataSource({ type: 'mysql' }));
  const service = new ServiceService(repo, new BranchAccessPolicy());
  const system = { kind: 'ToanHeThong' } as const;
  const manager = {} as EntityManager;
  const current = {
    dichVuKhamId: '5',
    nhomDichVuId: '1',
    ten: 'Khám Mắt',
    thoiLuong: 30,
    giaMacDinh: '100000.00',
    mucDatCoc: '0.00',
    moTa: null,
    chuyenKhoaId: null as string | null,
    tenChuyenKhoa: null,
  };
  const row = { ...current, tenNhom: 'Khám chuyên khoa' };

  const arrange = (opts: {
    stored?: string | null;
    active?: boolean;
    otherDoctors?: boolean;
  }) => {
    vi.spyOn(repo, 'transaction').mockImplementation(async (work) =>
      work(manager),
    );
    vi.spyOn(repo, 'lock').mockResolvedValue({
      ...current,
      chuyenKhoaId: opts.stored ?? null,
    });
    vi.spyOn(repo, 'lockGroup').mockResolvedValue(true);
    vi.spyOn(repo, 'nameExists').mockResolvedValue(false);
    return {
      active: vi
        .spyOn(repo, 'lockActiveSpecialty')
        .mockResolvedValue(opts.active ?? true),
      others: vi
        .spyOn(repo, 'hasDoctorOfOtherSpecialty')
        .mockResolvedValue(opts.otherDoctors ?? false),
      update: vi.spyOn(repo, 'update').mockResolvedValue(row),
      create: vi.spyOn(repo, 'create').mockResolvedValue(row),
    };
  };

  afterEach(() => vi.restoreAllMocks());

  const input = {
    nhomDichVuId: '1',
    ten: 'Khám Mắt',
    thoiLuong: 30,
    giaMacDinh: '100000',
  };

  it('DVCK-04: tạo dịch vụ với chuyên khoa đang hoạt động thì ghi; ca âm: không hoạt động thì 400, không ghi', async () => {
    const ok = arrange({});
    await service.create(system, { ...input, chuyenKhoaId: '6' });
    expect(ok.active).toHaveBeenCalledWith(manager, '6');
    expect(ok.create).toHaveBeenCalledTimes(1);

    vi.restoreAllMocks();
    const bad = arrange({ active: false });
    await expect(
      service.create(system, { ...input, chuyenKhoaId: '6' }),
    ).rejects.toMatchObject({ status: 400, maLoi: 'CHUYEN_KHOA_KHONG_HOP_LE' });
    expect(bad.create).not.toHaveBeenCalled();
  });

  it.each([{ chuyenKhoaId: null }, {}])(
    'DVCK-05: tạo dịch vụ cho mọi chuyên khoa (%j) không kiểm bảng chuyên khoa',
    async (extra) => {
      const spies = arrange({});
      await service.create(system, { ...input, ...extra });
      expect(spies.active).not.toHaveBeenCalled();
      expect(spies.create).toHaveBeenCalledTimes(1);
    },
  );

  it('DVCK-06: đặt chuyên khoa khi còn bác sĩ khoa khác đang dùng thì 409, không ghi; không còn thì ghi', async () => {
    const blocked = arrange({ otherDoctors: true });
    await expect(
      service.update(system, '5', { chuyenKhoaId: '6' }),
    ).rejects.toMatchObject({
      status: 409,
      maLoi: 'CHUYEN_KHOA_DICH_VU_DANG_DUNG',
    });
    expect(blocked.others).toHaveBeenCalledWith(manager, '5', '6');
    expect(blocked.update).not.toHaveBeenCalled();

    vi.restoreAllMocks();
    const free = arrange({});
    await service.update(system, '5', { chuyenKhoaId: '6' });
    expect(free.update).toHaveBeenCalledTimes(1);
  });

  it('DVCK-07: đặt chuyên khoa không hoạt động thì 400 trước khi đếm bác sĩ', async () => {
    const spies = arrange({ active: false });
    await expect(
      service.update(system, '5', { chuyenKhoaId: '6' }),
    ).rejects.toMatchObject({ status: 400, maLoi: 'CHUYEN_KHOA_KHONG_HOP_LE' });
    expect(spies.others).not.toHaveBeenCalled();
    expect(spies.update).not.toHaveBeenCalled();
  });

  it.each([
    ['giữ nguyên chuyên khoa đang có', '6', { chuyenKhoaId: '6' }],
    ['bỏ về mọi chuyên khoa', '6', { chuyenKhoaId: null }],
    ['chỉ đổi tên', '6', { ten: 'Khám Mắt tổng quát' }],
  ])(
    'DVCK-08: %s thì không kiểm chuyên khoa hay bác sĩ',
    async (_name, stored, body) => {
      const spies = arrange({ stored, active: false, otherDoctors: true });
      await service.update(system, '5', body);
      expect(spies.active).not.toHaveBeenCalled();
      expect(spies.others).not.toHaveBeenCalled();
      expect(spies.update).toHaveBeenCalledTimes(1);
    },
  );
});

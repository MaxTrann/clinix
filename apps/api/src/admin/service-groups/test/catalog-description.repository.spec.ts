import 'reflect-metadata';
import type { DataSource, EntityManager } from 'typeorm';
import { ServiceRepository } from '../../services/service.repository.js';
import { ServiceGroupRepository } from '../service-group.repository.js';

// MOTA-04 (search B1-01, B2-01): hai repository quản trị GHI và ĐỌC cột `mo_ta`. Manager giả, không cần MySQL; giá trị thật trong DB kiểm ở MOTA-08, MOTA-09.
describe('MOTA-04: repository nhóm dịch vụ và dịch vụ khám ghi mô tả', () => {
  const unused = {} as DataSource;
  const groups = new ServiceGroupRepository(unused);
  const services = new ServiceRepository(unused);

  /** Manager giả: trả lần lượt các kết quả đã cho, ghi lại từng câu SQL (đã gộp khoảng trắng) cùng tham số. */
  const fake = (...answers: unknown[][]) => {
    const calls: { sql: string; parameters: unknown[] }[] = [];
    const queue = [...answers];
    const manager = {
      query: (sql: string, parameters: unknown[] = []) => {
        calls.push({ sql: sql.replace(/\s+/gu, ' ').trim(), parameters });
        return Promise.resolve(queue.shift() ?? []);
      },
    } as unknown as EntityManager;
    return { manager, calls };
  };
  const afterInsert = [[], [{ id: '7' }], [{}]] as const;

  it.each(['Mô tả nhóm', null])(
    'tạo nhóm: INSERT có cột mo_ta với đúng giá trị (%j), đọc lại có mo_ta',
    async (description) => {
      const { manager, calls } = fake(...afterInsert.map((rows) => [...rows]));

      await groups.create(manager, 'Mẫu', 2, description);

      expect(calls[0]).toEqual({
        sql: 'INSERT INTO nhom_dich_vu (ten,thu_tu_hien_thi,mo_ta) VALUES (?,?,?)',
        parameters: ['Mẫu', 2, description],
      });
      expect(calls[2]!.sql).toContain('mo_ta AS moTa FROM nhom_dich_vu');
    },
  );

  it.each(['Mô tả mới', null])(
    'sửa nhóm chỉ mô tả (%j): UPDATE chỉ đặt mo_ta',
    async (moTa) => {
      const { manager, calls } = fake([], [{}]);

      await groups.update(manager, '7', { moTa });

      expect(calls[0]).toEqual({
        sql: 'UPDATE nhom_dich_vu SET mo_ta=? WHERE nhom_dich_vu_id=?',
        parameters: [moTa, '7'],
      });
    },
  );

  it('ca âm: sửa nhóm không gửi mô tả thì UPDATE không đụng mo_ta (giữ nguyên)', async () => {
    const { manager, calls } = fake([], [{}]);

    await groups.update(manager, '7', { ten: 'Tên mới' });

    expect(calls[0]!.sql).toBe(
      'UPDATE nhom_dich_vu SET ten=? WHERE nhom_dich_vu_id=?',
    );
    expect(calls[0]!.parameters).toEqual(['Tên mới', '7']);
  });

  it.each([
    ['có mô tả', 'Mô tả dịch vụ', 'Mô tả dịch vụ'],
    ['mô tả null', null, null],
    ['không gửi mô tả', undefined, null],
  ])('tạo dịch vụ, %s: INSERT ghi mo_ta đúng', async (_label, moTa, stored) => {
    const { manager, calls } = fake(...afterInsert.map((rows) => [...rows]));

    await services.create(
      manager,
      {
        nhomDichVuId: '1',
        ten: 'Mẫu',
        thoiLuong: 30,
        giaMacDinh: '100000',
        moTa,
      },
      'Mẫu',
    );

    expect(calls[0]).toEqual({
      sql: 'INSERT INTO dich_vu_kham (nhom_dich_vu_id,ten,thoi_luong,gia_mac_dinh,mo_ta,chuyen_khoa_id) VALUES (?,?,?,?,?,?)',
      parameters: ['1', 'Mẫu', 30, '100000', stored, null],
    });
    expect(calls[2]!.sql).toContain('s.mo_ta AS moTa,');
    expect(calls[2]!.sql).toContain('FROM dich_vu_kham s');
  });

  it.each(['Mô tả mới', null])(
    'sửa dịch vụ mô tả (%j): UPDATE đặt mo_ta',
    async (moTa) => {
      const { manager, calls } = fake([], [{}]);

      await services.update(manager, '5', '1', { moTa }, 'Khám');

      expect(calls[0]).toEqual({
        sql: 'UPDATE dich_vu_kham SET nhom_dich_vu_id=?,mo_ta=? WHERE dich_vu_kham_id=?',
        parameters: ['1', moTa, '5'],
      });
    },
  );

  it('ca âm: sửa dịch vụ không gửi mô tả thì UPDATE không đụng mo_ta', async () => {
    const { manager, calls } = fake([], [{}]);

    await services.update(manager, '5', '1', { ten: 'Tên mới' }, 'Tên mới');

    expect(calls[0]!.sql).not.toContain('mo_ta');
  });
});

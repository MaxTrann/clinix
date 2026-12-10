import type { DataSource } from 'typeorm';
import { ChiNhanhDichVuKham } from '../../admin/entities/chi-nhanh-dich-vu-kham.entity.js';
import { ChuyenKhoa } from '../../admin/entities/chuyen-khoa.entity.js';
import { DichVuKham } from '../../admin/entities/dich-vu-kham.entity.js';
import { NhomDichVu } from '../../admin/entities/nhom-dich-vu.entity.js';
import {
  createTestDataSource,
  readTestDbSettings,
  resetTables,
} from '../../database/testing/test-database.js';
import { PublicBranchRepository } from '../branches/public-branch.repository.js';
import { PublicServiceRepository } from '../services/public-service.repository.js';
import { PublicOverviewRepository } from '../site/public-overview.repository.js';
import { PublicSuggestionRepository } from '../suggestions/public-suggestion.repository.js';
import { SearchFixtures } from '../testing/search-fixtures.js';

// Rà soát mục 11 trên MySQL thật: chuyên khoa NgungHoatDong thì dịch vụ gắn với nó ẩn khỏi mọi chỗ công khai;
// dịch vụ không gắn chuyên khoa giữ nguyên (quy tắc 49(g), 73). Ngữ cảnh chatbot kiểm ở `chatbot/context`.
let db: DataSource;
let fixtures: SearchFixtures;
let branchId: string;

beforeAll(async () => {
  db = await createTestDataSource(readTestDbSettings());
  fixtures = new SearchFixtures(db);
});
afterAll(async () => {
  await db?.destroy();
});

const OPEN = 'Khám khoa đang mở';
const STOPPED = 'Khám khoa đã ngừng';
const GENERAL = 'Khám tổng quát';

beforeEach(async () => {
  await resetTables(db);
  const branch = await fixtures.branchWithCoordinates();
  branchId = branch.chiNhanhId;

  const specialties = db.getRepository(ChuyenKhoa);
  const open = await specialties.save(specialties.create({ ten: 'Đang mở' }));
  const stopped = await specialties.save(
    specialties.create({
      ten: 'Đã ngừng',
      trangThaiHoatDong: 'NgungHoatDong',
    }),
  );
  const groups = db.getRepository(NhomDichVu);
  const mixed = await groups.save(
    groups.create({ ten: 'Nhóm lẫn', thuTuHienThi: 1 }),
  );
  const onlyStopped = await groups.save(
    groups.create({ ten: 'Nhóm chỉ khoa ngừng', thuTuHienThi: 2 }),
  );

  const services = db.getRepository(DichVuKham);
  const links = db.getRepository(ChiNhanhDichVuKham);
  // Dịch vụ của khoa ngừng rẻ nhất: "giá từ" của nhóm phải bỏ qua nó
  const rows: [string, string, string, string | null][] = [
    [OPEN, mixed.nhomDichVuId, '300000.00', open.chuyenKhoaId],
    [GENERAL, mixed.nhomDichVuId, '200000.00', null],
    [STOPPED, mixed.nhomDichVuId, '100000.00', stopped.chuyenKhoaId],
    [
      'Khám lẻ khoa ngừng',
      onlyStopped.nhomDichVuId,
      '90000.00',
      stopped.chuyenKhoaId,
    ],
  ];
  for (const [ten, nhomDichVuId, giaMacDinh, chuyenKhoaId] of rows) {
    const saved = await services.save(
      services.create({
        nhomDichVuId,
        ten,
        thoiLuong: 30,
        giaMacDinh,
        chuyenKhoaId,
      }),
    );
    await links.save(
      links.create({
        chiNhanhId: branchId,
        dichVuKhamId: saved.dichVuKhamId,
      }),
    );
  }
});

const names = (items: { ten: string }[]) =>
  items.map((item) => item.ten).sort();

describe('rà soát mục 11 — dịch vụ của chuyên khoa đã ngừng không hiện công khai', () => {
  it.each([
    ['không lọc chi nhánh', false],
    ['lọc theo chi nhánh', true],
  ])(
    'TBS-01 nhóm dịch vụ (%s): không đếm, không lấy giá; nhóm chỉ còn dịch vụ bị ẩn thành "sắp triển khai"',
    async (_name, byBranch) => {
      const groups = await new PublicServiceRepository(db).findGroups(
        byBranch ? branchId : null,
      );
      expect(groups).toEqual([
        expect.objectContaining({
          ten: 'Nhóm lẫn',
          soDichVu: 2,
          giaTu: '200000.00',
          sapTrienKhai: false,
        }),
        expect.objectContaining({
          ten: 'Nhóm chỉ khoa ngừng',
          soDichVu: 0,
          giaTu: null,
          sapTrienKhai: true,
        }),
      ]);
    },
  );

  it.each([
    ['không lọc chi nhánh', false],
    ['lọc theo chi nhánh', true],
  ])('TBS-02 danh sách dịch vụ (%s)', async (_name, byBranch) => {
    const items = await new PublicServiceRepository(db).findServices(
      byBranch ? branchId : null,
      null,
    );
    expect(names(items)).toEqual(names([{ ten: OPEN }, { ten: GENERAL }]));
  });

  it('TBS-09 con số trang chủ không đếm dịch vụ bị ẩn', async () => {
    const overview = await new PublicOverviewRepository(db).count();
    expect(overview.soDichVu).toBe(2);
  });

  it('TBS-08 gợi ý ô tìm kiếm không đề xuất dịch vụ bị ẩn', async () => {
    const found = await new PublicSuggestionRepository(db).find('%Khám%');
    expect(names(found.dichVu)).toEqual(
      names([{ ten: OPEN }, { ten: GENERAL }]),
    );
  });

  it('TBS-04 chi tiết chi nhánh không liệt kê dịch vụ bị ẩn', async () => {
    const detail = await new PublicBranchRepository(db).findDetail(branchId);
    expect(names(detail!.services)).toEqual(
      names([{ ten: OPEN }, { ten: GENERAL }]),
    );
  });
});

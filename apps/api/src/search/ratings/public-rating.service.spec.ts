import { vi } from 'vitest';
import { AppException } from '../../common/errors/app.exception.js';
import { PublicRatingQueryDto } from './public-rating.dto.js';
import type {
  PublicRatingRepository,
  RatingSummaryRow,
} from './public-rating.repository.js';
import { PublicRatingService } from './public-rating.service.js';

// search BS-02 — DGC-03 `[đề xuất]`: ánh xạ hàng SQL ⇒ thân phản hồi, 404 và phân trang (repository giả).
// Quy tắc rút gọn tên kiểm riêng ở reviewer-name.spec.ts (DGC-01); ở đây chỉ kiểm service ĐƯA họ tên qua hàm đó.
vi.mock('./reviewer-name.js', () => ({
  shortReviewerName: (hoTen: string) => `rút gọn ${String(hoTen.length)}`,
}));

const EMPTY: RatingSummaryRow = {
  diem: null,
  soDanhGia: '0',
  sao5: null,
  sao4: null,
  sao3: null,
  sao2: null,
  sao1: null,
  soNhanXet: null,
};
const SOME: RatingSummaryRow = {
  diem: '4.3',
  soDanhGia: '7',
  sao5: '4',
  sao4: '2',
  sao3: '0',
  sao2: '1',
  sao1: '0',
  soNhanXet: '5',
};

function fake(found: Awaited<ReturnType<PublicRatingRepository['read']>>) {
  const read = vi.fn().mockResolvedValue(found);
  const service = new PublicRatingService({
    read,
  } as unknown as PublicRatingRepository);
  return { service, read };
}

const query = (page = 1, pageSize = 5): PublicRatingQueryDto =>
  Object.assign(new PublicRatingQueryDto(), { page, pageSize });

describe('DGC-03 `[đề xuất]` PublicRatingService.list', () => {
  it('đúng tập khoá; số của driver (chuỗi) thành số; phân bố đủ 5 mức từ 5 xuống 1; họ tên chỉ đi ra qua hàm rút gọn', async () => {
    const { service } = fake({
      summary: SOME,
      rows: [
        {
          hoTen: 'Trần Thị Bích Ngọc',
          soSao: '4' as unknown as number,
          ngay: '2026-11-10',
          nhanXet: 'Khám kỹ',
        },
      ],
    });
    const result = await service.list('12', query(1, 5));
    expect(result).toEqual({
      diemTrungBinh: '4.3',
      soDanhGia: 7,
      phanBo: [
        { soSao: 5, soLuot: 4 },
        { soSao: 4, soLuot: 2 },
        { soSao: 3, soLuot: 0 },
        { soSao: 2, soLuot: 1 },
        { soSao: 1, soLuot: 0 },
      ],
      items: [
        {
          tenRutGon: 'rút gọn 18',
          soSao: 4,
          ngay: '2026-11-10',
          nhanXet: 'Khám kỹ',
        },
      ],
      total: 5,
      page: 1,
      pageSize: 5,
    });
    expect(Object.keys(result.items[0] ?? {}).sort()).toEqual(
      ['tenRutGon', 'soSao', 'ngay', 'nhanXet'].sort(),
    );
    expect(JSON.stringify(result)).not.toContain('Trần Thị Bích Ngọc');
  });

  it('chưa có đánh giá hiển thị ⇒ điểm null, số 0, năm mức đều 0, danh sách rỗng', async () => {
    const { service } = fake({ summary: EMPTY, rows: [] });
    expect(await service.list('12', query())).toEqual({
      diemTrungBinh: null,
      soDanhGia: 0,
      phanBo: [5, 4, 3, 2, 1].map((soSao) => ({ soSao, soLuot: 0 })),
      items: [],
      total: 0,
      page: 1,
      pageSize: 5,
    });
  });

  it('truyền id, pageSize và offset của trang cho repository', async () => {
    const { service, read } = fake({ summary: SOME, rows: [] });
    const result = await service.list('12', query(3, 2));
    expect(read).toHaveBeenCalledWith('12', 2, 4);
    expect(result.page).toBe(3);
    expect(result.pageSize).toBe(2);
  });

  it('bác sĩ không công khai ⇒ 404 KHONG_TIM_THAY', async () => {
    const { service } = fake(null);
    const error = await service.list('12', query()).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AppException);
    expect((error as AppException).getStatus()).toBe(404);
    expect((error as AppException).maLoi).toBe('KHONG_TIM_THAY');
  });

  it.each(['abc', '0', '-1', '1.5', '9223372036854775808'])(
    'id sai dạng "%s" ⇒ cùng 404, không chạm DB',
    async (id) => {
      const { service, read } = fake(null);
      await expect(service.list(id, query())).rejects.toMatchObject({
        maLoi: 'KHONG_TIM_THAY',
      });
      expect(read).not.toHaveBeenCalled();
    },
  );
});

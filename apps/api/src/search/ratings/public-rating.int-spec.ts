import {
  db,
  fx,
  useStatusWorldHooks,
  world,
} from '../../appointments/testing/status-int-kit.js';
import { moderationWorld } from '../../doctor/examination/testing/moderation-stack.js';
import { SearchFixtures } from '../testing/search-fixtures.js';
import { DoctorRatingReader } from './doctor-rating.reader.js';
import { PublicRatingQueryDto } from './public-rating.dto.js';
import { PublicRatingRepository } from './public-rating.repository.js';
import { PublicRatingService } from './public-rating.service.js';

// search BS-02 — `PublicRatingService` THẬT trên MySQL 8.4 THẬT. Mã ca DGC-05 đến DGC-10 `[đề xuất]`. Dữ liệu giả; mọi giá trị mong đợi viết tay.
// Chạy cả TZ=UTC và TZ=Asia/Ho_Chi_Minh (ngày gửi phải đúng ở cả hai). Phần không cần DB: public-rating.{sql,service,controller}.spec.ts.
useStatusWorldHooks();

const HIDDEN_REASON = 'Nội dung quảng cáo, không liên quan';

async function setup() {
  const m = await moderationWorld(db, fx, await world());
  const doctor = m.doctors.a;
  return {
    m,
    doctor,
    id: doctor.account.taiKhoanId,
    search: new SearchFixtures(db),
    service: new PublicRatingService(new PublicRatingRepository(db)),
  };
}
type Setup = Awaited<ReturnType<typeof setup>>;

const list = (t: Setup, page = 1, pageSize = 5, id = t.id) =>
  t.service.list(
    id,
    Object.assign(new PublicRatingQueryDto(), { page, pageSize }),
  );
const comments = async (t: Setup, page = 1) =>
  (await list(t, page)).items.map((item) => item.nhanXet);
/** `{soSao, soLuot}` của năm mức theo số lượt của 5, 4, 3, 2, 1 sao. */
const distribution = (...counts: number[]) =>
  [5, 4, 3, 2, 1].map((soSao, index) => ({
    soSao,
    soLuot: counts[index] ?? 0,
  }));

describe('DGC-05 `[đề xuất]` đánh giá đã ẩn không lọt vào điểm, phân bố, số đếm, danh sách', () => {
  it('hai đang hiển thị và một đã ẩn; ẩn thêm một thì đổi ngay', async () => {
    const t = await setup();
    await t.m.seed({
      soSao: 5,
      nhanXet: 'Hiện một',
      at: '2026-11-01 09:00:00',
    });
    await t.m.seed({
      soSao: 1,
      nhanXet: 'NHAN-XET-DA-AN',
      hiddenReason: HIDDEN_REASON,
      at: '2026-11-02 09:00:00',
    });
    const second = await t.m.seed({
      soSao: 4,
      nhanXet: 'Hiện hai',
      at: '2026-11-03 09:00:00',
    });
    const before = await list(t);
    expect(before).toMatchObject({
      diemTrungBinh: '4.5',
      soDanhGia: 2,
      phanBo: distribution(1, 1),
      total: 2,
    });
    expect(before.items.map((item) => item.nhanXet)).toEqual([
      'Hiện hai',
      'Hiện một',
    ]);
    expect(JSON.stringify(before)).not.toContain('NHAN-XET-DA-AN');
    expect(JSON.stringify(before)).not.toContain(HIDDEN_REASON);

    await db.query(
      'UPDATE danh_gia_bac_si SET bi_an = 1, ly_do_an = ? WHERE danh_gia_bac_si_id = ?',
      [HIDDEN_REASON, second.danhGiaId],
    );
    expect(await list(t)).toMatchObject({
      diemTrungBinh: '5.0',
      soDanhGia: 1,
      phanBo: distribution(1),
      total: 1,
    });
  });
});

describe('DGC-06 `[đề xuất]` bác sĩ không công khai hoặc không tồn tại ⇒ 404 như chi tiết', () => {
  it('khoá, chưa kích hoạt, chuyên khoa ngừng, chi nhánh bỏ dịch vụ, id không có', async () => {
    const t = await setup();
    const branch = t.m.branches.a;
    const suspended = await t.search.suspendedDoctor(branch);
    await t.m.seed({ doctor: suspended, nhanXet: 'Có dữ liệu vẫn 404' });
    const hidden = [
      suspended,
      await t.search.pendingDoctor(branch),
      await t.search.doctorOfInactiveSpecialty(branch),
      await t.search.doctorWithRemovedService(branch),
    ].map((doctor) => doctor.account.taiKhoanId);
    for (const id of [...hidden, '999999999']) {
      await expect(list(t, 1, 5, id), id).rejects.toMatchObject({
        maLoi: 'KHONG_TIM_THAY',
      });
    }
  });
});

describe('DGC-07 `[đề xuất]` chỉ có sao thì đếm nhưng không có thẻ; không lẫn bác sĩ khác', () => {
  it('chưa có đánh giá ⇒ null, 0, năm mức 0', async () => {
    const t = await setup();
    expect(await list(t)).toEqual({
      diemTrungBinh: null,
      soDanhGia: 0,
      phanBo: distribution(),
      items: [],
      total: 0,
      page: 1,
      pageSize: 5,
    });
  });

  it('nhận xét NULL hoặc rỗng không vào danh sách', async () => {
    const t = await setup();
    await t.m.seed({ soSao: 3, nhanXet: null });
    await t.m.seed({ soSao: 3, nhanXet: '' });
    await t.m.seed({ soSao: 5, nhanXet: 'Có chữ' });
    const other = await t.search.publicDoctor(t.m.branches.a);
    await t.m.seed({ doctor: other, soSao: 1, nhanXet: 'Của bác sĩ khác' });
    const result = await list(t);
    expect(result).toMatchObject({
      diemTrungBinh: '3.7',
      soDanhGia: 3,
      phanBo: distribution(1, 0, 2),
      total: 1,
    });
    expect(result.items.map((item) => item.nhanXet)).toEqual(['Có chữ']);
  });
});

describe('DGC-08 `[đề xuất]` mới nhất trước, chia trang', () => {
  it('trùng giờ thì id lớn hơn đứng trước; trang 2; trang vượt quá và OFFSET khổng lồ trả rỗng', async () => {
    const t = await setup();
    for (let day = 1; day <= 6; day += 1) {
      await t.m.seed({
        nhanXet: `Ngày ${String(day)}`,
        at: `2026-11-0${String(day)} 09:00:00`,
      });
    }
    await t.m.seed({ nhanXet: 'Trùng giờ A', at: '2026-11-07 09:00:00' });
    await t.m.seed({ nhanXet: 'Trùng giờ B', at: '2026-11-07 09:00:00' });
    expect(await comments(t)).toEqual([
      'Trùng giờ B',
      'Trùng giờ A',
      'Ngày 6',
      'Ngày 5',
      'Ngày 4',
    ]);
    expect(await comments(t, 2)).toEqual(['Ngày 3', 'Ngày 2', 'Ngày 1']);
    for (const page of [3, 1_000_000_000_000_000]) {
      expect(await list(t, page)).toMatchObject({ items: [], total: 8 });
    }
  }, 60_000);
});

describe('DGC-09 `[đề xuất]` không lộ cột định danh', () => {
  it('đúng tập khoá; tên rút gọn của CHỦ TÀI KHOẢN (kể cả lịch cho người thân); không email, SĐT, mã lịch', async () => {
    const t = await setup();
    const own = await t.m.seed({
      nhanXet: 'Khám kỹ',
      at: '2026-11-01 09:00:00',
    });
    const relativeId = await fx.relative(t.m.buyers.two, {
      hoTen: 'Trần Bé Tí',
    });
    const { slotIds } = await fx.doctor.shiftWithSlots(t.doctor.profile, {
      ngay: '2026-12-20',
      ca: 'CaSang',
    });
    const forRelative = await fx.appointmentIn('HoanThanh', {
      doctor: t.doctor.profile,
      khungGioId: slotIds[0] ?? '',
      patientId: t.m.buyers.two,
      hoSoNguoiThanId: relativeId,
    });
    await t.m.exam.rating(forRelative.lichHenId, {
      soSao: 4,
      nhanXet: 'Khám cho con tôi',
      thoiDiemTao: '2026-11-02 09:00:00',
    });
    const result = await list(t);
    expect(Object.keys(result).sort()).toEqual(
      [
        'diemTrungBinh',
        'soDanhGia',
        'phanBo',
        'items',
        'total',
        'page',
        'pageSize',
      ].sort(),
    );
    for (const item of result.items) {
      expect(Object.keys(item).sort()).toEqual(
        ['tenRutGon', 'soSao', 'ngay', 'nhanXet'].sort(),
      );
    }
    expect(result.items.map((item) => item.tenRutGon)).toEqual([
      'Trần B.',
      'Nguyễn A.',
    ]);
    const accounts = await db.query<
      { hoTen: string; email: string; soDienThoai: string }[]
    >(
      'SELECT ho_ten AS hoTen, email, so_dien_thoai AS soDienThoai FROM tai_khoan WHERE tai_khoan_id IN (?)',
      [[t.m.buyers.one, t.m.buyers.two]],
    );
    expect(accounts).toHaveLength(2);
    const body = JSON.stringify(result);
    for (const secret of [
      ...accounts.flatMap((a) => [a.hoTen, a.email, a.soDienThoai]),
      'Trần Bé Tí',
      own.maLichHen,
      forRelative.maLichHen,
    ]) {
      expect(body, secret).not.toContain(secret);
    }
  });
});

describe('DGC-10 `[đề xuất]` cùng số với danh sách bác sĩ; ngày theo giờ Việt Nam ở mọi TZ', () => {
  it('(5,4,4,4) = 4,25 làm tròn "4.3" như DoctorRatingReader; 23:30 và 00:15 giữ đúng ngày', async () => {
    const t = await setup();
    await t.m.seed({
      soSao: 4,
      nhanXet: 'Cuối ngày',
      at: '2026-11-10 23:30:00',
    });
    await t.m.seed({
      soSao: 4,
      nhanXet: 'Đầu ngày',
      at: '2026-11-11 00:15:00',
    });
    await t.m.seed({ soSao: 4 });
    await t.m.seed({ soSao: 5 });
    const result = await list(t);
    expect(result.items.map((item) => item.ngay)).toEqual([
      '2026-11-11',
      '2026-11-10',
    ]);
    const shared = (await new DoctorRatingReader(db).readMany([t.id])).get(
      t.id,
    );
    expect(shared).toEqual({ diemTrungBinh: '4.3', soDanhGia: 4 });
    expect({
      diemTrungBinh: result.diemTrungBinh,
      soDanhGia: result.soDanhGia,
    }).toEqual(shared);
  });
});

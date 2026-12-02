import { Inject, Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import type { ChucDanhBacSi } from '../../admin/entities/enums.js';
import { ExamPriceReader } from '../../pricing/exam-price.reader.js';
import type { BookingSummary, WalletSummaryKey } from './booking-checks.dto.js';
import {
  RefundPolicyReader,
  toRefundPolicyView,
  type RefundTierSnapshot,
} from './refund-policy.js';

// Dựng `tomTat` của Bước 5 (task B7; PLAN booking 5.9; TRACKING booking 3.18 B7-E). Chỉ ĐỌC, chỉ gọi khi `evaluateBookability` đã đạt, trong CÙNG giao dịch `READ ONLY` với các câu đọc của luật
// (cùng một ảnh chụp). MỘT câu SELECT theo bác sĩ của khung giờ (không join lại thứ luật đã kiểm), cộng quy tắc phụ phí (`ExamPriceReader`) và mốc hoàn (`RefundPolicyReader`).
// Giá đi qua đúng hàm chung của `pricing/` (không công thức thứ hai, H3) nên `giaApDung` luôn bằng giá mà thẻ bác sĩ của `search` trả cho cùng bác sĩ.

export interface SummaryInput {
  /** `facts.doctor.bacSiId` của luật */
  bacSiId: string;
  /** Giờ bắt đầu khung giờ (`facts.slot.ngayGio`) */
  thoiGian: Date;
  /** Chủ sở hữu, lấy từ access token */
  benhNhanId: string;
  /** `null` là hồ sơ BẢN THÂN; hồ sơ người thân đã được kiểm là của đúng chủ và còn hiệu lực */
  hoSoNguoiThanId: string | null;
}

interface SummaryRow {
  dichVuKhamId: string;
  dichVu: string;
  thoiLuong: number | string;
  chuyenKhoa: string;
  bacSiHoTen: string;
  chucDanh: ChucDanhBacSi;
  soNamKinhNghiem: number | string;
  chiNhanhTen: string;
  chiNhanhDiaChi: string;
  giaMacDinh: string;
  mucDatCoc: string;
  nguoiThanHoTen: string | null;
  nguoiThanMoiQuanHe: string | null;
  benhNhanHoTen: string;
}

// Chi nhánh lấy theo `bac_si.chi_nhanh_id` HIỆN TẠI (D12: đúng chi nhánh B8 sẽ ghi vào `lich_hen`), chuyên khoa theo `bac_si.chuyen_khoa_id` hiện tại (như B1). Tiền `CAST … AS CHAR` để ra
// chuỗi decimal đúng như DB (không qua số thực, H4). Hồ sơ người thân: LEFT JOIN kèm `benh_nhan_id` của chủ TRONG SQL (H3); `?` thứ hai bằng NULL (bản thân) thì không khớp hàng nào.
// Thứ tự tham số theo vị trí `?`: bệnh nhân (tên), hồ sơ người thân, bệnh nhân (chủ hồ sơ), bác sĩ.
const READ_SUMMARY_SQL = `SELECT CAST(dv.dich_vu_kham_id AS CHAR) AS dichVuKhamId, dv.ten AS dichVu, dv.thoi_luong AS thoiLuong, ck.ten AS chuyenKhoa,
  tbs.ho_ten AS bacSiHoTen, bs.chuc_danh AS chucDanh, bs.so_nam_kinh_nghiem AS soNamKinhNghiem, cn.ten AS chiNhanhTen, cn.dia_chi AS chiNhanhDiaChi,
  CAST(dv.gia_mac_dinh AS CHAR) AS giaMacDinh, CAST(dv.muc_dat_coc AS CHAR) AS mucDatCoc, hs.ho_ten AS nguoiThanHoTen, hs.moi_quan_he AS nguoiThanMoiQuanHe, tbn.ho_ten AS benhNhanHoTen
FROM bac_si bs
JOIN tai_khoan tbs ON tbs.tai_khoan_id = bs.tai_khoan_id
JOIN chuyen_khoa ck ON ck.chuyen_khoa_id = bs.chuyen_khoa_id
JOIN chi_nhanh cn ON cn.chi_nhanh_id = bs.chi_nhanh_id
JOIN dich_vu_kham dv ON dv.dich_vu_kham_id = bs.dich_vu_kham_id
JOIN tai_khoan tbn ON tbn.tai_khoan_id = ?
LEFT JOIN ho_so_nguoi_than hs ON hs.ho_so_nguoi_than_id = ? AND hs.benh_nhan_id = ?
WHERE bs.tai_khoan_id = ?`;

// Giá và cọc của bác sĩ cho BƯỚC TẠO (task B8; TRACKING 3.21 B8-D, câu (b2)): cùng nguồn với `read` nhưng chỉ 5 cột, không tên chi nhánh hay người khám. Chi nhánh và dịch vụ GHI vào `lich_hen`
// không lấy ở đây mà từ `facts.doctor` (đọc dưới khoá `bac_si`), nên câu này không trả id chi nhánh.
const READ_PRICING_SQL = `SELECT CAST(bs.dich_vu_kham_id AS CHAR) AS dichVuKhamId, bs.chuc_danh AS chucDanh, bs.so_nam_kinh_nghiem AS soNamKinhNghiem,
  CAST(dv.gia_mac_dinh AS CHAR) AS giaMacDinh, CAST(dv.muc_dat_coc AS CHAR) AS mucDatCoc
FROM bac_si bs
JOIN dich_vu_kham dv ON dv.dich_vu_kham_id = bs.dich_vu_kham_id
WHERE bs.tai_khoan_id = ?`;

type PricingRow = Pick<
  SummaryRow,
  'dichVuKhamId' | 'chucDanh' | 'soNamKinhNghiem' | 'giaMacDinh' | 'mucDatCoc'
>;

/** Giá và chính sách hoàn để GHI vào `lich_hen` (`gia_snapshot`, `tien_coc_snapshot`, `chinh_sach_hoan_snapshot`). Chuỗi decimal, không số thực. */
export interface AppointmentPricing {
  /** `giaApDung` = giá dịch vụ + phụ phí hiện hành (`computeExamPrice`) */
  giaApDung: string;
  /** `dich_vu_kham.muc_dat_coc` */
  tienCoc: string;
  /** `null` khi cọc 0; `[]` khi cọc > 0 chưa có mốc; mảng giảm dần khi có mốc (dạng snake_case của snapshot) */
  chinhSachHoan: RefundTierSnapshot[] | null;
}

@Injectable()
export class BookingSummaryReader {
  constructor(
    @Inject(ExamPriceReader) private readonly prices: ExamPriceReader,
    @Inject(RefundPolicyReader) private readonly refunds: RefundPolicyReader,
  ) {}

  /**
   * `tomTat` MINUS ba khoá của ví (`soDuVi`, `duSoDu`, `soTienThieu`): số dư ví lấy từ cổng ngoài giao dịch (`WalletBalancePort` không nhận `em`), nên do `BookingChecksService` thêm sau. Không có hàng bác sĩ trong cùng ảnh chụp
   * với luật là điều không thể xảy ra (luật vừa đọc đúng bác sĩ đó): ném lỗi thay vì trả tóm tắt rỗng.
   */
  async read(
    em: EntityManager,
    input: SummaryInput,
  ): Promise<Omit<BookingSummary, WalletSummaryKey>> {
    const row = (
      await em.query<SummaryRow[]>(READ_SUMMARY_SQL, [
        input.benhNhanId,
        input.hoSoNguoiThanId,
        input.benhNhanId,
        input.bacSiId,
      ])
    )[0];
    if (row === undefined)
      throw new Error(
        'Không đọc được bác sĩ của khung giờ trong cùng ảnh chụp',
      );
    const laBanThan = input.hoSoNguoiThanId === null;
    const hoTenNguoiKham = laBanThan ? row.benhNhanHoTen : row.nguoiThanHoTen;
    if (hoTenNguoiKham === null)
      throw new Error(
        'Không đọc được hồ sơ người thân đã kiểm trong cùng ảnh chụp',
      );

    const { price, snapshot } = await this.priceAndPolicy(em, row);

    return {
      dichVu: { ten: row.dichVu, thoiLuongPhut: Number(row.thoiLuong) },
      chuyenKhoa: row.chuyenKhoa,
      bacSi: { hoTen: row.bacSiHoTen, chucDanh: row.chucDanh },
      chiNhanh: { ten: row.chiNhanhTen, diaChi: row.chiNhanhDiaChi },
      thoiGian: input.thoiGian.toISOString(),
      // `moiQuanHe` chỉ có khi người thân (B5-07, Đại đổi quyết định 02/12/2026): mã ENUM, web đổi sang nhãn; bản thân là `null`
      nguoiKham: {
        hoTen: hoTenNguoiKham,
        laBanThan,
        moiQuanHe: laBanThan ? null : row.nguoiThanMoiQuanHe,
      },
      giaDichVu: row.giaMacDinh,
      phuPhi: price.phuPhi,
      giaApDung: price.giaKham,
      tienCoc: row.mucDatCoc,
      chinhSachHoan: toRefundPolicyView(snapshot),
    };
  }

  /**
   * Giá, cọc và chính sách hoàn để ghi `lich_hen` (B8), trong CÙNG giao dịch và dưới khoá `bac_si` của người gọi. Dùng đúng `priceAndPolicy` của `read`, nên giá lúc tạo luôn bằng
   * giá `checks` đã hiển thị cho cùng bác sĩ (một chỗ định nghĩa, TAO-09). Bác sĩ không có hàng là điều không thể xảy ra (luật vừa đọc đúng bác sĩ đó dưới khoá): ném lỗi.
   */
  async readPricing(
    em: EntityManager,
    input: { bacSiId: string },
  ): Promise<AppointmentPricing> {
    const row = (
      await em.query<PricingRow[]>(READ_PRICING_SQL, [input.bacSiId])
    )[0];
    if (row === undefined)
      throw new Error('Không đọc được giá của bác sĩ của khung giờ');
    const { price, snapshot } = await this.priceAndPolicy(em, row);
    return {
      giaApDung: price.giaKham,
      tienCoc: row.mucDatCoc,
      chinhSachHoan: snapshot,
    };
  }

  // Phần chung của `read` và `readPricing`: quy tắc phụ phí → giá (hàm chung của `pricing/`, không công thức thứ hai, H3) → snapshot hoàn (cọc 0 không đọc `moc_hoan_tien`).
  private async priceAndPolicy(em: EntityManager, row: PricingRow) {
    const rules = await this.prices.loadRules(em);
    const price = this.prices.priceFor(row.giaMacDinh, rules, {
      chucDanh: row.chucDanh,
      soNamKinhNghiem: Number(row.soNamKinhNghiem),
    });
    const snapshot = await this.refunds.read(
      em,
      row.dichVuKhamId,
      row.mucDatCoc,
    );
    return { price, snapshot };
  }
}

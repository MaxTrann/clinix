import { UnauthorizedException } from '@nestjs/common';
import type {
  DoctorDetail,
  DoctorRepository,
} from '../../admin/doctors/doctor.repository.js';
import { DoctorSelfProfileService } from './doctor-self-profile.service.js';

// BSP-11…BSP-13: dịch vụ chỉ lấy hồ sơ của chính tài khoản đó và chọn đúng sáu khoá. Đường đi đủ (MySQL thật): test/doctor-self-profile.e2e-spec.ts.
const DETAIL: DoctorDetail = {
  taiKhoanId: '7',
  hoTen: 'Bác sĩ Mẫu',
  email: 'bacsi@example.invalid',
  soDienThoai: '0900000000',
  ngaySinh: '1980-01-01',
  anhDaiDien: 'https://example.invalid/anh-cu.webp',
  trangThaiTaiKhoan: 'DangHoatDong',
  chucDanh: 'BS_CKII',
  hocVi: 'BS',
  soNamKinhNghiem: 12,
  chuyenKhoa: {
    chuyenKhoaId: '3',
    ten: 'Tim mạch',
    trangThaiHoatDong: 'DangHoatDong',
  },
  chiNhanh: { chiNhanhId: '2', ten: 'Chi nhánh mẫu' },
  dichVuKham: { dichVuKhamId: '5', ten: 'Khám tim mạch' },
  giaMacDinh: '200000.00',
  phuPhi: '150000.00',
  giaKham: '350000.00',
  moTaChuyenMon: 'Mô tả mẫu',
};

function serviceWith(detail: DoctorDetail | null) {
  const get = vi.fn().mockResolvedValue(detail);
  const service = new DoctorSelfProfileService({
    get,
  } as unknown as DoctorRepository);
  return { service, get };
}

describe('BSP — hồ sơ chuyên môn của chính Bác sĩ (service)', () => {
  it('BSP-11: đọc đúng một lần, đúng tài khoản, không phạm vi chi nhánh; chỉ trả sáu khoá', async () => {
    const { service, get } = serviceWith(DETAIL);

    const result = await service.get('7');

    expect(get).toHaveBeenCalledTimes(1);
    expect(get).toHaveBeenCalledWith('7', undefined);
    expect(result).toStrictEqual({
      chucDanh: 'BS_CKII',
      hocVi: 'BS',
      soNamKinhNghiem: 12,
      chuyenKhoa: { ten: 'Tim mạch' },
      giaKham: '350000.00',
      moTaChuyenMon: 'Mô tả mẫu',
    });
  });

  it('BSP-12: không có hàng bac_si ⇒ lỗi nội bộ (dữ liệu lệch), không phải 401 hay 404', async () => {
    const { service } = serviceWith(null);

    const failure = await service.get('7').then(
      () => null,
      (error: unknown) => error,
    );

    expect(failure).toBeInstanceOf(Error);
    expect((failure as Error).message).toContain('Dữ liệu lệch');
    // Lỗi thường ⇒ bộ lọc lỗi trả 500; HttpException thì trả mã khác
    expect(Object.getPrototypeOf(failure)).toBe(Error.prototype);
  });

  it.each(['NgungHoatDong', 'ChoKichHoat'] as const)(
    'BSP-13: tài khoản %s (đổi giữa guard và lần đọc) ⇒ 401',
    async (trangThaiTaiKhoan) => {
      const { service } = serviceWith({ ...DETAIL, trangThaiTaiKhoan });

      await expect(service.get('7')).rejects.toThrow(UnauthorizedException);
    },
  );
});

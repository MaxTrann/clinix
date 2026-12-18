import 'reflect-metadata';
import { PATIENT_VISIBLE_STATES } from './patient-appointments.dto.js';
import type { PatientAppointmentDetailRow } from './patient-appointments.repository.js';
import {
  canPatientCancel,
  toDetail,
  toItem,
  toListItem,
} from './patient-appointment.mapper.js';

// Task B2 — LSH-10, LSH-13, LSH-14, LSH-23 (PLAN booking 7.4; TRACKING 3.15.3): ánh xạ hàng thô thành JSON, không DB. Mã LSH-23 là [đề xuất].
const SERVER_TIME = new Date('2026-11-10T03:15:42.123Z');

function row(
  overrides: Partial<PatientAppointmentDetailRow> = {},
): PatientAppointmentDetailRow {
  return {
    maLichHen: 'CLX-20261110-7K3QD',
    trangThai: 'DaXacNhan',
    thoiGian: new Date('2026-11-12T01:30:00.000Z'),
    bacSi: 'Bác sĩ A',
    chuyenKhoa: 'Nội',
    chiNhanh: 'Chi nhánh 1',
    dichVu: 'Khám nội',
    laBanThan: 1,
    nguoiKham: 'Người Khám',
    giaSnapshot: '150000.00',
    tienCoc: '50000.00',
    hanThanhToan: null,
    lichHenId: '9001',
    lyDoKham: 'Đau đầu ba ngày',
    chucDanhBacSi: 'ThS_BS',
    diaChiChiNhanh: '12 Nguyễn Huệ, Quận 1',
    moiQuanHe: null,
    thoiDiemXacNhan: null,
    thoiDiemTiepDon: null,
    thoiDiemHoanThanh: null,
    ...overrides,
  };
}
const NO_EXTRAS = {
  thanhToan: null,
  hoanTien: null,
  serverTime: SERVER_TIME,
  reschedule: { choPhepDoiLich: false, yeuCauDoiLich: null },
};

const ITEM_KEYS = [
  'bacSi',
  'chiNhanh',
  'choPhepHuy',
  'chucDanhBacSi',
  'chuyenKhoa',
  'dichVu',
  'giaSnapshot',
  'hanThanhToan',
  'maLichHen',
  'nguoiKham',
  'thoiGian',
  'tienCoc',
  'trangThai',
];
const DETAIL_KEYS = [
  ...ITEM_KEYS,
  'choPhepDoiLich',
  'diaChiChiNhanh',
  'hoanTien',
  'lyDoKham',
  'moc',
  'thanhToan',
  'thoiGianMayChu',
  'yeuCauDoiLich',
].sort();

describe('MOC-19 toDetail: khoá `moc` (booking B19)', () => {
  it('ba mốc ISO 8601 UTC theo mã bước (xacNhan, tiepDon, hoanThanh); cột NULL ⇒ null', () => {
    const detail = toDetail(
      row({
        thoiDiemXacNhan: new Date('2026-11-10T01:00:00.000Z'),
        thoiDiemTiepDon: new Date('2026-11-12T01:20:30.000Z'),
      }),
      NO_EXTRAS,
    );
    expect(detail.moc).toStrictEqual({
      xacNhan: '2026-11-10T01:00:00.000Z',
      tiepDon: '2026-11-12T01:20:30.000Z',
      hoanThanh: null,
    });
  });

  it('lịch cũ (cả ba cột NULL) ⇒ ba null, vẫn là một đối tượng ba khoá (không null cả đối tượng)', () => {
    const { moc } = toDetail(row(), NO_EXTRAS);
    expect(moc).toStrictEqual({
      xacNhan: null,
      tiepDon: null,
      hoanThanh: null,
    });
    expect(Object.keys(moc).sort()).toStrictEqual([
      'hoanThanh',
      'tiepDon',
      'xacNhan',
    ]);
  });
});

// Góp ý khảo sát 18/12/2026 (G5, mục 3b): cờ `daDanhGia` CHỈ ở dòng DANH SÁCH. `toItem` được chi tiết trải lại (`...item`), nên khoá mới nằm ở `toListItem` riêng: chi tiết vẫn đúng hai mươi mốt khoá.
describe('GKS-03 toListItem: cờ `daDanhGia` chỉ của danh sách', () => {
  it('GKS-03 đúng mười bốn khoá: mười ba khoá của toItem cộng `daDanhGia`; chi tiết KHÔNG có khoá này', () => {
    const item = toListItem({ ...row(), daDanhGia: 1 });
    expect(Object.keys(item).sort()).toStrictEqual(
      [...ITEM_KEYS, 'daDanhGia'].sort(),
    );
    expect(Object.keys(item)).toHaveLength(14);
    expect(toDetail(row(), NO_EXTRAS)).not.toHaveProperty('daDanhGia');
    expect(toItem(row())).not.toHaveProperty('daDanhGia');
  });

  it.each([
    [1, true],
    ['1', true],
    [0, false],
    ['0', false],
  ] as const)(
    'GKS-03 cột %j ⇒ %s (driver trả số hay chuỗi đều đúng)',
    (raw, expected) => {
      expect(toListItem({ ...row(), daDanhGia: raw }).daDanhGia).toBe(expected);
    },
  );

  it('GKS-03 mười ba khoá còn lại giống hệt toItem (không đổi, không thêm)', () => {
    const { daDanhGia, ...rest } = toListItem({ ...row(), daDanhGia: 1 });
    expect(daDanhGia).toBe(true);
    expect(rest).toStrictEqual(toItem(row()));
    // lichHenId của hàng thô không bao giờ ra ngoài (LSH-14)
    expect(JSON.stringify(rest)).not.toContain('9001');
  });
});

describe('LSH-13 choPhepHuy từ ma trận P1', () => {
  it.each([
    ['ChoThanhToan', true],
    ['DaXacNhan', true],
    ['DaTiepDon', false],
    ['HoanThanh', false],
    ['DaHuy', false],
    ['VangMat', false],
  ] as const)('%s ⇒ %s', (state, expected) => {
    expect(canPatientCancel(state)).toBe(expected);
    expect(toItem(row({ trangThai: state })).choPhepHuy).toBe(expected);
    expect(toDetail(row({ trangThai: state }), NO_EXTRAS).choPhepHuy).toBe(
      expected,
    );
  });

  it('chạy đủ sáu trạng thái hiển thị và đúng hai ô được huỷ (không viết lại luật ở chỗ khác)', () => {
    const cancellable = PATIENT_VISIBLE_STATES.filter(canPatientCancel);
    expect(cancellable).toStrictEqual(['ChoThanhToan', 'DaXacNhan']);
  });
});

describe('LSH-10 toDetail: đúng hai mươi mốt khoá (HDL-11)', () => {
  it('mười ba khoá đầu GIỐNG HỆT toItem (cùng hàm ánh xạ), cộng tám khoá của chi tiết (booking B19: thêm `moc`; reschedule B5: thêm `choPhepDoiLich`, `yeuCauDoiLich`; UI6: thêm `diaChiChiNhanh`; `chucDanhBacSi` từ UICD đã nằm ở dòng danh sách)', () => {
    const detail = toDetail(row(), NO_EXTRAS);
    expect(Object.keys(detail).sort()).toStrictEqual(DETAIL_KEYS);
    expect(DETAIL_KEYS).toHaveLength(21);
    const item = toItem(row());
    expect(Object.keys(item).sort()).toStrictEqual(ITEM_KEYS);
    // `nguoiKham` của chi tiết có thêm `moiQuanHe` (UI6-01) nên so riêng; mười hai khoá còn lại giống hệt
    for (const key of ITEM_KEYS.filter((name) => name !== 'nguoiKham'))
      expect(detail[key as keyof typeof detail]).toStrictEqual(
        item[key as keyof typeof item],
      );
  });

  it('LSH-14 không có lichHenId (dù hàng thô có) và không lyDoHuy, không khoá nào kết thúc bằng Id', () => {
    const detail = toDetail(row(), NO_EXTRAS);
    expect(detail).not.toHaveProperty('lichHenId');
    expect(detail).not.toHaveProperty('lyDoHuy');
    expect(JSON.stringify(detail)).not.toContain('9001');
    expect(Object.keys(detail).filter((key) => key.endsWith('Id'))).toEqual([]);
  });

  it('lyDoKham: chuỗi khi có, null khi không; thanhToan và hoanTien null khi cổng không có gì', () => {
    expect(toDetail(row(), NO_EXTRAS).lyDoKham).toBe('Đau đầu ba ngày');
    const none = toDetail(row({ lyDoKham: null }), NO_EXTRAS);
    expect(none.lyDoKham).toBeNull();
    expect(none.thanhToan).toBeNull();
    expect(none.hoanTien).toBeNull();
  });

  it('thoiGianMayChu là ISO 8601 UTC của serverTime, GIỮ mili giây; kiểu giờ và tiền như danh sách', () => {
    const detail = toDetail(
      row({
        trangThai: 'ChoThanhToan',
        hanThanhToan: new Date('2026-11-10T03:30:00.000Z'),
      }),
      NO_EXTRAS,
    );
    expect(detail.thoiGianMayChu).toBe('2026-11-10T03:15:42.123Z');
    expect(detail.thoiGian).toBe('2026-11-12T01:30:00.000Z');
    expect(detail.hanThanhToan).toBe('2026-11-10T03:30:00.000Z');
    expect(detail.giaSnapshot).toBe('150000.00');
    expect(detail.nguoiKham).toStrictEqual({
      hoTen: 'Người Khám',
      laBanThan: true,
      moiQuanHe: null,
    });
  });
});

// Booking UI6 (B6-02, B6-03): ba khoá mới của chi tiết cho phiếu hẹn Bước 6. Mã ENUM thô, không nhãn (nhãn là việc của giao diện).
describe('UI6-01 toDetail: chức danh bác sĩ, địa chỉ chi nhánh, quan hệ người khám', () => {
  it('UI6-01 hai khoá mới đi thẳng từ hàng thô, không đổi chữ', () => {
    const detail = toDetail(
      row({ chucDanhBacSi: 'BS_CKII', diaChiChiNhanh: '  45 Lê Lợi  ' }),
      NO_EXTRAS,
    );
    expect(detail.chucDanhBacSi).toBe('BS_CKII');
    expect(detail.diaChiChiNhanh).toBe('  45 Lê Lợi  ');
  });

  it('UI6-01 lịch của chính mình: moiQuanHe là null; lịch người thân: đúng mã của hàng, hoTen vẫn là tên người thân', () => {
    expect(toDetail(row(), NO_EXTRAS).nguoiKham.moiQuanHe).toBeNull();
    const relative = toDetail(
      row({ laBanThan: 0, nguoiKham: 'Bùi Minh Khoa', moiQuanHe: 'AnhChiEm' }),
      NO_EXTRAS,
    );
    expect(relative.nguoiKham).toStrictEqual({
      hoTen: 'Bùi Minh Khoa',
      laBanThan: false,
      moiQuanHe: 'AnhChiEm',
    });
  });

  it('UI6-02 ca âm: danh sách (toItem) đúng mười ba khoá và `nguoiKham` chỉ { hoTen, laBanThan }, không lọt khoá riêng của chi tiết', () => {
    const item = toItem(
      row({
        laBanThan: 0,
        moiQuanHe: 'Con',
        diaChiChiNhanh: 'Địa chỉ',
      }),
    );
    expect(Object.keys(item)).toHaveLength(13);
    expect(item.nguoiKham).toStrictEqual({
      hoTen: 'Người Khám',
      laBanThan: false,
    });
    const text = JSON.stringify(item);
    expect(text).not.toContain('Địa chỉ');
    expect(text).not.toContain('Con');
  });
});

// TQ-03 (Đại chốt 02/12/2026): danh sách trả thêm mã chức danh để thẻ và bảng ghi "ThS.BS <họ tên>". Mã ENUM thô, nhãn do giao diện dựng.
describe('UICD-01 toItem: chức danh bác sĩ ở dòng danh sách', () => {
  it.each(['BS', 'BS_CKI', 'BS_CKII', 'ThS_BS', 'TS_BS'] as const)(
    '%s đi thẳng từ hàng thô, không đổi thành nhãn; họ tên giữ nguyên',
    (code) => {
      const item = toItem(row({ chucDanhBacSi: code }));
      expect(item.chucDanhBacSi).toBe(code);
      expect(item.bacSi).toBe('Bác sĩ A');
    },
  );
});

describe('LSH-23 thanhToan, hoanTien qua cổng: ánh xạ từng khoá', () => {
  it('giá trị mẫu của cổng ra đúng hình dạng đã khai', () => {
    const thanhToan = {
      daThu: '50000.00',
      conPhaiThu: '100000.00',
      giaoDich: [
        {
          phuongThuc: 'MoMo' as const,
          soTien: '50000.00',
          thoiDiem: '2026-11-10T02:00:00.000Z',
        },
      ],
    };
    const hoanTien = {
      soTien: '50000.00',
      trangThai: 'ThanhCong' as const,
      thoiDiem: '2026-11-11T02:00:00.000Z',
    };
    const detail = toDetail(row(), {
      ...NO_EXTRAS,
      thanhToan,
      hoanTien,
    });
    expect(detail.thanhToan).toStrictEqual(thanhToan);
    expect(detail.hoanTien).toStrictEqual(hoanTien);
  });

  it('bản thật trả THỪA trường (mã cổng thanh toán, id ví, người thu, số lần thử) ⇒ không lọt ra JSON', () => {
    const leakyPayment = {
      daThu: '50000.00',
      conPhaiThu: '0.00',
      maGiaoDichCong: 'VNP-SECRET-1',
      viNoiBoId: '555',
      giaoDich: [
        {
          phuongThuc: 'TienMatTaiQuay' as const,
          soTien: '50000.00',
          thoiDiem: '2026-11-10T02:00:00.000Z',
          nguoiThuId: '888',
          maGiaoDichCong: 'VNP-SECRET-2',
        },
      ],
    };
    const leakyRefund = {
      soTien: '50000.00',
      trangThai: 'ThatBai' as const,
      thoiDiem: '2026-11-11T02:00:00.000Z',
      viNoiBoId: '555',
      soLanThu: 3,
    };
    const json = JSON.stringify(
      toDetail(row(), {
        ...NO_EXTRAS,
        thanhToan: leakyPayment,
        hoanTien: leakyRefund,
      }),
    );
    for (const secret of [
      'VNP-SECRET',
      '555',
      '888',
      'maGiaoDichCong',
      'viNoiBoId',
      'nguoiThuId',
      'soLanThu',
    ])
      expect(json).not.toContain(secret);
  });
});

describe('DLH-44 hai khoá đổi lịch (reschedule B5): danh sách trắng', () => {
  const REQUEST = {
    trangThai: 'TuChoi' as const,
    thoiGianMongMuon: '2026-11-20T01:30:00.000Z',
    ghiChuXuLy: 'Bác sĩ nghỉ phép hôm đó',
    thoiDiemTao: '2026-11-10T02:00:00.000Z',
  };

  it('đúng bốn khoá của yêu cầu, kiểu và giá trị như bộ đọc đưa vào; `choPhepDoiLich` chép nguyên', () => {
    const detail = toDetail(row(), {
      ...NO_EXTRAS,
      reschedule: { choPhepDoiLich: true, yeuCauDoiLich: REQUEST },
    });
    expect(detail.choPhepDoiLich).toBe(true);
    expect(detail.yeuCauDoiLich).toStrictEqual(REQUEST);
    expect(Object.keys(detail.yeuCauDoiLich ?? {}).sort()).toStrictEqual([
      'ghiChuXuLy',
      'thoiDiemTao',
      'thoiGianMongMuon',
      'trangThai',
    ]);
  });

  it('bộ đọc trả THỪA trường (lý do yêu cầu, id yêu cầu, người xử lý) ⇒ không lọt ra JSON', () => {
    const leaky = {
      ...REQUEST,
      lyDoYeuCau: 'LY-DO-RIENG-TU-4471',
      yeuCauId: '777001',
      nguoiXuLyId: '888002',
    };
    const json = JSON.stringify(
      toDetail(row(), {
        ...NO_EXTRAS,
        reschedule: { choPhepDoiLich: false, yeuCauDoiLich: leaky },
      }),
    );
    for (const secret of [
      'LY-DO-RIENG-TU',
      '777001',
      '888002',
      'lyDoYeuCau',
      'yeuCauId',
      'nguoiXuLy',
    ])
      expect(json).not.toContain(secret);
  });

  it('chưa có yêu cầu ⇒ `yeuCauDoiLich` là null (không phải đối tượng rỗng); ghiChuXuLy null được giữ', () => {
    expect(toDetail(row(), NO_EXTRAS).yeuCauDoiLich).toBeNull();
    const waiting = {
      ...REQUEST,
      trangThai: 'ChoDuyet' as const,
      ghiChuXuLy: null,
    };
    const detail = toDetail(row(), {
      ...NO_EXTRAS,
      reschedule: { choPhepDoiLich: false, yeuCauDoiLich: waiting },
    });
    expect(detail.yeuCauDoiLich).toStrictEqual(waiting);
  });
});

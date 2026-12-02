import { isPositiveAmount } from '../appointments/common/appointment-format';
import {
  readAmount,
  readCode,
  readCount,
  readFlag,
  readId,
  readIsoDateTime,
  readList,
  readRecord,
  readText,
  unusableResponse,
} from '../appointments/common/response-readers';
import { APPOINTMENT_CODE } from './booking-errors';
import type {
  BookingConfirmation,
  BookingSummary,
  CreatedAppointment,
  RefundTier,
  VisitRelative,
} from './booking-types';

// Bộ đọc phản hồi của Bước 4 (booking F4; F5 thêm `parseCheckConfirmation` và `parseCreatedAppointment` ở cuối file). Mỗi hàm trả đúng kiểu hoặc ném `UnexpectedResponseError` (phản hồi 200 sai hình dạng cùng loại với HTML 502:
// vẽ dữ liệu sai là trang trắng). CHỈ đọc đúng các khoá cần: khoá thừa của API (giới tính, ngày sinh, giá, cọc…) không được chép theo, nên không bao giờ
// lọt ra màn hình hay vào bản nháp.

// Một phần tử của `GET /patient/relatives`: kiểm đủ hình dạng cho CẢ HAI trạng thái rồi mới lọc, để một dòng sai hình không bị bỏ qua âm thầm.
// `trangThaiHieuLuc` phải là boolean thật: chuỗi `"true"` hay số `1` là phản hồi hỏng, không được coi là hồ sơ còn hiệu lực (đóng khi lỗi).
function parseRelativeRow(raw: unknown): {
  relative: VisitRelative;
  active: boolean;
} {
  const row = readRecord(raw);
  return {
    active: readFlag(row.trangThaiHieuLuc),
    relative: {
      hoSoNguoiThanId: readId(row.hoSoNguoiThanId),
      hoTen: readCode(row.hoTen),
      moiQuanHe: readText(row.moiQuanHe),
    },
  };
}

// Chỉ hồ sơ ĐANG HIỆU LỰC (`trangThaiHieuLuc === true`; hồ sơ ngừng sử dụng không xoá, API trả cả hai, đang sử dụng trước). Giữ nguyên thứ tự của API.
// Lọc ở ĐÂY để giao diện không bao giờ thấy hồ sơ ngừng.
export function parseRelatives(raw: unknown): VisitRelative[] {
  return readList(readRecord(raw).items)
    .map(parseRelativeRow)
    .filter((row) => row.active)
    .map((row) => row.relative);
}

// `POST /booking/checks` (B7): chỉ phần `tomTat` mà khối "Lịch hẹn đang chọn" vẽ. `chucDanh` lạ vẫn đi qua (nhãn hiện nguyên mã).
export function parseCheckSummary(raw: unknown): BookingSummary {
  const summary = readRecord(readRecord(raw).tomTat);
  const doctor = readRecord(summary.bacSi);
  return {
    dichVu: readCode(readRecord(summary.dichVu).ten),
    bacSi: {
      hoTen: readCode(doctor.hoTen),
      chucDanh: readText(doctor.chucDanh),
    },
    thoiGian: readIsoDateTime(summary.thoiGian),
  };
}

// Chính sách hoàn của `tomTat` (booking F5): `null` (cọc 0), `[]` (cọc > 0 chưa có mốc) hay mảng mốc. Mốc phải là số nguyên (`tyLeHoan` 0 đến 100) và mảng phải GIẢM DẦN CHẶT
// theo số giờ (backend sắp như vậy, UNIQUE theo dịch vụ và số giờ): dữ liệu hỏng thì ném thay vì vẽ một chính sách hoàn sai.
function readRefundPolicy(value: unknown): RefundTier[] | null {
  if (value === null) return null;
  const tiers = readList(value).map((raw): RefundTier => {
    const row = readRecord(raw);
    const tyLeHoan = readCount(row.tyLeHoan);
    if (tyLeHoan > 100) return unusableResponse();
    return { soGioTruocToiThieu: readCount(row.soGioTruocToiThieu), tyLeHoan };
  });
  tiers.forEach((tier, index) => {
    if (
      index > 0 &&
      tier.soGioTruocToiThieu >= tiers[index - 1].soGioTruocToiThieu
    ) {
      unusableResponse();
    }
  });
  return tiers;
}

// Ba khoá của ví trong `tomTat` (B5-02, 02/12/2026): `soDuVi`, `duSoDu`, `soTienThieu`, LUÔN có mặt (vắng khoá là phản hồi hỏng, không được coi là `null`). Web KHÔNG tự suy "thiếu tiền"
// từ số dư và cọc: chỉ tin máy chủ. Bất biến máy chủ bảo đảm, sai một điều là phản hồi hỏng (đóng khi lỗi; không vẽ cảnh báo thiếu tiền hay màu xanh "đủ" theo dữ liệu mâu thuẫn):
//  - `duSoDu` là `null` đúng khi `soDuVi` là `null`;
//  - `duSoDu = false` ⇔ `soTienThieu` là chuỗi decimal DƯƠNG; còn lại `soTienThieu` là `null`.
function parseWalletFields(
  summary: Record<string, unknown>,
): Pick<BookingConfirmation, 'soDuVi' | 'duSoDu' | 'soTienThieu'> {
  const soDuVi = summary.soDuVi === null ? null : readAmount(summary.soDuVi);
  const duSoDu = summary.duSoDu === null ? null : readFlag(summary.duSoDu);
  const soTienThieu =
    summary.soTienThieu === null ? null : readAmount(summary.soTienThieu);
  if ((soDuVi === null) !== (duSoDu === null)) return unusableResponse();
  if (duSoDu === false) {
    if (soTienThieu === null || !isPositiveAmount(soTienThieu)) {
      return unusableResponse();
    }
  } else if (soTienThieu !== null) {
    return unusableResponse();
  }
  return { soDuVi, duSoDu, soTienThieu };
}

// `POST /booking/checks` cho Bước 5 (booking F5): ĐỦ 14 khoá của `tomTat`, xếp lớp lên `parseCheckSummary` (Bước 4 không đổi). Mọi số tiền là chuỗi decimal ĐÚNG DẠNG
// (`readAmount`), giữ nguyên chuỗi. Ba khoá của ví đọc ở `parseWalletFields`. `nguoiKham.moiQuanHe` (B5-07) LUÔN có mặt: `null` khi bản thân (mã quan hệ với bản thân là phản hồi hỏng).
export function parseCheckConfirmation(raw: unknown): BookingConfirmation {
  const summary = readRecord(readRecord(raw).tomTat);
  const branch = readRecord(summary.chiNhanh);
  const patient = readRecord(summary.nguoiKham);
  const laBanThan = readFlag(patient.laBanThan);
  const moiQuanHe =
    patient.moiQuanHe === null ? null : readCode(patient.moiQuanHe);
  if (laBanThan && moiQuanHe !== null) return unusableResponse();
  return {
    ...parseCheckSummary(raw),
    chuyenKhoa: readCode(summary.chuyenKhoa),
    chiNhanh: { ten: readCode(branch.ten), diaChi: readText(branch.diaChi) },
    nguoiKham: { hoTen: readCode(patient.hoTen), laBanThan, moiQuanHe },
    giaDichVu: readAmount(summary.giaDichVu),
    phuPhi: readAmount(summary.phuPhi),
    giaApDung: readAmount(summary.giaApDung),
    tienCoc: readAmount(summary.tienCoc),
    chinhSachHoan: readRefundPolicy(summary.chinhSachHoan),
    ...parseWalletFields(summary),
  };
}

// 201 của `POST /booking/appointments` (B8): đúng 7 khoá. Phản hồi sai hình dạng KHÔNG được coi là thất bại chắc chắn: lịch có thể đã được tạo, nên nơi gọi xử lý nó là
// "chưa rõ" (như mạng đứt). `canThanhToan` phải khớp `trangThai` (`true` ⇔ `ChoThanhToan`) vì nó quyết định đích điều hướng; mã lịch phải đúng dạng vì nó đi vào URL.
export function parseCreatedAppointment(raw: unknown): CreatedAppointment {
  const row = readRecord(raw);
  const trangThai = readText(row.trangThai);
  if (trangThai !== 'ChoThanhToan' && trangThai !== 'DaXacNhan') {
    return unusableResponse();
  }
  const canThanhToan = readFlag(row.canThanhToan);
  if (canThanhToan !== (trangThai === 'ChoThanhToan')) {
    return unusableResponse();
  }
  const maLichHen = readText(row.maLichHen);
  if (!APPOINTMENT_CODE.test(maLichHen)) return unusableResponse();
  return {
    maLichHen,
    trangThai,
    hanThanhToan:
      row.hanThanhToan === null ? null : readIsoDateTime(row.hanThanhToan),
    giaApDung: readAmount(row.giaApDung),
    tienCoc: readAmount(row.tienCoc),
    canThanhToan,
    thoiGianMayChu: readIsoDateTime(row.thoiGianMayChu),
  };
}

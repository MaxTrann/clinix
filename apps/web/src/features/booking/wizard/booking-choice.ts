import { useSearchParams } from 'react-router';
import {
  BOOKING_GROUP_PARAM,
  BOOKING_PATH,
  BOOKING_SERVICE_PARAM,
  doctorListPath,
  serviceListPath,
  type BookingChoice,
} from '../../../shared/routes/booking-paths';
import type { StepLinks } from '../../../shared/ui/booking-stepper';
import { isSlotId } from './slot-id';

// Nhóm và dịch vụ đã chọn, đọc từ URL của Bước 4 và 5 (B4-01, B5-01; trả ý (a) của TECH_DEBT 121). Đọc từ URL chứ không giữ trong bộ nhớ
// để tải lại trang hay đăng nhập giữa chừng vẫn còn. Thiếu thì mọi đích về Bước 1 như trước.

// Đúng MỘT giá trị và là id BIGINT dương dạng chuỗi (cùng luật với id khung giờ), không đoán lấy giá trị nào
function readId(params: URLSearchParams, name: string): string | null {
  const values = params.getAll(name);
  return values.length === 1 && isSlotId(values[0]) ? values[0] : null;
}

// Cả hai hợp lệ mới dùng: có nhóm mà thiếu dịch vụ thì không dựng nửa chuỗi liên kết
export function readBookingChoice(
  params: URLSearchParams,
): BookingChoice | null {
  const groupId = readId(params, BOOKING_GROUP_PARAM);
  const serviceId = readId(params, BOOKING_SERVICE_PARAM);
  return groupId !== null && serviceId !== null ? { groupId, serviceId } : null;
}

export function useBookingChoice(): BookingChoice | null {
  const [params] = useSearchParams();
  return readBookingChoice(params);
}

// Đích "về Bước 2" (Dịch vụ) và "về Bước 3" (Bác sĩ và khung giờ); không có lựa chọn thì chỉ dựng được Bước 1
export function serviceStepPath(choice: BookingChoice | null): string {
  return choice ? serviceListPath(choice.groupId) : BOOKING_PATH;
}

export function slotStepPath(choice: BookingChoice | null): string {
  return choice
    ? doctorListPath(choice.groupId, choice.serviceId)
    : BOOKING_PATH;
}

// Liên kết "chọn lại khung giờ" của Bước 4 và hộp lỗi: chữ đi cùng đích thật (B4-01; Đại chọn 02/12/2026 chữ nút và đường lui)
export function reselectSlotLink(choice: BookingChoice | null): {
  to: string;
  label: string;
} {
  return {
    to: slotStepPath(choice),
    label: choice ? 'Chọn lại bác sĩ & giờ' : 'Chọn lại dịch vụ',
  };
}

// Liên kết trên thanh bước tới các bước 1 đến 3 đã qua
export function earlierStepLinks(choice: BookingChoice | null): StepLinks {
  if (choice === null) return { 1: BOOKING_PATH };
  return {
    1: BOOKING_PATH,
    2: serviceStepPath(choice),
    3: slotStepPath(choice),
  };
}

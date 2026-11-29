import { fireEvent, screen } from '@testing-library/react';

// Tệp ảnh giả và thao tác ô "Ảnh đại diện" cho test (article F4). Dung lượng khai báo được MÀ KHÔNG cấp phát bộ nhớ thật (10 MiB + 1 byte chỉ là con số).
export function makePicture(
  options: { name?: string; type?: string; size?: number } = {},
): File {
  const { name = 'anh.jpg', type = 'image/jpeg', size } = options;
  const file = new File([new Uint8Array([1, 2, 3])], name, { type });
  if (size !== undefined) Object.defineProperty(file, 'size', { value: size });
  return file;
}

export const TEN_MIB = 10 * 1024 * 1024;

// Ô tệp ẩn (tên truy cập theo PLAN 5.14) và nhóm "Ảnh đại diện" của biểu mẫu
export const fileInput = () =>
  screen.getByLabelText('Chọn tệp ảnh đại diện') as HTMLInputElement;
export const imageGroup = () =>
  screen.getByRole('group', { name: 'Ảnh đại diện' });

// Chọn một tệp ở ô ảnh (như người dùng chọn xong trong hộp thoại hệ điều hành)
export const pickImage = (file: File = makePicture()) =>
  fireEvent.change(fileInput(), { target: { files: [file] } });

export const UPLOADING_TEXT = 'Đang tải ảnh lên…';

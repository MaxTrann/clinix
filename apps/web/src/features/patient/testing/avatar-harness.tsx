import { fireEvent, render, screen } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { createAppRoutes } from '../../../router/routes';
import { ADMIN_PATHS, PATIENT_PATHS, RECEPTION_PATHS } from '../patient-paths';
import {
  SAMPLE_ADMIN,
  SAMPLE_PROFILE,
  SAMPLE_RECEPTIONIST,
  type FakeRelative,
} from './fake-profile-api';
import { setUpApi } from './profile-page-harness';

// Dựng trang "Thông tin cá nhân" bằng `createAppRoutes()` THẬT (ảnh đại diện PR2): nơi giữ "ảnh của tôi" được gắn ở gốc ứng dụng,
// nên test chạy qua đúng đường nối dây thật. Không có ở bộ xuất của module: chỉ test dùng.
export type AvatarRole = 'BenhNhan' | 'LeTan' | 'QuanTriVien';

const ROLE_PAGES = {
  BenhNhan: { path: PATIENT_PATHS.profile, sample: SAMPLE_PROFILE },
  LeTan: { path: RECEPTION_PATHS.profile, sample: SAMPLE_RECEPTIONIST },
  QuanTriVien: { path: ADMIN_PATHS.profile, sample: SAMPLE_ADMIN },
};

export interface AvatarHarnessOptions {
  vaiTro?: AvatarRole;
  // Ảnh máy chủ đang giữ; không truyền ⇒ chưa có ảnh (GET trả 204)
  stored?: Blob;
  relatives?: FakeRelative[];
  // Chạy sau khi phiên đã đăng nhập và trước khi render: để giữ hay làm lỗi yêu cầu đầu tiên
  before?: (api: Awaited<ReturnType<typeof setUpApi>>) => void;
}

export async function renderAvatarPage(options: AvatarHarnessOptions = {}) {
  const vaiTro = options.vaiTro ?? 'BenhNhan';
  const { path, sample } = ROLE_PAGES[vaiTro];
  const api = await setUpApi(sample, options.relatives, vaiTro);
  api.profile.avatar.stored = options.stored ?? null;
  options.before?.(api);

  const router = createMemoryRouter(createAppRoutes(), {
    initialEntries: [path],
  });
  const view = render(<RouterProvider router={router} />);
  return { ...api, path, router, ...view };
}

// Theo dõi object URL: ảnh trên màn hình là `blob:…`, test tra ngược ra Blob và biết URL nào đã được thu hồi
export function trackObjectUrls() {
  const blobs = new Map<string, Blob>();
  const revoked: string[] = [];
  let count = 0;
  vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => {
    const url = `blob:anh-${(count += 1)}`;
    blobs.set(url, blob as Blob);
    return url;
  });
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation((url) => {
    revoked.push(url);
  });
  return {
    blobOf: (element: Element | null | undefined) =>
      blobs.get(element?.getAttribute('src') ?? ''),
    revoked,
    // URL đã tạo mà chưa thu hồi
    live: () => [...blobs.keys()].filter((url) => !revoked.includes(url)),
  };
}

export const avatarButton = () =>
  screen.findByRole('button', { name: 'Đổi ảnh đại diện' });

export async function shownImage() {
  return (await avatarButton()).querySelector('img');
}

// Ô chọn tệp ẩn nằm cạnh nút đổi ảnh
export async function avatarInput() {
  const button = await avatarButton();
  return button.parentElement!.querySelector<HTMLInputElement>(
    'input[type="file"]',
  )!;
}

export async function pickFile(file: File) {
  fireEvent.change(await avatarInput(), { target: { files: [file] } });
}

export const imageFile = (bytes = 4, type = 'image/png', name = 'anh.png') =>
  new File([new Uint8Array(bytes)], name, { type });

export const storedImage = (bytes = 3) =>
  new Blob([new Uint8Array(bytes)], { type: 'image/webp' });

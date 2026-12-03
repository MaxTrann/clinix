import { LONG_TIMEOUT_MS, request, requestBinary } from '../api/client';

// Ba lời gọi "ảnh đại diện của chính tôi" (ADR 0008). Tài khoản lấy từ access token: web không gửi mã tài khoản hay mã ảnh.
const MY_AVATAR_PATH = '/profile/avatar';

// null = chưa có ảnh: API trả 204 (thân rỗng). Thân không phải ảnh (ví dụ proxy trả trang HTML với mã 200) cũng coi như chưa có.
export async function getMyAvatar(signal: AbortSignal): Promise<Blob | null> {
  const { blob, contentType } = await requestBinary(MY_AVATAR_PATH, {
    signal,
  });
  return blob.size > 0 && contentType?.startsWith('image/') ? blob : null;
}

// Không truyền `signal`: rời trang giữa lúc lưu không được huỷ (như PUT /profile); đăng xuất vẫn huỷ được qua tín hiệu của phiên
export async function uploadMyAvatar(file: File): Promise<void> {
  const body = new FormData();
  body.append('file', file);
  await request(MY_AVATAR_PATH, {
    method: 'PUT',
    body,
    timeoutMs: LONG_TIMEOUT_MS,
  });
}

export async function deleteMyAvatar(): Promise<void> {
  await request(MY_AVATAR_PATH, { method: 'DELETE' });
}

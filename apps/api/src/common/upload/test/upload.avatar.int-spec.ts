import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import type { DataSource } from 'typeorm';
import { insertTaiKhoan } from '../../../auth/entities/testing/auth-fixtures.js';
import {
  createTestDataSource,
  readTestDbSettings,
  resetTables,
} from '../../../database/testing/test-database.js';
import type { UploadPurpose } from '../anh-tai-len.entity.js';
import { UploadRepository } from '../upload.repository.js';
import { SPECIALTY_IMAGE_POLICY as P } from '../upload-policy.js';

// Ảnh đại diện người dùng trên MySQL thật: gắn, thay, gỡ (AVA-05) và hai hàng rào dọn ảnh (AVA-06).
let db: DataSource;
let images: UploadRepository;
const now = new Date('2026-12-03T05:00:00Z');
const later = new Date(now.getTime() + P.pendingMs + 1000);

beforeAll(async () => {
  db = await createTestDataSource(readTestDbSettings());
  await resetTables(db);
  images = new UploadRepository(db);
});
afterAll(async () => {
  await db?.destroy();
});

async function account(): Promise<string> {
  return (await insertTaiKhoan(db)).taiKhoanId;
}

async function image(
  uploader: string,
  purpose: UploadPurpose = 'AnhDaiDien',
): Promise<string> {
  const id = randomUUID();
  await images.createPending(
    id,
    `clinix/test/avatars/${id}`,
    uploader,
    now,
    new Date(now.getTime() + P.pendingMs),
    purpose,
  );
  await images.confirm(id, `https://example.test/${id}.webp`, now);
  return id;
}

const assign = (accountId: string, imageId: string | null) =>
  db.transaction((tx) =>
    images.assignAccountAvatar(tx, accountId, imageId, now),
  );

async function accountRow(accountId: string) {
  const rows: { anh_tai_len_id: string | null; anh_dai_dien: string | null }[] =
    await db.query(
      'SELECT anh_tai_len_id,anh_dai_dien FROM tai_khoan WHERE tai_khoan_id=?',
      [accountId],
    );
  return rows[0]!;
}

async function state(imageId: string): Promise<string | undefined> {
  const rows: { trang_thai: string }[] = await db.query(
    'SELECT trang_thai FROM anh_tai_len WHERE anh_tai_len_id=?',
    [imageId],
  );
  return rows[0]?.trang_thai;
}

describe('AVA-05 — gắn, thay, gỡ ảnh đại diện', () => {
  it('gắn ⇒ DaGan và xoá cột cũ; thay ⇒ ảnh cũ ChoXoa; gỡ ⇒ cột về NULL; gỡ lần nữa vẫn thành công', async () => {
    const owner = await account();
    await db.query(
      "UPDATE tai_khoan SET anh_dai_dien='cu.png' WHERE tai_khoan_id=?",
      [owner],
    );
    const first = await image(owner);
    await assign(owner, first);
    expect(await accountRow(owner)).toEqual({
      anh_tai_len_id: first,
      anh_dai_dien: null,
    });
    expect(await state(first)).toBe('DaGan');

    const second = await image(owner);
    await assign(owner, second);
    expect((await accountRow(owner)).anh_tai_len_id).toBe(second);
    expect([await state(first), await state(second)]).toEqual([
      'ChoXoa',
      'DaGan',
    ]);

    await assign(owner, null);
    expect((await accountRow(owner)).anh_tai_len_id).toBeNull();
    expect(await state(second)).toBe('ChoXoa');
    await expect(assign(owner, null)).resolves.toBeUndefined();
  });

  it('ca âm: ảnh của người khác hay sai mục đích bị từ chối, ảnh đang có giữ nguyên', async () => {
    const owner = await account();
    const other = await account();
    const mine = await image(owner);
    await assign(owner, mine);

    for (const wrong of [
      await image(other),
      await image(owner, 'ChuyenKhoa'),
      await image(owner, 'BaiViet'),
    ]) {
      await expect(assign(owner, wrong)).rejects.toMatchObject({
        maLoi: 'ANH_TAI_LEN_KHONG_HOP_LE',
      });
      expect((await accountRow(owner)).anh_tai_len_id).toBe(mine);
      expect(await state(wrong)).toBe('ChuaGan');
    }
    expect(await state(mine)).toBe('DaGan');
  });

  it('ca âm: ảnh đại diện không gắn được vào chuyên khoa; không gắn ngoài giao dịch', async () => {
    const owner = await account();
    const avatar = await image(owner);
    const specialty: { insertId: number } = await db.query(
      'INSERT INTO chuyen_khoa (ten) VALUES (?)',
      [`AVA ${avatar}`],
    );
    await expect(
      db.transaction((tx) =>
        images.assignSpecialty(
          tx,
          String(specialty.insertId),
          owner,
          avatar,
          now,
        ),
      ),
    ).rejects.toMatchObject({ maLoi: 'ANH_TAI_LEN_KHONG_HOP_LE' });
    await expect(
      images.assignAccountAvatar(db.manager, owner, avatar, now),
    ).rejects.toThrow('UPLOAD_ASSIGN_REQUIRES_TRANSACTION');
  });

  it('hai lượt thay cùng lúc của một tài khoản: chỉ một ảnh DaGan, đúng ảnh đang gắn; ảnh kia ChoXoa', async () => {
    const owner = await account();
    const [a, b] = [await image(owner), await image(owner)];
    await Promise.all([assign(owner, a), assign(owner, b)]);
    const attached = (await accountRow(owner)).anh_tai_len_id!;
    expect([a, b]).toContain(attached);
    const loser = attached === a ? b : a;
    expect([await state(attached), await state(loser)]).toEqual([
      'DaGan',
      'ChoXoa',
    ]);
  });
});

describe('AVA-06 — dọn ảnh không đụng ảnh còn tài khoản trỏ tới', () => {
  it('hàng rào thứ nhất: ảnh còn tài khoản tham chiếu thì không được nhận việc dọn, kể cả khi đã ghi ChoXoa', async () => {
    const owner = await account();
    const used = await image(owner);
    await assign(owner, used);
    await db.query(
      "UPDATE anh_tai_len SET trang_thai='ChoXoa' WHERE anh_tai_len_id=?",
      [used],
    );
    const claimed = await images.claimCleanup(later);
    expect(claimed.map((item) => item.id)).not.toContain(used);
  });

  it('hàng rào thứ hai: đã nhận việc rồi mới có tài khoản tham chiếu thì cleanupOwned trả false', async () => {
    const owner = await account();
    const pending = await image(owner);
    const item = (await images.claimCleanup(later)).find(
      (entry) => entry.id === pending,
    )!;
    expect(item).toBeDefined();
    expect(await images.cleanupOwned(item, later)).toBe(true);
    await db.query(
      'UPDATE tai_khoan SET anh_tai_len_id=? WHERE tai_khoan_id=?',
      [pending, owner],
    );
    expect(await images.cleanupOwned(item, later)).toBe(false);
  });

  it('ảnh đã bị thay (không còn ai trỏ tới) được nhận việc dọn', async () => {
    const owner = await account();
    const old = await image(owner);
    await assign(owner, old);
    await assign(owner, await image(owner));
    const item = (await images.claimCleanup(later)).find(
      (entry) => entry.id === old,
    )!;
    expect(item).toBeDefined();
    expect(await images.cleanupOwned(item, later)).toBe(true);
  });
});

import type { DataSource } from 'typeorm';
import { recordStatements } from '../../appointments/testing/statement-recorder.js';
import { useIntegrationHooks } from '../../auth/testing/int-hooks.js';
import { WalletFixtures } from '../../wallet/testing/wallet-fixtures.js';
import { paymentWorld } from '../testing/payment-world.js';
import { PaymentChain, PaymentChainError } from './payment-chain.js';
import { PaymentSummaryReader } from './payment-summary.reader.js';

// Bản GỘP `rootsOf` và `remainingToCollectMany` (làm lại Tổng quan Lễ tân, 16/12/2026) trên MySQL THẬT: phải ra ĐÚNG số của bản đơn (đã có HDT-02) và số câu SELECT
// không tăng theo số lịch. Mã PMM-nn là [đề xuất]. Dữ liệu giả.
let db: DataSource;
let wf: WalletFixtures;
useIntegrationHooks((source) => {
  db = source;
  wf = new WalletFixtures(source);
});

const chain = new PaymentChain();
const reader = new PaymentSummaryReader(chain);

/** Bốn loại lịch cùng lúc: chuỗi đổi lịch (tiền ở lịch gốc), trả đủ, trả thừa, chưa trả đồng nào. */
async function mixedWorld() {
  const w = await paymentWorld(db);
  const [goc, moi] = await w.chain(2);
  const full = await w.appointment(2, { trangThai: 'DaXacNhan' });
  const over = await w.appointment(3, { trangThai: 'DaTiepDon' });
  const none = await w.appointment(4, { trangThai: 'DaXacNhan' });
  const pay = (lichHenId: string, soTien: string) =>
    wf.insertPayment({
      viNoiBoId: w.patient.wallet.viNoiBoId,
      lichHenId,
      loai: 'ThanhToanLichHen',
      phuongThuc: 'Vi',
      soTien,
    });
  await pay(goc!.lichHenId, '40000.00');
  await pay(full.lichHenId, full.giaSnapshot);
  await pay(over.lichHenId, '9999999.00');
  // Khoản thất bại không được tính
  await wf.insertPayment({
    viNoiBoId: w.patient.wallet.viNoiBoId,
    lichHenId: none.lichHenId,
    loai: 'ThanhToanLichHen',
    phuongThuc: 'Vi',
    soTien: '50000.00',
    trangThai: 'ThatBai',
  });
  return {
    goc: goc!,
    moi: moi!,
    full,
    over,
    none,
    ids: [moi!, goc!, full, over, none].map((row) => row.lichHenId),
  };
}

describe('PMM số còn phải thu của nhiều lịch', () => {
  it('PMM-01: từng lịch ra ĐÚNG số của `remainingToCollect` (chuỗi đổi lịch, đủ, thừa, chưa trả, khoản thất bại)', async () => {
    const w = await mixedWorld();
    const many = await reader.remainingToCollectMany(db.manager, w.ids);
    expect(many.size).toBe(w.ids.length);
    for (const id of w.ids)
      expect(many.get(id)).toBe(
        await reader.remainingToCollect(db.manager, id),
      );
    // Đối chứng bằng số cụ thể để hai bản không cùng sai: lịch mới được trừ 40.000 đã trả ở lịch gốc
    expect(many.get(w.full.lichHenId)).toBe('0.00');
    expect(many.get(w.over.lichHenId)).toBe('0.00');
    expect(many.get(w.none.lichHenId)).toBe(w.none.giaSnapshot);
    expect(Number(many.get(w.moi.lichHenId))).toBe(
      Number(w.moi.giaSnapshot) - 40000,
    );
  });

  it('PMM-02: MỘT lịch và NĂM lịch cùng đúng ba câu SELECT', async () => {
    const w = await mixedWorld();
    // Bộ ghi chỉ gắn được MỘT lần mỗi ca (xem `interceptStatements`): mỗi lượt đo phần câu mới thêm
    const seen = recordStatements(db);
    const selectsFor = async (ids: string[]) => {
      const before = seen.length;
      await reader.remainingToCollectMany(db.manager, ids);
      return seen.length - before;
    };
    expect(await selectsFor([w.full.lichHenId])).toBe(3);
    expect(await selectsFor(w.ids)).toBe(3);
  });

  it('PMM-03 (biên, ca âm): danh sách rỗng ⇒ map rỗng và KHÔNG câu SQL nào; id không có lịch ⇒ ném lỗi như bản đơn', async () => {
    const w = await mixedWorld();
    const seen = recordStatements(db);
    expect(await reader.remainingToCollectMany(db.manager, [])).toStrictEqual(
      new Map(),
    );
    expect(await chain.rootsOf(db.manager, [])).toStrictEqual(new Map());
    expect(seen).toStrictEqual([]);
    await expect(
      reader.remainingToCollectMany(db.manager, [
        w.full.lichHenId,
        '987654321',
      ]),
    ).rejects.toThrow('lịch hẹn không tồn tại');
  });

  it('PMM-04: `rootsOf` ra cùng gốc như `rootOf`; một chuỗi vòng ⇒ PaymentChainError (không nuốt)', async () => {
    const w = await mixedWorld();
    const roots = await chain.rootsOf(db.manager, w.ids);
    for (const id of w.ids)
      expect(roots.get(id)).toBe(await chain.rootOf(db.manager, id));
    expect(roots.get(w.moi.lichHenId)).toBe(w.goc.lichHenId);

    await db.query(
      'UPDATE lich_hen SET lich_hen_truoc_id = ? WHERE lich_hen_id = ?',
      [w.moi.lichHenId, w.goc.lichHenId],
    );
    await expect(
      reader.remainingToCollectMany(db.manager, w.ids),
    ).rejects.toBeInstanceOf(PaymentChainError);
  });
});

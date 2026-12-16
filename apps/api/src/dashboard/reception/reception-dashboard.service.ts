import { Inject, Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { resolveReceptionBranch } from '../../appointments/reception-branch.js';
import { canTransition } from '../../appointments/state/appointment-state.matrix.js';
import { AppException } from '../../common/errors/app.exception.js';
import { COMMON_ERROR_CODES } from '../../common/errors/error-codes.js';
import { nowVN, todayVN, toSecond } from '../../common/time/time.js';
import { runReadOnly } from '../../common/transaction/read-only-tx.js';
import { ReceptionScopeService } from '../../rbac/reception-scope.service.js';
import { toDateTimeBounds } from '../filter/date-range.rules.js';
import {
  countPendingReschedules,
  countReceptionToday,
  findBranchName,
  findWaitingWindows,
  type WaitingWindow,
} from '../queries/reception-today.query.js';
import type { ReceptionDashboard } from './reception-dashboard.dto.js';

/**
 * Tổng quan rút gọn của LỄ TÂN (dashboard B3; PLAN dashboard 5.3, 5.16; Q12, Q15; T14).
 *  - Chi nhánh lấy từ `le_tan.chi_nhanh_id` ở DB MỖI request qua `ReceptionScopeService`, rồi `resolveReceptionBranch` kiểm lại hình dạng (dùng chung với
 *    route đọc và ghi của booking): đổi chi nhánh hay khoá tài khoản có hiệu lực ở request sau (DLT-06); phạm vi hỏng ⇒ 403, không bao giờ "toàn hệ thống".
 *  - CHỈ ĐỌC: bốn câu trong MỘT `runReadOnly` nên cùng một ảnh chụp; "hôm nay" và "quá giờ" từ MỘT `nowVN()` (không dùng giờ của MySQL; DLT-05). Không khoá, không log.
 */
@Injectable()
export class ReceptionDashboardService {
  constructor(
    @Inject(DataSource) private readonly dataSource: DataSource,
    @Inject(ReceptionScopeService)
    private readonly scopes: ReceptionScopeService,
  ) {}

  async overview(accountId: string): Promise<ReceptionDashboard> {
    const { chiNhanhId } = await resolveReceptionBranch(this.scopes, accountId);
    const now = toSecond(nowVN());
    const today = todayVN(now);
    const bounds = toDateTimeBounds({ tuNgay: today, denNgay: today });

    const result = await runReadOnly(this.dataSource, async (manager) => {
      const ten = await findBranchName(manager, chiNhanhId);
      if (ten === null) return null;
      const counts = await countReceptionToday(manager, bounds, chiNhanhId);
      const doiLich = await countPendingReschedules(manager, chiNhanhId);
      const waiting = await findWaitingWindows(manager, bounds, chiNhanhId);
      return { ten, counts, doiLich, waiting };
    });
    // Không có dòng chi nhánh (khoá ngoại của `le_tan` chặn việc này): coi như phạm vi hỏng, ném SAU khi giao dịch đã đóng
    if (result === null)
      throw new AppException(403, COMMON_ERROR_CODES.FORBIDDEN);

    const { choTiepDon, daTiepDon, hoanThanh, vangMat } = result.counts;
    return {
      ngay: today,
      chiNhanh: { id: chiNhanhId, ten: result.ten },
      lichKham: choTiepDon + daTiepDon + hoanThanh + vangMat,
      choTiepDon,
      daTiepDon,
      hoanThanh,
      vangMat,
      yeuCauDoiLichChoDuyet: result.doiLich,
      quaGioTiepDon: result.waiting.filter((row) => isPastCheckIn(row, now))
        .length,
    };
  }
}

/** "Quá giờ tiếp đón" đúng là lúc ma trận cho Lễ tân ghi Vắng mặt (đã hết cửa sổ), cùng định nghĩa với cột thao tác của bảng. */
function isPastCheckIn(window: WaitingWindow, now: Date): boolean {
  return canTransition({
    actor: 'LeTan',
    from: 'DaXacNhan',
    to: 'VangMat',
    ctx: { window: { now, ...window } },
  }).ok;
}

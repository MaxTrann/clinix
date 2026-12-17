import { Inject, Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { SystemConfigService } from '../../admin/system-config/system-config.service.js';
import { AppException } from '../../common/errors/app.exception.js';
import { COMMON_ERROR_CODES } from '../../common/errors/error-codes.js';
import { nowVN, toSecond } from '../../common/time/time.js';
import { runReadOnly } from '../../common/transaction/read-only-tx.js';
import type { ReceptionScope } from '../../rbac/reception-scope.js';
import { ReceptionScopeService } from '../../rbac/reception-scope.service.js';
import { resolveReceptionBranch } from '../reception-branch.js';
import { RescheduleDetailReader } from '../reschedule/reschedule-detail.reader.js';
import {
  PAYMENT_SUMMARY_PORT,
  type PaymentSummaryPort,
} from '../ports/payment.port.js';
import {
  allowedTargets,
  type TransitionContext,
} from '../state/appointment-state.matrix.js';
import { readCashCollected } from './cash-collected.js';
import {
  toOperationsDetail,
  toReceptionRowItem,
} from './operations-appointment.mapper.js';
import type {
  OperationsAppointmentsPage,
  OperationsAppointmentsQuery,
  ReceptionAppointmentDetail,
  ReceptionAppointmentRowsPage,
} from './operations-appointments.dto.js';
import { OperationsAppointmentsService } from './operations-appointments.service.js';

/** Trạng thái còn nghĩa để hỏi số còn phải thu trên một dòng danh sách (lịch hủy, vắng mặt, chờ thanh toán thì không). */
const STATES_WITH_BALANCE: ReadonlySet<string> = new Set([
  'DaXacNhan',
  'DaTiepDon',
  'HoanThanh',
]);

/**
 * Danh sách và chi tiết lịch hẹn cho LỄ TÂN (task B3; PLAN booking 5.8, 5.9, Q32, Q34; TRACKING 3.17). Phần truy vấn là của `OperationsAppointmentsService` (dùng chung với Quản trị viên, B4);
 * ở đây chỉ có phần riêng của Lễ tân: giải phạm vi chi nhánh, chiều sắp xếp, `chuyenDuoc[]` và `conPhaiThu`. Chỉ đọc, không khoá, không log.
 *
 * Chi nhánh đọc từ DB ở MỖI request (`ReceptionScopeService`, không cache, không nhận từ token hay query): đổi chi nhánh hoặc khoá tài khoản có hiệu lực ở request sau; tài khoản không còn
 * hiệu lực ra 403 `KHONG_DU_QUYEN` trước khi đọc bất kỳ lịch hẹn nào.
 */
@Injectable()
export class ReceptionAppointmentsService {
  constructor(
    @Inject(DataSource) private readonly dataSource: DataSource,
    @Inject(ReceptionScopeService)
    private readonly scopes: ReceptionScopeService,
    @Inject(OperationsAppointmentsService)
    private readonly operations: OperationsAppointmentsService,
    @Inject(PAYMENT_SUMMARY_PORT) private readonly payments: PaymentSummaryPort,
    @Inject(SystemConfigService) private readonly configs: SystemConfigService,
    @Inject(RescheduleDetailReader)
    private readonly reschedule: RescheduleDetailReader,
  ) {}

  // Phạm vi chi nhánh kiểm LẠI lúc chạy: hàm dùng chung với route GHI của B12 (`reception-branch.ts`), nên route ghi không yếu hơn route đọc
  private receptionScope(accountId: string): Promise<ReceptionScope> {
    return resolveReceptionBranch(this.scopes, accountId);
  }

  /** Lễ tân xem theo `thoi_gian` TĂNG dần (chip "Hôm nay" là mặc định của giao diện: lịch sớm nhất trước), rồi `lich_hen_id` tăng. */
  async list(
    accountId: string,
    query: OperationsAppointmentsQuery,
  ): Promise<OperationsAppointmentsPage> {
    const scope = await this.receptionScope(accountId);
    return this.operations.list(scope, query, 'ASC');
  }

  /**
   * Cùng danh sách với `list`, mỗi dòng thêm `conPhaiThu`, `thaoTac`, `tiepDonTu` (bảng Tổng quan Lễ tân). MỘT mốc giờ cho cả trang để hai dòng cùng giờ hẹn không khác nhau;
   * số còn phải thu hỏi GỘP trong cùng ảnh chụp với trang nên số câu SELECT không tăng theo số dòng. Đây chỉ là gợi ý hiển thị: lúc bấm, route thu tiền và tiếp đón kiểm lại dưới khoá.
   */
  async listWithActions(
    accountId: string,
    query: OperationsAppointmentsQuery,
  ): Promise<ReceptionAppointmentRowsPage> {
    const scope = await this.receptionScope(accountId);
    const config = await this.configs.get();
    const now = toSecond(nowVN());
    return this.operations.listWithIds(
      scope,
      query,
      'ASC',
      async (manager, rows) => {
        const owed = await this.payments.remainingToCollectMany(
          manager,
          rows
            .filter((row) => STATES_WITH_BALANCE.has(row.trangThai))
            .map((row) => row.lichHenId),
        );
        return rows.map((row) =>
          toReceptionRowItem(row, owed.get(row.lichHenId) ?? null, config, now),
        );
      },
    );
  }

  /**
   * Chi tiết MỘT lịch trong chi nhánh của Lễ tân. Lịch ngoài chi nhánh và lịch không tồn tại ra CÙNG một 404 `KHONG_TIM_THAY` từ cùng một nhánh mã (H10, DSV-09, QB-04).
   * `conPhaiThu` chỉ ở `DaXacNhan` (ô duy nhất của ma trận cần nó: `DaXacNhan` sang `DaTiepDon`), đọc qua cổng trong CÙNG giao dịch chỉ đọc với hàng lịch; trạng thái khác là `null`.
   * `chuyenDuoc[]` = `allowedTargets('LeTan', …)` của ma trận P1 (không viết luật lần hai). Thiếu `cau_hinh_he_thong` thì không có cửa sổ tiếp đón: `DaTiepDon`, `VangMat` bị bỏ,
   * `DaHuy` vẫn có, KHÔNG 409 (409 `HE_THONG_CHUA_CAU_HINH` là của route ghi, B12; CT-10).
   */
  async detail(
    accountId: string,
    maLichHen: string,
  ): Promise<ReceptionAppointmentDetail> {
    const scope = await this.receptionScope(accountId);
    // Một mốc cho hạn đổi hộ (reschedule B5): `thoi_gian + check_in_sau_phut`
    const rescheduleNow = toSecond(nowVN());
    const read = await runReadOnly(this.dataSource, async (manager) => {
      const row = await this.operations.findDetail(manager, scope, maLichHen);
      if (row === null) return null;
      const conPhaiThu =
        row.trangThai === 'DaXacNhan'
          ? await this.payments.remainingToCollect(manager, row.lichHenId)
          : null;
      // Tiền mặt đã thu tại quầy (chỉ khác `null` khi đã thu), cùng ảnh chụp với hàng lịch
      const daThuTaiQuay = await readCashCollected(this.payments, manager, row);
      // Cùng ảnh chụp với hàng lịch; vai `DoiHo` trong chi nhánh của Lễ tân (không phải quy tắc của Bệnh nhân)
      const reschedule = await this.reschedule.forReception(manager, {
        chiNhanhId: scope.chiNhanhId,
        maLichHen,
        now: rescheduleNow,
      });
      return { row, conPhaiThu, daThuTaiQuay, reschedule };
    });
    // Ném SAU khi giao dịch đã đóng, ở MỘT chỗ duy nhất cho mọi lý do "không xem được"
    if (read === null)
      throw new AppException(404, COMMON_ERROR_CODES.NOT_FOUND);

    // Cấu hình và giờ lấy sau khi đọc xong: giờ gần lúc gửi nhất; cấu hình là một dòng ít đổi, không cần chung ảnh chụp
    const config = await this.configs.get();
    const ctx: TransitionContext = {};
    if (config !== null)
      ctx.window = {
        now: toSecond(nowVN()),
        thoiGian: read.row.thoiGian,
        truocPhut: config.checkInTruocPhut,
        sauPhut: config.checkInSauPhut,
      };
    if (read.conPhaiThu !== null) ctx.conPhaiThu = read.conPhaiThu;
    return {
      ...toOperationsDetail(read.row),
      chuyenDuoc: allowedTargets('LeTan', read.row.trangThai, ctx),
      conPhaiThu: read.conPhaiThu,
      daThuTaiQuay: read.daThuTaiQuay,
      choPhepDoiLich: read.reschedule.choPhepDoiLich,
      coYeuCauChoDuyet: read.reschedule.coYeuCauChoDuyet,
    };
  }
}

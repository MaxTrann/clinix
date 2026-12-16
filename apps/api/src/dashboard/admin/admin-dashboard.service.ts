import { Inject, Injectable } from '@nestjs/common';
import { DataSource, type EntityManager } from 'typeorm';
import { AppException } from '../../common/errors/app.exception.js';
import { COMMON_ERROR_CODES } from '../../common/errors/error-codes.js';
import { nowVN, todayVN } from '../../common/time/time.js';
import { runReadOnly } from '../../common/transaction/read-only-tx.js';
import type { AdminScope } from '../../rbac/admin-scope.js';
import {
  defaultRange,
  toDateTimeBounds,
  type DateRange,
} from '../filter/date-range.rules.js';
import { addMoney } from '../../pricing/money.js';
import { trendBuckets } from '../filter/trend-buckets.rules.js';
import {
  countAppointments,
  countCompletedPerDay,
} from '../queries/appointment-metrics.query.js';
import {
  sumExamFeesPerDay,
  type ExamFeeDay,
} from '../queries/exam-fee.query.js';
import {
  countFailingRefunds,
  sumDeposits,
  sumRefunds,
} from '../queries/money.query.js';
import { countPending } from '../queries/pending.query.js';
import {
  countSlotUsage,
  countSlotUsagePerDay,
} from '../queries/slot-usage.query.js';
import {
  topServicesByFees,
  topServicesByVisits,
} from '../queries/top-services.query.js';
import { countBookingsPerDay } from '../queries/trend.query.js';
import type { AdminDashboard } from './admin-dashboard.dto.js';
import { toRatio } from './ratio.rules.js';

/** Đầu vào đã qua DTO: ngày có thật, đủ cặp, không quá 366 ngày; `chiNhanhId` đúng dạng BIGINT. */
export interface AdminDashboardQuery {
  tuNgay?: string;
  denNgay?: string;
  chiNhanhId?: string;
}

/** Kết quả chọn chi nhánh: `found: false` = chi nhánh ngoài phạm vi hoặc không tồn tại; `chiNhanhId: null` = xem tất cả. */
type BranchChoice =
  { found: true; chiNhanhId: string | null } | { found: false };
const NOT_FOUND: BranchChoice = { found: false };
const branch = (chiNhanhId: string | null): BranchChoice => ({
  found: true,
  chiNhanhId,
});

const NO_FEE: ExamFeeDay = {
  soKhoan: 0,
  tongTien: '0.00',
  soKhoanTienMat: 0,
  tongTienMat: '0.00',
};

/** Cộng tiền khám của nhiều ngày bằng số nguyên xu (`addMoney`), không qua `number` nên tổng lớn không mất chữ số. */
function sumFees(days: readonly ExamFeeDay[]): ExamFeeDay {
  return days.reduce(
    (total, day) => ({
      soKhoan: total.soKhoan + day.soKhoan,
      tongTien: addMoney(total.tongTien, day.tongTien),
      soKhoanTienMat: total.soKhoanTienMat + day.soKhoanTienMat,
      tongTienMat: addMoney(total.tongTienMat, day.tongTienMat),
    }),
    NO_FEE,
  );
}

const BRANCH_EXISTS_SQL =
  'SELECT 1 AS ok FROM chi_nhanh WHERE chi_nhanh_id = ? LIMIT 1';

/**
 * Phạm vi do `AdminScopeGuard` đọc từ DB mỗi request. Kiểm LẠI hình dạng ở đây (nếp `admin-appointments.service.ts`): phạm vi hỏng (kind lạ,
 * `ChiNhanh` thiếu id) mà lọt qua thì `chiNhanhId` thành `null` và lộ số TOÀN HỆ THỐNG. Hỏng ⇒ 403 như guard (DQP-06).
 */
function assertScopeShape(scope: AdminScope): void {
  const shape: { kind?: unknown; chiNhanhId?: unknown } = scope;
  if (shape.kind === 'ToanHeThong') return;
  if (shape.kind === 'ChiNhanh' && typeof shape.chiNhanhId === 'string') return;
  throw new AppException(403, COMMON_ERROR_CODES.FORBIDDEN);
}

/**
 * Tổng quan của Quản trị viên (dashboard B1; PLAN dashboard 5.3 đến 5.7; Q1, Q2, Q4, Q7; T2, T3, T5). CHỈ ĐỌC: mọi câu nằm trong MỘT `runReadOnly`
 * (REPEATABLE READ, `READ ONLY`) nên cùng một ảnh chụp, ví dụ số hoàn thành hôm nay không thể lớn hơn số lịch hôm nay; không khoá, không log.
 */
@Injectable()
export class AdminDashboardService {
  constructor(@Inject(DataSource) private readonly dataSource: DataSource) {}

  async overview(
    scope: AdminScope,
    query: AdminDashboardQuery,
  ): Promise<AdminDashboard> {
    assertScopeShape(scope);
    // MỘT giá trị "bây giờ" cho cả lần gọi: mặc định bộ lọc, thẻ hôm nay và `capNhatLuc` cùng một mốc (5.4)
    const now = nowVN();
    const today = todayVN(now);
    const range: DateRange =
      query.tuNgay !== undefined && query.denNgay !== undefined
        ? { tuNgay: query.tuNgay, denNgay: query.denNgay }
        : defaultRange(today);

    const result = await runReadOnly(this.dataSource, async (manager) => {
      const choice = await this.chooseBranch(manager, scope, query.chiNhanhId);
      if (!choice.found) return null;
      const chiNhanhId = choice.chiNhanhId;
      const todayBounds = toDateTimeBounds({ tuNgay: today, denNgay: today });
      const bounds = toDateTimeBounds(range);
      const homNay = await countAppointments(manager, todayBounds, chiNhanhId);
      const trongKhoang = await countAppointments(manager, bounds, chiNhanhId);
      const slots = await countSlotUsage(manager, range, chiNhanhId);
      const tienCoc = await sumDeposits(manager, bounds, chiNhanhId);
      const daHoan = await sumRefunds(manager, bounds, chiNhanhId);
      const dangLoi = await countFailingRefunds(manager, chiNhanhId);
      const perDay = await countBookingsPerDay(manager, bounds, chiNhanhId);
      const pending = await countPending(manager, chiNhanhId);
      // Đề xuất mở L10 (02/12/2026): tiền khám, lượt hoàn thành và khung giờ theo ngày; dịch vụ dùng nhiều. Vẫn trong CÙNG giao dịch chỉ đọc (T2)
      const feesPerDay = await sumExamFeesPerDay(manager, bounds, chiNhanhId);
      const completedPerDay = await countCompletedPerDay(
        manager,
        bounds,
        chiNhanhId,
      );
      const slotsPerDay = await countSlotUsagePerDay(
        manager,
        range,
        chiNhanhId,
      );
      const byVisits = await topServicesByVisits(manager, bounds, chiNhanhId);
      const byFees = await topServicesByFees(manager, bounds, chiNhanhId);
      return {
        chiNhanhId,
        homNay,
        trongKhoang,
        slots,
        tienCoc,
        daHoan,
        dangLoi,
        perDay,
        pending,
        feesPerDay,
        completedPerDay,
        slotsPerDay,
        byVisits,
        byFees,
      };
    });
    // Ném SAU khi giao dịch đã đóng, ở MỘT chỗ: chi nhánh ngoài phạm vi và chi nhánh không tồn tại ra cùng một thân 404 (T3, DQP-03)
    if (result === null)
      throw new AppException(404, COMMON_ERROR_CODES.NOT_FOUND);
    // Mọi chuỗi theo thời gian dùng CHUNG một cách chia điểm (ngày khi tới 62 ngày, tuần khi dài hơn; Q5, T8)
    const { donVi, buckets } = trendBuckets(range);
    const xuHuong = {
      donVi,
      diem: buckets.map(({ tuNgay, denNgay, ngay }) => ({
        tuNgay,
        denNgay,
        soLuong: ngay.reduce(
          (sum, day) => sum + (result.perDay.get(day) ?? 0),
          0,
        ),
        hoanThanh: ngay.reduce(
          (sum, day) => sum + (result.completedPerDay.get(day) ?? 0),
          0,
        ),
        tienKham: sumFees(
          ngay.map((day) => result.feesPerDay.get(day) ?? NO_FEE),
        ).tongTien,
      })),
    };
    // Tử, mẫu của một điểm là tổng các ngày của nó, rồi mới tính phần trăm (không lấy trung bình các phần trăm ngày)
    const khungGioTheoNgay = {
      donVi,
      diem: buckets.map(({ tuNgay, denNgay, ngay }) => {
        let phatRa = 0;
        let daDat = 0;
        for (const day of ngay) {
          const usage = result.slotsPerDay.get(day);
          phatRa += usage?.phatRa ?? 0;
          daDat += usage?.daDat ?? 0;
        }
        return { tuNgay, denNgay, ...toRatio(daDat, phatRa) };
      }),
    };
    const fees = sumFees([...result.feesPerDay.values()]);

    return {
      boLoc: { ...range, chiNhanhId: result.chiNhanhId },
      capNhatLuc: now.toISOString(),
      homNay: {
        ngay: today,
        lichKham: result.homNay.lichKham,
        hoanThanh: result.homNay.hoanThanh,
      },
      trongKhoang: {
        lichKham: result.trongKhoang.lichKham,
        hoanThanh: result.trongKhoang.hoanThanh,
        daHuy: result.trongKhoang.daHuy,
        choTiepDon: result.trongKhoang.choTiepDon,
        daTiepDon: result.trongKhoang.daTiepDon,
      },
      vangMat: toRatio(result.trongKhoang.vangMat, result.trongKhoang.coKetQua),
      khungGio: toRatio(result.slots.daDat, result.slots.phatRa),
      tienCoc: result.tienCoc,
      hoanTien: { ...result.daHoan, soKhoanDangLoi: result.dangLoi },
      tienKham: {
        soKhoan: fees.soKhoan,
        tongTien: fees.tongTien,
        tienMat: { soKhoan: fees.soKhoanTienMat, tongTien: fees.tongTienMat },
      },
      xuHuong,
      dichVuNhieu: {
        theoLuotKham: result.byVisits,
        theoTienKham: result.byFees,
      },
      khungGioTheoNgay,
      choDuyet: {
        nghiPhep: result.pending.nghiPhep,
        doiLich: result.pending.doiLich,
        thayDoiChiNhanh: result.pending.thayDoiChiNhanh,
        // Rút tiền chỉ Quản trị viên Toàn hệ thống duyệt và không gắn chi nhánh: Chi nhánh nhận `null` (ẩn khối), không phải 0 (Q6, DCD-02)
        rutTien: scope.kind === 'ToanHeThong' ? result.pending.rutTien : null,
      },
      // A1 (MH2): khung giờ đã phát ra và số chờ duyệt KHÔNG tính là "có dữ liệu" (chúng có mà không cần lịch hay giao dịch nào trong khoảng)
      // Khoảng chỉ có lịch đã huỷ vẫn là "có dữ liệu", nếu không trang báo trống trong khi thẻ "Đã hủy" khác 0 (16/12/2026)
      coDuLieu:
        result.trongKhoang.lichKham > 0 ||
        result.trongKhoang.daHuy > 0 ||
        xuHuong.diem.some((point) => point.soLuong > 0) ||
        result.tienCoc.soKhoan > 0 ||
        fees.soKhoan > 0 ||
        result.daHoan.soKhoan > 0,
    };
  }

  /**
   * Quy tắc `chiNhanhId` (T3, PLAN 5.3). KHÁC các danh sách có sẵn (bỏ qua tham số của Quản trị viên Chi nhánh): ở đây hỏi chi nhánh KHÁC là 404,
   * để không bao giờ trả số của chi nhánh mình khi người gọi hỏi chi nhánh khác.
   *  - Chi nhánh: không gửi hoặc gửi đúng chi nhánh mình ⇒ chi nhánh mình; gửi chi nhánh khác (có thật hay không) ⇒ 404.
   *  - Toàn hệ thống: không gửi ⇒ tất cả; gửi chi nhánh có thật ⇒ chi nhánh đó; không tồn tại ⇒ 404.
   */
  private async chooseBranch(
    manager: EntityManager,
    scope: AdminScope,
    requested: string | undefined,
  ): Promise<BranchChoice> {
    if (scope.kind === 'ChiNhanh') {
      return requested === undefined || requested === scope.chiNhanhId
        ? branch(scope.chiNhanhId)
        : NOT_FOUND;
    }
    if (requested === undefined) return branch(null);
    const rows: unknown[] = await manager.query(BRANCH_EXISTS_SQL, [requested]);
    return rows.length > 0 ? branch(requested) : NOT_FOUND;
  }
}

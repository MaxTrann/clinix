import { Check, ChevronLeft } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { useSelectedBranch } from '../../../shared/branch-selection';
import { BookingStepper } from '../../../shared/ui/booking-stepper';
import { MainLoadError } from '../../../shared/ui/page-load-error';
import { LoadingState } from '../../../shared/ui/loading-state';
import { getServiceGroups, getServices } from '../api/search-service';
import type { ServiceItem } from '../api/search-types';
import { formatMoney, isNoDeposit } from '../format/money';
import { BOOKING_PATH, doctorListPath } from '../search-paths';
import { useRemote } from '../../../shared/hooks/use-remote';
import { PUBLIC_STEP_CONTAINER, STEP_LOADING_MIN_HEIGHT } from '../layout';
import { SpecialtyImage } from '../specialties/specialty-image';
import { chosenServiceIn } from './chosen-service';

export const SERVICE_EMPTY_MESSAGE = 'Chưa có dịch vụ trong nhóm này.';
export const CHOSEN_SERVICE_LABEL = 'Đã chọn';
export const SURCHARGE_NOTE =
  'Phụ phí bác sĩ (nếu có) sẽ được cộng thêm khi chọn bác sĩ';
export const DEPOSIT_NOTE =
  'Tiền cọc được trừ vào giá khám; phần còn lại thanh toán tại quầy.';

// Thẻ đã chọn (Figma 445:2 / mã thiết kế): viền đậm, nền nhạt, vành 2 px. Vành vẽ bằng BÓNG vì FG-05 cấm `ring-*`; không đổi kiểu khi rê chuột.
const CARD_CHOSEN =
  'border-brand bg-brand-soft/50 shadow-[0_0_0_2px_var(--color-cyan-100)]';
const CARD_IDLE = 'border-gray-200 bg-white hover:border-brand hover:shadow-md';

function ServiceCard({
  item,
  groupId,
  chosen,
}: {
  item: ServiceItem;
  groupId: string;
  chosen: boolean;
}) {
  return (
    <li>
      <Link
        to={doctorListPath(groupId, item.dichVuKhamId)}
        className={`flex h-full flex-col rounded-[15px] border p-5 ${chosen ? CARD_CHOSEN : CARD_IDLE}`}
      >
        {/* `name=""`: ảnh trang trí, tên dịch vụ ngay dưới đã nói đủ (trình đọc màn hình không đọc lặp) */}
        <SpecialtyImage
          src={item.anhChuyenKhoa}
          name=""
          className="mb-3.5 h-30 w-full border-b border-gray-100 object-contain"
        />
        <div className="flex items-start justify-between gap-2">
          <h2
            className={`min-w-0 text-lg leading-snug font-semibold break-words text-gray-900 ${item.moTa ? '' : 'mb-4'}`}
          >
            {item.ten}
          </h2>
          {chosen && (
            <>
              <span className="sr-only">{CHOSEN_SERVICE_LABEL}</span>
              <span
                aria-hidden="true"
                className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-brand text-white"
              >
                <Check className="size-3" />
              </span>
            </>
          )}
        </div>
        {item.moTa && (
          <p className="mt-1 mb-3 line-clamp-2 text-[14px] leading-relaxed break-words text-gray-500">
            {item.moTa}
          </p>
        )}
        {/* `gap-3` (mã thiết kế): hai cột từ 640 px làm thẻ hẹp, thiếu khe thì giá và "Cọc:" dính chữ (đo Chromium 02/12/2026) */}
        <div className="mt-auto flex items-center justify-between gap-3 border-t border-gray-100 pt-3 text-[14px] leading-[21px] text-gray-700">
          <span>
            Giá dịch vụ:{' '}
            <strong className="text-gray-900">
              {formatMoney(item.giaMacDinh)}
            </strong>
          </span>
          <span>
            Cọc:{' '}
            {isNoDeposit(item.mucDatCoc) ? (
              <strong className="font-semibold text-success">
                Không cần cọc
              </strong>
            ) : (
              <strong className="font-semibold text-warning">
                {formatMoney(item.mucDatCoc)}
              </strong>
            )}
          </span>
        </div>
        <p className="pt-1 text-xs font-medium text-gray-600">
          {SURCHARGE_NOTE}
        </p>
      </Link>
    </li>
  );
}

// Thanh bước chỉ nối được Bước 1 (đường dẫn Bước 2 chỉ mang id nhóm).
const STEPPER_LINKS = { 1: BOOKING_PATH } as const;

// Bước 2 "Dịch vụ khám" (Figma 445:2: thanh bước, liên kết "Chọn lại…", tiêu đề). Tên nhóm lấy từ danh sách nhóm vì API dịch vụ không trả riêng.
export function ServiceListPage() {
  const { groupId = '' } = useParams();
  const { selection } = useSelectedBranch();
  const branchId = selection?.chiNhanhId ?? null;
  const services = useRemote(
    (signal) => getServices(groupId, branchId, signal),
    [groupId, branchId],
  );
  const groups = useRemote(
    (signal) => getServiceGroups(branchId, signal),
    [branchId],
  );
  const groupName =
    groups.state.status === 'ready'
      ? groups.state.data.items.find((g) => g.nhomDichVuId === groupId)?.ten
      : undefined;
  // search B2-02: dịch vụ đã chọn của đúng nhóm này; chi nhánh đang chọn không còn cung cấp thì không thẻ nào được đánh dấu
  const chosenId = chosenServiceIn(groupId);

  return (
    <main className={PUBLIC_STEP_CONTAINER}>
      <BookingStepper current={2} links={STEPPER_LINKS} />
      <Link
        to={BOOKING_PATH}
        className="mt-8 -ml-2 inline-flex min-h-12 items-center gap-1.5 px-2 text-base font-medium text-gray-700 hover:underline"
      >
        <ChevronLeft className="size-4" aria-hidden="true" />
        Chọn lại nhóm dịch vụ
      </Link>
      <h1 className="mt-2 text-2xl font-bold text-gray-900">
        {groupName ?? 'Dịch vụ khám'}
      </h1>
      <p className="mt-1 text-gray-600">
        Chọn dịch vụ khám cụ thể bạn muốn đặt
      </p>
      {/* Đang tải: vùng danh sách giữ chỗ để chân trang không nổi giữa màn hình (UIS-34, 18/12/2026) */}
      <div
        className={
          services.state.status === 'loading'
            ? `mt-6 ${STEP_LOADING_MIN_HEIGHT}`
            : 'mt-6'
        }
      >
        {services.state.status === 'loading' && <LoadingState />}
        {services.state.status === 'error' && (
          <MainLoadError
            error={services.state.error}
            onRetry={services.retry}
          />
        )}
        {services.state.status === 'ready' &&
          services.state.data.items.length === 0 && (
            // Figma: câu giữa cột, không khung (khác `EmptyState` dùng chung)
            <p className="py-10 text-center text-gray-600">
              {SERVICE_EMPTY_MESSAGE}
            </p>
          )}
        {services.state.status === 'ready' &&
          services.state.data.items.length > 0 && (
            <>
              <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {services.state.data.items.map((item) => (
                  <ServiceCard
                    key={item.dichVuKhamId}
                    item={item}
                    groupId={groupId}
                    chosen={item.dichVuKhamId === chosenId}
                  />
                ))}
              </ul>
              <p className="mt-3 text-[13px] leading-[19.5px] text-gray-600">
                {DEPOSIT_NOTE}
              </p>
            </>
          )}
      </div>
    </main>
  );
}

import { useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import {
  ApiError,
  NetworkError,
  TimeoutError,
} from '../../../shared/api/errors';
import { useRemote } from '../../../shared/hooks/use-remote';
import { formatVnd } from '../../../shared/money/format-vnd';
import { topupPrefillState } from '../../../shared/routes/topup-prefill';
import { PATIENT_WALLET_PATH } from '../../../shared/routes/wallet-paths';
import { ErrorState } from '../../../shared/ui/error-state';
import { LoadingState } from '../../../shared/ui/loading-state';
import { WarningCallout } from '../../../shared/ui/warning-callout';
import {
  getDepositPreview,
  payDeposit,
  type DepositPaymentResult,
  type DepositPreview,
} from './deposit-api';
import { DEPOSIT_TEXT, type DepositErrorCode } from './deposit-text';
import { PaymentNotice, type PaymentNoticeTone } from '../ui/payment-notice';

// Thành phần thanh toán cọc bằng ví (payment F3; Figma `452:2`, khối "Số tiền cần thanh toán" `452:185` và nút `452:207`). Trang Bước Thanh toán của booking F6 (Đại) gắn
// thành phần này và tự lo đồng hồ giữ chỗ, khung tóm tắt lịch, nút "Quay lại xác nhận" (Q19). Hai thẻ "Thanh toán cọc / toàn bộ" của Figma KHÔNG làm: chỉ cọc (Q14).
//  - Số tiền, số dư, số dư sau thanh toán đều do máy chủ tính (`payment-preview`); client KHÔNG tự trừ (WTT-01).
//  - `duSoDu = false` ⇒ thẻ thêm dòng "Còn thiếu" (số của máy chủ) và nút chính đổi thành "Nạp tiền vào ví", không có nút thanh toán bị mờ (WTT-02; mẫu Đại duyệt 17/12/2026).
//  - Gửi: nút vô hiệu và khoá bằng `useRef` nên bấm đúp chỉ MỘT lời gọi; `daXuLyTruocDo` ⇒ vẫn là đã thanh toán (WTT-03).
//  - Lỗi theo `maLoi` (WTT-04). Hết giờ chờ hay mất mạng lúc gửi ⇒ cho bấm lại vì máy chủ idempotent (TLK-04), không tự gửi lại.
//  - Thành công ⇒ gọi `onPaid` qua props; thành phần KHÔNG import `features/booking` (WTT-05).

export interface DepositPaymentPanelProps {
  maLichHen: string;
  /** Gọi một lần khi lịch đã được xác nhận (kể cả `daXuLyTruocDo`); booking chuyển sang bước Hoàn tất. */
  onPaid: (result: DepositPaymentResult) => void;
}

type Outcome =
  | { kind: 'paid'; result: DepositPaymentResult }
  // Không thanh toán tiếp được ở trang này (hết giờ, sai trạng thái, thiếu tiền…): nút vô hiệu
  | { kind: 'blocked'; message: string; topup: boolean }
  // Có thể bấm lại
  | { kind: 'retry'; message: string; tone: 'danger' | 'warning' };

function isKnownCode(code: string): code is DepositErrorCode {
  return Object.hasOwn(DEPOSIT_TEXT.errors, code);
}

// Câu theo mã cho lỗi đã lường trước; `null` nếu không phải lỗi nghiệp vụ biết trước
function knownMessage(error: unknown): string | null {
  return error instanceof ApiError && isKnownCode(error.maLoi)
    ? DEPOSIT_TEXT.errors[error.maLoi]
    : null;
}

function outcomeFromPayError(error: unknown): Outcome {
  if (error instanceof TimeoutError || error instanceof NetworkError)
    return { kind: 'retry', message: DEPOSIT_TEXT.uncertain, tone: 'warning' };
  const message = knownMessage(error);
  if (message !== null)
    return {
      kind: 'blocked',
      message,
      topup: error instanceof ApiError && error.maLoi === 'SO_DU_KHONG_DU',
    };
  return { kind: 'retry', message: DEPOSIT_TEXT.genericError, tone: 'danger' };
}

// Khoảng cách và bo góc theo frame Figma của thành phần này
function Notice({
  tone,
  children,
}: {
  tone: PaymentNoticeTone;
  children: ReactNode;
}) {
  return (
    <PaymentNotice tone={tone} className="mt-[18.75px] rounded-[10px]">
      {children}
    </PaymentNotice>
  );
}

// Nút chính dưới thẻ: thanh toán, hoặc nạp ví khi thiếu tiền (cùng một chỗ, cùng một kiểu)
const PRIMARY_BASE_CLASS =
  'flex h-[45px] w-full items-center justify-center rounded-[13.375px] bg-brand-strong px-[22.5px] text-[15px] leading-[22.5px] font-semibold text-white hover:bg-brand-hover';
const PRIMARY_CLASS = `mt-[18.75px] ${PRIMARY_BASE_CLASS}`;

function MoneyRow({
  label,
  value,
  valueClass,
}: {
  label: string;
  value: string;
  valueClass: string;
}) {
  return (
    <div className="flex h-[37.5px] items-center justify-between text-[15px] leading-[22.5px]">
      <dt className="text-gray-700">{label}</dt>
      <dd className={`text-right font-semibold ${valueClass}`}>{value}</dd>
    </div>
  );
}

function AmountCard({
  preview,
  paid,
}: {
  preview: DepositPreview;
  paid: DepositPaymentResult | null;
}) {
  // Sau khi thanh toán: số dư hiện tại lấy từ kết quả của máy chủ, bỏ dòng "sau thanh toán" (đã xảy ra)
  const balance = paid?.soDuKhaDung ?? preview.soDuKhaDung;
  const after = paid === null ? preview.soDuSauThanhToan : null;
  // TT-05 (02/12/2026): không bao giờ tô xanh số dư KHÔNG ĐỦ; từ 17/12/2026 màu đỏ chuyển sang dòng "Còn thiếu" (số của máy chủ), số dư để màu chữ thường. Đã thanh toán thì luôn đủ
  const shortfall = paid === null ? preview.soTienThieu : null;
  return (
    <div className="rounded-[15px] border border-gray-200 bg-white p-[22.5px]">
      <p className="text-[13px] leading-[19.5px] text-gray-600">
        {DEPOSIT_TEXT.amountLabel}
      </p>
      <p className="pt-[3.75px] text-[33.75px] leading-[37.5px] font-bold text-gray-900">
        {formatVnd(preview.soTienCan)}
      </p>
      <dl className="mt-[15px] border-t border-gray-100 pt-[11.25px]">
        <MoneyRow
          label={DEPOSIT_TEXT.currentBalance}
          value={formatVnd(balance)}
          valueClass={shortfall === null ? 'text-success' : 'text-gray-900'}
        />
        {shortfall !== null && (
          <MoneyRow
            label={DEPOSIT_TEXT.shortfallLabel}
            value={formatVnd(shortfall)}
            valueClass="text-danger"
          />
        )}
        {after !== null && (
          <MoneyRow
            label={DEPOSIT_TEXT.balanceAfter}
            value={formatVnd(after)}
            valueClass="text-gray-900"
          />
        )}
      </dl>
    </div>
  );
}

export function DepositPaymentPanel({
  maLichHen,
  onPaid,
}: DepositPaymentPanelProps) {
  const { state, retry } = useRemote(
    (signal) => getDepositPreview(maLichHen, signal),
    [maLichHen],
  );
  const [sending, setSending] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  // Khoá đồng bộ: hai lần bấm trong cùng một lượt render vẫn chỉ gửi một lần (state chưa kịp cập nhật)
  const inFlight = useRef(false);

  if (state.status === 'loading')
    return <LoadingState message={DEPOSIT_TEXT.loading} />;
  if (state.status === 'error') {
    // Lỗi nghiệp vụ (hết giờ giữ chỗ, sai trạng thái, không cần cọc, không tìm thấy): thử lại cũng vậy nên không có nút "Thử lại"
    const message = knownMessage(state.error);
    if (message !== null) return <Notice tone="danger">{message}</Notice>;
    return <ErrorState error={state.error} onRetry={retry} />;
  }

  const preview = state.data;
  const paid = outcome?.kind === 'paid' ? outcome.result : null;
  const shortfall = paid === null ? preview.soTienThieu : null;
  // Máy chủ báo thiếu tiền lúc bấm trả (số dư đổi sau khi xem trước): không còn gì để bấm thanh toán, chỉ còn nạp ví
  const shortAtPay = outcome?.kind === 'blocked' && outcome.topup;
  const canPay =
    preview.duSoDu &&
    !sending &&
    (outcome === null || outcome.kind === 'retry');

  const pay = async () => {
    if (inFlight.current || !canPay) return;
    inFlight.current = true;
    setSending(true);
    setOutcome(null);
    try {
      const result = await payDeposit(maLichHen);
      setOutcome({ kind: 'paid', result });
      setSending(false);
      // Giữ khoá: lịch đã xác nhận, không còn gì để gửi
      onPaid(result);
      return;
    } catch (caught) {
      const next = outcomeFromPayError(caught);
      setOutcome(next);
      // Máy chủ báo thiếu tiền: số dư trên thẻ đã cũ. Đọc lại để thẻ nêu số dư và số còn thiếu mới, không để số cũ nằm cạnh câu "không đủ"
      if (next.kind === 'blocked' && next.topup) retry();
    }
    inFlight.current = false;
    setSending(false);
  };

  return (
    <div>
      <AmountCard preview={preview} paid={paid} />

      {/* Người nhìn thấy số thiếu ở thẻ; trình đọc màn hình được báo ngay bằng câu này */}
      {shortfall !== null && !shortAtPay && (
        <p role="alert" className="sr-only">
          {DEPOSIT_TEXT.insufficientTitle(formatVnd(shortfall))}
        </p>
      )}
      {outcome?.kind === 'blocked' &&
        (outcome.topup ? (
          <div
            role="alert"
            className="mt-[18.75px] rounded-[14px] border border-gray-200 bg-white p-3.5"
          >
            <WarningCallout>
              <p>{outcome.message}</p>
            </WarningCallout>
          </div>
        ) : (
          <Notice tone="danger">{outcome.message}</Notice>
        ))}
      {outcome?.kind === 'retry' && (
        <Notice tone={outcome.tone}>{outcome.message}</Notice>
      )}

      {paid !== null ? (
        <Notice tone="success">
          {paid.daXuLyTruocDo ? DEPOSIT_TEXT.paidBefore : DEPOSIT_TEXT.paid}
        </Notice>
      ) : shortfall !== null || shortAtPay ? (
        <>
          {/* Vì sao phải nạp ví (18/12/2026): chữ xám nhỏ, một dòng ngay trên nút; chỉ khi thiếu tiền */}
          <p className="mt-3 text-[13px] leading-5 text-gray-600">
            {DEPOSIT_TEXT.walletReason}
          </p>
          {/* `state` mang số còn thiếu của máy chủ để trang ví điền sẵn ô "Số tiền nạp"; số sai dạng hay vắng thì không đính state */}
          <Link
            to={PATIENT_WALLET_PATH}
            state={topupPrefillState(preview.soTienThieu)}
            className={`mt-3 ${PRIMARY_BASE_CLASS}`}
          >
            {DEPOSIT_TEXT.topupLink}
          </Link>
        </>
      ) : (
        <button
          type="button"
          disabled={!canPay}
          onClick={() => void pay()}
          className={`${PRIMARY_CLASS} disabled:opacity-60`}
        >
          {sending
            ? DEPOSIT_TEXT.submitting
            : DEPOSIT_TEXT.submit(formatVnd(preview.soTienCan))}
        </button>
      )}
    </div>
  );
}

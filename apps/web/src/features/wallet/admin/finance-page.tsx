import { Wallet } from 'lucide-react';
import { useId, type ReactNode } from 'react';
import { useSearchParams } from 'react-router';
import {
  ADMIN_FINANCE_TAB_PARAM,
  ADMIN_SPECIAL_REFUND_TAB,
  ADMIN_UNPOSTED_TOPUP_TAB,
} from '../../../shared/routes/wallet-paths';
import { FINANCE_TEXT } from './finance-text';
import { SpecialRefundTab } from './special-refund-tab';
import { UnpostedTopupTab } from './unposted-topup-tab';
import { WithdrawalTab } from './withdrawal-tab';

// Màn "Quản lý tài chính ví" của Quản trị viên toàn hệ thống (payment F7; Figma `549:2`). Ba tab: "Yêu cầu rút tiền" (F7), "Hoàn tiền đặc biệt" (F8),
// "Nạp ví chưa cộng" (F9). Tab đang chọn đọc từ URL (`?tab=`) để liên kết từ thông báo mở đúng tab; không có hay giá trị lạ là tab đầu. Cổng `ToanHeThong` ở route (`finance-routes.tsx`, Q10).
type TabKey = 'withdrawals' | 'specialRefunds' | 'unpostedTopups';

// `param`: giá trị `?tab=`; `null` là tab mặc định (không ghi vào URL)
const TABS: { key: TabKey; label: string; param: string | null }[] = [
  { key: 'withdrawals', label: FINANCE_TEXT.tabWithdrawals, param: null },
  {
    key: 'specialRefunds',
    label: FINANCE_TEXT.tabSpecialRefunds,
    param: ADMIN_SPECIAL_REFUND_TAB,
  },
  {
    key: 'unpostedTopups',
    label: FINANCE_TEXT.tabUnpostedTopups,
    param: ADMIN_UNPOSTED_TOPUP_TAB,
  },
];

export function FinancePage() {
  const [params, setParams] = useSearchParams();
  const requested = params.get(ADMIN_FINANCE_TAB_PARAM);
  const active =
    TABS.find((tab) => tab.param === requested)?.key ?? 'withdrawals';
  const baseId = useId();
  const content: Record<TabKey, ReactNode> = {
    withdrawals: <WithdrawalTab />,
    specialRefunds: <SpecialRefundTab />,
    unpostedTopups: <UnpostedTopupTab />,
  };

  return (
    <section className="flex flex-col gap-[20px]">
      <div className="flex items-center gap-[12px]">
        <span className="flex size-[36px] items-center justify-center rounded-[10px] bg-cyan-50">
          <Wallet aria-hidden="true" className="size-[18px] text-[#0e8fb9]" />
        </span>
        <div>
          <h1 className="text-[20px] leading-[28px] font-bold text-gray-900">
            {FINANCE_TEXT.title}
          </h1>
          <p className="text-[13px] text-gray-500">{FINANCE_TEXT.subtitle}</p>
        </div>
      </div>

      <div>
        <div
          role="tablist"
          aria-label={FINANCE_TEXT.title}
          className="flex gap-[4px] border-b border-gray-200"
        >
          {TABS.map(({ key, label, param }) => {
            const selected = key === active;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                id={`${baseId}-tab-${key}`}
                aria-selected={selected}
                aria-controls={`${baseId}-panel-${key}`}
                onClick={() =>
                  setParams(
                    param === null ? {} : { [ADMIN_FINANCE_TAB_PARAM]: param },
                    { replace: true },
                  )
                }
                className={`-mb-px border-b-2 px-[14px] py-[10px] text-[14px] ${
                  selected
                    ? 'border-[#0e8fb9] font-semibold text-[#0e8fb9]'
                    : 'border-transparent text-gray-600'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
        {TABS.map(({ key }) => (
          <div
            key={key}
            role="tabpanel"
            id={`${baseId}-panel-${key}`}
            aria-labelledby={`${baseId}-tab-${key}`}
            hidden={key !== active}
            className="pt-[16px]"
          >
            {/* Chỉ dựng tab đang mở: tab rút tiền không gọi API khi đang xem tab khác */}
            {key === active && content[key]}
          </div>
        ))}
      </div>
    </section>
  );
}

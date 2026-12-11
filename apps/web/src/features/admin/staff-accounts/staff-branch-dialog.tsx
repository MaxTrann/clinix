import { useState } from 'react';
import { useRemote } from '../../../shared/hooks/use-remote';
import { listBranchOptions } from '../account-common/account-service';
import { AdminConfirmationDialog } from '../components/admin-confirmation-dialog';
import { formatRole } from './staff-rules';
import type { StaffAccount } from './staff-types';

// Hộp "Đổi chi nhánh" của Lễ tân và Quản trị viên Chi nhánh (UC 2.4.38). Chỉ mở với người đang có chi nhánh; nút xác nhận tắt
// tới khi chọn chi nhánh mới. Chữ là `[đề xuất]`.

interface StaffBranchDialogProps {
  account: StaffAccount;
  pending: boolean;
  onConfirm: (branchId: string) => void;
  onCancel: () => void;
}

export function StaffBranchDialog({
  account,
  pending,
  onConfirm,
  onCancel,
}: StaffBranchDialogProps) {
  const [branchId, setBranchId] = useState('');
  const { state } = useRemote((signal) => listBranchOptions(signal), []);
  const options =
    state.status === 'ready'
      ? state.data.filter((b) => b.chiNhanhId !== account.chiNhanh?.chiNhanhId)
      : [];

  return (
    <AdminConfirmationDialog
      open
      title="Đổi chi nhánh?"
      message={
        <>
          {formatRole(account.loaiTaiKhoan)} <strong>{account.hoTen}</strong>{' '}
          đang thuộc {account.chiNhanh?.ten}.
          <label className="mt-3 flex flex-col gap-1">
            <span>Chi nhánh mới</span>
            <select
              className="h-[35px] w-full rounded-[9.375px] border border-gray-200 bg-white px-3 text-[13px] text-slate-900"
              value={branchId}
              onChange={(event) => setBranchId(event.currentTarget.value)}
            >
              <option value="">Chọn chi nhánh</option>
              {options.map((branch) => (
                <option key={branch.chiNhanhId} value={branch.chiNhanhId}>
                  {branch.ten}
                </option>
              ))}
            </select>
          </label>
          {state.status === 'error' && (
            <span role="status">Không tải được danh sách chi nhánh.</span>
          )}
        </>
      }
      note="Có hiệu lực ngay: người này chỉ còn thấy dữ liệu của chi nhánh mới."
      confirmLabel="Đổi chi nhánh"
      cancelLabel="Huỷ"
      tone="warning"
      pending={pending}
      confirmDisabled={branchId === ''}
      onConfirm={() => onConfirm(branchId)}
      onCancel={onCancel}
    />
  );
}

import { Check, Circle, X, type LucideIcon } from 'lucide-react';
import {
  evaluatePasswordChecklist,
  PASSWORD_CHECKLIST_ITEMS,
  type ChecklistStatus,
} from './password-checklist-rules';

// Danh sách bốn điều kiện mật khẩu dưới ô "Mật khẩu" của trang đăng ký (góp ý khảo sát 18/12/2026, G4; hình `G4_dang_ky_mat_khau.png`). CHỈ trang đăng ký dùng; ba form khác (đổi mật khẩu, quên mật khẩu,
// kích hoạt nhân sự) còn câu gợi ý một dòng, có thể chuyển sang danh sách này sau.
//  - Trạng thái tính NGAY từ giá trị đang gõ (`evaluatePasswordChecklist`). Chưa đạt: vòng tròn và chữ xám; đạt: dấu tích xanh (`text-success`); vi phạm (chỉ dòng ký tự): dấu ✗ và chữ đỏ (`text-danger-strong`).
//  - `flagUnmet` bật sau khi bấm "Tạo tài khoản" mà mật khẩu sai luật: dòng nào chưa đạt chuyển ĐỎ (vòng tròn giữ nguyên), trừ dòng ký tự khi ô trống (không có gì vi phạm). Form tắt cờ ngay khi người dùng sửa bất kỳ ô nào.
//  - Truy cập: màu không phải dấu hiệu duy nhất, mỗi dòng có chữ ẩn thị giác "đạt" hay "chưa đạt"; biểu tượng `aria-hidden`. KHÔNG `aria-live`: báo từng ký tự gõ sẽ rất ồn. Ô mật khẩu trỏ tới danh sách
//  bằng `aria-describedby` (xem `register-field.tsx`), nên trình đọc màn hình đọc cả danh sách khi vào ô.

const ICONS: Record<ChecklistStatus, LucideIcon> = {
  pending: Circle,
  met: Check,
  violated: X,
};

export function PasswordChecklist({
  id,
  value,
  flagUnmet,
}: {
  /** Gắn vào `aria-describedby` của ô mật khẩu */
  id: string;
  value: string;
  /** Đã bấm gửi mà mật khẩu sai luật: dòng chưa đạt hiện đỏ */
  flagUnmet: boolean;
}) {
  const result = evaluatePasswordChecklist(value);
  return (
    <ul id={id} className="mt-1.5 space-y-1">
      {PASSWORD_CHECKLIST_ITEMS.map(({ key, text }) => {
        const status = result[key];
        const red =
          status === 'violated' ||
          (status === 'pending' && flagUnmet && key !== 'charset');
        const Icon = ICONS[status];
        const tone = red
          ? 'text-danger-strong'
          : status === 'met'
            ? 'text-success'
            : 'text-gray-500';
        return (
          <li key={key} className={`flex items-start gap-1.5 text-xs ${tone}`}>
            <Icon aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
            <span>
              {text}
              <span className="sr-only">
                {status === 'met' ? ': đạt' : ': chưa đạt'}
              </span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

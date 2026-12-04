import {
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import { createLeaveRequest, type LeaveKind } from '../api/leave-api';
import {
  SHIFT_LABELS,
  SHIFT_ORDER,
} from '../../../shared/schedule/shift-labels';
import { DateField } from '../../../shared/masked-input/date-field';
import { todayVn } from '../../../shared/schedule/week';
import { ModalFrame } from '../components/modal-frame';
import { LeaveCalendar } from '../schedule/leave-calendar';
import { describeLeaveSubmitError } from './leave-errors';
import {
  EMPTY_LEAVE_FORM,
  pickLeaveRange,
  toCreateInput,
  validateLeaveForm,
  type LeaveField,
  type LeaveFieldErrors,
  type LeaveFormValues,
} from './leave-form';

export interface LeaveRequestDialogProps {
  // Nút "Yêu cầu nghỉ" đã mở hộp thoại: nhận lại focus khi đóng
  returnFocusRef: RefObject<HTMLElement | null>;
  onClose: () => void;
  // POST trả 201: nơi gọi đóng hộp thoại, báo thành công và làm mới lịch + lịch sử
  onCreated: () => void;
  // Giá trị điền sẵn khi mở từ "Xin nghỉ ca này" trong Chi tiết ca (UX10): Theo ca, đúng ngày và ca đó
  initial?: Partial<LeaveFormValues>;
}

const INPUT =
  'min-h-11 w-full rounded-lg border bg-white px-3 text-sm text-gray-900 aria-[invalid=true]:border-danger';
const NORMAL_BORDER = 'border-gray-300';
const BUTTON =
  'min-h-11 rounded-lg px-4 text-sm font-semibold transition-colors disabled:opacity-60';

// Hộp "Yêu cầu nghỉ lịch làm việc" (Figma `468:2`; WN-01…WN-06, WN-10). Hai loại, cùng có Từ ngày và Đến ngày: "Cả ngày (có thể nhiều ngày)" và "Theo ca (một hoặc nhiều ngày)"
// (khoảng ngày + MỘT ca ở hàng riêng bên dưới; doctor UX7; Figma chưa có frame "Theo ca", Q37 [đề xuất]). Lỗi 400 `loi[]` hiện dưới đúng ô; lỗi nghiệp vụ 409 và lỗi mạng hiện ở dải cảnh báo
// trên hàng nút, DỮ LIỆU ĐÃ NHẬP ĐƯỢC GIỮ (WN-10). Chống bấm đúp bằng ref (state chưa kịp render giữa hai lần bấm, WN-05).
// UX10 [đề xuất]: thêm lịch tháng bên trái (`LeaveCalendar`) để chọn khoảng ngày bằng cách bấm; lịch và hai ô ngày cùng đọc, cùng ghi `tuNgay`, `denNgay` của form.
// Màn hẹp thì lịch nằm trên, form nằm dưới.
export function LeaveRequestDialog({
  returnFocusRef,
  onClose,
  onCreated,
  initial,
}: LeaveRequestDialogProps) {
  const [values, setValues] = useState<LeaveFormValues>(() => ({
    ...EMPTY_LEAVE_FORM,
    ...initial,
  }));
  const [fieldErrors, setFieldErrors] = useState<LeaveFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const submitting = useRef(false);
  const kindRef = useRef<HTMLSelectElement>(null);
  const today = todayVn();
  const byShift = values.hinhThuc === 'TheoCa';

  function change<K extends keyof LeaveFormValues>(
    key: K,
    value: LeaveFormValues[K],
  ) {
    setValues((current) => ({ ...current, [key]: value }));
    // Sửa ô nào thì bỏ lỗi của ô đó (và dải lỗi chung đã cũ)
    setFieldErrors((current) => ({ ...current, [key]: undefined }));
    setFormError(null);
  }

  // Bấm một ngày trên lịch: đổi khoảng ngày, bỏ lỗi cũ của hai ô ngày
  function pickDay(day: string) {
    setValues((current) => ({
      ...current,
      ...pickLeaveRange(current.tuNgay, current.denNgay, day),
    }));
    setFieldErrors((current) => ({
      ...current,
      tuNgay: undefined,
      denNgay: undefined,
    }));
    setFormError(null);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (submitting.current) return;
    const errors = validateLeaveForm(values, today);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setFormError(null);
      return;
    }
    submitting.current = true;
    setPending(true);
    setFormError(null);
    try {
      await createLeaveRequest(toCreateInput(values));
      onCreated();
    } catch (error) {
      const failure = describeLeaveSubmitError(error);
      setFieldErrors(failure.fields);
      setFormError(failure.message);
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  const border = (field: LeaveField) =>
    fieldErrors[field] ? '' : NORMAL_BORDER;
  // Ô lỗi báo cho trình đọc màn hình: aria-invalid + liên kết tới câu lỗi dưới ô
  const invalid = (field: LeaveField, id: string) => ({
    'aria-invalid': fieldErrors[field] ? true : undefined,
    'aria-describedby': fieldErrors[field] ? `${id}-error` : undefined,
  });

  return (
    <ModalFrame
      title="Yêu cầu nghỉ lịch làm việc"
      initialFocusRef={kindRef}
      returnFocusRef={returnFocusRef}
      onClose={onClose}
      busy={pending}
      showCloseIcon
      widthClass="max-w-3xl"
    >
      <form
        noValidate
        onSubmit={(event) => void handleSubmit(event)}
        className="flex min-h-0 flex-col"
      >
        <div className="grid min-h-0 gap-5 overflow-y-auto px-6 py-5 md:grid-cols-[minmax(0,1fr)_18rem]">
          <section aria-label="Chọn ngày nghỉ trên lịch">
            <LeaveCalendar
              today={today}
              tuNgay={values.tuNgay}
              denNgay={values.denNgay}
              disabled={pending}
              onPickDay={pickDay}
            />
          </section>
          <div className="flex flex-col gap-4">
            <Field
              label="Loại nghỉ"
              error={fieldErrors.hinhThuc}
              id="leave-kind"
            >
              <select
                id="leave-kind"
                ref={kindRef}
                {...invalid('hinhThuc', 'leave-kind')}
                className={`${INPUT} ${border('hinhThuc')}`}
                value={values.hinhThuc}
                disabled={pending}
                onChange={(event) => {
                  const kind = event.target.value as LeaveKind;
                  setValues((current) => ({
                    ...current,
                    hinhThuc: kind,
                    // Đổi loại thì ô ca không còn dùng được xoá đi để không gửi nhầm (CA_KHONG_DUOC_CHON); hai ô ngày dùng chung nên giữ nguyên
                    ca: kind === 'TheoCa' ? current.ca : '',
                  }));
                  setFieldErrors({});
                  setFormError(null);
                }}
              >
                <option value="CaNgay">Cả ngày (có thể nhiều ngày)</option>
                <option value="TheoCa">Theo ca (một hoặc nhiều ngày)</option>
              </select>
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Từ ngày" error={fieldErrors.tuNgay} id="leave-from">
                <DateField
                  id="leave-from"
                  min={today}
                  {...invalid('tuNgay', 'leave-from')}
                  className={`${INPUT} ${border('tuNgay')}`}
                  value={values.tuNgay}
                  disabled={pending}
                  onChange={(iso) => change('tuNgay', iso)}
                />
              </Field>
              <Field label="Đến ngày" error={fieldErrors.denNgay} id="leave-to">
                <DateField
                  id="leave-to"
                  min={values.tuNgay || today}
                  {...invalid('denNgay', 'leave-to')}
                  className={`${INPUT} ${border('denNgay')}`}
                  value={values.denNgay}
                  disabled={pending}
                  onChange={(iso) => change('denNgay', iso)}
                />
              </Field>
            </div>

            {byShift && (
              <Field label="Ca" error={fieldErrors.ca} id="leave-shift">
                <select
                  id="leave-shift"
                  {...invalid('ca', 'leave-shift')}
                  className={`${INPUT} ${border('ca')}`}
                  value={values.ca}
                  disabled={pending}
                  onChange={(event) =>
                    change('ca', event.target.value as LeaveFormValues['ca'])
                  }
                >
                  <option value="">Chọn ca</option>
                  {SHIFT_ORDER.map((ca) => (
                    <option key={ca} value={ca}>
                      {SHIFT_LABELS[ca]}
                    </option>
                  ))}
                </select>
              </Field>
            )}

            <Field label="Lý do" error={fieldErrors.lyDo} id="leave-reason">
              <textarea
                id="leave-reason"
                rows={3}
                {...invalid('lyDo', 'leave-reason')}
                className={`${INPUT} ${border('lyDo')} py-2`}
                placeholder="Vui lòng nhập lý do nghỉ..."
                value={values.lyDo}
                disabled={pending}
                onChange={(event) => change('lyDo', event.target.value)}
              />
            </Field>

            {formError !== null && (
              <p
                role="alert"
                className="rounded-lg border border-danger-line bg-danger-soft px-3 py-2 text-sm text-danger-strong"
              >
                {formError}
              </p>
            )}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 border-t border-gray-100 px-6 py-4">
          <button
            type="button"
            disabled={pending}
            onClick={onClose}
            className={`${BUTTON} border border-gray-200 bg-white text-gray-900 hover:bg-gray-50`}
          >
            Hủy
          </button>
          <button
            type="submit"
            disabled={pending}
            className={`${BUTTON} bg-brand-strong text-white hover:bg-cyan-800`}
          >
            {pending ? 'Đang gửi…' : 'Gửi yêu cầu'}
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}

// Nhãn + ô + lỗi dưới ô; dấu * đỏ ở nhãn như Figma (ô nào cũng bắt buộc)
function Field({
  label,
  error,
  id,
  children,
}: {
  label: string;
  error?: string;
  id: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-xs font-medium text-gray-700">
        {label} <span className="text-danger">*</span>
      </label>
      {children}
      {error && (
        <p
          id={`${id}-error`}
          role="alert"
          className="text-xs text-danger-strong"
        >
          {error}
        </p>
      )}
    </div>
  );
}

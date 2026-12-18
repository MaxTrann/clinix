import { Send } from 'lucide-react';
import { useId, type KeyboardEvent, type RefObject } from 'react';
import { MAX_QUESTION_LENGTH } from '../api/chatbot-types';
import { countCodePoints, questionProblem } from '../state/question';
import { CHATBOT_TEXT, counterText } from './chatbot-text';

// Số đếm ký tự chỉ hiện khi sắp chạm trần 500, ngày thường không chiếm chỗ `[đề xuất]`
const COUNTER_FROM = 400;

export function Composer({
  draft,
  busy,
  focusRef,
  onDraftChange,
  onSend,
}: {
  draft: string;
  busy: boolean;
  // Phần tử nhận tiêu điểm đầu khi mở khung: ô nhập
  focusRef: RefObject<HTMLElement | null>;
  onDraftChange: (value: string) => void;
  onSend: () => void;
}) {
  const errorId = useId();
  const problem = questionProblem(draft);
  const tooLong = problem === 'tooLong';
  const sendDisabled = busy || problem !== null;
  const length = countCodePoints(draft.trim());

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== 'Enter' || event.shiftKey) return;
    // Đang gõ dấu tiếng Việt (IME, Telex trên điện thoại): Enter chốt chữ, không phải gửi
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    event.preventDefault();
    if (!sendDisabled) onSend();
  }

  return (
    <div className="shrink-0 border-t border-gray-200 bg-white px-3 py-3">
      <div className="flex items-end gap-2">
        <textarea
          ref={(node) => {
            focusRef.current = node;
          }}
          aria-label={CHATBOT_TEXT.inputLabel}
          placeholder={CHATBOT_TEXT.inputPlaceholder}
          rows={2}
          value={draft}
          aria-invalid={tooLong}
          aria-describedby={tooLong ? errorId : undefined}
          onChange={(event) => onDraftChange(event.target.value)}
          onKeyDown={handleKeyDown}
          className="max-h-32 min-h-11 min-w-0 flex-1 resize-none px-3 py-2 text-sm"
        />
        <button
          type="button"
          aria-label={CHATBOT_TEXT.send}
          disabled={sendDisabled}
          // Giữ tiêu điểm ở ô nhập khi bấm chuột để gõ tiếp ngay
          onMouseDown={(event) => event.preventDefault()}
          onClick={onSend}
          className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-strong text-white hover:bg-cyan-800 disabled:opacity-50"
        >
          <Send aria-hidden="true" className="size-5" />
        </button>
      </div>
      {tooLong && (
        <p id={errorId} className="mt-1 text-xs text-danger-strong">
          {CHATBOT_TEXT.errorInvalid}
        </p>
      )}
      {length >= COUNTER_FROM && (
        <p
          className={`mt-1 text-right text-xs ${tooLong ? 'font-medium text-danger' : 'text-gray-600'}`}
        >
          {counterText(length, MAX_QUESTION_LENGTH)}
        </p>
      )}
    </div>
  );
}

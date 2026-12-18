import { CHATBOT_TEXT } from './chatbot-text';

// b1 của 2.4.7 và số cấp cứu LUÔN ghim ở đầu khung, không chỉ lần đầu (PLAN 5.8, 5.14). Một đoạn liền: một dòng ở khung 520 px,
// được xuống hai dòng ở 375 px; cụm "Cấp cứu: 115." không bị tách.
// `tracking-tight`: với phông Inter ở cỡ `text-xs` câu này dài hơn chỗ trống của khung 520 px khoảng 11 px (đo trên Chromium); siết chữ để vừa một dòng.
export function Banner() {
  return (
    <div className="shrink-0 border-b border-warning-line bg-warning-soft px-3 py-2 text-xs tracking-tight text-warning">
      <p>
        {CHATBOT_TEXT.bannerText}{' '}
        <span className="font-semibold whitespace-nowrap text-danger-strong">
          {CHATBOT_TEXT.bannerEmergency}
        </span>
      </p>
    </div>
  );
}

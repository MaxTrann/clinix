// Khung nội dung của các trang công khai theo Figma (khung 1440 px). Gốc `html` là 15 px nên 1 đơn vị Tailwind = 3,75 px:
// `max-w-320` = 1200 px và `px-8` = 30 px. Viết số đơn vị theo gốc 16 px (300 và 7,5, như thể 1 đơn vị là 4 px) chỉ ra 1125 px và 28,1 px,
// hẹp hơn Figma 6,25% (search F14, UIS-01; ADR 0003 gốc 15 px). `layout.test.ts` cấm các lớp viết sai kiểu đó trong `features/search`.
export const PUBLIC_CONTAINER = 'mx-auto max-w-320 px-8';

// Đặt lịch bước 1–3 (Figma 444:66, 445:66, 446:66): khung 840 px, đệm 15 px (nội dung 810 px), đệm trên 37,5 px;
// cùng khung với wizard bước 4–6 của booking (`max-w-4xl px-4`). Đệm DƯỚI là `pb-16` = 60 px (góp ý của Trung, 18/12/2026: nội dung dính sát chân trang;
// trước đó `py-10` = 37,5 px cả hai phía, Figma không vẽ chân trang nên đệm dưới là chỗ tự chọn). Bước 4–6 của booking giữ khung riêng, chưa đổi.
export const PUBLIC_STEP_CONTAINER = 'mx-auto max-w-4xl px-4 pt-10 pb-16';

// Vùng danh sách của bước 1–3 KHI ĐANG TẢI (góp ý của Trung, 18/12/2026): chỉ có một dòng "Đang tải..." nên chân trang nhảy lên giữa màn hình (cao 424 px ở khung
// 1440 × 800) rồi bay xuống đáy khi dữ liệu về. Giữ vùng cao tối thiểu 70% chiều cao màn hình (`svh`: không giật theo thanh địa chỉ của điện thoại) để chân trang
// nằm dưới mép màn hình lúc tải. Chỉ áp lúc tải: có dữ liệu hay lỗi thì vùng co về đúng cỡ nội dung. Số đo trước và sau nằm ở docs/features/search/TRACKING.md.
export const STEP_LOADING_MIN_HEIGHT = 'min-h-[70svh]';

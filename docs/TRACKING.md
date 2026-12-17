# Tracking — Mã nguồn CLINIX

Nhật ký thay đổi **thật** trên repo mã nguồn (`clinix-app` / GitHub `MaxTrann/clinix`).
Khác với `TRACKING.md` ở repo tài liệu `TLCN_CLINIX` (ghi báo cáo, biên bản họp, quyết định
học thuật) — file này chỉ ghi code, hạ tầng, CI/CD, quy ước dev. Việc đang làm dở / sắp làm
thì xem [`PLAN.md`](PLAN.md), không ghi ở đây.

**Quy ước:** mỗi PR merge vào `main` nên có đúng 1 mục. Ngày lấy theo ngày merge trên GitHub.
Chỉ ghi khi đã **merge vào main** — việc còn nằm trong nhánh hoặc chưa commit không ghi ở đây.

## 09/10/2026

- **Khởi tạo khung repo** (`abbfc58`, push thẳng `main` — lần duy nhất, trước khi ruleset bật). 28 file: Docker, `docker-compose`, CI/CD (GitHub Actions), husky/commitlint, gitleaks, template PR/issue, `docs/`, README, CONTRIBUTING. Stack theo SOW (ReactJS, NestJS + TypeScript, MySQL, Docker).
- **PR #6 — sửa AI-BUG-001, AI-BUG-002** (`03fe832`). Workflow CI/CD bị GitHub từ chối (`hashFiles()` dùng sai ở điều kiện cấp job); job `security` đỏ do version `trivy-action` không tồn tại.
- **PR #5 → #1 — Dependabot nâng version 5 GitHub Action** (`28fc235` → `2c041b6`): `action-semantic-pull-request`, `docker/login-action`, `docker/setup-buildx-action`, `actions/checkout`, `actions/upload-artifact`.
- Bật ruleset `protect-main` (bắt buộc PR + ≥ 1 approve), mời Vũ Quốc Trung làm Collaborator.

## 09–12/10/2026

- **Đợt làm lại toàn bộ repo bằng tay** ở repo phụ `clinix-git-practice` (không merge vào repo chính thức) — nhóm tự gõ từng dòng để hiểu quy trình Git, được 3 PR, sau đó quyết định quay lại dùng bản AI dựng sẵn làm chính thức vì tốc độ. Trong lúc làm tay, tự phát hiện AI-BUG-003.
- **Đổi tên 2 repo GitHub** để tránh nhầm lẫn lâu dài: bản AI dựng → `clinix` (chính thức, dùng từ đây); bản làm tay → `clinix-git-practice` (giữ làm minh chứng, không phải bản nộp).

## 12/10/2026

- **PR #7 — sửa AI-BUG-003** (`0097907`). Hook `.husky/commit-msg` dùng `npx --no -- commitlint --edit "$1"` lỗi trên Windows (máy dùng nvm4w), chặn cả commit đúng chuẩn; sửa thành gọi thẳng `commitlint --edit "$1"`.

## 13/10/2026

- **PR #8 — thêm `docs/DEV_SETUP.md`** (`d0f0bef`). Hướng dẫn clone và chạy repo cho thành viên mới (dành cho Trung, khác với `docs/REPO_SETUP.md` dành cho người tạo repo lần đầu).
- Cài gitleaks cục bộ trên máy Trần Lê Quốc Đại (`winget install --id Gitleaks.Gitleaks`, bản 8.30.1) — thêm lớp quét secret ở máy, ngoài lớp quét ở CI.
- Tạo `docs/PLAN.md` và file này — tách kế hoạch/nhật ký riêng cho mã nguồn khỏi `TRACKING.md` chung của repo tài liệu.

## 04/11/2026

- **Module `auth` hoàn tất** (PR 181, task X1 và X2; issue 11 là Epic): đăng ký và xác minh OTP qua email, đăng nhập (khoá tạm sau 5 lần sai), làm mới phiên có xoay refresh token, đăng xuất, quên mật khẩu, đổi mật khẩu; backend A1–A15, frontend F1–F5, tiền đề P0–P7. Kiểm tay với Gmail SMTP thật, độ phủ test và danh sách việc còn lại (X3 giới hạn request theo IP, checklist staging HTTPS) ở [`features/auth/TRACKING.md`](features/auth/TRACKING.md) mục 6; giải thích luồng cho vấn đáp ở [`features/auth/GIAI_THICH_LUONG.md`](features/auth/GIAI_THICH_LUONG.md).

## 09/11/2026

- **Module `patient` hoàn tất trừ F9 (QR CCCD, hoãn theo quyết định 09/11) và X3 (chờ `booking`)** (PR 318, task X1 và X2 = issue 152 và 153; issue 132 là Epic): hồ sơ cá nhân cho bốn vai trò, hồ sơ người thân (thêm, sửa, ngừng sử dụng), tra cứu bệnh nhân cho Lễ tân, khung Bệnh nhân và Lễ tân, trang Thông tin cá nhân của Lễ tân và Quản trị viên; backend B1–B7, frontend F1–F8 và F11, tiền đề P1–P2. Chạy tay X1 trên `docker compose`: 127/127 ca API và luồng giao diện thật đạt; độ phủ gộp API `patient` 100% câu, web `features/patient` 99,52% câu; việc còn lại và số liệu ở [`features/patient/TRACKING.md`](features/patient/TRACKING.md); giải thích luồng cho vấn đáp ở [`features/patient/GIAI_THICH_LUONG.md`](features/patient/GIAI_THICH_LUONG.md).

## 15/11/2026

- **Module `booking` lõi xong, ba việc chờ module khác** (PR 422, task X2 và X4 = issue 263 và 265; issue 225 là Epic, giữ mở): đặt lịch cọc 0đ sáu bước, huỷ lịch hẹn (Bệnh nhân, Lễ tân, Quản trị viên), tra cứu danh sách và chi tiết cho bốn vai trò, Lễ tân tiếp đón và Vắng mặt, Quản trị viên override có nhật ký, hai job nền (hết hạn giữ chỗ, tự Vắng mặt), thông báo và thư tối thiểu; backend tiền đề P1–P7 và P9, B1–B15, B16a, B18, frontend F1–F5 và F7–F11. Kiểm tay X2 (Đại, 14/11/2026, Chrome và `docker compose`): 9 mục Đạt, 1 Đạt một phần, 13 nhận xét giao diện giao task web F12. Bộ kiểm X4 trên `origin/main` `10d2446` (14 đến 15/11/2026): đơn vị api 4.961 ca, tích hợp 1.861 ca (ba file cố định DB do CI chạy), e2e 1.037/1.038 ca (một ca đỏ đã biết do cấu hình DB riêng), web 3.285 ca, jscpd 1,80% dòng; mục 2 của TRACKING module: 897/918 mã Pass, 0 Fail, 21 chưa chạy. Hoãn theo quyết định 14/11/2026: B16b (chờ `admin` B10), B17 (chờ `payment`, `wallet`, `waitlist`), F6 (chờ `payment`), cùng K1, K2 của `search`; điều kiện bắt đầu lại ở TECH_DEBT dòng 147 và 148; chi tiết ở [`features/booking/TRACKING.md`](features/booking/TRACKING.md) mục 2, 3.43, 5 và 7.

## 18/11/2026

- **Module `doctor` phần khám bệnh (doctor-exam) xong ở mã và kiểm; 2.4 đã sửa, Figma không làm (Đại quyết 18/11/2026)** (PR 553, squash `3582d68`, task X2 và X3 = issue 395 và 396; issue 390 là Epic, Đại đóng sau issue 416): ghi và sửa hồ sơ khám, hoàn thành ca khám, xem hồ sơ khám, đánh giá bác sĩ, kiểm duyệt đánh giá, điểm đánh giá thật ở danh sách công khai và seed `exam-demo`; backend P1 đến P3 và B1 đến B10, frontend F1 đến F8, tài liệu D1 và D2, đo X1. Kiểm tay X2 (Đại và phiên kiểm, 18/11/2026, Chrome và `docker compose` riêng): 13 kịch bản Đạt, 0 Không đạt. Bộ kiểm X3 đọc từ CI trên `main` `89df87a` (run 44230376153, xanh; `3f7df40` cũng xanh, run 44246135059): đơn vị api 5.884 ca, tích hợp 2.367 ca, e2e 1.260 ca, web 5.328 ca, jscpd 1,93% dòng; mục 2 của TRACKING module: 197/199 mã Pass, 2 Một phần (HDK-11, HDK-12), 0 Fail. Issue 416: phần 2.4 đã sửa xong (18/11/2026), phần Figma không làm vì Figma chỉ là bản phác thảo (Đại đóng sau PR này); issue 550 xong ở PR 552 (`3f7df40`). Việc còn lại: issue 551 (booking B19, phát sinh từ X2), `notification` (nhắc đánh giá, thư, chuông) và tab "Đánh giá" công khai của `search`; chi tiết ở [`features/doctor-exam/TRACKING.md`](features/doctor-exam/TRACKING.md) mục 2, 5 và 32.

## 26/11/2026

- **Scope đổi lịch hẹn (#9, module `booking`): mã, đo, kiểm tay và đột biến lô xong; còn sửa 2.4 (D2)** (19 PR từ #671 đến #703, D1 #726, sửa lỗi #742 và PR tổng kết X3; Epic #633 giữ mở): Bệnh nhân tự đổi lịch và gửi yêu cầu ngoài chính sách, Lễ tân đổi hộ, Lễ tân và Quản trị viên duyệt hay từ chối; backend P1, P2, B1 đến B9, web F1 đến F5 (kể cả F4b), đo X1, đồng thời X2 (38 ca, 1.900 vòng đua, 503 = 0). CI `main` `08965d2` (run 45748827955) xanh: đơn vị api 8.565 ca, tích hợp 3.590 ca, e2e 1.620 ca, web 8.760 ca, jscpd 2,55% dòng. X3 (26/11/2026): kiểm tay KTD 12/12 Đạt, 18/18 đột biến bị bắt; CI `main` `1cc0099` (run 45792648615) xanh: đơn vị api 8.574 ca, tích hợp 3.608 ca, e2e 1.620 ca, web 8.761 ca, jscpd 2,57% dòng. Chi tiết ở [`features/reschedule/TRACKING.md`](features/reschedule/TRACKING.md).

## 28/11/2026

- **Scope Nhắn tin (#11, module `chat`): mã xong ở cả API và web; còn đo M8 đến M10 (X1), đồng thời (X2), kiểm tay và tổng kết (X3)** (18 PR từ #704 đến #781 và PR tài liệu chat D1 (issue #723); Epic #705 giữ mở): Bệnh nhân nhắn bác sĩ (2.4.20) và lễ tân chi nhánh (2.4.21), Bác sĩ và Lễ tân trả lời trong hộp thư (2.4.29); gửi chống trùng bằng mã gửi, số chưa đọc, tìm kiếm, ảnh và PDF trên volume riêng (ADR 0005), tin tức thời qua WebSocket kèm thăm dò dự phòng (ADR 0006), thông báo `TinNhanMoi` chỉ trong ứng dụng. Backend P1 đến P4 (P2 chỉ phần (b)), B1 đến B6; web F1 đến F6; đo X1 phần 1 (M1 đến M7). 149/172 mã test case Pass; 30/30 đột biến bị bắt ở task của chúng; CI `main` `76e7fe8` (run 46023562653) xanh. **Ghi chú số scope:** lộ trình chốt chat là scope #11 (Q19 của chat); PLAN đổi lịch và thông báo còn ghi danh sách chờ là #11, nay danh sách chờ lùi sau chat (không sửa PLAN hai module đó). Chi tiết ở [`features/chat/TRACKING.md`](features/chat/TRACKING.md).
- **Scope Trợ lý AI (#12, module `chatbot`): mã, đo thật nhà cung cấp, kiểm tay giao diện và đột biến lô xong; còn bộ 30 câu với nhà cung cấp thật (Đại chạy), KTL-01 và KTL-04 (cần AI thật), KTL cần máy chủ và DB, và sửa 2.4 (Đại)** (PR 763, 764, 766, 768, 770, 771, 773, 782, 783, 784 và PR chatbot X2 `[cần điền số PR]`; issue 732 đến 740; Epic 731 giữ mở): hỏi đáp an toàn và gợi ý đặt lịch bằng chuỗi `Groq` (`openai/gpt-oss-20b`), `Gemini` (`gemini-3.5-flash-lite`), rồi câu dựng sẵn; luật khẩn cấp, ngoài phạm vi, tài khoản và che định danh tất định chạy trước AI; đối chiếu đầu ra V1 đến V9 với dữ liệu thật; `POST /chatbot/messages`, `GET /chatbot/suggestions`; khung chat ở trang công khai và cổng Bệnh nhân; backend P1, B1 đến B4, frontend F1, F2, đo X1, bộ chuẩn và script `npm run chatbot:eval` X2. Đo X1 (27/11/2026): M1 đến M4, M6 đạt cả hai lớp, M5 Groq KHÔNG ĐẠT (0, 13, 15 trên 20; không dấu 0/5, 1/5), Gemini 20/20, M7 chờ console. X2 (28/11/2026): `vitest src/chatbot` 56 file 1.473 ca xanh; 16 trên 16 đột biến (12 API, 4 web) bị bắt khi chạy lại trên `main` `4a22a49`; kiểm tay giao diện với API giả, không DB (KTL-02, 03, 06, 07, 08). N6, CB1 đến CB6 với nhà cung cấp thật: `[chưa đo]`. Chi tiết ở [`features/chatbot/TRACKING.md`](features/chatbot/TRACKING.md) mục 2, 3.11, 6 và 7.

## 29/11/2026

- **Scope Bài viết và cẩm nang sức khỏe (F-6, module `article`): mã, đo thật, đột biến lô và kiểm tay xong; còn sửa Word 2.4 (Đại), quyết các phát hiện của kiểm tay và đóng Epic #794** (PR #793, #806, #808, #809, #811, #813, #814, #815, #816, #818 và PR article X1 `[cần điền số PR]`; issue #795 đến #803; Epic #794 giữ mở): Quản trị viên Toàn hệ thống tạo, sửa, xuất bản, ẩn bài (hộp xác nhận) và gắn thẻ có gợi ý, chuẩn hoá; công khai `/cam-nang` (mới nhất trước, tìm tiêu đề, lọc một thẻ, chi tiết `id-slug`, khối trang chủ); Bệnh nhân Thích hay Không thích (thu hồi được); ảnh đại diện qua Cloudinary; nội dung là chữ thuần dựng bằng phần tử React (không HTML thô). Backend B1 đến B4, web F1 đến F4. X1 (29/11/2026): đo thật M1 đến M7 trên 6.500 bài, 19.500 dòng nối và 20.000 phiếu bằng MySQL 8.4 qua HTTP trong tiến trình: cả bảy đạt (p95 từ 9,5 đến 57,9 ms, ngưỡng gấp 3,4 đến 17,3 lần), không cần chỉ mục; đột biến lô (Đợt chuẩn, 23 lần): 22/23 bị bắt, SỐNG (4a: đột biến tương đương do định nghĩa thiếu, thay bằng 4a2 đã bị bắt); kiểm tay trình duyệt ABK-01 đến ABK-08 (phiên kiểm, Chrome 158, kể cả ảnh thật qua Cloudinary): 5 ĐẠT, 3 ĐẠT MỘT PHẦN, 12 phát hiện cho Đại quyết (a11y, offline, vùng bấm); việc Word và nháp nợ, AI-BUG gom gửi Đại. Chi tiết: `docs/features/article/TRACKING.md` mục 3.12, kịch bản kiểm tay `docs/features/article/KIEM_TAY.md`.

## 14/12/2026

- **Scope Thông báo (#10, module `notification`): xong mã, đo, đồng thời, đột biến lô và kiểm tay** (issue #656 đến #670; Epic #655): Trung tâm thông báo cho bốn vai trò (danh sách, chi tiết, đánh dấu đã đọc, số chưa đọc, thăm dò mỗi 30 giây), danh mục mã sự kiện, job nhắc lịch hẹn theo mốc cấu hình, thư hoàn thành lịch khám và thư nghỉ phép, thông báo tiếp đón cho Bác sĩ. 131/131 mã test case Pass (kiểm tay KTB 12/12, 14/12/2026), 24/24 đột biến bị bắt; CI `main` `b089ddf` (run 49246456577) xanh: đơn vị api 10.765 ca, tích hợp 4.000 ca, e2e 1.887 ca, web 11.281 ca, jscpd 2,28% dòng. Chi tiết ở [`features/notification/TRACKING.md`](features/notification/TRACKING.md).
- **Scope Thanh toán và ví (#7, module `payment` và `wallet`): xong với VNPAY sandbox; MoMo hoãn** (issue #441 đến #479; Epic #440): cấu hình cọc và hoàn tiền, nạp ví, thanh toán cọc, thu tiền mặt tại quầy, hoàn cọc khi huỷ, rút tiền, hoàn đặc biệt, đối soát và xử lý nạp ví chưa cộng. 291/300 mã test case Pass, 2 hoãn (MoMo, TECH_DEBT 445), 7 chưa có ca mang mã riêng (TECH_DEBT 446); kiểm tay X4 Đạt (14/12/2026); CI `main` `b089ddf` (run 49246456577) xanh: đơn vị api 10.765 ca, tích hợp 4.000 ca, e2e 1.887 ca, web 11.281 ca, jscpd 2,28% dòng. Chi tiết ở [`features/payment/TRACKING.md`](features/payment/TRACKING.md).
- **Scope Dashboard và báo cáo vận hành (F-5, module `dashboard`): xong mã, đo thật, đột biến và kiểm tay** (issue #747 đến #754, #790 đến #792; Epic #746): trang Tổng quan chỉ đọc cho Quản trị viên (bộ lọc, thẻ số, xu hướng, việc chờ duyệt), Lễ tân, Bác sĩ và Bệnh nhân. 101/101 mã test case Pass (kiểm tay DKT 10/10, 14/12/2026); M1 đến M5 Đạt ở 100.000 lịch; CI `main` `b089ddf` (run 49246456577) xanh: đơn vị api 10.765 ca, tích hợp 4.000 ca, e2e 1.887 ca, web 11.281 ca, jscpd 2,28% dòng. Chi tiết ở [`features/dashboard/TRACKING.md`](features/dashboard/TRACKING.md).


- 16/12/2026: Sửa local luồng WALLET_002 quay lại đúng trang Ví sau đăng nhập; 22 ca kiểm chuyển hướng/router, ESLint và build web đạt. Chi tiết và mã [đề xuất] WVI-R01/R02 ở docs/features/payment/PLAN.md và TRACKING.md. Chưa commit/push hoặc triển khai staging.

- 16/12/2026: Đại yêu cầu đồng bộ điều hướng nhân sự: logo và màn lỗi 403/404/500 về Tổng quan theo role; URL `/` chuyển nhân sự về portal sau khi khôi phục phiên; Bệnh nhân/khách giữ Trang chủ, các trang công khai khác vẫn xem được. Sửa local `roles`, `HomeLink`, `PublicHomeEntry`, router, RoleShell/layout và logo Admin; thêm RHN-01…06 [đề xuất]. Đồng bộ PLAN/TRACKING auth và search. Đang kiểm tra hồi quy; chỉ mở PR sau khi Đại tự test local xác nhận.

- 16/12/2026 (kết quả đồng bộ điều hướng): kiểm full 664 file (11.445 phép kiểm), đồng bộ các kỳ vọng Trang chủ cũ và fixture phiên, bổ sung nguồn API vào container test; lượt xác nhận cuối dùng nạp sẵn module lazy tạm: 17 file/331 ca đạt, bao gồm mọi file từng lỗi, role/error navigation và wallet return. TypeScript, ESLint, build đạt. Không đổi config test sản phẩm; đã gỡ setup tạm. Chờ Đại tự test local trước PR.

- 16/12/2026 (bàn giao local): lượt chốt ESLint + TypeScript đạt; đã restart riêng clinixpayment20261216-web-1. GET /api/health 200 và các module routes/PublicHomeEntry/HomeLink/error-page-card/role-shell-sidebar được Vite phục vụ đúng bản sửa (200). Không reset dữ liệu Payment. Chưa tạo branch/commit/push/PR; chờ Đại test local xác nhận.

## 16/12/2026

- **Đóng scope `chat`, `chatbot`, `reschedule` (Epic #705, #731, #633)** (Trung nhận phần của Đại): PLAN mục 10 của ba module đã tick theo xác nhận của Trung 16/12/2026 (kiểm tay chat KCH-01…KCH-12 Đạt; chatbot kiểm trên staging với nhà cung cấp thật Đạt, số đo chi tiết `[cần điền]`; Word 2.4 sửa phần lớn). Ngoại lệ còn lại: nợ 323 (b) (sao lưu volume tệp chat), M5 của Groq không đạt. `booking` (Epic #225) thêm test DT-12, DT-14, BB-01…BB-05, ma trận quyền QB cho 27 route (đều Pass, booking TRACKING mục 15); Epic giữ mở tới khi chạy lại e2e `booking-*` và kiểm tay WZ-08…WZ-14, LHL-22. Throttling theo IP (#42, #528) hoãn, `docs/TECH_DEBT.md` dòng 447.
- **Module `admin` hoàn tất trừ X3** (task X1 và X2 = issue #526 và #527; Epic #497 đến #501; danh mục ở Epic #44): quản lý chuyên khoa, dịch vụ khám, thông tin phòng khám, chi nhánh và yêu cầu thay đổi chi nhánh (duyệt, từ chối, rút, hủy, dời hiệu lực, áp dụng tự động), hồ sơ bác sĩ (chặn đổi chi nhánh khi còn lịch hẹn hay ca), tạo nhân sự và kích hoạt qua email, quản lý tài khoản, cấu hình hệ thống và lịch sử, phạm vi Quản trị viên Toàn hệ thống và Chi nhánh. Kiểm tay X1 (Trung và Đại, Gmail SMTP thật trên `docker compose`): tất cả đạt. Độ phủ gộp API `src/admin` 93,79% dòng (đơn vị và tích hợp), web `features/admin` 95,44% dòng. X3 (giới hạn request theo IP, #528) hoãn, ngoài phạm vi TLCN (`TECH_DEBT` dòng 447). Chi tiết ở [`features/admin/TRACKING.md`](features/admin/TRACKING.md) mục 17; giải thích luồng ở [`features/admin/GIAI_THICH_LUONG.md`](features/admin/GIAI_THICH_LUONG.md).

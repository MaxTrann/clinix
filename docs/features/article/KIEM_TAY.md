# Kiểm tay trình duyệt scope `article` (article X1: ABK-01 đến ABK-08)

Kịch bản TỪNG BƯỚC để **phiên kiểm** chạy bằng Playwright MCP (người viết kịch bản không mở trình duyệt). Nguồn: `PLAN.md` mục 7.12 và 5.11 đến 5.14; chữ giao diện lấy từ mã ở `origin/main` `3ca7e07` (`admin/article-text.ts`, `public/article-public-text.ts`, `rating/rating-text.ts`). Kết quả ghi vào [`TRACKING.md`](TRACKING.md) mục 3.12.

| Mã | Việc | Cần | Tài khoản | Trạng thái |
|---|---|---|---|---|
| ABK-01 | quản trị đầu cuối ở 125 phần trăm | môi trường riêng | `admin.system`, `admin.branch` | **ĐẠT 17/17** (29/11/2026) |
| ABK-02 | công khai và "bài vừa ẩn biến mất ngay" | môi trường riêng | khách, `admin.system` | **ĐẠT 12/12** (29/11/2026) |
| ABK-03 | bốn trang ở 375 px | môi trường riêng | khách, `admin.system` | **ĐẠT MỘT PHẦN** (29/11/2026): không tràn ngang; vùng bấm < 44 px có ngoại lệ |
| ABK-04 | bàn phím và tiêu điểm (cộng việc F2, F4 để lại) | môi trường riêng | khách, `admin.system` | **ĐẠT MỘT PHẦN** (29/11/2026): bước 5 và 7 ra phát hiện |
| ABK-05 | nội dung độc hại | môi trường riêng | khách, `admin.system` | **ĐẠT 6/6** (29/11/2026), 0 hộp thoại |
| ABK-06 | đánh giá Thích và Không thích | môi trường riêng | khách, `patient`, `doctor` | **ĐẠT** (29/11/2026) |
| ABK-07 | ảnh thật lên Cloudinary `[CHỜ Đại]` | khoá Cloudinary dev trong `.env` riêng | `admin.system` | **ĐẠT 8/8** (29/11/2026, khoá Cloudinary dev thật) |
| ABK-08 | offline thật | môi trường riêng | khách | **ĐẠT MỘT PHẦN** (29/11/2026): bước 3 lệch (F-08a) |

## 0. Quy tắc an toàn (cứng, đọc trước)

1. **Chỉ chạy trên môi trường riêng** (mục 2), DB trắng. **Không** mở `clinix`, `clinix_test`, không seed lên DB dùng chung.
2. **Nút ghi chỉ được bấm đúng nơi kịch bản ghi "GHI"**, và chỉ trên bài có chữ **"(được phép ghi)"** trong tiêu đề. Mọi bài mẫu khác (24 bài thường, bài dài, bài độc hại có sẵn, nháp, lưu trữ) chỉ XEM.
3. **Nút ghi** (đọc `onClick` ở mã thật, `apps/web/src/features/article/`):

   | Nơi | Nút (tên truy cập) | Gọi API |
   |---|---|---|
   | Danh sách quản trị | `Xuất bản bài viết <tiêu đề>`, `Khôi phục về Bản nháp bài viết <tiêu đề>` | `PATCH /admin/articles/:id` ngay |
   | Danh sách quản trị | `Lưu trữ (ẩn bài) bài viết <tiêu đề>` (bài đang đã xuất bản) | chỉ MỞ hộp xác nhận, **không gọi API** (đọc `use-article-status-change.ts`); `PATCH` chỉ khi bấm `Lưu trữ` trong hộp |
   | Hộp "Lưu trữ bài viết?" | `Lưu trữ` (xác nhận) | `PATCH` |
   | Biểu mẫu | `Lưu` | `POST` hay `PATCH` |
   | Ô ảnh | `Chọn ảnh`, `Đổi ảnh` (tải NGAY khi chọn tệp) | `POST /admin/uploads/article-image` (gọi Cloudinary) |
   | Trang chi tiết (Bệnh nhân) | `Thích (n)`, `Không thích (n)` | `PUT` hay `DELETE /patient/articles/:id/rating` |

   **Nút an toàn** (chỉ đổi giao diện hay điều hướng): chip trạng thái và chip thẻ, ô tìm, ô lọc thẻ, `Bỏ lọc thẻ`, `Viết bài mới`, `Sửa bài viết …`, `Xem trước`, `Ẩn xem trước`, `Bỏ thẻ …`, `Gỡ ảnh` (chỉ đổi bản nháp đến khi `Lưu`), `Quay lại danh sách` (có thể bật hộp "Rời khỏi trang?"), `Huỷ`, `Ở lại`, `Rời khỏi trang`, phân trang `Trang trước`/`Trang sau`, `Xoá bộ lọc`, `Xem tất cả`, `Quay lại Cẩm nang`, liên kết `Đăng nhập để đánh giá`.
4. **Chọn phần tử bằng tên truy cập CHÍNH XÁC** (nút từng dòng có `aria-label` là `<hành động> bài viết <tiêu đề>`). Không dùng `.first()`, vị trí, chữ gần đúng hay selector đoán. **Trước mỗi nút ghi**: `browser_snapshot` để đọc tên, rồi mới bấm. Từng có phiên bấm nhầm nút ghi bằng selector đoán.
5. Không dùng `evaluate` hay `fetch` để gọi `POST`/`PUT`/`PATCH`/`DELETE`. Chặn hay giả mạng chỉ bằng `page.route` với **hàm điều kiện hay RegExp theo `pathname`** (không glob `**/api/**`: trúng cả `/src/shared/api/*.ts` của Vite làm trắng trang); sau khi đổi, `page.unrouteAll({ behavior: 'ignoreErrors' })`.
6. Sau mỗi bước GHI, đối chiếu bằng một `GET` công khai hay quản trị (mục 3.1) rồi mới sang bước sau.
7. Playwright headed ép viewport và để lại dải trống: **đóng trình duyệt sau khi đo và báo Đại**. Ảnh chụp lưu `filename: ".playwright-mcp/…"`, chép ra ngoài repo rồi xoá; `rm -rf .playwright-mcp` có thể bị chặn (**không lách**, báo Đại xoá tay).
8. Lỗi trình duyệt "Failed to load resource" cho 400/404 cố ý (bài ẩn, id sai) không tính là lỗi console của mã.

## 1. Tài khoản và bài mẫu

Môi trường riêng có năm tài khoản demo (`seed:dev-accounts`; mật khẩu trong `.qa-credentials.json`, **không dán vào chat hay PR**): `admin.system@example.invalid` (Toàn hệ thống), `admin.branch@example.invalid` (Chi nhánh), `doctor@example.invalid`, `receptionist@example.invalid`, `patient@example.invalid` (tất cả `@example.invalid`). Đăng nhập ở `/dang-nhap` (ô "Email", ô "Mật khẩu", nút "Đăng nhập"; ô điền bằng `browser_fill_form`, mật khẩu đọc từ tệp bằng công cụ đọc, không gõ ra chat). Chỉ **một** Bệnh nhân (đăng ký thêm cần SMTP): số đếm lớn đã chứng minh ở int và đo M4b.

Bộ bài mẫu do `bai-mau/dung-bai-mau.mjs` dựng bằng API (33 bài; mã in ra và lưu ở `bai-mau-ket-qua.json`): 24 bài thường đã xuất bản (có bài tiêu đề chứa "huyết", thẻ "sức-khỏe" ở nhiều bài, thẻ "mắt"), 1 bài rất dài (~19.700 ký tự), 1 bài độc hại (`<script>`, `<img onerror>`, `javascript:`, emoji, chuỗi 300 ký tự không khoảng trắng; **nằm trong 4 bài mới nhất nên hiện ở khối trang chủ**), 2 bài "được phép ghi" (`ABK-06 Bài để đánh giá (được phép ghi)` và `ABK-02 Bài để ẩn thử (được phép ghi)`), 3 bản nháp, 2 bài lưu trữ, 3 phiếu của `patient@`. Tổng 28 bài đã xuất bản ⇒ ở công khai `pageSize` 9 là **4 trang** (9, 9, 9, 1). Giờ xuất bản do máy chủ đặt nên mọi bài cùng ngày (hoà thì mã lớn đứng trước). Tạo thêm bài trong kịch bản (ABK-01, ABK-05, ABK-07) có tiêu đề kết thúc bằng "(được phép ghi)".

## 2. Dựng và dọn môi trường (phiên kiểm làm; cần RAM ≥ 2,8 GB, bật theo bậc)

1. `node docs/features/article/bai-mau/dung-moi-truong.mjs --out <thư mục NGOÀI repo>`: `git archive origin/main` (chỉ đọc), sinh `.env` ngẫu nhiên, `compose.qa.yml` (cổng db 3317, **API 3010**, **web 5183**), `.qa-credentials.json`. Script in danh sách lệnh; chạy tuần tự, chờ từng bậc: `up -d db` (chờ `healthy`) → `up -d api` (build ~1 phút, chờ `http://localhost:3010/health` 200) → `exec api npm run seed:catalog` → `exec api npm run seed:dev-accounts` → `up -d web`.
2. **Địa chỉ API thống nhất:** gọi API **trực tiếp** ở `http://localhost:3010`, đường dẫn **không có `/api`** (`/auth/login`, `/admin/articles`, `/public/articles`…). Qua web ở `http://localhost:5183` thì thêm `/api` (proxy gỡ tiền tố này trước khi tới API). `dung-bai-mau.mjs` mặc định gọi thẳng 3010. Web gọi API qua proxy cùng origin (`VITE_API_URL=/api`); API không bật CORS, nên `compose.qa.yml` chỉ đổi cổng, không đặt địa chỉ tuyệt đối; `.env` đặt `WEB_ORIGIN=http://localhost:5183`.
3. `node docs/features/article/bai-mau/dung-bai-mau.mjs --creds <out>/.qa-credentials.json` (thêm `--voi-anh` chỉ khi đã có khoá Cloudinary dev). Script **từ chối** nếu DB đã có bài viết.
4. Trước khi lái trình duyệt: kiểm cổng 5183 (và `[::1]:5183`) chỉ có web của môi trường này; kiểm `GET http://localhost:3010/public/articles?page=1&pageSize=9` trả `total` 28.
5. **Dọn** khi xong: `docker compose -p clinixqa-article -f docker-compose.yml -f compose.qa.yml down -v` (**hỏi Đại trước**, chỉ trên project riêng) rồi xoá thư mục `--out`. Không đụng `clinix-app-db-1`.
6. **ABK-07 (khoá Cloudinary):** Đại tự điền ba dòng `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` vào `<out>/code/.env` (**không qua chat, không qua người viết kịch bản**), rồi `up -d --force-recreate api`. Thiếu khoá thì mọi nút tải ảnh báo "Tính năng tải ảnh hiện chưa sẵn sàng…" (503): ghi ABK-07 "chưa chạy".

## 3. Công cụ đo dùng chung

Dán mã vào `browser_run_code_unsafe` (không dùng `filename` ở scratchpad: chỉ đọc trong repo hay `.playwright-mcp`; `require` và `import()` động không có). Đối tượng `page` có thể bị làm mới giữa các lần gọi: gắn hàm vào `page.__qa` và kiểm `page.__qa` còn không trước khi dùng.

**3.1 Đối chiếu bằng API (chỉ GET):** mở `http://localhost:3010/public/articles?page=1&pageSize=9` trong tab riêng hay `fetch` bằng `evaluate` (chỉ `GET`, không mang token). Quản trị: đọc từ giao diện (`Tất cả (n)`).

**3.2 125 phần trăm (đo thực tế ở lượt kiểm 29/11/2026: dùng cửa sổ thật có `devicePixelRatio` 1,25 vì `browser_snapshot` và `browser_click` chỉ thấy ngữ cảnh mặc định; sau mỗi `setViewportSize` thì `devicePixelRatio` tụt về 1,0 nên số đo 375 px và bàn phím ở dpr 1,0):** ngữ cảnh mới `page.context().browser().newContext({ viewport: { width: 1536, height: 730 }, deviceScaleFactor: 1.25 })` (≈ màn 1920×1080 ở 125%), mở trang trong ngữ cảnh đó, `ctx.close()` khi xong. Ghi `window.devicePixelRatio` và kích thước thật vào kết quả (có lúc trình duyệt báo 1,0; viền `outline: 2px` đo ra ~1,6 px điểm ảnh ở 125%: đặt tiêu chí theo điểm ảnh thiết bị).

**3.3 375 px:** `page.setViewportSize({ width: 375, height: 812 })` (xong thì trả lại `{ 1280, 800 }`; `viewportSize()` trả null ở cửa sổ thật). Đo tràn ngang: `({ vv: visualViewport.width, sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth })`, tràn khi `sw > cw`. Vùng bấm: duyệt `a[href], button, input:not([type=hidden]), select, textarea, [role=button]` đang hiện, ghi phần tử có `min(rộng, cao) < 44` (tên, kích thước), **tách** liên kết nằm trong đoạn chữ (hay được miễn) khỏi nút và liên kết độc lập. Ở 375 px `[role="dialog"]` đầu tiên có thể là ngăn menu ẩn: lấy phần tử có `getBoundingClientRect().width > 0`, hay `getByRole('dialog')`.

**3.4 Bàn phím:** `browser_press_key Tab`; sau mỗi lần đọc `document.activeElement` (tên truy cập = `aria-label`, hay `innerText`, kèm `role` và thẻ) và ghi thành dãy. Vòng focus: chụp ảnh quanh phần tử có tiêu điểm và đọc `getComputedStyle` (`outline-style`, `outline-width`, `box-shadow`); phải thấy rõ (không phụ thuộc màu nền).

**3.5 Hộp thoại JavaScript:** đầu mỗi lần đo ABK-05, `page.__qa.dialogs = 0; page.on('dialog', async (d) => { page.__qa.dialogs += 1; await d.dismiss(); })`. Tiêu chí: `dialogs === 0`. Khi có `beforeunload` (nháp chưa lưu), `page.goto` treo đến khi `browser_handle_dialog`.

**3.6 Offline:** `await page.context().setOffline(true)` **sau khi trang đã tải** (đã tải trang trong lúc offline thì chính tài liệu không tải được, không đo được gì); bật lại bằng `setOffline(false)`.

**3.7 Tệp cho ô tải:** `browser_file_upload` chỉ đọc tệp trong repo: dùng `apps/web/src/features/payment/topup/assets/momo-logo.png` (ảnh hợp lệ) và `apps/web/src/features/payment/topup/assets/vnpay-logo.png` (ảnh thứ hai để thay); tệp sai loại: `README.md` ở gốc repo (không phải ảnh).

## 4. Kịch bản

Cột **G** = bước GHI (chỉ trên bài "(được phép ghi)"); **A** = an toàn. Mong đợi trong ngoặc là chữ giao diện nguyên văn.

### ABK-01: quản trị đầu cuối, 125 phần trăm (đo ở 3.2)

| # | Thao tác | Mong đợi | |
|---|---|---|---|
| 1 | Mở `http://localhost:5183/dang-nhap`, đăng nhập `admin.system@example.invalid` | chuyển về `/admin`; thanh bên có "Bài viết" | A |
| 2 | Bấm "Bài viết" ⇒ `/admin/bai-viet` | tiêu đề "Bài viết"; chip `Tất cả (33)`, `Bản nháp (3)`, `Đã xuất bản (28)`, `Lưu trữ (2)`; bảng "Danh sách bài viết" 20 dòng; phân trang | A |
| 3 | Bấm chip `Bản nháp (3)` rồi `Tất cả (33)`; gõ "huyết" vào "Tìm theo tiêu đề" (chờ 250 ms); gõ "mắt" + Enter ở "Lọc theo thẻ", rồi `Bỏ lọc thẻ` | URL phản ánh bộ lọc; bảng đổi đúng; không gọi API thừa (xem `browser_network_requests`) | A |
| 4 | Bấm "Viết bài mới" ⇒ `/admin/bai-viet/moi` | tiêu đề "Viết bài mới" | A |
| 5 | Điền "Tiêu đề": `ABK-01 Bài kiểm tay quản trị (được phép ghi)`; "Mô tả ngắn"; "Nội dung" có dòng `## Tiêu đề phụ` và các dòng `- ý một`, `- ý hai` (đếm ký tự `x / 20.000`) | bộ đếm tăng đúng | A |
| 6 | Ô "Thẻ": gõ `kiểm tay` + Enter, `quy trình` + dấu phẩy, gõ `sức` rồi chọn gợi ý (mũi tên xuống + Enter); bấm `Bỏ thẻ quy-trình` | chip thẻ chuẩn hoá chữ thường, khoảng trắng thành `-`; gợi ý từ thẻ đã có; bỏ chip được; tối đa 10 (`n / 10 thẻ`) | A |
| 7 | Bấm "Xem trước" rồi "Ẩn xem trước" | xem trước hiện `h2` và danh sách đúng, cùng bộ dựng với trang công khai | A |
| 8 | (tuỳ chọn, thử 409) thêm thẻ `mặt` (đã có `mắt`) rồi "Lưu" | lỗi dưới ô "Thẻ" (đã có thẻ cùng tên khác dấu, kèm tên "mắt"), **nội dung đã nhập còn nguyên**, tiêu điểm vào ô lỗi; bỏ chip `mặt` | G |
| 9 | "Trạng thái" = "Bản nháp", bấm "Lưu" | thông báo "Đã lưu bài viết." **cạnh nút Lưu** (`role=status`); ghi URL sau khi lưu | G |
| 10 | Mở `/cam-nang` ở tab khách | bài ABK-01 **không** có ở danh sách công khai | A |
| 11 | Quay lại `/admin/bai-viet`, bấm `Xuất bản bài viết ABK-01 Bài kiểm tay quản trị (được phép ghi)` | thông báo "Đã xuất bản bài viết."; chip đổi số (`Đã xuất bản (29)`); công khai thấy bài ở trang 1 | G |
| 12 | `Sửa bài viết ABK-01 …` ⇒ sửa tiêu đề thêm " (đã sửa)" ⇒ "Lưu" | "Đã lưu bài viết."; công khai đổi tiêu đề; URL cũ `id-slug-cũ` chuyển hướng về slug chuẩn | G |
| 13 | Bấm `Lưu trữ (ẩn bài) bài viết ABK-01 …` | hộp "Lưu trữ bài viết?" với chữ "Bài viết sẽ không còn hiển thị công khai, kể cả trong tra cứu. Lượt Thích và Không thích vẫn được giữ.", nút "Huỷ" và "Lưu trữ" | A |
| 14 | Bấm Esc | hộp đóng; tiêu điểm về nút đã bấm (ghi `document.activeElement`); bài chưa đổi | A |
| 15 | Mở lại hộp, bấm "Lưu trữ" | "Đã lưu trữ bài viết."; công khai: bài biến mất; mở URL chi tiết cũ ⇒ "Bài viết không còn tồn tại hoặc đã được gỡ." | G |
| 16 | Bấm `Khôi phục về Bản nháp bài viết ABK-01 …` | "Đã khôi phục bài viết về Bản nháp."; công khai vẫn không thấy | G |
| 17 | Đăng xuất; đăng nhập `admin.branch@example.invalid`; mở `/admin/bai-viet` bằng tay | thanh bên **không** có "Bài viết"; trang "Bạn không có quyền truy cập trang này." | A |

### ABK-02: công khai (125 phần trăm) và "bài vừa ẩn biến mất ngay"

| # | Thao tác | Mong đợi | |
|---|---|---|---|
| 1 | Khách mở `http://localhost:5183/` | khối "Cẩm nang sức khỏe" với đúng 4 bài mới nhất (có bài độc hại hiện **thành chữ**), liên kết "Xem tất cả" (trang chủ có 4 liên kết cùng tên truy cập: `/dat-lich`, `/chuyen-khoa`, `/bac-si`, `/cam-nang`; **chọn theo `href="/cam-nang"`**) | A |
| 2 | Bấm "Xem tất cả" có `href="/cam-nang"` ⇒ `/cam-nang` | `h1` "Cẩm nang sức khỏe", đường dẫn "Trang chủ", ô "Tìm theo tiêu đề", nhóm chip "Lọc theo thẻ", lưới thẻ bài, "Trang 1/4" | A |
| 3 | Bấm "Trang sau" ba lần rồi "Trang trước" | "Trang 4/4" chỉ 1 bài; URL `?trang=`; ghi tiêu điểm sau khi đổi trang (nối ABK-04) | A |
| 4 | Bấm chip `#sức-khỏe`; bấm lần nữa | URL `?the=sức-khỏe`, về trang 1; bấm lại thì bỏ lọc | A |
| 5 | Gõ "huyết" vào ô tìm; rồi gõ `zzzkhongco` | URL `?q=`; có kết quả (khớp không phân biệt dấu thanh, mũ, móc; `đ` khác `d`); rỗng ⇒ "Không tìm thấy bài viết phù hợp." + nút "Xoá bộ lọc" | A |
| 6 | Bấm một thẻ bài | `/cam-nang/<id>-<slug>`: một `h1`, "Đăng ngày dd/MM/yyyy", nhóm "Thẻ bài viết"; bấm thẻ ⇒ `/cam-nang?the=…` | A |
| 7 | Sửa slug trên URL (giữ id) | chuyển hướng về `id-slug` chuẩn | A |
| 8 | Mở `/cam-nang/abc` | "Không tìm thấy trang"; **không có lời gọi API** (`browser_network_requests`) | A |
| 9 | Mở chi tiết bài **lưu trữ** và bài **nháp** (mã từ `bai-mau-ket-qua.json`) | cùng một câu "Bài viết không còn tồn tại hoặc đã được gỡ." + liên kết "Quay lại Cẩm nang" | A |
| 10 | Admin (tab khác): `Lưu trữ (ẩn bài) bài viết ABK-02 Bài để ẩn thử (được phép ghi)` ⇒ xác nhận | "Đã lưu trữ bài viết." | G |
| 11 | Khách: tải lại `/cam-nang` và URL chi tiết của ABK-02 (không dùng bộ nhớ đệm) | bài **biến mất ngay**; chi tiết ra câu không còn tồn tại; `Cache-Control: no-cache` ở phản hồi | A |
| 12 | Admin: `Khôi phục về Bản nháp …` rồi `Xuất bản bài viết ABK-02 …` | bài xuất hiện lại, thời điểm xuất bản **giữ nguyên** (không đặt lại) | G |

### ABK-03: bốn trang ở 375 px (đo ở 3.3)

Bốn trang: `/cam-nang`, chi tiết một bài (làm với **bài dài** và **bài độc hại**), `/admin/bai-viet`, `/admin/bai-viet/moi` (đăng nhập `admin.system`). Không bước GHI.

| # | Thao tác | Mong đợi |
|---|---|---|
| 1 | Đặt 375×812; mở từng trang; đo tràn ngang và vùng bấm | `sw ≤ cw` ở cả bốn trang (kể cả chuỗi 300 ký tự không khoảng trắng của bài độc hại); lưới một cột; chip thẻ xuống dòng |
| 2 | Bảng quản trị | không tràn trang (cuộn trong khung hay xếp dòng) |
| 3 | Vùng bấm | mọi nút và liên kết độc lập ≥ 44 px; liệt kê ngoại lệ |

### ABK-04: bàn phím và tiêu điểm (đo ở 3.4)

| # | Thao tác | Mong đợi | |
|---|---|---|---|
| 1 | Biểu mẫu `/admin/bai-viet/moi`: Tab từ đầu trang đến "Lưu" | thứ tự THẬT đã đo (khớp thứ tự nhìn thấy): 19 điểm dừng của vỏ quản trị trước (16 liên kết thanh bên, `Đăng xuất`, header `Thông báo`, `Đăng xuất`; không có liên kết "bỏ qua tới nội dung"), rồi "Quay lại danh sách" → "Tiêu đề" → "Mô tả ngắn" → "Chọn ảnh" → "Nội dung" → "Thẻ" → "Trạng thái" → "Xem trước" → "Lưu"; vòng focus thấy được ở từng điểm (`outline` solid 1,6 px) | A |
| 2 | Ô thẻ: gõ `a`, mũi tên xuống, Enter; Tab đến chip, Enter/Space ở `Bỏ thẻ …` | gợi ý chọn được bằng phím; chip bỏ được bằng phím | A |
| 3 | Gõ chữ vào "Tiêu đề" rồi bấm `Quay lại danh sách` | hộp "Rời khỏi trang?" ("Các thay đổi chưa lưu sẽ bị mất."); Esc và "Ở lại" giữ trang; tiêu điểm trả về đúng nút | A |
| 4 | Danh sách quản trị: Tab (sau 19 điểm của vỏ) qua "Viết bài mới" (đứng ĐẦU, trước chip), chip, ô tìm, ô lọc thẻ, dòng (`Sửa …` rồi nút trạng thái); mở rồi Esc hộp "Lưu trữ bài viết?" (không xác nhận) | thứ tự hợp lý; vòng focus thấy được; Esc đóng hộp, tiêu điểm về nút | A |
| 5 | Công khai `/cam-nang`: Tab qua ô tìm, chip, thẻ bài, phân trang; bấm "Trang sau" bằng Enter, ghi `document.activeElement` ngay sau đó | **ghi nhận chỗ rơi tiêu điểm khi đổi trang** (F2 chuyển cho X1: nếu về `body` thì ghi là phát hiện, không sửa mã ở X1) | A |
| 6 | Nút đánh giá (khách, thẻ `Đăng nhập để đánh giá`) bằng Tab và Enter | Tab tới được; Enter đi tới `/dang-nhap` | A |
| 7 | **Việc F4 để lại, lỗi lưu `ANH_TAI_LEN_KHONG_HOP_LE` (không gọi Cloudinary, không ghi DB):** ở `/admin/bai-viet/moi` đăng ký `page.route` theo `pathname`: `POST /admin/uploads/article-image` ⇒ 201 `{ "uploadId": "11111111-1111-4111-8111-111111111111", "url": "https://example.invalid/anh.webp" }`; `POST /admin/articles` ⇒ 400 `{ "maLoi": "ANH_TAI_LEN_KHONG_HOP_LE", "thongBao": "x" }`. Điền "Tiêu đề" và "Nội dung", chọn `apps/web/src/features/payment/topup/assets/momo-logo.png` ở ô ảnh, bấm "Lưu" (**yêu cầu bị chặn nên không tới máy chủ**) | chữ lỗi của mã dưới ô ảnh (đo thực tế: `<p>` gắn bằng `aria-describedby`, **KHÔNG có `role=alert`**, khác lỗi tại chỗ ở bước 8 có `role=alert`: ghi nhận F-04b); tiêu điểm vào nút "Đổi ảnh"; nút có `aria-invalid="true"`; nội dung đã nhập còn nguyên. Ghi `document.activeElement` và thuộc tính. (ARIA 1.2 không liệt kê `aria-invalid` cho vai `button`: ghi nhận, không kết luận lỗi) | G (giả) |
| 8 | Tệp sai loại: chọn `README.md` ở ô ảnh | "Chỉ nhận ảnh JPG, PNG hoặc WebP." ngay, **không có lời gọi API** | A |

### ABK-05: nội dung độc hại (đo ở 3.5)

| # | Thao tác | Mong đợi | |
|---|---|---|---|
| 1 | Đặt bộ đếm hộp thoại (3.5); admin mở "Viết bài mới"; "Tiêu đề": `ABK-05 <script>alert("a")</script> kiểm tra (được phép ghi)`; "Nội dung" gồm các dòng: `<img src=x onerror=alert("b")>`, `javascript:alert("c")`, `[x](javascript:alert("d"))`, `<iframe src="https://example.invalid"></iframe>`, emoji 😀, `&amp; < > " '`, và 300 chữ `x` liền nhau | chưa lưu | A |
| 2 | "Xem trước" | thẻ hiện thành **chữ**; trong vùng xem trước 0 phần tử `script`, `img`, `iframe`, `a[href^="javascript:"]` | A |
| 3 | "Lưu" bản nháp, rồi "Xuất bản" từ danh sách | "Đã lưu bài viết."; "Đã xuất bản bài viết." | G |
| 4 | Khách mở chi tiết bài vừa tạo **và** bài độc hại mẫu (khối trang chủ) | `innerText` chứa nguyên `<script>alert` và `<img src=x onerror`; 0 `script`, `img[onerror]`, `iframe`, `a[href^="javascript:"]` trong `main`; **`dialogs === 0`**; tiêu đề tab hiện chữ (không thực thi); chuỗi 300 ký tự không làm tràn (kết hợp ABK-03) | A |
| 5 | Hiển thị ở danh sách và khối trang chủ | tiêu đề và mô tả của thẻ bài hiện thành chữ | A |
| 6 | Dọn: `Lưu trữ (ẩn bài) bài viết ABK-05 …` ⇒ xác nhận | "Đã lưu trữ bài viết." | G |

### ABK-06: đánh giá (nếu chưa cắt: **chưa cắt**)

Chỉ trên `ABK-06 Bài để đánh giá (được phép ghi)`. Mở chi tiết, tìm nhóm "Bài viết có ích không?".

| # | Thao tác | Mong đợi | |
|---|---|---|---|
| 1 | Khách: mở chi tiết; bấm "Thích" | hiện lời nhắc "Đăng nhập để đánh giá" (liên kết `/dang-nhap`); **không có `PUT`** trong `browser_network_requests`; số đếm không đổi | A |
| 2 | Đăng nhập `patient@`; quay lại bài (qua `returnTo` hay mở lại) | hai nút `Thích (0)` và `Không thích (0)`, `aria-pressed="false"` | A |
| 3 | Bấm `Thích (0)` | `Thích (1)`, `aria-pressed="true"`; số đếm **do máy chủ trả về** | G |
| 4 | Bấm `Không thích (0)` | chuyển loại: `Thích (0)`, `Không thích (1)` | G |
| 5 | Bấm lại nút đang chọn | thu hồi: cả hai về 0, `aria-pressed="false"` | G |
| 6 | Bấm `Thích` rồi tải lại trang; đăng xuất, mở bằng khách | trạng thái giữ sau tải lại; khách thấy số `1 lượt Thích` trong chế độ chỉ xem hay nút + lời nhắc đăng nhập | G |
| 7 | Bàn phím: Tab đến nút, Space và Enter; bấm hai lần nhanh | tiêu điểm **giữ ở nút** khi bị khoá (`aria-disabled`); bấm đúp chỉ một lời gọi | G |
| 8 | Đăng nhập `doctor@` mở cùng bài | chỉ thấy số đếm ("n lượt Thích", "n lượt Không thích"), **không bấm được** | A |
| 9 | Dọn: `patient@` bấm lại để thu hồi phiếu của mình | số đếm về 0 | G |
| 10 | Ở 125 phần trăm và 375 px chụp nhóm đánh giá | không tràn; vùng bấm ≥ 44 px | A |

### ABK-07: ảnh thật (`[CHỜ Đại]` khoá Cloudinary dev; đã đặt khoá chưa: ____)

Chỉ khi mục 2.6 đã làm. Dùng bài mới `ABK-07 Bài thử ảnh thật (được phép ghi)` (đã xuất bản). **Kiểm `anh_tai_len` NGAY sau bước thay ảnh**: tác vụ dọn ảnh của API chạy mỗi giờ (phút 0): tránh vắt qua phút 0, và nếu ảnh cũ đã bị dọn thì ghi đúng trạng thái thực tế.

| # | Thao tác | Mong đợi | |
|---|---|---|---|
| 1 | `Sửa bài viết ABK-07 …` ⇒ ô "Ảnh đại diện" ⇒ "Chọn ảnh" ⇒ `apps/web/src/features/payment/topup/assets/momo-logo.png` | "Đang tải ảnh lên…" rồi xem trước; nút đổi thành "Đổi ảnh", có "Gỡ ảnh" | G (Cloudinary) |
| 2 | "Lưu" | "Đã lưu bài viết."; ảnh hiện ở thẻ danh sách quản trị? (không có cột ảnh ở danh sách quản trị) | G |
| 3 | Khách xem ảnh ở **ba nơi**: khối trang chủ, thẻ ở `/cam-nang`, đầu trang chi tiết | ảnh hiện (`loading="lazy"`, `alt=""`), không méo; ảnh lỗi tải ⇒ khung dự phòng | A |
| 4 | Ghi mã ảnh cũ (SELECT chỉ đọc: `docker compose … exec db mysql … -e "SELECT anh_tai_len_id, trang_thai FROM anh_tai_len"` với mật khẩu do công cụ đọc, không in) | ảnh đang gắn `DaGan` | A |
| 5 | "Đổi ảnh" ⇒ `apps/web/src/features/payment/topup/assets/vnpay-logo.png` ⇒ "Lưu" | ảnh mới hiện ở ba nơi | G (Cloudinary) |
| 6 | **Ngay sau bước 5** kiểm `anh_tai_len` | ảnh cũ `ChoXoa` (hay đã bị dọn nếu đã qua phút 0: ghi thực tế) | A |
| 7 | "Gỡ ảnh" ⇒ "Lưu" | ba nơi về khung biểu tượng; ảnh vừa gỡ `ChoXoa` | G |
| 8 | Chọn tệp quá 10 MB hay GIF | báo lỗi ngay tại chỗ, không gọi API | A |

### ABK-08: offline thật (đo ở 3.6)

| # | Thao tác | Mong đợi | |
|---|---|---|---|
| 1 | Khách mở `/cam-nang` (đã tải xong) ⇒ `setOffline(true)` ⇒ gõ vào ô tìm hay bấm chip thẻ | thanh `OfflineBanner` (`role=alert`) và lỗi mạng "Không có kết nối mạng. Vui lòng kiểm tra và thử lại." kèm "Thử lại"; **không trắng trang**; bộ lọc ở URL giữ | A |
| 2 | `setOffline(false)` ⇒ "Thử lại" | danh sách tải lại đúng | A |
| 3 | Làm HAI cách, ghi riêng: (a) vào chi tiết bằng điều hướng SPA từ `/cam-nang` (mô-đun route danh sách đã nạp) rồi offline ⇒ bấm chip thẻ hay "Quay lại Cẩm nang"; (b) vào chi tiết bằng TẢI TRANG ĐẦY ĐỦ (mô-đun danh sách chưa nạp) rồi offline ⇒ bấm chip thẻ | (a) `OfflineBanner` và lỗi mạng kèm "Thử lại"; (b) không trắng trang; kết quả thật từng là màn lỗi chung "Hệ thống đang gặp sự cố" (lỗi nạp mô-đun lười, không có `OfflineBanner`: F-08a), ghi nhận không kết luận | A |
| 4 | Khối trang chủ khi offline (tải trang chủ lúc online, rồi offline, đổi trang) | khối không vẽ gì (không báo lỗi giữa trang chủ) | A |

## 5. Mẫu ghi kết quả (điền cho từng ABK, dán vào TRACKING mục 3.12)

```
ABK-0x | ngày giờ | trình duyệt và phiên bản | devicePixelRatio thật | viewport | kết quả: ĐẠT / KHÔNG ĐẠT / CHƯA CHẠY (kèm lý do)
Bằng chứng: tên ảnh, đoạn network (đường dẫn, mã), giá trị document.activeElement, số đo (px) …
Phát hiện (nếu có): mô tả, bước, ảnh. KHÔNG sửa mã ở X1: ghi để Đại quyết.
Đã đóng trình duyệt: có / không. Đã dọn .playwright-mcp: có / không (nếu bị chặn: để Đại xoá tay).
```

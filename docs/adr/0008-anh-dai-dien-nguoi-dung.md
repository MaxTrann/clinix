# ADR — Ảnh đại diện người dùng: giao qua API, không trả URL Cloudinary

Status: Accepted  
Date: 2026-12-03  
Scope: ảnh đại diện của cả bốn vai trò; bổ sung ADR 0001; đảo Q4 của `docs/features/patient/PLAN.md` (ảnh đại diện từng hoãn)

## Bối cảnh

ADR 0001 dùng Cloudinary cho ảnh công khai (chuyên khoa) và ghi rõ không dùng cho ảnh bệnh nhân. Ngày 03/12/2026 thành viên phụ trách quyết định làm ảnh đại diện cho Bệnh nhân, Bác sĩ, Lễ tân và Quản trị viên. Ảnh của Bệnh nhân, Lễ tân, Quản trị viên không bao giờ ra API công khai; ảnh Bác sĩ được công khai ở đợt riêng.

## Quyết định

- Dùng lại sổ cái `anh_tai_len` với mục đích `AnhDaiDien` và thư mục riêng `CLOUDINARY_UPLOAD_PREFIX_AVATARS`; `tai_khoan.anh_tai_len_id` nullable, UNIQUE, khóa ngoại RESTRICT.
- Tải lên loại `upload` với `public_id` chứa UUID ngẫu nhiên. **URL không được trả cho client nào.** Chủ tài khoản xem qua `GET /profile/avatar`: API xác thực token, đọc URL từ DB, tải từ `res.cloudinary.com` (chỉ https, không theo chuyển hướng, hạn 10 giây, trần 400 KB) rồi trả byte với `Cache-Control: private, no-store`. Không route nào nhận mã tài khoản hay mã ảnh.
- Đầu vào JPEG/PNG/WebP tĩnh, tối đa 5 MB và 25 megapixel; đầu ra luôn mã hóa lại thành WebP, cạnh dài tối đa 512 px, tối đa 300 KB, bỏ toàn bộ metadata (EXIF, GPS, XMP, ICC).
- Mỗi tài khoản một lượt tải đang chạy và 5 lượt trong 10 phút [đề xuất]; số lượt xử lý ảnh đồng thời của cả ứng dụng vẫn là 2, dùng chung với đường tải của quản trị.
- Đổi hoặc bỏ ảnh: ảnh cũ sang `ChoXoa`, job dọn hiện có xóa trên Cloudinary; dọn ảnh không xóa ảnh còn tài khoản tham chiếu.

## Phương án đã loại

| Phương án | Lý do loại |
|---|---|
| Trả URL công khai cho chủ tài khoản | Ai có link đều xem được tới khi ảnh bị xóa |
| URL ký tĩnh của loại `authenticated` | Chặn đoán URL nhưng link vẫn chia sẻ được, không có hạn |
| Token có thời hạn của Cloudinary | Tính năng trả phí |
| URL tải riêng tư có hạn (`private_download_url`) | Hành vi khi hiện trong trang chưa kiểm được ở test |
| Loại `authenticated` và giao qua API | Thêm lớp bảo vệ khi URL lộ, đổi cả đường tải và xóa; để lại nếu cần siết thêm |

Tài liệu đã đọc: <https://cloudinary.com/documentation/control_access_to_media>, <https://cloudinary.com/documentation/image_upload_api_reference>.

## Đánh đổi

- Máy chủ chuyển byte ảnh; giữ tối đa 50 ảnh trong bộ nhớ theo mã ảnh để không tải lại.
- Nếu URL lộ qua bản sao DB hay trang quản trị Cloudinary thì vẫn mở được.
- Sau khi bỏ ảnh, tệp còn trên Cloudinary tới lượt dọn kế tiếp (job chạy mỗi giờ).
- Giới hạn theo tài khoản và bộ đệm nằm trong bộ nhớ của một tiến trình; khởi động lại thì mất, chạy nhiều tiến trình thì mỗi tiến trình đếm riêng.
- Xem ảnh phụ thuộc Cloudinary lúc xem.

## Tương thích và xác minh

Migration `1794657600000-anh-dai-dien-tai-khoan` (không sửa lịch sử); `down` từ chối khi còn ảnh mục đích `AnhDaiDien`. Cột cũ `tai_khoan.anh_dai_dien` giữ nguyên. Test dùng nhà cung cấp ảnh giả; Cloudinary thật phải thử tay sau khi merge.

## Bổ sung 03/12/2026 (PR3): ảnh Bác sĩ

Câu "URL không được trả cho client nào" ở mục Quyết định từ đợt này chỉ còn áp dụng cho ảnh của Bệnh nhân, Lễ tân và Quản trị viên. Thành viên phụ trách chọn ngày 03/12/2026, riêng cho ảnh Bác sĩ:

- Danh sách và chi tiết Bác sĩ công khai trả khoá `anhDaiDien` là link Cloudinary hoặc `null`; chỉ Bác sĩ đủ điều kiện công khai mới có mặt. Đây là chỗ đảo Q14 của tìm kiếm, chỉ cho ảnh Bác sĩ.
- Hồ sơ Bác sĩ của Admin trả cùng link đó, giữ phạm vi chi nhánh như cũ và gồm cả Bác sĩ không công khai.
- Trình duyệt tải ảnh thẳng từ Cloudinary, không qua API. Ảnh trong cột cũ `tai_khoan.anh_dai_dien` vẫn đọc được khi tài khoản chưa gắn ảnh mới.

Không chọn giao ảnh công khai qua API (một route nhận mã Bác sĩ): máy chủ phải chuyển byte cho mọi khách xem danh sách.

Đánh đổi đã chấp nhận:

- Ai đã lưu link vẫn mở được **không thời hạn**, kể cả khi Bác sĩ ngừng hoạt động hoặc không còn công khai: job dọn chỉ xoá ảnh mà chủ tài khoản đã đổi hoặc bỏ, không xoá ảnh đang gắn.
- Chỉ chủ tài khoản đổi hoặc bỏ được ảnh của mình; chưa có đường để Quản trị viên gỡ. Sau khi đổi hoặc bỏ, link cũ còn mở được tới lượt dọn kế tiếp (lệnh xoá kèm `invalidate` cho bộ đệm CDN).
- Cloudinary nhận địa chỉ IP của khách xem trang.
- Trang danh sách tải bản đã lưu (cạnh dài tối đa 512 px, tối đa 300 KB mỗi ảnh) dù khung hiển thị nhỏ hơn; đợt này chưa dùng biến đổi ảnh của Cloudinary.

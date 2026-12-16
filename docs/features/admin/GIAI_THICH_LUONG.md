# Giải thích luồng module `admin` (chuẩn bị vấn đáp)

Tài liệu ôn tập ngắn cho phần vấn đáp (rubric mục 6), cùng khuôn với [`auth/GIAI_THICH_LUONG.md`](../auth/GIAI_THICH_LUONG.md) và
[`patient/GIAI_THICH_LUONG.md`](../patient/GIAI_THICH_LUONG.md). Bốn luồng X2 yêu cầu: **phạm vi**, **giao dịch duyệt và áp dụng**, **kích hoạt**,
**chặn đổi chi nhánh**. Đường dẫn API tính từ `apps/api/src/`, web tính từ `apps/web/src/`; số dòng là của `main` lúc viết (16/12/2026), mã đổi thì
dòng có thể dịch. Quyết định (Q…, mã test) ở [`TRACKING.md`](TRACKING.md) mục 3 và [`PLAN.md`](PLAN.md) mục 3 đến 5.

**Chưa làm (nói thẳng khi bị hỏi):** giới hạn request theo IP cho `/staff-activation/*` và API admin (X3, hoãn, ngoài phạm vi TLCN, `TECH_DEBT`);
nhật ký khi gửi lại liên kết kích hoạt (`TECH_DEBT` dòng 200); cách ghi "chi nhánh vẫn tiếp nhận theo lịch cũ" cho từng lịch hẹn hay ca bị ảnh hưởng (Q7, `TECH_DEBT`).

## 1. Phạm vi Quản trị viên (Toàn hệ thống và Chi nhánh)

| Bước | File | Ý chính |
| --- | --- | --- |
| Khai báo trên route | `admin/branch-change-requests/branch-change-request.controller.ts:34-35,66,79` | Lớp ghi `@Roles('QuanTriVien')` và `@RequireAdminScope('Any')`; từng hành động chỉ của Toàn hệ thống (duyệt, từ chối, hủy, dời) ghi đè `@RequireAdminScope('ToanHeThong')`. |
| Guard | `rbac/guards/admin-scope.guard.ts:24-43` | Không phải `QuanTriVien` hoặc route không khai yêu cầu ⇒ 403 `KHONG_DU_QUYEN` (đóng mặc định). Route cần `ToanHeThong` mà người gọi là Chi nhánh ⇒ 403. Phạm vi gắn vào `request.adminScope`, chỉ tính **một lần** mỗi request. |
| Lấy phạm vi | `rbac/admin-scope.service.ts:12-24` | Đọc `quan_tri_vien` từ DB **mỗi request**, không lấy từ token hay thân yêu cầu, không cache: đổi phạm vi hay chi nhánh có hiệu lực ngay ở request sau, không phải thu hồi phiên. Dữ liệu lệch (Toàn hệ thống mà có chi nhánh, Chi nhánh mà thiếu chi nhánh) ⇒ 403. |
| Chính sách | `rbac/branch-access.policy.ts:7-41` | Hàm thuần, không đọc DB. `assertCanSee` trả **404** `KHONG_TIM_THAY` khi tài nguyên ở chi nhánh khác (Q40: không lộ là tài nguyên có tồn tại); `assertToanHeThong` trả **403** khi thấy được nhưng không đủ quyền. `branchFilter` ép bộ lọc danh sách về chi nhánh của Admin Chi nhánh, bỏ qua tham số người gửi. |
| Web | `features/admin/admin-scope-guard.tsx:7`, `admin-scope-policy.ts:3-5` | Ẩn trang và nút theo `/admin/me` chỉ để giao diện gọn; **quyền thật luôn kiểm ở backend** (gọi API trực tiếp vẫn bị 403 hay 404). |

**Vì sao chi nhánh của tài nguyên phải đọc từ DB và kiểm sau khi khoá?** (chú thích đầu `branch-access.policy.ts`) Nếu kiểm trước rồi mới khoá, giữa hai lúc đó tài nguyên có thể bị chuyển chi nhánh. Ví dụ ở sửa hồ sơ bác sĩ: khoá dòng bác sĩ rồi mới `canAccessBranch` (`admin/doctors/doctor-update.service.ts:75-78`).

## 2. Yêu cầu thay đổi chi nhánh: giao dịch duyệt và áp dụng

**Duyệt** `POST /admin/branch-change-requests/:id/approve` (`branch-change-request.service.ts:281-364`), **một giao dịch**:
1. `assertToanHeThong` (chỉ Toàn hệ thống duyệt).
2. Khoá dòng yêu cầu `FOR UPDATE`; không còn `ChoDuyet` ⇒ 409. Hai người cùng duyệt hay một người duyệt, một người rút: ai giữ khoá trước thắng, người sau thấy trạng thái đã đổi.
3. Chụp **một lần** `so_ngay_bao_truoc_doi_gio_lam` từ cấu hình và kiểm `hieu_luc_tu` đủ xa (CH-17: đổi cấu hình sau đó không làm sai yêu cầu đã duyệt).
4. Khoá khung giờ của các ngày bị đổi (`:307`) **trước** khi đọc lịch hẹn, để không lịch hẹn nào lọt vào giữa lúc tính ảnh hưởng và lúc ghi.
5. Tính ảnh hưởng, đặt `DaDuyet` (kiểm đúng 1 dòng đổi), lưu bản chụp danh sách lịch hẹn (`:327`), báo bệnh nhân (mỗi bệnh nhân một thông báo và một thư, `:329`), báo người đề xuất, ghi nhật ký `DuyetThayDoiChiNhanh`.
6. Lỗi ở bất kỳ bước nào ⇒ hoàn tác trọn; thư chỉ được ghi vào hàng đợi `email_thong_bao` (`ChoGui`) trong giao dịch, worker gửi thư của booking gửi sau khi commit, nên lỗi SMTP không làm hỏng việc duyệt.

**Duyệt không chặn khi còn lịch hẹn** (Q48 = B): duyệt chỉ đặt *dự kiến* hiệu lực. Việc chặn nằm ở lúc **áp dụng**.

**Áp dụng tự động** (`apply/apply.job.ts:54-91`, cron `30 * * * * *`, mỗi phút): quét theo lô các yêu cầu `DaDuyet` đã đến `hieu_luc_tu`; cờ `running` bỏ qua lượt mới nếu lượt trước chưa xong. Mỗi yêu cầu là **một giao dịch riêng** (`apply/branch-change-apply.service.ts:104-200`):
1. Khoá yêu cầu (`lockForApply`), kiểm lại điều kiện **dưới khoá** (có thể vừa bị hủy hay dời).
2. Khoá dòng chi nhánh, kiểm nội dung còn áp được trên lịch hiện tại (hỏng ⇒ ghi ERROR, lượt sau thử lại tới khi có người dời hay hủy).
3. Khoá khung giờ rồi **tính lại** ảnh hưởng tại `hieu_luc_tu` (Q46: không tin bản chụp lúc duyệt, bắt cả lịch hẹn mới đặt sau khi duyệt, CN-68), cộng bác sĩ còn dùng dịch vụ sắp bỏ (Q8).
4. Còn lịch hẹn, ca hay bác sĩ ⇒ **quá hạn** (`markOverdue`, `:203`): không áp dụng gì (không áp dụng một phần), đặt `qua_han_luc`, cảnh báo Admin Toàn hệ thống và người đề xuất. Lối thoát: dời hiệu lực (B22) hay hủy (B21).
5. Không còn gì ⇒ thay lịch hoạt động từng ngày, đổi danh sách dịch vụ, đặt `ap_dung_luc`. Lỗi bất ngờ ⇒ hoàn tác, job ghi lỗi, lượt sau thử lại (CN-84).

## 3. Kích hoạt tài khoản nhân sự

**Cấp và gửi liên kết** (`admin/staff-activation/activation-link.service.ts`):
1. `issue` (`:165`): khoá `tai_khoan`, kiểm giới hạn gửi lại (khoảng cách tối thiểu và số lần mỗi giờ, lấy từ `STAFF_ACTIVATION_*`), tạo token 32 byte ngẫu nhiên (`activation-link-token.ts:18`), **chỉ lưu băm SHA-256** (`:27`). URL chứa `id` và token; token gốc không bao giờ vào DB hay log.
2. `deliver` (`:250`): gửi thư **ngoài giao dịch** (không giữ khoá khi chờ SMTP). Gửi được ⇒ thu hồi các liên kết cũ chưa dùng. Gửi lỗi (`MailSendError`, kể cả hết giờ chờ) ⇒ chỉ thu hồi **chính liên kết mới**, giữ liên kết cũ còn hạn, trả `GUI_MAIL_LOI` (không ném 500).

**Kích hoạt** công khai `POST /staff-activation/validate` và `/complete` (`staff-activation.controller.ts:15-30`, `@Public()`), dịch vụ `staff-activation.service.ts:79-149`:
1. Kiểm sơ bộ **không khoá** (`inspect`, `:97`): đọc liên kết theo khoá chính, so token bằng `timingSafeEqual` (`activation-link-token.ts:36-44`). Mọi nhánh thất bại làm **cùng số việc** và trả **cùng một mã**, để không dò được liên kết nào tồn tại qua mã lỗi hay thời gian.
2. Băm mật khẩu Argon2id **ngoài giao dịch** (`:89`): không giữ khoá trong lúc băm; nhánh thất bại không tốn băm nên không thành điểm khuếch đại CPU.
3. Giao dịch `READ COMMITTED` (`:90`): khoá `tai_khoan` **rồi** `ma_xac_thuc` (`:120-121`, cùng thứ tự với cấp liên kết và auth, không khoá ngược chiều), **kiểm lại dưới khoá** với giờ lấy sau khi giữ khoá (hết hạn trong lúc băm vẫn bị từ chối), rồi đặt mật khẩu, kích hoạt và đánh dấu liên kết đã dùng. Hai người cùng bấm một liên kết: chỉ một người thành công.

## 4. Chặn đổi chi nhánh của bác sĩ

`PUT /admin/doctors/:id` (`admin/doctors/doctor-update.service.ts:63-117`), một giao dịch, tự chạy lại cả giao dịch khi deadlock 1213 (tối đa 3 lần, lỗi nghiệp vụ không chạy lại):
1. Khoá dòng bác sĩ, rồi kiểm phạm vi (ngoài chi nhánh ⇒ 404).
2. Đổi chi nhánh ⇒ `assertToanHeThong` (`:86`): Admin Chi nhánh không đổi được chi nhánh bác sĩ.
3. Khoá các tham chiếu mới (chi nhánh, chuyên khoa, dịch vụ ở chi nhánh) trước khi ghi.
4. `assertNotBlocked` (`:176-193`) đọc `blockers` (`doctor-update.repository.ts:129-151`): còn lịch hẹn `ChoThanhToan`, `DaXacNhan`, `DaTiepDon` ở chi nhánh cũ, hoặc còn ca từ hôm nay (`todayVN()`) trở đi ⇒ **409 `DOI_CHI_NHANH_BI_CHAN`**, kèm danh sách (đã cắt bớt) để Admin biết phải xử lý gì trước. Không tự hủy lịch hẹn hay ca.
5. Ghi hồ sơ; đổi chi nhánh thì ghi thêm nhật ký `DoiChiNhanhBacSi`. Lịch hẹn và giá đã chốt (`gia_snapshot`) không bị đụng.

**Lễ tân và Admin Chi nhánh** đổi chi nhánh ở chức năng riêng (`admin/account-branch/account-branch.service.ts:31-61`): không có lịch hẹn hay ca gắn với họ nên không chặn; chi nhánh được đọc lại từ DB mỗi request nên có hiệu lực ngay.

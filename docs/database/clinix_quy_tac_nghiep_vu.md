# CLINIX – Quy tắc nghiệp vụ trong Database (bản 2)

Nguồn: `clinix.dbml` và `clinix_mysql.sql` (cùng thư mục `docs/database/`, là bản chuẩn từ 17/10/2026; hai file này giữ đồng bộ bằng tay; cập nhật 27/10/2026: 44 bảng, 29 enum, 38 CHECK; đếm lại 27/11/2026 (chat P1): 46 bảng, 32 enum, 41 CHECK; quy tắc 50, 51 (giới tính, mối quan hệ người thân) thêm 06/11/2026, chỉ sửa chữ; 10/11/2026 (booking P7): `thong_bao.lich_hen_id`, quy tắc 28 và mục cuối file, không đổi số bảng, enum, CHECK). Cần MySQL 8.0.17+ (CHECK được thực thi từ 8.0.16; hàm `JSON_SCHEMA_VALID` của `chk_cau_hinh_nhac_lich` cần 8.0.17).

## 1. Do database bảo vệ

| # | Quy tắc | Nơi khai báo | Cơ chế |
|---|---|---|---|
| 1 | Mỗi khung giờ chỉ có 1 lịch hẹn còn hiệu lực | `lich_hen.khung_gio_dang_giu` | Cột sinh STORED + UNIQUE (UNIQUE bỏ qua NULL nên mô phỏng được unique có điều kiện) |
| 2 | Mỗi khung giờ chỉ có 1 người đang được mời từ danh sách chờ | `muc_cho_danh_sach_cho.khung_gio_dang_moi` | Cột sinh STORED + UNIQUE |
| 3 | Trạng thái DaMoi thì phải có khung giờ được mời | `chk_muc_cho_da_moi` | CHECK |
| 4 | 1 lịch cũ chỉ sinh tối đa 1 lịch mới khi đổi lịch | `lich_hen.lich_hen_truoc_id UNIQUE` | UNIQUE |
| 5 | Quản trị viên: phạm vi Chi nhánh phải có chi_nhanh_id, Toàn hệ thống thì không | `chk_qtv_pham_vi` | CHECK |
| 6 | Tỷ lệ hoàn tiền từ 0 đến 100 | `chk_moc_hoan_ty_le` | CHECK |
| 7 | Nghỉ phép: CaNgay (không có ca, được nghỉ nhiều ngày) hoặc TheoCa (bắt buộc có ca, được nghỉ nhiều ngày, một ca) | `chk_nghi_phep_hinh_thuc` | CHECK |
| 8 | Yêu cầu đổi lịch đã xử lý (khác ChoDuyet) phải có ghi chú xử lý | `chk_doi_lich_xu_ly` | CHECK |
| 9 | Yêu cầu nghỉ phép, đổi lịch ngoài chính sách, rút tiền: ChoDuyet thì chưa có người và thời điểm xử lý; DaDuyet hoặc TuChoi thì phải có cả hai | `chk_nghi_phep_xu_ly, chk_doi_lich_nguoi_xu_ly, chk_rut_tien_xu_ly` | CHECK |
| 10 | Ví: số dư >= 0, tiền đang giữ >= 0 và không vượt số dư | `chk_vi_so_du` | CHECK |
| 11 | Giao dịch thanh toán: NapVi không gắn lịch hẹn, ThanhToanLichHen bắt buộc gắn lịch hẹn | `chk_gd_thanh_toan_loai` | CHECK |
| 12 | Sổ cái ví: mỗi dòng tham chiếu đúng 1 nguồn theo loại (Nap/ThanhToan, HoanTien, Rut) | `chk_gd_vi_tham_chieu` | CHECK |
| 13 | Sổ cái ví: Nap/HoanTien là số dương, ThanhToan/Rut là số âm [đề xuất] | `chk_gd_vi_dau_so_tien` | CHECK |
| 14 | Đánh giá: 1 đến 5 sao; ẩn đánh giá thì bắt buộc có lý do, không ẩn thì không có lý do | `chk_danh_gia_so_sao, chk_danh_gia_an` | CHECK |
| 15 | Mỗi lịch hẹn có tối đa 1 đánh giá, 1 hồ sơ khám | `danh_gia_bac_si.lich_hen_id, ho_so_kham.lich_hen_id` | UNIQUE |
| 16 | Hội thoại với Lễ tân phải có chi nhánh, hội thoại với Bác sĩ thì không | `chk_hoi_thoai_chi_nhanh` | CHECK |
| 17 | Bảng cấu hình hệ thống và thông tin phòng khám chỉ có đúng 1 dòng (id = 1) | `chk_cau_hinh_mot_dong, chk_phong_kham_mot_dong` | CHECK |
| 18 | Không trùng khung giờ trong 1 lịch làm việc; không trùng lịch làm việc (bác sĩ, ngày, ca) | `khung_gio, lich_lam_viec` | UNIQUE |
| 19 | Không trùng mã giao dịch cổng thanh toán trong cùng phương thức (chống xử lý lặp) | `giao_dich_thanh_toan (phuong_thuc, ma_giao_dich_cong)` | UNIQUE |
| 20 | Tài khoản ChoKichHoat thì chưa có mật khẩu; DangHoatDong bắt buộc có mật khẩu (NgungHoatDong không ràng buộc) | `chk_tai_khoan_mat_khau` | CHECK |
| 21 | Tài khoản Bệnh nhân không bao giờ ở ChoKichHoat (chỉ nhân sự) | `chk_tai_khoan_cho_kich_hoat_nhan_su` | CHECK |
| 22 | Mỗi tài khoản tối đa 1 liên kết kích hoạt nhân sự hợp lệ (đã gửi, chưa thu hồi, chưa dùng) | `ma_xac_thuc.kich_hoat_dang_hieu_luc` | Cột sinh STORED + UNIQUE |
| 23 | Mã đã dùng không bị thu hồi; liên kết kích hoạt đã dùng thì phải đã được gửi | `chk_ma_xac_thuc_dung_hoac_thu_hoi, chk_ma_xac_thuc_kich_hoat_da_gui` | CHECK |
| 24 | Lịch hoạt động chi nhánh: thứ trong tuần từ 1 đến 7; mỗi (chi nhánh, thứ) tối đa 1 dòng | `chk_lich_hoat_dong_thu`, khóa chính `(chi_nhanh_id, thu_trong_tuan)` | CHECK, PRIMARY KEY |
| 25 | Lịch hoạt động chi nhánh là lịch NHẬN KHÁM với tối đa hai khoảng: mỗi khoảng (sáng, chiều) hoặc để trống cả hai giờ hoặc đủ giờ với bắt đầu < kết thúc trong ngày, không qua đêm (`chk_lich_hoat_dong_khoang`); hai khoảng không chồng nhau, kết thúc sáng <= bắt đầu chiều (`chk_lich_hoat_dong_khong_chong`); ngày hoạt động có ít nhất một khoảng đầy đủ, ngày nghỉ có cả bốn giờ để trống (`chk_lich_hoat_dong_ngay`) | `chk_lich_hoat_dong_khoang`, `chk_lich_hoat_dong_khong_chong`, `chk_lich_hoat_dong_ngay` | CHECK |
| 26 | Yêu cầu thay đổi chi nhánh: nội dung trước/sau là JSON object không rỗng; ChoDuyet và DaRut chưa có dữ liệu duyệt/hủy/quá hạn; DaDuyet có người duyệt, số ngày báo trước và hieu_luc_tu >= thoi_diem_duyet + so_ngay_bao_truoc ngày, ap_dung_luc không sớm hơn hieu_luc_tu; TuChoi cần người duyệt, thời điểm và lý do; DaHuy cần dữ liệu duyệt, người/thời điểm hủy, lý do không rỗng và chưa áp dụng. so_lan_doi_hieu_luc >= 0; qua_han_luc chỉ có thể từ mốc hieu_luc_tu trở đi. Mỗi chi nhánh chỉ có một yêu cầu ChoDuyet hoặc DaDuyet chưa áp dụng (dang_mo_chi_nhanh) | chk_yc_chi_nhanh_noi_dung, chk_yc_chi_nhanh_xu_ly, yeu_cau_thay_doi_chi_nhanh_unique_dang_mo | CHECK, UNIQUE |
| 27 | Mỗi lịch hẹn tối đa 1 dòng trong danh sách bị ảnh hưởng của một yêu cầu | khóa chính `(yeu_cau_thay_doi_chi_nhanh_id, lich_hen_id)` | PRIMARY KEY |
| 28 | Thông báo sinh từ một yêu cầu thay đổi chi nhánh, từ một yêu cầu đổi lịch ngoài chính sách hoặc từ một lịch hẹn không trùng theo (yêu cầu hoặc lịch hẹn, tài khoản, loại sự kiện); thông báo thường (không gắn yêu cầu hay lịch hẹn) không bị ảnh hưởng | `thong_bao_index_yeu_cau_chi_nhanh`, `thong_bao_index_lich_hen`, `thong_bao_index_yeu_cau_doi_lich` | UNIQUE (NULL không tính) |
| 29 | Mỗi thông báo có tối đa 1 dòng email; DaGui phải có da_gui_luc và đã thử >= 1 lần, ThatBai phải có lỗi cuối và đã thử >= 1 lần, ChoGui chưa có da_gui_luc; BoQua biểu thị email thông báo bị dừng và chưa được gửi, không dùng cho email nhắc lịch | email_thong_bao.thong_bao_id, chk_email_thong_bao_ket_qua | UNIQUE, CHECK |
| 30 | Cấu hình hệ thống: thời gian giữ chỗ và thời hạn phản hồi lời mời > 0; ngưỡng no-show và số lịch hẹn tối đa mỗi hồ sơ đi khám >= 1; số lần tự đổi lịch, số mục chờ, phút tiếp đón trước/sau, số ngày báo trước và hai trọng số >= 0 [đề xuất miền giá trị; giới hạn trên của từng tham số: cần điền] | `chk_cau_hinh_gia_tri` | CHECK |
| 31 | Mốc nhắc lịch `thoi_diem_nhac_lich` là mảng JSON số nguyên dương không trùng (mảng rỗng được chấp nhận, chưa chốt có cho tắt nhắc lịch không) | `chk_cau_hinh_nhac_lich` | CHECK (JSON_SCHEMA_VALID) |
| 32 | Cột cấu hình chưa chốt (NOT NULL, không DEFAULT) không thể bỏ trống khi tạo dòng cấu hình: không có giá trị ngầm, không có dòng tạo sẵn | `cau_hinh_he_thong` | NOT NULL không DEFAULT (lỗi 1364) |
| 33 | Hồ sơ người thân của lịch hẹn phải thuộc đúng bệnh nhân đặt lịch; lịch của bản thân (`ho_so_nguoi_than_id` NULL) không bị kiểm tra | `fk_lich_hen_ho_so_chu_so_huu` (khóa ngoại kép) | FK |
| 34 | Nhắc lịch: mỗi (lịch hẹn, mốc) tối đa 1 dòng; DaGui phải có `da_gui_luc` và đã thử >= 1 lần, ThatBai phải có lỗi cuối và đã thử >= 1 lần, ChoGui chưa có `da_gui_luc`; mốc >= 1 giờ | khóa chính `(lich_hen_id, so_gio_truoc)`, `chk_nhac_lich_hen_ket_qua`, `chk_nhac_lich_hen_moc` | PRIMARY KEY, CHECK |
| 35 | Nhật ký `CapNhatCauHinh`: đối tượng `cau_hinh_he_thong` mã 1, không có chi nhánh; `chi_tiet_thay_doi` là object có `truoc`, `sau` (object cùng tập khóa, ít nhất 1 khóa) và `ly_do` (chuỗi không rỗng) [đề xuất: bắt buộc nhập lý do] | `chk_nhat_ky_cap_nhat_cau_hinh` | CHECK |
| 36 | Phụ phí: mỗi (chức danh, mốc năm kinh nghiệm) tối đa 1 dòng, KỂ CẢ dòng đã tắt (`ap_dung` = false) | `phu_phi_bac_si_index_2` | UNIQUE |
| 37 | `phu_phi` >= 0 và `so_nam_kinh_nghiem_tu` >= 0; `bac_si.so_nam_kinh_nghiem` >= 0 [đề xuất miền giá trị] | `chk_phu_phi_bac_si_gia_tri`, `chk_bac_si_kinh_nghiem` | CHECK |
| 38 | Chức danh (7 mức) và học vị (5 mức) của bác sĩ tương thích: BS, BS_CKI, BS_CKII ↔ BS; ThS_BS ↔ ThS; TS_BS ↔ TS; PGS_TS_BS ↔ PGS; GS_TS_BS ↔ GS. Ánh xạ BS_CKI và BS_CKII ↔ BS là [đề xuất] | `chk_bac_si_chuc_danh_hoc_vi` | CHECK |
| 39 | Thu tiền mặt tại quầy (`phuong_thuc` = `TienMatTaiQuay`): chỉ `ThanhToanLichHen`, bắt buộc có `lich_hen_id` và `nguoi_thu_id` (Lễ tân xác nhận đã nhận tiền), không có `vi_noi_bo_id` và `ma_giao_dich_cong`, `so_tien` > 0, `trang_thai` = `ThanhCong`; mọi phương thức khác thì `nguoi_thu_id` để trống. `nguoi_thu_id` chỉ nhận mã tài khoản có dòng `le_tan` (không thể là bác sĩ, bệnh nhân, quản trị viên) và không xóa được Lễ tân còn giao dịch. Các cột đứng trong phép so sánh của CHECK đều NOT NULL; cột cho phép NULL chỉ được thử bằng `IS NULL` / `IS NOT NULL`, nên không có trường hợp UNKNOWN (MySQL cho qua CHECK khi UNKNOWN) | `chk_gd_tien_mat_nguoi_thu`, khóa ngoại `giao_dich_thanh_toan.nguoi_thu_id` → `le_tan` | CHECK + FK |
| 40 | Mã xác thực loại DangKy mang dữ liệu của lần đăng ký (họ tên, SĐT, mật khẩu băm): ba cột cùng có giá trị hoặc cùng NULL; mã loại khác không có dữ liệu này | `chk_ma_xac_thuc_du_lieu_dang_ky` | CHECK |
| 41 | Tên chuyên khoa đã lưu là duy nhất theo collation `utf8mb4_unicode_ci` (không phân biệt hoa/thường và dấu). Service phải trim và gộp khoảng trắng trước khi lưu; UNIQUE không tự chuẩn hóa khoảng trắng | `chuyen_khoa_index_ten` | UNIQUE |
| 42 | Tên dịch vụ đã lưu là duy nhất trong cùng nhóm; tên giống nhau ở nhóm khác được phép. Service phải trim và gộp khoảng trắng trước khi lưu; UNIQUE không tự chuẩn hóa khoảng trắng | `dich_vu_kham_index_nhom_ten` | UNIQUE |
| 43 | Số lần tự đổi lịch của lịch hẹn không âm (`lich_hen.so_lan_tu_doi_lich` `int NOT NULL DEFAULT 0`: bộ đếm số lần Bệnh nhân TỰ đổi, lịch có trước nhận 0; ý nghĩa ở quy tắc service 63) | `chk_lich_hen_so_lan_tu_doi` | CHECK |
| 44 | Tin nhắn: bốn cột tệp (`tep_dinh_kem`, `tep_ten_goc`, `tep_loai`, `tep_dung_luong`) cùng trống hoặc cùng có; dung lượng từ 1 byte đến 10 MB (10.485.760 byte). `tep_dung_luong IS NOT NULL` viết riêng vì `NULL BETWEEN …` cho UNKNOWN mà CHECK chấp nhận UNKNOWN (chat P1, Q21) | `chk_tin_nhan_tep` | CHECK |
| 45 | Tin nhắn: nội dung rỗng chỉ khi có tệp đính kèm. Collation `utf8mb4_unicode_ci` so chuỗi có đệm khoảng trắng nên nội dung toàn dấu cách cũng bị chặn (đo ở chat P1, MCH-07); nội dung toàn xuống dòng do service chặn (chat P1, Q21) | `chk_tin_nhan_noi_dung` | CHECK |
| 46 | Mỗi người gửi không trùng mã gửi `ma_gui` (UUID do client sinh cho một ý định gửi): gửi lại cùng mã gặp 1062 và service trả về đúng tin cũ; `ma_gui` NULL (tin nạp sẵn) không bị ràng buộc (chat P1, Q10) | `tin_nhan_index_nguoi_gui_ma_gui` | UNIQUE |
| 47 | Tên thẻ bài viết (`hashtag.ten`) duy nhất theo collation `utf8mb4_unicode_ci`: KHÔNG phân biệt hoa/thường, dấu thanh, dấu mũ và dấu móc (mắt, mặt, mat, MẮT, ê/e, ơ/o, ư/u, ă/a, â/a, ô/o là cùng một tên), bỏ qua khoảng trắng ở cuối (PAD SPACE); `đ` và `d` là HAI tên khác nhau (đo ở article B1, ABD-04, MySQL 8.4, 28/11/2026). Service phải chuẩn hóa tên trước khi lưu và báo trùng khác dấu (quy tắc service 67); UNIQUE không tự chuẩn hóa | `hashtag.ten` (UNIQUE `ten`) | UNIQUE |
| 48 | Mỗi thẻ gắn vào một bài tối đa một lần và mỗi Bệnh nhân có tối đa một phiếu Thích/Không thích cho một bài (khóa chính kép của `bai_viet_hashtag` và `benh_nhan_danh_gia_bai_viet`); tác giả `bai_viet.tac_gia_id` phải là Quản trị viên; bốn bảng bài viết không có ON DELETE CASCADE (xóa bài còn dòng nối hay phiếu bị chặn; ẩn bài là chuyển sang `LuuTruAn`, không xóa) (article B1) | `bai_viet_hashtag` PK `(bai_viet_id, hashtag_id)`, `benh_nhan_danh_gia_bai_viet` PK `(benh_nhan_id, bai_viet_id)` và khóa ngoại của bốn bảng | PRIMARY KEY / FOREIGN KEY |
| 49 | Mỗi ảnh tải lên được gắn cho tối đa MỘT bài viết (và, như từ P7, tối đa một chuyên khoa): `bai_viet.anh_tai_len_id` là UNIQUE (NULL không tính). Xóa dòng `anh_tai_len` còn bài viết tham chiếu bị chặn (khóa ngoại `RESTRICT`); mục đích ảnh chỉ nhận `'ChuyenKhoa'`, `'BaiViet'` hoặc `'AnhDaiDien'`. Chặn ở đây là chặn bước XÓA DÒNG DB, không chặn việc xóa ảnh trên Cloudinary (việc đó do hai chỗ kiểm của quy tắc 70 chặn) (article B4) | `bai_viet` UNIQUE `uq_bai_viet_anh` và khóa ngoại `fk_bai_viet_anh`; `anh_tai_len` CHECK `chk_anh_muc_dich` | UNIQUE / FOREIGN KEY / CHECK |
| 50 | Mỗi ảnh tải lên được gắn cho tối đa MỘT tài khoản làm ảnh đại diện: `tai_khoan.anh_tai_len_id` là UNIQUE (NULL không tính). Xóa dòng `anh_tai_len` còn tài khoản tham chiếu bị chặn (khóa ngoại `RESTRICT`). Như quy tắc 49, chỉ chặn bước XÓA DÒNG DB, không chặn việc xóa ảnh trên Cloudinary (hai chỗ kiểm của quy tắc 72 chặn) (ảnh đại diện người dùng) | `tai_khoan` UNIQUE `uq_tai_khoan_anh` và khóa ngoại `fk_tai_khoan_anh` | UNIQUE / FOREIGN KEY |

## 2. Do tầng ứng dụng (service) bảo vệ

| # | Quy tắc | Ghi chú |
|---|---|---|
| 1 | Cặp (chi nhánh, dịch vụ) của bác sĩ và của lịch hẹn phải có trong chi_nhanh_dich_vu_kham | Không dùng FK kép theo quyết định của nhóm; có thể bật FK ở cuối file nếu muốn DB bảo vệ |
| 2 | Đổi lịch: tạo lịch mới, đổi lịch cũ sang DaDoiLich trong CÙNG 1 giao dịch; chỉ cho đổi khi lịch cũ ở DaXacNhan (Q7 (a), Đại xác nhận 24/11/2026) | Giao dịch ở tầng ứng dụng |
| 3 | Lịch mới do đổi lịch sao chép gia_snapshot, tien_coc_snapshot, chinh_sach_hoan_snapshot từ lịch trước | Service |
| 4 | Tài chính sau đổi lịch: không tạo giao dịch thanh toán mới; lần theo lich_hen_truoc_id về lịch gốc để tìm giao dịch (xem truy vấn mẫu cuối file) | Service |
| 5 | (Đã chuyển sang DB từ 18/10/2026 đợt 2, xem mục 1 dòng 33.) Service chỉ còn phải xử lý lỗi khóa ngoại 1452 và hồ sơ người thân đã ngừng hiệu lực (`trang_thai_hieu_luc` = false) | Service |
| 6 | lich_hen.bac_si_id, chi_nhanh_id, thoi_gian khớp với khung giờ (dữ liệu snapshot) | Service |
| 7 | loai_tai_khoan của tai_khoan khớp đúng 1 bảng con (benh_nhan / bac_si / le_tan / quan_tri_vien). Ngoại lệ: tài khoản BenhNhan chưa xác minh email chưa có dòng benh_nhan (hồ sơ bệnh nhân tạo khi OTP đúng, xem 2.4 Đăng ký bước 9). Nhân sự không có ngoại lệ: tài khoản và hồ sơ vai trò (bac_si / le_tan / quan_tri_vien) tạo trong CÙNG 1 giao dịch, kể cả khi ChoKichHoat. Ví nội bộ: dòng vi_noi_bo (so_du = 0, so_tien_dang_giu = 0) được tạo cùng giao dịch với benh_nhan khi xác minh OTP đăng ký (quyết định Q9 của module auth) | Service |
| 8 | Chỉ cho đánh giá khi lịch hẹn ở trạng thái HoanThanh | Service |
| 9 | Ghi hồ sơ khám độc lập với Hoàn thành ca khám: bác sĩ phụ trách chuyển Đã tiếp đón -> Hoàn thành KHÔNG cần đã có hồ sơ khám, ghi được trước hoặc sau; khi bác sĩ lưu hồ sơ thì triệu chứng, chẩn đoán sơ bộ, hướng xử lý phải có nội dung (DB cho phép NULL nên chỉ service kiểm tra); chưa có hồ sơ thì giao diện bệnh nhân hiển thị "Chưa có hồ sơ khám", không tạo nội dung giả; quyền đánh giá mở khi Hoàn thành | Service (đã có mã: doctor-exam B1 và B2; xem mục "doctor-exam D1" ở cuối file) |
| 10 | Danh sách chờ: không đăng ký trùng (bệnh nhân, bác sĩ, ngày, ca) khi còn DangCho hoặc DaMoi | Service |
| 11 | Phụ phí hiện hành của bác sĩ = `phu_phi` của dòng `phu_phi_bac_si` có `chuc_danh` = chức danh của bác sĩ, `ap_dung` = true và `so_nam_kinh_nghiem_tu` <= số năm kinh nghiệm của bác sĩ, lấy dòng có `so_nam_kinh_nghiem_tu` LỚN NHẤT; không có dòng phù hợp thì bằng 0 (truy vấn mẫu cuối `clinix_mysql.sql`; 0 năm vẫn khớp dòng mốc 0, nhưng không khớp dòng mốc >= 1). Dòng `ap_dung` = false bị loại khỏi phép tính, các dòng còn lại vẫn xét: tắt mốc cao thì bác sĩ rơi xuống mốc thấp hơn đang áp dụng chứ không về 0 [cần điền: nhóm xác nhận ý nghĩa này]. **Hai khái niệm tách riêng:** chức danh (7 mức, `bac_si.chuc_danh`) CHỈ dùng tra phụ phí và hiển thị; học vị (5 mức, `bac_si.hoc_vi`) CHỈ dùng cho điểm xếp hạng AI (quy đổi số năm kinh nghiệm), trọng số w1/w2 và công thức AI không đổi. Hai trường được nhập cùng nhau ở "Tạo tài khoản nhân sự" và "Quản lý hồ sơ bác sĩ", đổi một trường phải đổi trường kia cho tương thích (DB chặn, mục 1 dòng 38); giao diện chọn chức danh rồi điền sẵn học vị theo ánh xạ [đề xuất]. Giá chốt: `lich_hen.gia_snapshot` = giá mặc định dịch vụ + phụ phí hiện hành tại lúc đặt, tính MỘT lần; sửa/tắt/xóa quy tắc hoặc đổi chức danh, học vị, số năm kinh nghiệm của bác sĩ về sau KHÔNG đổi lịch đã đặt (lịch mới do đổi lịch sao chép snapshot từ lịch trước, quy tắc 3). Chỉ Quản trị viên Toàn hệ thống cấu hình bảng phụ phí [đề xuất, theo prototype]; có ghi nhật ký khi sửa bảng phụ phí hay không: [cần điền] | Service |
| 12 | Rút tiền: tạo yêu cầu tăng so_tien_dang_giu; duyệt ghi giao_dich_vi loại Rut và giảm cả so_du lẫn so_tien_dang_giu; từ chối chỉ giảm so_tien_dang_giu | Giao dịch ở tầng ứng dụng |
| 13 | Đổi chi nhánh công tác của bác sĩ (chỉ Quản trị viên Toàn hệ thống, sửa trực tiếp hồ sơ, không có yêu cầu riêng) chỉ khi bác sĩ ĐỒNG THỜI (a) không còn lịch hẹn đang hoạt động (`ChoThanhToan`/`DaXacNhan`/`DaTiepDon`) có `lich_hen.bac_si_id` = bác sĩ và `lich_hen.chi_nhanh_id` = chi nhánh hiện tại, và (b) không còn dòng `lich_lam_viec` của bác sĩ có `chi_nhanh_id` = chi nhánh hiện tại và `ngay` >= ngày hiện tại (ca của hôm nay tính là còn, kể cả khi khoảng nhận khám của ca đã kết thúc: chưa quy định ca đã kết thúc trong ngày có được coi là đã qua không [cần điền]). Lịch hẹn và ca đã qua giữ nguyên để truy vết; `lich_lam_viec.chi_nhanh_id` là chi nhánh tại thời điểm phân công, không đổi khi hồ sơ đổi chi nhánh. Kiểm tra ngay trước khi lưu, không chỉ khóa nút trên giao diện; bị chặn thì không lưu trường nào của lần gửi và trả về danh sách lịch hẹn/ca đang chặn; được phép thì ghi nhật ký DoiChiNhanhBacSi. Không có thao tác hủy hay chuyển ca tự động. DB không tự chặn (không có CHECK hay trigger) | Service |
| 14 | Mốc đã đọc của chat (tin_nhan_cuoi_da_doc_id) phải thuộc cùng hội thoại | Service |
| 15 | Đăng ký: tạo tai_khoan ngay với da_xac_minh_email = false (dữ liệu của lần đăng ký đầu) và gửi OTP; dữ liệu của MỖI lần đăng ký (họ tên, SĐT, mật khẩu băm) nằm ở hàng ma_xac_thuc DangKy tương ứng và chỉ được ghi vào tai_khoan khi chính mã đó được xác minh đúng. OTP đúng thì trong cùng 1 giao dịch: ghi dữ liệu của hàng đó vào tai_khoan, đặt da_xac_minh_email = true, đặt lại so_lan_dang_nhap_sai = 0 và khoa_dang_nhap_den = NULL, tạo dòng benh_nhan và vi_noi_bo (số dư 0), đặt da_dung_luc, thu hồi các mã DangKy khác (không đụng mã QuenMatKhau) và đặt NULL dữ liệu đăng ký của mọi hàng DangKy; chỉ làm khi tài khoản còn là Bệnh nhân chưa xác minh đang hoạt động và chưa quá 24 giờ (nửa mở: đúng 24:00:00 là hết), nếu không thì từ chối và hoàn tác toàn bộ; không tạo phiên đăng nhập (đăng nhập là bước sau). Tài khoản Bệnh nhân chưa xác minh bị xóa sau 24 giờ kể từ thoi_diem_tao (nửa mở: đúng 24:00:00 là hết; không gia hạn khi gửi lại OTP): xóa lười khi chính email đó đăng ký lại (quy tắc 16) và bằng job định kỳ; không bao giờ xóa tài khoản nhân sự (kể cả ChoKichHoat) và tài khoản Bệnh nhân đang NgungHoatDong (quản trị viên ngưng có chủ ý, không được gỡ bằng cách chờ 24 giờ). Mỗi tài khoản xóa trong một giao dịch riêng: khóa hàng tai_khoan, kiểm lại điều kiện dưới khóa, rồi xóa ma_xac_thuc, phien_dang_nhap và tai_khoan theo đúng thứ tự (khóa ngoại không CASCADE); còn bảng khác tham chiếu tới tài khoản thì khóa ngoại chặn: không xóa, báo lỗi. Đặt lại mật khẩu thành công trên tài khoản chưa xác minh (quy tắc 48) chỉ đổi mật khẩu: thu hồi mọi mã DangKy chưa dùng và đặt NULL dữ liệu đăng ký của mọi hàng DangKy (không "gửi lại" được dữ liệu cũ), KHÔNG đặt da_xac_minh_email, KHÔNG tạo benh_nhan; người dùng đăng ký lại cùng email để nhận mã mới. Tài khoản chưa xác minh không được đặt lịch (quyết định 17/10/2026) | Giao dịch ở tầng ứng dụng |
| 16 | Email trùng khi đăng ký: thuộc tài khoản đã xác minh, tài khoản nhân sự (kể cả ChoKichHoat) hoặc Bệnh nhân chưa xác minh đang NgungHoatDong → từ chối (kể cả khi đã quá 24 giờ); thuộc tài khoản Bệnh nhân chưa xác minh đang hoạt động đã quá 24 giờ (nửa mở) → xóa tài khoản đó (quy tắc 15) rồi đăng ký như email mới; thuộc tài khoản Bệnh nhân chưa xác minh còn hạn → chèn hàng ma_xac_thuc DangKy mới mang dữ liệu của lần đăng ký này (tai_khoan KHÔNG đổi cho tới khi OTP đúng). Chỉ sau khi gửi thành công (đặt da_gui_luc) mới thu hồi các mã DangKy cũ chưa dùng, theo đúng thứ tự này; gửi lỗi thì chỉ thu hồi chính hàng mới và giữ mã cũ. Xác minh và gửi lại phải kèm ma_xac_thuc_id; hàng không còn là hàng DangKy đã gửi mới nhất thì bị từ chối (chống chiếm trước tài khoản). Câu cuối này chỉ áp dụng cho OTP `DangKy`: OTP `QuenMatKhau` KHÔNG kèm `ma_xac_thuc_id`, xác minh luôn nhắm hàng `QuenMatKhau` đã gửi thành công mới nhất của tài khoản, vì mã chỉ chứng minh quyền dùng hộp thư chứ không gắn với dữ liệu nào (quy tắc 48) | Service |
| 17 | Giới hạn gửi lại OTP: mã mới cách mã trước (theo ma_xac_thuc.tao_luc) ≥ 60 giây và tối đa 5 mã trong 1 giờ theo (tai_khoan_id, loai), tính cả hàng gửi lỗi; mỗi mã tối đa 5 lần nhập sai (so_lan_nhap_sai), hiệu lực 10 phút; kiểm hạn trước khi so mã; OTP lưu HMAC-SHA-256 (khóa bí mật riêng) của tai_khoan_id, loai, ma_xac_thuc_id và mã | Service |
| 18 | Đăng nhập sai: tăng so_lan_dang_nhap_sai của tài khoản (đọc và ghi dưới khóa hàng tai_khoan, nên đăng nhập sai song song không mất lần đếm); đủ 5 lần liên tiếp thì đặt khoa_dang_nhap_den = bây giờ + 15 phút; đăng nhập đúng thì về 0 và xóa khoa_dang_nhap_den, kể cả khi tài khoản chưa xác minh email (quy tắc 23). Đang bị khóa (khoa_dang_nhap_den còn ở tương lai; đúng mốc là hết khóa, nửa mở) thì từ chối TRƯỚC khi so mật khẩu, kể cả khi mật khẩu đúng: không so, không đếm. Hết khóa thì lần sai kế tiếp đếm lại từ 1 (khóa 15 phút là án đã chịu xong). Email không tồn tại thì không đếm và vẫn trả thông báo chung. Đặt lại mật khẩu thành công (quy tắc 48) cũng đưa so_lan_dang_nhap_sai về 0 và xóa khoa_dang_nhap_den, nên đăng nhập bằng mật khẩu mới được ngay; đổi mật khẩu (quy tắc 19): sai mật khẩu hiện tại không đếm, đổi thành công không đụng bộ đếm và khoá | Service |
| 19 | Phiên: JWT access token 15 phút + refresh token ngẫu nhiên 256 bit chỉ lưu bản băm (SHA-256) trong phien_dang_nhap, xoay tại chỗ mỗi lần làm mới; không hoạt động 30 phút (het_han_luc trượt) và tối đa 8 giờ kể từ tao_luc; dùng lại refresh token cũ (chữ ký hợp lệ, băm không khớp) thì thu hồi phiên; đăng xuất đặt thu_hoi_luc của phiên hiện tại, tức phiên của cookie refresh token (chữ ký HMAC đúng là đủ, không cần băm khớp; token sai chữ ký thì không thu hồi phiên nào) và idempotent: phiên đã thu hồi, đã hết hạn hoặc không tồn tại vẫn thành công, không ghi đè thu_hoi_luc cũ, phiên của thiết bị khác không bị đụng; refresh chỉ hợp lệ khi chưa thu hồi, chưa quá het_han_luc, chưa quá trần 8 giờ (cả hai hạn nửa mở: đúng mốc là hết) và tài khoản còn DangHoatDong; đặt lại mật khẩu thành công (quy tắc 48) đặt thu_hoi_luc cho MỌI phiên chưa thu hồi của tài khoản trong cùng giao dịch đổi mật khẩu (không ghi đè mốc cũ); phiên đã thu hồi được kiểm TRƯỚC phát hiện dùng lại nên token cũ của phiên đã thu hồi chỉ bị từ chối, không tính là dùng lại; đổi mật khẩu thành công thu hồi mọi phiên KHÁC và xoay token của phiên hiện tại trong cùng giao dịch đổi mật khẩu; kết quả thất bại của làm mới được trả về chứ không ném lỗi trong giao dịch; khi phát hiện dùng lại, việc thu hồi chạy SAU khi giao dịch làm mới commit và theo quy tắc: mọi nơi ghi thu_hoi_luc phải khóa hàng tai_khoan TRƯỚC khi đụng hàng phiên, vì chỉ mục (tai_khoan_id, thu_hoi_luc) phục vụ khóa ngoại nên ghi cột này kéo khóa S lên hàng tai_khoan | Service |
| 20 | Tạo tài khoản nhân sự (2.4.39): 1 giao dịch tạo tai_khoan (ChoKichHoat, mat_khau_bam NULL) + hồ sơ vai trò + liên kết kích hoạt (da_gui_luc rỗng). Bác sĩ: bắt buộc đủ chuc_danh, hoc_vi, so_nam_kinh_nghiem, chuyen_khoa_id, chi_nhanh_id, dich_vu_kham_id (cặp chi nhánh – dịch vụ phải có trong chi_nhanh_dich_vu_kham); mo_ta_chuyen_mon là TÙY CHỌN. Lưu ý: DB chỉ thật sự bắt buộc chuyen_khoa_id, chi_nhanh_id, dich_vu_kham_id; nếu bỏ trống thì chuc_danh và hoc_vi tự cùng thành BS (ENUM NOT NULL lấy giá trị đầu, nên vẫn thỏa CHECK tương thích) và so_nam_kinh_nghiem tự thành 0 (DEFAULT 0), nên service phải bắt buộc nhập tường minh ba trường này (đã kiểm chứng ở test GAP). Thiếu hồ sơ bắt buộc thì không tạo tài khoản. Quản trị viên không đặt, không nhìn thấy, không gửi mật khẩu | Giao dịch ở tầng ứng dụng |
| 21 | Gửi email kích hoạt (tạo tài khoản hoặc Gửi lại): sau khi dịch vụ email xác nhận gửi THÀNH CÔNG, trong 1 giao dịch: thu hồi liên kết cũ chưa dùng (`thu_hoi_luc` = bây giờ) rồi đặt `da_gui_luc` cho liên kết mới (đúng thứ tự này để không vi phạm UNIQUE). Gửi THẤT BẠI: chỉ đặt `thu_hoi_luc` cho chính liên kết mới, KHÔNG đụng liên kết cũ — liên kết cũ còn hạn vẫn hợp lệ; tài khoản vẫn ChoKichHoat; không báo "đã gửi thành công" | Giao dịch ở tầng ứng dụng |
| 22 | Kích hoạt: liên kết hợp lệ khi `da_gui_luc` có giá trị, `thu_hoi_luc` và `da_dung_luc` rỗng, `het_han_luc` > bây giờ (thời hạn [đề xuất: 24 giờ], chưa chốt; chưa có cột cấu hình). Đặt mật khẩu hợp lệ thì trong 1 giao dịch: `da_dung_luc`, `mat_khau_bam`, `trang_thai` = DangHoatDong, `da_xac_minh_email` = true [đề xuất]. Liên kết sai/hết hạn/đã dùng/bị thu hồi hoặc tài khoản không còn ChoKichHoat thì từ chối, không đổi gì | Giao dịch ở tầng ứng dụng |
| 23 | Đăng nhập (use case Đăng nhập): tìm tài khoản theo email → kiểm tra trạng thái (ChoKichHoat / NgungHoatDong thì từ chối, KHÔNG so mật khẩu, KHÔNG tăng `so_lan_dang_nhap_sai`) → kiểm tra khóa tạm (quy tắc 18; trạng thái đứng trước khóa, nên NgungHoatDong đang bị khóa vẫn báo ngưng hoạt động) → chỉ tài khoản DangHoatDong không bị khóa mới so mật khẩu và đếm sai (xem quy tắc 18). Đúng mật khẩu mà `da_xac_minh_email` = false thì KHÔNG tạo phiên và KHÔNG tự gửi email: trả lỗi kèm trạng thái mã OTP đăng ký mới nhất để người dùng nhập mã hoặc bấm "Gửi lại mã" (quy tắc 17); quá 24 giờ kể từ `thoi_diem_tao` (quy tắc 15) hoặc mã đã bị thu hồi do đặt lại mật khẩu thì hướng tới đăng ký lại. Chỉ tài khoản đã xác minh mới tạo `phien_dang_nhap` (quy tắc 19). Trạng thái, khóa, mật khẩu và cờ xác minh được kiểm LẠI dưới khóa hàng tai_khoan ngay trước khi đếm, đặt về 0 hay tạo phiên, vì phần đọc và băm Argon2id chạy ngoài khóa | Service |
| 24 | Khoá/mở khoá tài khoản (2.4.40): Quản trị viên Toàn hệ thống khoá/mở Bác sĩ, Lễ tân, Bệnh nhân và Quản trị viên khác; Quản trị viên Chi nhánh chỉ khoá/mở Bác sĩ, Lễ tân thuộc chi nhánh mình, không khoá Quản trị viên, không khoá/sửa Bệnh nhân, không mở khoá no-show. Cấm tự khoá (mọi Quản trị viên); cấm khoá Quản trị viên Toàn hệ thống cuối cùng đang hoạt động. Khoá/Mở khoá chỉ chuyển DangHoatDong ↔ NgungHoatDong; không có đường ChoKichHoat → DangHoatDong bằng Mở khoá [đề xuất: không cho Khoá tài khoản ChoKichHoat]. Kiểm tra ở service, không chỉ ẩn nút | Service |
| 25 | Quản trị viên Chi nhánh chỉ XEM thông tin hành chính của Bệnh nhân có ít nhất 1 `lich_hen` (mọi trạng thái) với `lich_hen.chi_nhanh_id` = chi nhánh được gán (snapshot lúc đặt); lọc qua `lich_hen.benh_nhan_id` + `lich_hen.chi_nhanh_id` (chỉ mục `lich_hen_index_chi_nhanh_benh_nhan`), KHÔNG thêm `chi_nhanh_id` vào `benh_nhan`. Danh sách trường "thông tin hành chính" được xem: [cần điền] | Service |
| 26 | Không có thao tác đổi loại vai trò Bác sĩ ↔ Lễ tân ↔ Quản trị viên sau khi tạo (`loai_tai_khoan` không đổi); chuyển bác sĩ giữa hai chi nhánh chỉ Quản trị viên Toàn hệ thống làm, xem quy tắc 13 | Service |
| 27 | Lịch hẹn không tự trỏ chính nó (lich_hen_truoc_id khác lich_hen_id): KHÔNG có CHECK vì MySQL từ chối CHECK tham chiếu cột AUTO_INCREMENT (lỗi 3818); service giữ quy tắc này (quyết định của nhóm 17/10/2026, không do DB bảo vệ). Đã có mã (reschedule B1, B4, 25/11/2026): `lich_hen_truoc_id` chỉ được ghi lúc `INSERT` lịch mới (`insertLichHen`), giá trị là id lịch cũ đã có còn id lịch mới do DB tự tăng cấp, và không có câu `UPDATE` cột này, nên không có câu kiểm riêng; ca HDL-08 và bất biến INV-9 kiểm; đường ghi mới sau này phải giữ đúng quy tắc | Service |
| 28 | Lịch hoạt động chi nhánh: mỗi chi nhánh phải có đủ 7 dòng `chi_nhanh_lich_hoat_dong` (tạo chi nhánh mới và nhập 7 dòng trong CÙNG 1 giao dịch); mỗi dòng có tối đa hai khoảng nhận khám (sáng, chiều), ngày nghỉ không có khoảng nào. Thứ chưa có dòng được coi là CHƯA KHAI BÁO và xử lý như ngày nghỉ (không nhận phân công/đặt lịch) [đề xuất]; DB không ép đủ 7 dòng. Thứ 7 có thể chỉ có buổi sáng, Chủ nhật có thể nghỉ; không có lịch mặc định áp cho mọi chi nhánh: giờ cụ thể của từng chi nhánh là [cần điền] (các giờ trong giao diện minh họa chỉ là [đề xuất], xem mục 8) | Service; truy vấn kiểm tra ở cuối `clinix_mysql.sql` |
| 29 | Không phân công và không nhận đặt lịch ngoài KHOẢNG NHẬN KHÁM của chi nhánh: (a) phân công `lich_lam_viec`: ngày phân công phải rơi vào thứ có `hoat_dong` = true của `lich_lam_viec.chi_nhanh_id` VÀ ca phải có khoảng tương ứng (`CaSang` cần `gio_bat_dau_sang`/`gio_ket_thuc_sang`, `CaChieu` cần `gio_bat_dau_chieu`/`gio_ket_thuc_chieu`); không phân công ca không tồn tại ở ngày đó; thao tác "Cả ngày" khi phân công = hai dòng `CaSang` + `CaChieu`, chỉ hợp lệ khi cả hai khoảng tồn tại (thiếu một khoảng thì từ chối và nêu ca nào không tồn tại, không tự bỏ qua); (b) sinh khung giờ và tính khung giờ trống: chỉ ConTrong khi `[ngay_gio, ngay_gio + dich_vu_kham.thoi_luong]` nằm TRỌN trong đúng một khoảng, và là khoảng ứng với ca của `lich_lam_viec` chứa khung giờ (`CaSang` → khoảng sáng, `CaChieu` → khoảng chiều); không sinh khung giờ xuyên giờ nghỉ trưa hay kết thúc sau giờ kết thúc của khoảng (bắt đầu đúng giờ bắt đầu khoảng và kết thúc đúng giờ kết thúc khoảng đều hợp lệ); các khung giờ trong một khoảng nối liền nhau (khung đầu bắt đầu đúng giờ bắt đầu khoảng, mỗi khung dài đúng `dich_vu_kham.thoi_luong`, khung sau bắt đầu đúng lúc khung trước kết thúc), phần dư cuối khoảng không đủ một khung thì không sinh khung giờ, ví dụ khoảng 07:30–11:00 với khung 50 phút sinh 4 khung (07:30, 08:20, 09:10, 10:00) và bỏ 10 phút cuối (nhóm đồng ý 20/10/2026); (c) giữ chỗ/đặt lịch/đổi lịch: kiểm tra lại đúng điều kiện trên. Mã lý do trả về cho giao diện: `ChuaKhaiBao`, `NgayNghi`, `CaKhongTonTai`, `NgoaiGioHoatDong`. DB không chặn, vì mỗi thay đổi lịch hoạt động chỉ có hiệu lực về sau: nếu dùng khóa ngoại kép thì chính DB cũng chặn luôn việc đổi một ngày đã có lịch làm việc trong quá khứ. Giờ của ca không có cột riêng: giờ ca là khoảng tương ứng của chi nhánh vào thứ đó [đề xuất]; ca của hôm nay đã kết thúc hay chưa vẫn chưa quy định (quy tắc 13) [cần điền]. `CaToi` không có khoảng tương ứng nên không phân công được (quy tắc 44) | Service |
| 30 | Phát hiện lịch hẹn bị ảnh hưởng TRƯỚC khi chấp nhận thay đổi: lịch hẹn `ChoThanhToan`/`DaXacNhan` có `thoi_gian` >= mốc kiểm tra (lúc đề xuất: bây giờ; lúc duyệt: `hieu_luc_tu`) của chi nhánh đó, mà (i) thứ trở thành nghỉ, hoặc (ii) `[thoi_gian, thoi_gian + dich_vu_kham.thoi_luong]` không còn nằm TRỌN trong khoảng mới ứng với ca của lịch (khoảng bị bỏ, bị thu hẹp, hoặc lịch rơi vào giờ nghỉ trưa mới), hoặc (iii) dịch vụ bị bỏ khỏi chi nhánh (truy vấn mẫu cuối `clinix_mysql.sql`). Không ảnh hưởng lịch hẹn nào thì áp dụng ngay (không cần yêu cầu). Ca làm việc tương lai không còn khoảng tương ứng và khung giờ ConTrong nằm ngoài lịch mới cũng phải được liệt kê cho người duyệt (có truy vấn mẫu). Cách xử lý (nhóm chốt 25/10/2026, Q6, Q7, Q48): ca tương lai bị ảnh hưởng TÍNH LÀ ảnh hưởng như lịch hẹn, bộ phận phụ trách phải xử lý trước khi thay đổi được áp dụng; khung giờ ConTrong ngoài lịch mới chỉ liệt kê, `booking` chặn đặt và đổi lịch vào đó trong thời gian chờ; hệ thống không tự hủy, đổi lịch, hoàn tiền hay xóa ca, khung giờ nào (mục "admin D6") | Service |
| 31 | Vòng đời yeu_cau_thay_doi_chi_nhanh: tạo ChoDuyet không sửa lịch hoạt động/dịch vụ đang áp dụng; người gửi được rút khi ChoDuyet thành DaRut; Admin Toàn hệ thống từ chối ChoDuyet thành TuChoi hoặc hủy DaDuyet chưa áp dụng thành DaHuy (cần lý do). Khi duyệt, chụp số ngày báo trước và danh sách lịch hẹn bị ảnh hưởng, tạo thông báo/email; hieu_luc_tu là lúc dự kiến có hiệu lực, ap_dung_luc là lúc thực sự áp dụng. Đến hạn, job tính lại ảnh hưởng: còn lịch/ca thì đặt qua_han_luc, giữ DaDuyet và không tự áp dụng muộn. Chỉ yêu cầu quá hạn mới được dời: đặt thời điểm mới >= bây giờ + max(số ngày đã chụp, cấu hình hiện hành), xóa qua_han_luc, tăng so_lan_doi_hieu_luc, tính lại ảnh hưởng và thông báo lại. Hủy/dời dừng email cũ chưa gửi bằng BoQua; email đã nhận việc có thể vẫn tới người nhận. Chưa áp dụng thì chi nhánh vẫn bị chặn đặt/đổi vào vùng bị loại cho tới khi áp dụng, hủy hoặc dời. Lúc áp dụng còn bác sĩ của chi nhánh dùng dịch vụ sắp bỏ làm dịch vụ khám chính thì cũng coi là quá hạn (admin B11). Áp dụng là thay CẢ dòng từng thứ đổi và thay danh sách dịch vụ trong MỘT giao dịch, không áp dụng một phần; job không ghi nhật ký hành động (không có người thực hiện), dấu vết là `ap_dung_luc`. Dời giữ nguyên `so_ngay_bao_truoc` đã chụp lúc duyệt (admin B22). Người nhận thông báo: mục "admin D6" | Giao dịch ở tầng ứng dụng |
| 32 | Phân quyền yêu cầu thay đổi chi nhánh: người đề xuất là Quản trị viên Chi nhánh của đúng chi nhánh đó hoặc Quản trị viên Toàn hệ thống; người duyệt/từ chối phải là Quản trị viên Toàn hệ thống. Quản trị viên Toàn hệ thống ĐƯỢC tự duyệt hay từ chối đề xuất của chính mình (nhóm chốt 25/10/2026, Q4: tránh kẹt khi chỉ có một Quản trị viên Toàn hệ thống; nhật ký ghi cả người đề xuất và người duyệt); DB không chặn `nguoi_duyet_id` = `nguoi_de_xuat_id` (có test GAP). Rút chỉ ĐÚNG người đã gửi; hủy và dời hiệu lực chỉ Quản trị viên Toàn hệ thống; Quản trị viên Chi nhánh chỉ thấy yêu cầu của chi nhánh mình, yêu cầu ngoài phạm vi trả cùng 404 như không tồn tại (admin B9, B21, B22) | Service |
| 33 | Thông báo cho bệnh nhân bị ảnh hưởng: mỗi bệnh nhân đặt lịch (`lich_hen.benh_nhan_id`, kể cả khi người khám là hồ sơ người thân) nhận 1 thông báo cho mỗi yêu cầu, gom mọi lịch hẹn của họ; nội dung <= 500 ký tự, chi tiết xem qua `yeu_cau_thay_doi_chi_nhanh_lich_hen`. Thông báo phải được tạo TRƯỚC `hieu_luc_tu` (thời điểm tạo < `hieu_luc_tu`) và cách `hieu_luc_tu` ít nhất `so_ngay_bao_truoc` ngày. Hai kênh: thông báo trong ứng dụng (`thong_bao`) và email (`email_thong_bao`). "Đẩy tức thời" chỉ là hiển thị ngay thông báo trong ứng dụng cho phiên đang mở; chưa có thông báo đẩy trên thiết bị di động và CSDL không có bảng token thiết bị. Khi dời hiệu lực (quy tắc 31), báo lại CẢ bệnh nhân còn bị ảnh hưởng ở mốc mới (kèm mã lịch hẹn) LẪN bệnh nhân đã được báo trước đó mà nay hết bị ảnh hưởng (để họ không làm theo thông tin cũ), mỗi người một thông báo + email cho mỗi lần dời (admin B22) | Service |
| 34 | Gửi/gửi lại email thông báo: tạo email_thong_bao (ChoGui, 0 lần thử) cùng giao dịch với thong_bao; worker chỉ nhận ChoGui/ThatBai bằng UPDATE có điều kiện, gửi được thì DaGui, lỗi thì ThatBai + loi_cuoi ở giao dịch riêng. Khi hủy/dời yêu cầu thay đổi chi nhánh, chuyển email cũ ChoGui/ThatBai sang BoQua trong cùng giao dịch; DaGui không đổi. Email đã được worker nhận trước lúc hủy/dời không thu hồi được nên luôn gửi thông báo mới. Thử lại tối đa 3 lần, cách 5 phút (Q9). Email nhắc lịch vẫn dùng nhac_lich_hen và không có trạng thái BoQua | Service |
| 35 | Cấu hình hệ thống **không có dòng tạo sẵn** và không có giá trị ngầm cho cột [cần điền]. Mỗi lần xử lý cần cấu hình (đặt lịch, giữ chỗ, đổi lịch, tiếp đón, nhắc lịch, báo trước thay đổi chi nhánh...), service đọc dòng `id = 1`; **không có dòng** (hoặc cột cần dùng không đọc được) thì TỪ CHỐI chức năng đó với thông báo "hệ thống chưa được cấu hình", không dùng số cứng trong mã. Khi khởi động, service chạy `SELECT COUNT(*) FROM cau_hinh_he_thong WHERE id = 1` và cảnh báo nếu bằng 0 [đề xuất]. Cách tạo dòng đầu tiên: mục 5.2 [cần điền: ai chạy và khi nào] | Service |
| 36 | Cập nhật cấu hình (2.4.42) và ghi nhật ký trong CÙNG 1 giao dịch: `SELECT ... FOR UPDATE` dòng cấu hình để lấy giá trị cũ, `UPDATE cau_hinh_he_thong ...`, rồi `INSERT nhat_ky_hanh_dong (hanh_dong = 'CapNhatCauHinh', loai_doi_tuong = 'cau_hinh_he_thong', ma_doi_tuong = 1, chi_nhanh_id = NULL, ket_qua = 'ThanhCong', chi_tiet_thay_doi = {"truoc":{...},"sau":{...},"ly_do":"..."})`. Ghi nhật ký lỗi (kể cả `chk_nhat_ky_cap_nhat_cau_hinh` từ chối) thì ROLLBACK cả cập nhật cấu hình. `truoc`/`sau` chỉ gồm tham số có đổi, cùng tập khóa. Lần tạo dòng đầu tiên qua giao diện (nếu nhóm chọn cách đó) ghi `truoc` = null cho từng tham số. DB KHÔNG tự bắt buộc mọi UPDATE cấu hình đều có nhật ký (không dùng trigger): test GAP. Chỉ Quản trị viên Toàn hệ thống được sửa (2.4.42) | Giao dịch ở tầng ứng dụng |
| 37 | Giới hạn số lịch hẹn đang hoạt động tính theo **hồ sơ đi khám**, không theo tài khoản. Hồ sơ đi khám = `(lich_hen.benh_nhan_id, lich_hen.ho_so_nguoi_than_id)`; `ho_so_nguoi_than_id` NULL = chính bệnh nhân (bản thân), mỗi hồ sơ người thân là một hồ sơ riêng. So sánh với NULL bắt buộc dùng `<=>` (`= NULL` không bao giờ đúng; `GROUP BY` thì gom các NULL làm một nhóm). "Đang hoạt động" = `ChoThanhToan`, `DaXacNhan`, `DaTiepDon` (nhóm đã chốt 03/11/2026, PLAN patient Q12; mã dùng hằng `ACTIVE_APPOINTMENT_STATES`; ngừng sử dụng hồ sơ người thân: quy tắc 52). Đếm và tạo lịch hẹn trong CÙNG 1 giao dịch, khóa dòng `benh_nhan` (`SELECT ... FOR UPDATE`) để hai yêu cầu đồng thời không cùng vượt giới hạn; DB không chặn vượt (test GAP). Truy vấn mẫu cuối `clinix_mysql.sql`; thiếu dòng cấu hình thì từ chối (quy tắc 35). Mục chờ trong danh sách chờ không tính. Giá trị giới hạn: [cần điền] | Service |
| 38 | Không có giới hạn số ngày đặt trước cố định (đã bỏ cột `so_ngay_dat_truoc_toi_da`). Đặt được tới ngày bác sĩ đã có lịch: hợp lệ khi `khung_gio` tồn tại, ConTrong và `ngay_gio` không ở quá khứ; DB không chặn đặt xa. Hệ thống KHÔNG có cờ "đã công bố" riêng: lịch làm việc đã tạo là hiển thị với bệnh nhân [cần điền: nhóm có muốn bước công bố lịch riêng không] | Service |
| 39 | Thời lượng khung giờ lấy từ `dich_vu_kham.thoi_luong` của dịch vụ khám chính của bác sĩ (mỗi bác sĩ đúng 1 dịch vụ). Đã bỏ cột `thoi_luong_khung_gio_mac_dinh` vì không có quy tắc nào dùng nó khác thời lượng khám: nhóm đã chốt (20/10/2026) khoảng cách giữa các giờ bắt đầu bằng đúng thời lượng dịch vụ nên không cần cột riêng. Nếu sau này nhóm đổi sang khoảng cách riêng (vd. cách 15 phút dù dịch vụ 30 phút), thêm cột MỚI có tên và định nghĩa riêng (vd. `buoc_khung_gio_phut`), không dùng lại cột cũ. Giờ của ca là khoảng nhận khám tương ứng của chi nhánh (CaSang → khoảng sáng, CaChieu → khoảng chiều) [đề xuất]; các khung giờ trong khoảng nối liền nhau theo thời lượng khám, phần dư cuối khoảng không sinh khung giờ (nhóm đồng ý 20/10/2026); thuật toán sinh `khung_gio` cụ thể ở service chưa có mã | Service |
| 40 | Cửa sổ tiếp đón (check-in) (PLAN booking Q22, đã trả lời 08/11/2026): Lễ tân chuyển lịch hẹn sang `DaTiepDon` (qua "Thanh toán offline tại quầy" hoặc "Cập nhật trạng thái lịch hẹn") chỉ khi `lich_hen.thoi_gian − check_in_truoc_phut` <= bây giờ <= `lich_hen.thoi_gian + check_in_sau_phut`. Hai cột tính bằng PHÚT, >= 0, giá trị [cần điền]. Ngoài cửa sổ: từ chối và báo khoảng được phép; Quản trị viên override (2.4.34) không bị giới hạn bởi cửa sổ. `check_in_sau_phut` KHÔNG phải thời điểm tự đánh Vắng mặt: tự Vắng mặt tính theo hết ca làm việc (2.4 "Tự động đánh dấu vắng mặt"). Lễ tân chỉ được đánh Vắng mặt (lịch `DaXacNhan`) SAU cửa sổ: bây giờ > `lich_hen.thoi_gian + check_in_sau_phut` (đúng mốc đó còn trong cửa sổ, +1 giây mới được), không cần chờ hết ca; hai khoảng liền nhau, không chồng, không hở (Q22). Trước và trong cửa sổ thì từ chối (`CHUA_QUA_GIO_HEN`). Lễ tân KHÔNG huỷ lịch `DaTiepDon` (Q21): cần thì Quản trị viên override. Thiếu dòng `cau_hinh_he_thong` thì từ chối cả tiếp đón lẫn Vắng mặt, không đoán số phút (quy tắc 35). QR check-in (M23) chưa nằm trong phạm vi lõi nên chưa dùng hai cột này | Service |
| 41 | Nhắc lịch theo mốc (2.4.69): mỗi cặp (lịch hẹn, mốc) có đúng 1 dòng `nhac_lich_hen`; mốc = CHÍNH số giờ trong `thoi_diem_nhac_lich` (không phải vị trí trong mảng nên đổi mảng không làm lệch lịch sử). Lịch hẹn đổi giờ tạo `lich_hen` mới có `lich_hen_id` mới nên tự có bộ mốc mới; lịch cũ đã hủy/đổi không được nhắc. Truy vấn "mốc nhắc đến hạn" ở cuối SQL. Tạo dòng bằng `INSERT` THƯỜNG; lỗi 1062 trên khóa chính `(lich_hen_id, so_gio_truoc)` nghĩa là bên khác đã tạo, bỏ qua (notification X1 M4, 25/11/2026: `INSERT ... ON DUPLICATE KEY UPDATE lich_hen_id = lich_hen_id` qua `mysql2` trả `affectedRows` = 1 cả lần đầu lẫn lần trùng vì cờ `CLIENT_FOUND_ROWS`, nên không phân biệt được "vừa tạo"; cách cũ bỏ). Nhận việc gửi: `UPDATE nhac_lich_hen SET so_lan_thu = so_lan_thu + 1, lan_thu_cuoi_luc = :bay_gio WHERE lich_hen_id = :l AND so_gio_truoc = :h AND trang_thai IN ('ChoGui', 'ThatBai') AND so_lan_thu = :so_lan_thu_da_doc`, chỉ ROW_COUNT = 1 mới được gọi Dịch vụ Email; ngay trước khi gửi kiểm LẠI lịch còn DaXacNhan và chưa tới giờ hẹn, không còn thì ThatBai với `loi_cuoi` = `LICH_KHONG_CON_HIEU_LUC` và không gửi. Gửi được -> DaGui + `da_gui_luc`; lỗi -> ThatBai + `loi_cuoi` là LOẠI lỗi cố định (không ghi thông điệp lỗi của máy chủ thư). Chưa cấu hình máy chủ thư: trả dòng về đúng giá trị cũ, không tính lần thử. Đã chốt (notification Q2, Q3, Đại trả lời 24/11/2026): tổng TỐI ĐA 3 lần GỒM lần đầu, cách 5 phút, chỉ khi lịch hẹn còn DaXacNhan và chưa tới giờ hẹn; hết lần thì giữ ThatBai, không gửi bù mốc khác; mốc chỉ được tạo khi `thoi_gian − mốc` nằm trong 10 phút vừa qua (trễ hơn thì bỏ mốc đó, lịch đặt sát giờ không nhận mốc đã qua). Ba số 3, 5 và 10 là hằng số trong service (`notification/reminders/reminder.constants.ts`), KHÔNG có cột cấu hình. Mảng mốc rỗng: CHECK `chk_cau_hinh_nhac_lich` chấp nhận; form của Quản trị viên (admin B5) không cho lưu rỗng; nếu DB vẫn rỗng thì job không tạo mốc mới, dòng đang chờ thử lại vẫn được xử lý (notification L13, NLH-23). `COMMENT` của bảng `nhac_lich_hen` còn ghi cách cũ và hai chỗ "chưa chốt": lỗi thời, quy tắc này là bản đúng (notification D1, 26/11/2026) | Service |

| 42 | Xử lý thủ công giao dịch nạp ví đã xác minh Thành công nhưng chưa cộng (UC 2.4.53): khóa giao dịch nạp, kiểm tra chưa có dòng `giao_dich_vi` loại `Nap` cho giao dịch đó; nếu còn cần cộng, cộng ví đúng một lần, ghi sổ cái, đánh dấu `DaDoiSoat` và ghi `nhat_ky_hanh_dong` với `hanh_dong = XuLyNapViChuaCong`, `loai_doi_tuong = giao_dich_thanh_toan`, `ma_doi_tuong = giao_dich_thanh_toan_id` trong CÙNG một giao dịch; lỗi thì hoàn tác. Không có trigger ép nhật ký hay UNIQUE riêng trên sổ cái nạp: service chịu trách nhiệm khóa và chống cộng trùng. Trường hợp chưa thể xử lý phải giữ nguyên số dư và ghi lý do/Audit Log theo UC 53. Quyền Admin áp dụng theo UC 53; DB không tự kiểm tra vai trò. | Giao dịch ở tầng ứng dụng |
| 43 | Cấu trúc JSON đề xuất thay đổi lịch hoạt động (`yeu_cau_thay_doi_chi_nhanh.noi_dung_truoc`/`noi_dung_sau`, khóa `lich_hoat_dong`): mỗi phần tử là TOÀN BỘ dòng của một thứ muốn đổi, luôn đủ 6 khóa `thu_trong_tuan`, `hoat_dong`, `gio_bat_dau_sang`, `gio_ket_thuc_sang`, `gio_bat_dau_chieu`, `gio_ket_thuc_chieu`; khoảng không tồn tại ghi `null` tường minh (không bỏ khóa), ngày nghỉ ghi `hoat_dong: false` và bốn giờ `null`. Khi áp dụng tại `hieu_luc_tu`, dòng của thứ đó được thay cả dòng, không trộn với giờ cũ. Dạng cũ `gio_mo_cua`/`gio_dong_cua` không dùng cho yêu cầu mới; yêu cầu cũ đã xử lý (TuChoi hoặc đã áp dụng) giữ nguyên dạng cũ làm lịch sử, nên màn xem lịch sử phải đọc được cả hai dạng. Mỗi phần tử được kiểm tra ở service bằng đúng ràng buộc của bảng (quy tắc 25); DB không kiểm tra cấu trúc JSON này. Giờ mở/đóng tổng quát để hiển thị suy ra từ các khoảng (truy vấn mẫu cuối `clinix_mysql.sql`), không lưu riêng | Service |
| 44 | `CaToi`: enum `ca_lam_viec_enum` còn giá trị này (dùng ở `lich_lam_viec.ca`, `yeu_cau_nghi_phep.ca`, `muc_cho_danh_sach_cho.ca_mong_muon`) nhưng lịch hoạt động chi nhánh không có khoảng tối, 2.4 và giao diện cũng không có ca tối, nên service KHÔNG phân công, nhận xin nghỉ hay nhận đăng ký chờ cho `CaToi`. Chưa bỏ `CaToi` khỏi enum vì chưa kiểm tra dữ liệu thật; cách đồng bộ enum: mục 8 bước 7 [cần điền: nhóm quyết giữ hay bỏ] | Service |
| 45 | Thu tiền mặt tại quầy (use case "Thanh toán offline tại quầy"): (a) `nguoi_thu_id` = tài khoản Lễ tân của PHIÊN ĐĂNG NHẬP, không nhận từ giao diện hay thân yêu cầu API; (b) Lễ tân đang hoạt động và `le_tan.chi_nhanh_id` = `lich_hen.chi_nhanh_id` của lịch hẹn tại thời điểm thu (truy vấn mẫu bước 1; DB không chặn, test GAP); (c) chỉ lịch hẹn `DaXacNhan`; (d) `so_tien` = số còn phải thu = `gia_snapshot` của lịch hẹn − tổng `so_tien` các giao dịch `ThanhToanLichHen` đã `ThanhCong` của LỊCH GỐC trong chuỗi đổi lịch (truy vấn mẫu bước 3); chỉ ghi khi thu đủ đúng số đó, không ghi khoản thu thiếu hay thừa (DB chỉ bắt `so_tien` > 0, không biết số phải thu: test GAP); dòng ghi `lich_hen_id` = lịch gốc | Service |
| 46 | Thu tiền mặt tại quầy chạy trong MỘT database transaction: khóa dòng `lich_hen` bằng `SELECT ... FOR UPDATE` TRƯỚC khi đọc tổng đã trả (bước 2); tính số còn phải thu (bước 3); ghi giao dịch tiền mặt bằng `INSERT ... SELECT` có điều kiện (bước 4, 0 dòng thì ROLLBACK); chạy lại bước 3 để thấy tổng đã trả >= giá; `UPDATE` lịch hẹn `DaXacNhan` → `DaTiepDon` phải ảnh hưởng đúng 1 dòng (bước 5); lỗi ở bất kỳ bước nào thì ROLLBACK cả hai. Chống ghi trùng khi hai thao tác thu đồng thời hoặc gửi lại cùng yêu cầu: lượt đến sau chờ khóa dòng rồi thấy lịch đã `DaTiepDon` hoặc không còn số phải thu nên không ghi dòng nào. KHÔNG đặt UNIQUE theo `lich_hen_id` (một lịch có khoản cọc và khoản thu còn lại) và không dùng `ma_giao_dich_cong` làm khóa chống trùng (phải để trống với tiền mặt). DB không tự chống trùng tiền mặt; [đề xuất, chưa chốt] nếu nhóm chốt "mỗi lịch gốc tối đa MỘT khoản tiền mặt" thì có thể thêm cột sinh STORED + UNIQUE chỉ cho `TienMatTaiQuay` | Service |
| 47 | Lịch đã thanh toán đủ trước khi đến quầy (số còn phải thu <= 0): tiếp đón theo luồng "Cập nhật trạng thái lịch hẹn" hiện có, KHÔNG tạo giao dịch tiền mặt bằng 0. Lịch còn phải thu mà Lễ tân chuyển thẳng `DaTiepDon` thì bị từ chối (luồng thay thế A2 của use case Cập nhật trạng thái lịch hẹn). Quản trị viên override trạng thái (2.4) không đi qua quy tắc này [đề xuất, theo 2.4 hiện hành] | Service |
| 48 | Quên mật khẩu (use case "Quên mật khẩu", bước yêu cầu OTP và xác minh OTP): tìm tài khoản theo email; không có thì từ chối ("Email chưa đăng ký"), không OTP, không thư. Được cấp OTP `QuenMatKhau`: tài khoản đã xác minh; Bệnh nhân chưa xác minh còn trong 24 giờ (nửa mở, quy tắc 15; quá hạn thì coi như chưa đăng ký); nhân sự đang hoạt động; tài khoản `NgungHoatDong` ĐÃ có mật khẩu; tài khoản đang bị khóa đăng nhập tạm (quy tắc 18, không đụng bộ đếm và khóa). Từ chối, không OTP: tài khoản `ChoKichHoat` hoặc `mat_khau_bam` NULL (kể cả `NgungHoatDong` chưa từng có mật khẩu), phải đi qua liên kết kích hoạt nhân sự (quy tắc 22). Cấp và gửi lại mã tuân quy tắc 16 và 17 (`da_gui_luc`, thu hồi mã cũ chỉ sau khi gửi thành công, gửi lỗi thì thu hồi chính hàng mới), giới hạn gửi lại đếm RIÊNG cho `QuenMatKhau` và độc lập với `DangKy`: cấp, gửi lại, xác minh `QuenMatKhau` không thu hồi, không đếm và không đổi hàng `DangKy` nào (hàng `DangKy` chỉ bị thu hồi khi đặt lại mật khẩu thành công trên tài khoản chưa xác minh, quy tắc 15). Xác minh OTP: không kèm `ma_xac_thuc_id`, nhắm hàng `QuenMatKhau` đã gửi thành công mới nhất của tài khoản; kiểm hạn trước khi so mã, sai thì đếm theo mã (đủ 5 lần thì thu hồi); email không có tài khoản, tài khoản chưa kích hoạt và tài khoản chưa từng có mã đều báo cùng lỗi "mã không đúng" như mã sai. Xác minh đúng KHÔNG đặt `da_dung_luc` (chỉ đặt khi đặt mật khẩu mới thành công) mà cấp `resetToken` (JWT ký bằng khóa riêng `JWT_RESET_SECRET`, mang mã tài khoản và `ma_xac_thuc_id`) hiệu lực 10 phút TÍNH TỪ LÚC XÁC MINH (nửa mở: đúng 10:00 là hết); xác minh lặp lại cấp token mới; mã mới gửi thành công thu hồi hàng cũ nên token cũ mất tác dụng ở bước đặt mật khẩu. Đặt mật khẩu mới (task A12): mật khẩu mới theo cùng chính sách với đăng ký, kèm xác nhận khớp; sai thì báo lỗi và GIỮ `resetToken` (chưa đụng gì). Kiểm chữ ký và hạn của `resetToken`; rồi trong MỘT giao dịch: khóa hàng tai_khoan, kiểm LẠI tư cách dưới khóa (Bệnh nhân chưa xác minh đã quá 24 giờ thì coi như chưa đăng ký; `ChoKichHoat` hoặc `mat_khau_bam` NULL thì từ chối; tài khoản đã bị xóa thì token hết hiệu lực; `NgungHoatDong` có mật khẩu vẫn được đặt), hàng `QuenMatKhau` gắn với token phải còn chưa dùng và chưa thu hồi (KHÔNG kiểm lại giờ hết hạn của mã) và được đặt `da_dung_luc`; ghi `mat_khau_bam` mới, `so_lan_dang_nhap_sai` = 0, `khoa_dang_nhap_den` = NULL (quy tắc 18); thu hồi MỌI phiên của tài khoản (quy tắc 19); tài khoản chưa xác minh thì thu hồi mã `DangKy` và xóa dữ liệu đăng ký (quy tắc 15). Lỗi ở bất kỳ bước nào thì hoàn tác toàn bộ. Không gửi thư. Kết quả cho biết tài khoản còn `NgungHoatDong` (vẫn chưa đăng nhập được) hoặc cần đăng ký lại cùng email | Service |
| 49 | Tra cứu công khai (module `search`, không cần đăng nhập, chỉ đọc): (a) chi nhánh: mọi dòng `chi_nhanh`; (b) chuyên khoa: chỉ `trang_thai_hoat_dong = 'DangHoatDong'`, chuyên khoa ngừng thì danh sách ẩn và chi tiết trả 404; (c) bác sĩ công khai khi đồng thời tài khoản `BacSi` ở trạng thái `DangHoatDong` (ẩn `ChoKichHoat`, `NgungHoatDong`), chuyên khoa của bác sĩ `DangHoatDong`, và cặp (`chi_nhanh_id`, `dich_vu_kham_id`) còn trong `chi_nhanh_dich_vu_kham`; bác sĩ chưa có lịch làm việc vẫn hiện; (d) mọi số đếm công khai ("N bác sĩ", số chuyên khoa đã có bác sĩ) dùng đúng điều kiện (c) để không lệch danh sách; (e) danh sách chuyên khoa theo chi nhánh chỉ gồm chuyên khoa có ít nhất 1 bác sĩ công khai tại chi nhánh đó, không chọn chi nhánh thì gồm mọi chuyên khoa đang hoạt động kể cả khi chưa có bác sĩ; (f) route công khai không trả cột nhạy cảm (email, số điện thoại, mật khẩu, trạng thái tài khoản); (g) dịch vụ khám chỉ hiện công khai khi có trong `chi_nhanh_dich_vu_kham` (của chi nhánh đang lọc, hoặc của ít nhất một chi nhánh khi không lọc); dịch vụ gắn chuyên khoa (`dich_vu_kham.chuyen_khoa_id`, quy tắc 73) còn phải có chuyên khoa đó `DangHoatDong`, áp cho mọi chỗ công khai kể cả ngữ cảnh chatbot, dịch vụ không gắn chuyên khoa giữ nguyên; nhóm dịch vụ luôn hiện, nhưng nhóm chưa có dịch vụ nào theo điều kiện này được đánh dấu "sắp triển khai" (không có giá, không chọn được); (h) giá khám áp dụng của bác sĩ = giá mặc định của dịch vụ + phụ phí theo hàm chung `computeSurcharge` (quy tắc 11), bộ lọc `giaTu`/`giaDen` (số nguyên đồng ≥ 0, khoảng đóng) so với giá áp dụng này, bộ lọc `diemTu` (0,1–5,0) loại bác sĩ chưa có đánh giá, sắp mặc định kinh nghiệm giảm dần → họ tên → id; (i) đánh giá đang hiển thị (`danh_gia_bac_si.bi_an = 0`) của bác sĩ công khai theo (c) được đọc công khai: điểm trung bình, số lượt, phân bố số sao, và các nhận xét bằng chữ (mới nhất trước) kèm ngày gửi và tên rút gọn của tài khoản đặt lịch ("Nguyễn Văn An" thành "Nguyễn A."); không trả họ tên đầy đủ, email, số điện thoại, mã lịch hay lý do ẩn; bác sĩ không công khai thì 404 (Đại chốt 03 và 04/12/2026, đảo phần nhận xét của Q16 search; mã `search/ratings/public-rating.repository.ts`). `[đề xuất]` — chờ nhóm xác nhận cùng admin Q45; không đổi schema. Mã: `apps/api/src/search/common/public-doctor.sql.ts`, `public-service.sql.ts`, `search/doctors/doctor-list.rules.ts`, B1/B2/B3/B5 của `docs/features/search/PLAN.md`. |
| 50 | Giới tính (`tai_khoan.gioi_tinh` và `ho_so_nguoi_than.gioi_tinh`) chỉ nhận `Nam`, `Nu`, `Khac` (mã ASCII; giao diện hiển thị Nam, Nữ, Khác). `tai_khoan.gioi_tinh` được để trống (như ngày sinh), `ho_so_nguoi_than.gioi_tinh` bắt buộc (`NOT NULL`). | Service kiểm (module `patient`, `patient/validation/gender-policy.ts`); DB không có CHECK nên API là chốt chặn duy nhất. Quyết định Q3 của `docs/features/patient/PLAN.md` (03/11/2026). COMMENT nội tuyến của hai cột trong `clinix_mysql.sql` và migration chưa nêu tập giá trị (`docs/TECH_DEBT.md` dòng 69). |
| 51 | Mối quan hệ của hồ sơ người thân (`ho_so_nguoi_than.moi_quan_he`) đã **chốt đúng 8 giá trị** `Cha`, `Me`, `Vo`, `Chong`, `Con`, `AnhChiEm`, `OngBa`, `Khac` (hiển thị Cha, Mẹ, Vợ, Chồng, Con, Anh/Chị/Em, Ông/Bà, Khác); `Khac` dành cho quan hệ không có trong danh sách. | Do ENUM `moi_quan_he_enum` bảo vệ; service chỉ kiểm lại để trả lỗi trường `MOI_QUAN_HE_KHONG_HOP_LE`. Đã bỏ nhãn `[đề xuất]` ở ghi chú cột trong `clinix.dbml`; COMMENT nội tuyến ở `clinix_mysql.sql` còn nhãn cũ (`docs/TECH_DEBT.md` dòng 69). Quyết định Q15 (03/11/2026). 2.4 HSNT b2 còn chờ bỏ `[đề xuất]` ở repo `TLCN_CLINIX`. |
| 52 | Ngừng sử dụng hồ sơ người thân (use case HSNT, `POST /patient/relatives/:id/deactivate`, patient B5): không xóa thật, chỉ đặt `ho_so_nguoi_than.trang_thai_hieu_luc` = false; không có thao tác "sử dụng lại" (cần dùng lại thì tạo hồ sơ mới). Chỉ chủ hồ sơ (Bệnh nhân) làm được; hồ sơ không có hoặc của người khác đều trả 404 như nhau. Bị chặn (409 `HO_SO_NGUOI_THAN_DANG_CO_LICH_HEN`, kèm danh sách lịch hẹn sắp theo thời gian) khi hồ sơ còn lịch hẹn ở trạng thái `ChoThanhToan`, `DaXacNhan` hoặc `DaTiepDon` (cùng tập "đang hoạt động" của quy tắc 37, hằng `ACTIVE_APPOINTMENT_STATES`); `DaDoiLich` không chặn vì lịch đã được thay bằng lịch mới (lịch mới mới là lịch chặn). Lịch của hồ sơ bản thân (`ho_so_nguoi_than_id` NULL) hoặc của người thân khác không chặn. Chạy trong MỘT giao dịch REPEATABLE READ, khóa theo thứ tự cố định: dòng `benh_nhan` (`SELECT ... FOR UPDATE`, khóa chung với đặt lịch ở quy tắc 37), rồi dòng `ho_so_nguoi_than` (kiểm `trang_thai_hieu_luc` dưới khóa), rồi mới đọc `lich_hen`; không câu đọc thường nào được chạy trước hai câu khóa (dưới REPEATABLE READ câu đọc thường đầu tiên chốt ảnh chụp, nên sẽ không thấy lịch hẹn vừa được đặt xong trong lúc chờ khóa). Đặt lịch khóa theo cùng thứ tự và kiểm `trang_thai_hieu_luc` dưới khóa, hồ sơ đã ngừng thì từ chối đặt. Ngừng hồ sơ đã ngừng thành công và không ghi gì (idempotent). Lịch hẹn cũ (`HoanThanh`, `DaHuy`, `VangMat`, `DaDoiLich`) không bị đổi một cột nào. Quyết định Q10 đến Q13 của PLAN patient (03/11/2026); chi tiết kỹ thuật ở `docs/features/patient/PLAN.md` mục 5.3. | Service (giao dịch); hợp đồng khóa với `booking` ghi ở `apps/api/src/appointments/visit-profile.query.ts` |
| 53 | Tra cứu hồ sơ bệnh nhân của Lễ tân (use case TCBN, `GET /reception/patients`, patient B6): chỉ Lễ tân làm được (Bệnh nhân, Bác sĩ và Quản trị viên, cả hai phạm vi, nhận 403). Phạm vi TOÀN HỆ THỐNG, KHÁC quy tắc 25 (Quản trị viên Chi nhánh chỉ xem Bệnh nhân có lịch hẹn ở chi nhánh mình): Lễ tân không lọc theo chi nhánh của mình hay theo lịch hẹn, và không đọc `le_tan`, `lich_hen`. Tập kết quả: tài khoản `loai_tai_khoan` = `BenhNhan` đã xác minh email (có dòng `benh_nhan`), KỂ CẢ `NgungHoatDong` (kèm trạng thái để Lễ tân biết); không có Bác sĩ, Lễ tân, Quản trị viên, Bệnh nhân chưa xác minh. Từ khoá `q`: chuyển NFC, cắt khoảng trắng ASCII hai đầu, dài 2 đến 100 điểm mã, không chứa ký tự điều khiển hay định dạng (sai là 400 `TU_KHOA_KHONG_HOP_LE`). Khớp CHỨA trên họ tên và email, không phân biệt hoa thường và dấu, riêng chữ `đ`/`Đ` được coi như `d` (gõ `dang` ra `Đặng`); thêm SĐT khi `q` chỉ gồm chữ số sau khi bỏ dấu cách và dấu chấm và còn ít nhất 2 chữ số. `%`, `_`, `!` là ký tự thường (escape bằng `!`). Giới hạn còn lại (TECH_DEBT dòng 80): họ tên lưu dạng NFD không khớp từ khoá ASCII, SĐT dạng `+84` không khớp, từ khoá hai chữ số khớp rất nhiều. Sắp theo họ tên rồi mã tài khoản; phân trang offset (`page` từ 1, `pageSize` mặc định 20, tối đa 100); không khớp ai hoặc trang vượt cuối là 200 với `items` rỗng, không 404. Mỗi dòng trả đúng năm trường: mã tài khoản, họ tên, SĐT, email, trạng thái tài khoản (không có mật khẩu băm, ngày sinh, địa chỉ, số lần vắng). Chi tiết một bệnh nhân (`GET /reception/patients/:id`, patient B7): cũng chỉ Lễ tân làm được, cùng phạm vi toàn hệ thống và cùng tập "ai tra cứu được" như danh sách (tài khoản `BenhNhan` đã xác minh, kể cả `NgungHoatDong`); trả đúng mười trường: họ tên, email, SĐT, giới tính, ngày sinh, địa chỉ, thời điểm tạo tài khoản (chuỗi ISO 8601 UTC, nơi hiển thị đổi sang giờ Việt Nam), trạng thái tài khoản, số lần vắng khám (`benh_nhan.so_lan_no_show`) và danh sách người thân ở CẢ HAI trạng thái hiệu lực, đang dùng trước (mỗi người: họ tên, mối quan hệ, giới tính, ngày sinh, SĐT, trạng thái hiệu lực; không mã nội bộ, không địa chỉ); không có mật khẩu băm, khóa đăng nhập, ví, hồ sơ khám, ảnh, mã tài khoản và "Lịch sử lịch hẹn" (việc của `booking`); id không tồn tại, không phải Bệnh nhân, Bệnh nhân chưa xác minh hay id sai dạng đều là 404 chung, cùng thân. Chỉ đọc (danh sách và chi tiết đều là các câu SELECT, không giao dịch, không khóa) và KHÔNG ghi nhật ký hành động (Q20 = A; TECH_DEBT dòng 79). Quyết định Q16 đến Q20 của PLAN patient (03/11/2026); chi tiết kỹ thuật ở `docs/features/patient/PLAN.md` mục 5.4. | Service (chỉ đọc) |
| 54 | **Sổ cái ví và số dư** (payment P3, bất biến IVT-01 đến IVT-03): `WalletLedger` là nơi DUY NHẤT đổi `vi_noi_bo.so_du`, `so_tien_dang_giu` và ghi `giao_dich_vi`; mọi luồng tiền gọi nó TRONG giao dịch của mình, sau khi đã khoá ví (`FOR UPDATE` theo `benh_nhan_id` hoặc khoá chính). `giao_dich_vi` chỉ thêm, không sửa, không xoá: `so_du` luôn bằng tổng `so_tien` có dấu của ví (số dư đầu 0), `so_du_sau` của mỗi dòng là số dư ngay sau dòng đó. Số khả dụng = `so_du` − `so_tien_dang_giu` (tính khi đọc, không lưu); "không đủ số dư" do service kiểm DƯỚI khoá ví và trả lỗi nghiệp vụ `SO_DU_KHONG_DU` (409), không để `chk_vi_so_du` (3819) làm đường báo lỗi. Giữ và nhả tiền (rút tiền chờ duyệt) không có dòng sổ cái. Tiền tính bằng số nguyên theo đơn vị 0,01 (BigInt), không số thực | Giao dịch ở tầng ứng dụng |
| 55 | **Nạp ví qua cổng** (payment B4; use case "Nạp tiền vào ví"): số tiền nguyên đồng từ 50.000đ đến 2.000.000đ (Q20). IPN kiểm theo thứ tự, dừng ở lỗi đầu và không đổi dữ liệu: chữ ký → có dòng `NapVi` của đúng cổng → số tiền khớp → DƯỚI khoá dòng nạp, dòng đã có kết quả thì chỉ trả lời "đã xử lý" (tín hiệu lặp hay trái kết quả không cộng lần hai). Tín hiệu đầu `ThanhCong`: MỘT giao dịch khoá ví → cộng ví và sổ cái `Nap` → `ThanhCong` kèm `ma_giao_dich_cong` → thông báo; cộng lỗi thì hoàn tác rồi giao dịch thứ hai ghi `ThanhCong` + `ChoDoiSoat` và lần đối soát `so_lan_thu = 0` (ghi bền vững "cổng đã thu tiền"). Chống xử lý trùng giữa hai giao dịch nạp bằng UNIQUE `(phuong_thuc, ma_giao_dich_cong)`; mã cổng vô nghĩa (VNPAY trả `0` khi khách huỷ) lưu NULL để không đụng UNIQUE. Cửa sổ "nạp chờ xác nhận" (90 phút [đề xuất]) chỉ dùng khi HIỂN THỊ; IPN đến muộn vẫn được xử lý | Giao dịch ở tầng ứng dụng |
| 56 | **Đối soát nạp ví chưa cộng** (payment B14, B15; bổ sung quy tắc 42): job chạy mỗi phút chọn giao dịch `ThanhCong` + `ChoDoiSoat` có lần thử lớn nhất < 3, cách lần trước ít nhất 5 phút; mỗi lần là MỘT giao dịch (khoá dòng nạp → kiểm lại → đã có dòng `Nap` thì chỉ đặt `DaDoiSoat`, không cộng → khoá ví → cộng → `DaDoiSoat` → lần thử `ThanhCong`); lỗi thì giao dịch riêng ghi lần thử `ThatBai` với lý do dạng MÃ (không văn bản lỗi gốc). Lần thứ 3 thất bại thì báo mọi Quản trị viên Toàn hệ thống đang hoạt động. Từ đó chỉ Quản trị viên Toàn hệ thống xử lý (`so_lan_thu` ≥ 4, có `nguoi_xu_ly_id`): `Cộng ví` đúng một lần (đã có dòng `Nap` ⇒ 409, hai người cùng bấm chỉ một người thắng) hoặc `Không thể xử lý` kèm lý do 10 đến 255 ký tự (giữ trong hàng đợi, vẫn cộng được sau); cả hai ghi nhật ký `XuLyNapViChuaCong` và thông báo Bệnh nhân trong cùng giao dịch. IPN gửi lại trong lúc `ChoDoiSoat` không cộng (chỉ job hoặc Quản trị viên cộng) | Giao dịch ở tầng ứng dụng |
| 57 | **Thanh toán cọc bằng ví** (payment B5; use case "Thanh toán lịch khám"): chủ lịch lấy từ phiên đăng nhập, số tiền CHỈ là `lich_hen.tien_coc_snapshot` (không nhận từ giao diện). MỘT giao dịch: xác nhận lịch (`confirmPaid` của booking, khoá `lich_hen` theo khoá chính) TRƯỚC khoá ví (tầng 6 trước 7b) → kiểm lại số khả dụng dưới khoá, thiếu thì hoàn tác cả lần xác nhận (lịch vẫn `ChoThanhToan`) → `INSERT giao_dich_thanh_toan` (`ThanhToanLichHen`, `Vi`, `lich_hen_id` = lịch gốc) → sổ cái `ThanhToan` số âm (IVT-05). Chống trừ hai lần THEO TRẠNG THÁI LỊCH dưới khoá: lần hai thấy lịch đã xác nhận thì trả "đã xử lý", không trừ. Mỗi chuỗi đổi lịch tối đa một khoản `Vi` > 0 và một khoản tiền mặt (IVT-07). Cọc 0đ không tạo giao dịch nào | Giao dịch ở tầng ứng dụng |
| 58 | **Rút tiền** (payment B11, B12; chi tiết hoá quy tắc 12): số tiền nguyên đồng ≥ 10.000đ (Q20); mỗi Bệnh nhân tối đa MỘT yêu cầu `ChoDuyet` (kiểm dưới khoá ví); tạo yêu cầu chỉ GIỮ tiền (`so_tien_dang_giu`, IVT-02), không ghi sổ cái. Chỉ Quản trị viên Toàn hệ thống duyệt hoặc từ chối (Chi nhánh 403): khoá yêu cầu (7a) → kiểm lại còn `ChoDuyet` (đã xử lý ⇒ 409 `YEU_CAU_DA_XU_LY`, hai người cùng xử lý chỉ một thắng) → khoá ví (7b) → duyệt: sổ cái `Rut` số âm, giảm cả `so_du` và `so_tien_dang_giu`; từ chối: chỉ giảm `so_tien_dang_giu` → người và thời điểm xử lý → nhật ký `DuyetRutTien`/`TuChoiRutTien` → thông báo, cùng giao dịch. Ghi chú tuỳ chọn ≤ 200 ký tự, không được giống bí mật (cùng bộ kiểm với nhật ký), không có cột riêng: chỉ đi vào thông báo và `chi_tiet_thay_doi.ly_do`. Hệ thống không chuyển khoản ngân hàng | Giao dịch ở tầng ứng dụng |
| 59 | **Hoàn cọc tự động khi huỷ** (payment B8; HCC): tiền hoàn CHỈ về ví (`lich_su_hoan_tien.vi_noi_bo_id` NOT NULL), chỉ cho khoản `ThanhToanLichHen` qua `Vi` của LỊCH GỐC; khoản tiền mặt tại quầy không hoàn qua hệ thống. Số hoàn theo `chinh_sach_hoan_snapshot` của lịch (không hồi tố mốc hiện hành), tối đa = đã thanh toán − tổng đã hoàn `ThanhCong`. Chạy SAU khi việc huỷ đã commit, lỗi hoàn không hoàn tác việc huỷ: mỗi lần thử MỘT giao dịch (khoá khoản 7a → đọc các dòng hoàn → khoá ví 7b → `lich_su_hoan_tien` `TuDong` `ThanhCong` → sổ cái `HoanTien` → thông báo gắn `lich_hen_id`); lỗi thì giao dịch riêng ghi dòng `ThatBai` mang `so_tien` và lý do (lần sau không tính lại số). Tối đa 4 lần cho một khoản (một lần đầu + 3 lần job, cách 5 phút); hết lượt thì báo Quản trị viên Toàn hệ thống xử lý bằng hoàn tiền đặc biệt. UNIQUE `(giao_dich_thanh_toan_id, so_lan_thu)` là lưới thứ hai chống ghi trùng. **Hiện trạng 21/11/2026:** wallet đã có `RefundService`, nhưng booking vẫn dùng bản `Noop` của `REFUND_PORT` (task booking B9, #459), nên huỷ lịch CHƯA tự hoàn tiền | Giao dịch ở tầng ứng dụng |
| 60 | **Hoàn tiền đặc biệt** (payment B13; HDB): chỉ Quản trị viên Toàn hệ thống; chọn MỘT khoản thanh toán qua ví còn hoàn được (tra theo mã lịch hẹn bất kỳ trong chuỗi đổi lịch, quy về lịch gốc). Trần DÙNG CHUNG với hoàn tự động: tổng mọi dòng `ThanhCong` (tự động và đặc biệt) ≤ số đã thanh toán (IVT-06). Mỗi khoản tối đa MỘT dòng `DacBiet` `ThanhCong` (kiểm dưới khoá khoản, DB không có chỉ mục riêng; lần hai ⇒ 409 `DA_HOAN_DAC_BIET`, vượt trần ⇒ 409 `SO_TIEN_HOAN_VUOT_QUA_DA_THANH_TOAN` kèm số còn hoàn được). Lý do bắt buộc 10 đến 255 ký tự, không giống bí mật. MỘT giao dịch: khoá khoản (7a) → khoá ví (7b) → `lich_su_hoan_tien` `DacBiet` → sổ cái `HoanTien` → nhật ký `HoanTienDacBiet` (`loai_doi_tuong = giao_dich_thanh_toan`, chi nhánh của lịch gốc, chỉ số tiền và lý do) → thông báo gắn lịch cuối của chuỗi | Giao dịch ở tầng ứng dụng |
| 61 | **Thứ tự khoá của tiền** (tầng 7 của thứ tự khoá dùng chung, `appointments/locking/lock-order.ts`): 7a = hàng ĐÃ CÓ của `giao_dich_thanh_toan` hoặc `yeu_cau_rut_tien` (`FOR UPDATE` theo khoá chính; một luồng chỉ làm việc trên một giao dịch hoặc một yêu cầu) → 7b = `vi_noi_bo` → 7c = hàng MỚI chèn vào `lich_su_hoan_tien`, `giao_dich_vi`, `lan_doi_soat_nap_vi` (và `INSERT` hàng mới của hai bảng 7a). Khoá ví TRƯỚC mọi `INSERT` vào bảng con của ví (tránh nâng khoá S lên X). Luồng nào cũng chạy trong giao dịch READ COMMITTED, thử lại 1213/1205 tối đa 2 lần; mọi giá trị tính lại trong thân giao dịch | Giao dịch ở tầng ứng dụng |
| 62 | **Thông báo và thư của tiền** (payment B4 đến B17): ghi `thong_bao` bằng giao dịch của chính luồng tiền (cùng commit, cùng hoàn tác). Năm loại có thêm thư (dòng `email_thong_bao` `ChoGui` cùng giao dịch, worker của booking gửi; quy tắc 34): `NapViThatBai`, `HoanCocThanhCong`, `HoanTienDacBiet`, `RutTienDuocDuyet`, `RutTienBiTuChoi`; các loại khác (`NapViThanhCong`, `NapViDaDoiSoat`, `NapViChuaXuLyDuoc`, `RutTienDaGui`, và `NapViCanXuLy`, `HoanCocCanXuLy` gửi Quản trị viên) chỉ trong ứng dụng. `noi_dung` ≤ 500 ký tự, không chứa mã giao dịch cổng, số dư hay lý do nội bộ của Quản trị viên (trừ ghi chú rút tiền, quy tắc 58) | Service |
| 63 | **Số lần tự đổi lịch** (reschedule P1, Q1; use case 2.4.9 b2, b9 và 2.4.30 HĐK): `lich_hen.so_lan_tu_doi_lich` của lịch mới = của lịch cũ + 1 khi Bệnh nhân TỰ đổi; bằng của lịch cũ khi Lễ tân đổi hộ hoặc Lễ tân/Quản trị viên duyệt yêu cầu ngoài chính sách; lịch cũ giữ nguyên; lịch không phải do đổi lịch tạo (và mọi lịch tạo trước P1) = 0. Đạt hạn mức (`so_lan_tu_doi_lich` của lịch cũ >= `cau_hinh_he_thong.so_lan_tu_doi_lich_toi_da`) thì Bệnh nhân không tự đổi được mà gửi yêu cầu ngoài chính sách. Đọc và so trong cùng giao dịch, dưới khoá `lich_hen` của lịch cũ. KHÔNG dùng độ sâu chuỗi để đếm (lệch 2.4.30 và dễ chạm trần của `PaymentChain`) | Service (reschedule B2, B4); DB chỉ ép `>= 0` (quy tắc DB 43) |
| 64 | **Độ dài chuỗi đổi lịch** (reschedule PLAN R4, `[đề xuất]`): chuỗi `lich_hen_truoc_id` nối tiếp dài tối đa `MAX_CHAIN_DEPTH - 1` lịch (hằng của `PaymentChain`); đổi lịch làm chuỗi vượt thì từ chối TRƯỚC khi chạm, vì `PaymentChain` ném lỗi khi quá độ sâu. Mỗi lịch cũ chỉ có MỘT lịch mới: DB đã ép bằng UNIQUE (quy tắc DB 4), service không kiểm lại bằng đọc mà bắt lỗi 1062 thành kết quả có kiểu | Service (reschedule B2, B4) |
| 65 | **Một hội thoại mỗi cặp** (chat P1, B1; 2.4.20 b2, 2.4.21): mỗi (Bệnh nhân, Bác sĩ) hay (Bệnh nhân, chi nhánh) tối đa một `hoi_thoai`. Bảng không có UNIQUE cho cặp (cặp Bác sĩ nằm ở `tai_khoan_hoi_thoai`), nên lõi tìm-hoặc-tạo KHOÁ tài khoản Bệnh nhân trước (câu đầu tiên), rồi tìm theo `nguoi_tao_id`, `loai` và bác sĩ hay `chi_nhanh_id`; chưa có thì chèn hội thoại, thành viên và tin đầu trong CÙNG giao dịch. Một nơi duy nhất chèn `hoi_thoai` (`chat/core/conversation-open.repository.ts`) | Service |
| 66 | **Mã gửi** (chat P1, Q10): mỗi lần gửi mang `ma_gui` do client sinh; gửi lại (mạng chập chờn, socket rồi REST) cùng mã thì trả về tin đã có, không tạo tin thứ hai (UNIQUE quy tắc 46). Mã gửi chỉ có nghĩa theo người gửi | Service |
| 67 | **Thẻ bài viết** (article B1; 2.4.55 b4; PLAN article 5.6, T5, T6): chuẩn hóa tên (bỏ khoảng trắng hai đầu và dấu `#` đầu, NFC, chữ thường, khoảng trắng thành `-`, chỉ chữ cái, chữ số và `-`, 1 đến 50 điểm mã), bỏ trùng trong một yêu cầu rồi mới đếm, tối đa 10 thẻ KHÁC NHAU mỗi bài. Thẻ chưa có thì tự tạo trong CÙNG giao dịch với bài (`INSERT … ON DUPLICATE KEY UPDATE hashtag_id = LAST_INSERT_ID(hashtag_id)`), chèn theo MỘT thứ tự cố định (khóa gập dấu) để hai yêu cầu không khóa chéo nhau. So tên đọc về với tên đã chuẩn hóa: khác (trùng khác dấu theo quy tắc DB 47) thì 409 `THE_TRUNG_KHONG_DAU` kèm tên đang lưu và cả bài không lưu; thẻ đã có nhưng `trang_thai_hoat_dong = false` thì 409 `THE_DA_TAT` khi GẮN MỚI, không tự bật lại (bài đã gắn sẵn thẻ rồi bị tắt mà giữ nguyên thì được). Sửa bài bỏ thẻ chỉ xóa dòng nối, không xóa thẻ | Service (`article/admin/`) |
| 68 | **Nội dung bài viết** (article B1; PLAN article 5.5, T7, MH15): chữ thuần, LƯU NGUYÊN VĂN (không lọc, không thoát HTML ở máy chủ; mọi nơi dùng phải tự coi là chữ thuần); `\r\n` về `\n`, NFC, cấm ký tự điều khiển (trừ xuống dòng và tab) và nửa cặp thay thế lẻ; tối đa 20.000 ký tự (điểm mã) VÀ 60.000 byte UTF-8 (cột `text` chứa tối đa 65.535 byte, đo ở ABD-06). Tiêu đề: trim, gộp khoảng trắng, NFC, 1 đến 255 điểm mã; mô tả ngắn tối đa 500 điểm mã, rỗng thành NULL | Service (`article/common/article-content.rules.ts`) |
| 69 | **Vòng đời bài viết** (article B1; PLAN article 5.3, MH1 đến MH4): ba trạng thái `BanNhap`, `DaXuatBan`, `LuuTruAn`, chuyển tự do giữa chúng (cùng trạng thái thì 200 không đổi gì); tạo mới chỉ `BanNhap` hay `DaXuatBan`; bài ở trạng thái kết quả `DaXuatBan` phải có nội dung (400 `NOI_DUNG_BAT_BUOC_KHI_XUAT_BAN`). `thoi_diem_xuat_ban` đặt MỘT lần ở lần đầu sang `DaXuatBan` (giờ Việt Nam, cắt giây) và giữ nguyên về sau (kể cả lưu trữ rồi xuất bản lại). Chỉ Quản trị viên Toàn hệ thống biên tập; tác giả đặt một lần lúc tạo; khóa hàng bài `FOR UPDATE` khi đổi trạng thái hay sửa; không có thao tác xóa bài | Service (`article/admin/`) |
| 70 | **Ảnh đại diện bài viết** (article B4; PLAN article 5.14, T4, T16; mẫu P7 của chuyên khoa): ảnh tải qua `POST /admin/uploads/article-image` (chỉ Quản trị viên Toàn hệ thống; thư mục Cloudinary riêng `CLOUDINARY_UPLOAD_PREFIX_ARTICLES`, mục đích `BaiViet`). Gắn, thay, gỡ nằm trong CÙNG giao dịch lưu bài, ở tầng khóa CUỐI (hàng bài, rồi các thẻ, rồi hàng ảnh theo thứ tự id tăng dần). Gắn đòi đủ sáu điều, thiếu một thì 400 `ANH_TAI_LEN_KHONG_HOP_LE` và cả bài lẫn thẻ không đổi: ảnh có thật, do CHÍNH người lưu tải lên, mục đích `BaiViet`, `ChuaGan`, đã xác nhận upload, `het_han_gan_luc` còn sau thời điểm lưu (hạn đúng bằng thời điểm lưu là đã hết hạn). Gắn ⇒ ảnh `DaGan`; thay hoặc gỡ ⇒ ảnh cũ `ChoXoa`; không gửi khóa `imageUploadId` ⇒ giữ nguyên; gửi lại đúng ảnh đang gắn ⇒ không ghi gì. Cột cũ `anh_dai_dien` về NULL khi thay hay gỡ; ảnh đọc bằng `COALESCE(anh_tai_len.secure_url, bai_viet.anh_dai_dien)`. **Dọn ảnh KHÔNG được xóa ảnh còn bài viết (hay chuyên khoa) tham chiếu, kiểm ở HAI chỗ** của `UploadRepository`: `claimCleanup` (lúc nhận việc) và `cleanupOwned` (ngay trước khi gọi Cloudinary xóa). Đây là hàng rào duy nhất của ảnh thật: khóa ngoại chỉ chặn bước xóa dòng DB, xảy ra SAU khi ảnh đã mất trên Cloudinary | Service (`common/upload/upload.repository.ts`, `article/admin/`) |
| 71 | **Mô tả nhóm dịch vụ và dịch vụ khám** (search B1-01, B2-01; 01/12/2026): `mo_ta` không bắt buộc. Service cắt khoảng trắng hai đầu (không gộp khoảng trắng hay xuống dòng ở giữa); chuỗi rỗng hay `null` lưu NULL; sửa mà không gửi khóa `moTa` thì giữ nguyên. Tối đa 255 ký tự đếm theo ĐIỂM MÃ (đúng cách MySQL đếm `varchar`; không dùng `MaxLength` của class-validator vì nó bỏ qua ký tự chọn biến thể U+FE0E, U+FE0F): quá thì 400 `DU_LIEU_KHONG_HOP_LE` với mã trường `MO_TA_QUA_DAI`, không phải chuỗi thì `MO_TA_KHONG_HOP_LE`. Quyền ghi là quyền sẵn có của hai đường (Quản trị viên Toàn hệ thống). API công khai trả `moTa` (chuỗi hoặc `null`); giao diện không hiện dòng nào khi `null`; ô tìm `q` không khớp theo mô tả | Service (`admin/service-groups/catalog-description.ts`) |
| 72 | **Ảnh đại diện người dùng** (03/12/2026, đảo Q4 của PLAN patient; cả bốn vai trò): tài khoản lấy từ access token, KHÔNG nhận mã tài khoản từ client. Tải lên `PUT /profile/avatar` (multipart, trường `file`): ảnh JPEG, PNG hoặc WebP tĩnh (nhận diện bằng byte đầu tệp), tối đa 5 MB và 25 triệu điểm ảnh; máy chủ LUÔN mã hóa lại thành WebP cạnh dài tối đa 512 px (không phóng to), tối đa 300 KB, xoay đúng chiều và bỏ hết metadata (EXIF, GPS, XMP, ICC). Mỗi tài khoản một lượt tải đang chạy và 5 lượt trong 10 phút [đề xuất], đếm trong bộ nhớ của tiến trình (429 `TAI_ANH_QUA_NHIEU` kèm `Retry-After`); lượt hỏng ở bước xử lý hay gọi Cloudinary vẫn tính, tệp bị chặn ngay lúc nhận (quá 5 MB, sai trường) thì không. Thư mục Cloudinary riêng `CLOUDINARY_UPLOAD_PREFIX_AVATARS`, mục đích `AnhDaiDien`. Gắn nằm trong một giao dịch: ảnh mới `DaGan`, ảnh cũ `ChoXoa`, cột cũ `anh_dai_dien` về NULL. Bỏ ảnh (`DELETE /profile/avatar`) gỡ tham chiếu và chuyển ảnh cũ sang `ChoXoa`; gọi lại khi không có ảnh vẫn thành công. Xem ảnh của mình qua `GET /profile/avatar` (máy chủ tải rồi trả byte, `Cache-Control: private, no-store`; chưa có ảnh thì 204); `GET /profile` trả `anhDaiDien` = `"profile/avatar"` hoặc `null`, KHÔNG BAO GIỜ trả URL Cloudinary hay mã ảnh. Chỉ ảnh Bác sĩ được công khai (quyết định 03/12/2026, ADR 0008 phần bổ sung): `GET /public/doctors` và `GET /public/doctors/:id` trả `anhDaiDien` là link Cloudinary hoặc `null`, chỉ cho Bác sĩ đủ điều kiện công khai; hồ sơ Bác sĩ của Admin trả cùng link và giữ phạm vi chi nhánh. Link đã lưu còn mở được chừng nào ảnh còn gắn, kể cả khi Bác sĩ ngừng công khai. Ảnh của Bệnh nhân, Lễ tân, Quản trị viên KHÔNG BAO GIỜ ra API công khai. Dọn ảnh KHÔNG xóa ảnh còn chuyên khoa, bài viết hoặc tài khoản tham chiếu (kiểm lúc nhận việc và ngay trước khi xóa trên Cloudinary). Không ghi nhật ký quản trị | `PUT`, `DELETE`, `GET /profile/avatar`; `common/upload` | Service |
| 73 | **Dịch vụ khám theo chuyên khoa** (10/12/2026): `dich_vu_kham.chuyen_khoa_id` NULL = bác sĩ mọi chuyên khoa được nhận (ví dụ khám tổng quát); khác NULL = chỉ bác sĩ có `bac_si.chuyen_khoa_id` trùng được lấy làm dịch vụ khám chính. Kiểm ở service: (a) tạo tài khoản bác sĩ và sửa hồ sơ (khi đổi dịch vụ hoặc đổi chuyên khoa), lệch thì 400 `DICH_VU_KHAC_CHUYEN_KHOA`; đọc cột này `FOR SHARE` trên dòng dịch vụ; (b) đặt hay đổi chuyên khoa của dịch vụ: chuyên khoa phải đang hoạt động (400 `CHUYEN_KHOA_KHONG_HOP_LE`) và không còn bác sĩ khoa khác đang gán dịch vụ đó, kể cả tài khoản chờ kích hoạt hay đã khóa (409 `CHUYEN_KHOA_DICH_VU_DANG_DUNG`); bỏ về NULL luôn được. Một chuyên khoa có thể có nhiều dịch vụ (không có luật 1 chuyên khoa = 1 dịch vụ). Phía bệnh nhân vẫn chọn dịch vụ rồi lọc bác sĩ theo dịch vụ; riêng dịch vụ của chuyên khoa đã ngừng thì ẩn ở mọi chỗ công khai (quy tắc 49(g)). Database không ép được luật chéo hai bảng này. |

## 3. Chuyển đổi từ DB tạo bằng bản trước (17/10/2026 đợt 1)

Hiện repo chưa có `apps/api` hay migration và chưa có DB dùng thật, nên **chỉ cần tạo lại từ `clinix_mysql.sql`**. Nếu đã có DB tạo từ bản cũ và có dữ liệu cần giữ, đi theo thứ tự dưới đây (chạy từng bước, kiểm tra trước khi sang bước sau; không xoá dữ liệu):

1. **Xem trước các tài khoản bị ảnh hưởng** (nhân sự tạo theo luồng mật khẩu tạm, chưa từng đổi mật khẩu):
   `SELECT tai_khoan_id, email, loai_tai_khoan, trang_thai FROM tai_khoan WHERE bat_buoc_doi_mat_khau = true;`
2. **Mở rộng cột** (an toàn với dữ liệu cũ):
   ```sql
   ALTER TABLE tai_khoan MODIFY mat_khau_bam varchar(255) NULL;
   ALTER TABLE tai_khoan MODIFY trang_thai ENUM('ChoKichHoat','DangHoatDong','NgungHoatDong') NOT NULL DEFAULT 'DangHoatDong';
   ALTER TABLE ma_xac_thuc ADD COLUMN da_gui_luc datetime NULL, ADD COLUMN thu_hoi_luc datetime NULL,
     ADD COLUMN kich_hoat_dang_hieu_luc bigint GENERATED ALWAYS AS (IF(loai = 'KichHoatNhanSu' AND da_gui_luc IS NOT NULL AND thu_hoi_luc IS NULL AND da_dung_luc IS NULL, tai_khoan_id, NULL)) STORED UNIQUE;
   ```
3. **Chuyển nhân sự còn mật khẩu tạm** (hàng ở bước 1): mật khẩu tạm đã bị loại bỏ nên các tài khoản này phải quay về Chờ kích hoạt; tài khoản đã đổi mật khẩu (`bat_buoc_doi_mat_khau = false`) giữ nguyên Đang hoạt động.
   ```sql
   UPDATE tai_khoan SET trang_thai = 'ChoKichHoat', mat_khau_bam = NULL
   WHERE bat_buoc_doi_mat_khau = true AND loai_tai_khoan <> 'BenhNhan';
   ```
   Câu lệnh áp dụng cả nhân sự đang `NgungHoatDong` còn mật khẩu tạm (để mật khẩu tạm không còn hiệu lực khi mở khoá); những tài khoản này mất trạng thái khoá, nhóm cân nhắc khoá lại bằng tay sau khi kích hoạt. Sau đó Quản trị viên dùng "Gửi lại liên kết kích hoạt" cho từng tài khoản. Nếu cần giữ mật khẩu tạm đã hỏng làm bằng chứng, sao chép sang bảng lưu trước khi chạy.
4. **Kiểm tra dữ liệu trước khi bật CHECK**: không còn `DangHoatDong` với `mat_khau_bam IS NULL`, không còn `BenhNhan` ở `ChoKichHoat`; rồi thêm bốn CHECK trong `clinix_mysql.sql` (`chk_tai_khoan_mat_khau`, `chk_tai_khoan_cho_kich_hoat_nhan_su`, `chk_ma_xac_thuc_dung_hoac_thu_hoi`, `chk_ma_xac_thuc_kich_hoat_da_gui`).
5. **Tạo chỉ mục** `lich_hen_index_chi_nhanh_benh_nhan`; **cuối cùng** mới `ALTER TABLE tai_khoan DROP COLUMN bat_buoc_doi_mat_khau;` (sau khi bước 3 xong và không còn code đọc cột này).
6. Tài khoản **Bệnh nhân** hiện có không bị ảnh hưởng: đều có `mat_khau_bam` NOT NULL, `trang_thai` DangHoatDong/NgungHoatDong, đã thoả cả hai CHECK; cột `bat_buoc_doi_mat_khau` của họ luôn false.

## 4. Chuyển đổi sang lịch hoạt động theo từng thứ của chi nhánh (18/10/2026)

> Cập nhật 19/10/2026: cấu trúc giờ của bảng `chi_nhanh_lich_hoat_dong` đã đổi từ một cặp mở–đóng sang hai khoảng nhận khám. Mục này giữ nguyên để chuyển DB bản 17/10/2026 sang bản 18/10/2026; sau khi làm xong mục này, DB còn phải làm tiếp mục 8 để có cấu trúc hiện hành.

Repo hiện chưa có `apps/api`, migration hay DB dùng thật, nên **chỉ cần tạo lại từ `clinix_mysql.sql`**. Nếu đã có DB từ bản 17/10/2026 (đã làm xong mục 3) và có dữ liệu cần giữ, đi theo thứ tự dưới đây, từng bước, kiểm tra xong mới sang bước sau. **Không có bước nào tự suy ra chi nhánh nào nghỉ ngày nào**: bản cũ chỉ lưu một cặp giờ mở/đóng chung cho mọi ngày, nên ngày nghỉ của từng chi nhánh là **[cần điền]**, do nhóm/chủ phòng khám xác nhận trước ở bước 3. Chỉ có dữ liệu mẫu giao diện (Figma Make) ghi "Thứ 2–6: 7:30–17:00, Thứ 7: 7:30–12:00, Chủ nhật: Nghỉ" cho cả phòng khám; đó là văn bản minh họa chung, không phải dữ liệu từng chi nhánh, nên **không dùng để tự điền**.

**Bước 1 — Tạo đối tượng mới** (không đổi dữ liệu cũ): chạy NGUYÊN VĂN từ `clinix_mysql.sql` các câu lệnh `CREATE TABLE` của 3 bảng `yeu_cau_thay_doi_chi_nhanh`, `yeu_cau_thay_doi_chi_nhanh_lich_hen`, `email_thong_bao`, và tạo `chi_nhanh_lich_hoat_dong` theo cấu trúc ngày 18/10/2026 (MỘT khoảng mở–đóng mỗi ngày; cấu trúc hiện hành là mục 8) bằng khối `buoc1b` ngay dưới (chạy trước các chỉ mục và khóa ngoại); 5 chỉ mục `thong_bao_index_yeu_cau_chi_nhanh`, `email_thong_bao_index_trang_thai`, `yeu_cau_thay_doi_chi_nhanh_index_chi_nhanh`, `yeu_cau_thay_doi_chi_nhanh_index_hieu_luc`, `yeu_cau_thay_doi_chi_nhanh_lich_hen_index_lich_hen`; các `ADD FOREIGN KEY` và các `ADD CONSTRAINT ... CHECK` từ file (`chk_lich_hoat_dong_thu`, `chk_yc_chi_nhanh_noi_dung`, `chk_yc_chi_nhanh_xu_ly`, `chk_email_thong_bao_ket_qua`; `chk_lich_hoat_dong_gio` của bản 18/10 nằm trong khối `buoc1b`) của các bảng đó. Riêng bảng đã có `thong_bao` thì thêm cột TRƯỚC khi tạo chỉ mục và khóa ngoại (câu lệnh `COMMENT` của cột/bảng là tùy chọn, chạy lại các dòng `COMMENT` trong file SQL nếu muốn khớp lời giải thích):

```sql buoc1
ALTER TABLE thong_bao ADD COLUMN yeu_cau_thay_doi_chi_nhanh_id bigint NULL AFTER trang_thai_doc;
```

```sql buoc1b
CREATE TABLE chi_nhanh_lich_hoat_dong (
  chi_nhanh_id bigint,
  thu_trong_tuan tinyint,
  hoat_dong boolean NOT NULL,
  gio_mo_cua time,
  gio_dong_cua time,
  PRIMARY KEY (chi_nhanh_id, thu_trong_tuan)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
ALTER TABLE chi_nhanh_lich_hoat_dong ADD CONSTRAINT chk_lich_hoat_dong_gio CHECK (
    (hoat_dong = 1 AND gio_mo_cua IS NOT NULL AND gio_dong_cua IS NOT NULL AND gio_mo_cua < gio_dong_cua)
 OR (hoat_dong = 0 AND gio_mo_cua IS NULL AND gio_dong_cua IS NULL)
);
```

**Bước 2 — Xem hiện trạng**: danh sách chi nhánh kèm giờ chung cũ, để nhóm xác nhận ngày hoạt động của từng chi nhánh:

```sql buoc2
SELECT chi_nhanh_id, ten, gio_mo_cua, gio_dong_cua FROM chi_nhanh ORDER BY chi_nhanh_id;
```

**Bước 3 — Nhập lịch hoạt động** (đủ 7 dòng cho MỖI chi nhánh). Không chạy khi chưa có xác nhận. Nếu nhóm xác nhận chi nhánh `:cn` hoạt động đúng các thứ `:cac_thu_hoat_dong` (ví dụ `1,2,3,4,5,6`, **[cần điền cho từng chi nhánh]**) và vẫn dùng giờ chung cũ cho các ngày đó, dùng câu lệnh dưới (các thứ còn lại tự thành ngày nghỉ, không có giờ). Nếu giờ khác nhau theo thứ, tự viết 7 dòng `INSERT` với giờ đã xác nhận.

```sql buoc3
INSERT INTO chi_nhanh_lich_hoat_dong (chi_nhanh_id, thu_trong_tuan, hoat_dong, gio_mo_cua, gio_dong_cua)
SELECT c.chi_nhanh_id, d.thu, d.thu IN (:cac_thu_hoat_dong),
       IF(d.thu IN (:cac_thu_hoat_dong), c.gio_mo_cua, NULL), IF(d.thu IN (:cac_thu_hoat_dong), c.gio_dong_cua, NULL)
FROM chi_nhanh c
JOIN (SELECT 1 AS thu UNION ALL SELECT 2 UNION ALL SELECT 3 UNION ALL SELECT 4 UNION ALL SELECT 5 UNION ALL SELECT 6 UNION ALL SELECT 7) d
WHERE c.chi_nhanh_id = :cn;
```

**Bước 4 — Kiểm tra trước khi bỏ cột cũ.** 4a phải trả về 0 dòng (mọi chi nhánh đủ 7 dòng). 4b liệt kê dữ liệu tương lai đang vi phạm lịch mới (lịch làm việc vào ngày nghỉ, khung giờ ngoài giờ, lịch hẹn Chờ thanh toán/Đã xác nhận bị ảnh hưởng; `:thoi_luong_phut` là thời lượng khung giờ); mỗi dòng phải được xử lý trước khi bật nhận đặt lịch theo lịch mới, cách xử lý [cần điền]:

```sql buoc4a
SELECT c.chi_nhanh_id, c.ten FROM chi_nhanh c
WHERE (SELECT COUNT(*) FROM chi_nhanh_lich_hoat_dong l WHERE l.chi_nhanh_id = c.chi_nhanh_id) <> 7;
```

```sql buoc4b1
SELECT v.lich_lam_viec_id, v.chi_nhanh_id, v.ngay FROM lich_lam_viec v
LEFT JOIN chi_nhanh_lich_hoat_dong l ON l.chi_nhanh_id = v.chi_nhanh_id AND l.thu_trong_tuan = WEEKDAY(v.ngay) + 1
WHERE v.ngay >= CURDATE() AND (l.chi_nhanh_id IS NULL OR l.hoat_dong = 0);
```

```sql buoc4b2
SELECT kg.khung_gio_id, v.chi_nhanh_id, kg.ngay_gio FROM khung_gio kg
JOIN lich_lam_viec v ON v.lich_lam_viec_id = kg.lich_lam_viec_id
JOIN chi_nhanh_lich_hoat_dong l ON l.chi_nhanh_id = v.chi_nhanh_id AND l.thu_trong_tuan = WEEKDAY(kg.ngay_gio) + 1 AND l.hoat_dong = 1
WHERE kg.ngay_gio >= NOW() AND (TIME(kg.ngay_gio) < l.gio_mo_cua OR ADDTIME(TIME(kg.ngay_gio), SEC_TO_TIME(:thoi_luong_phut * 60)) > l.gio_dong_cua);
```

```sql buoc4b3
SELECT lh.lich_hen_id, lh.chi_nhanh_id, lh.thoi_gian FROM lich_hen lh
JOIN dich_vu_kham d ON d.dich_vu_kham_id = lh.dich_vu_kham_id
LEFT JOIN chi_nhanh_lich_hoat_dong l ON l.chi_nhanh_id = lh.chi_nhanh_id AND l.thu_trong_tuan = WEEKDAY(lh.thoi_gian) + 1
WHERE lh.trang_thai IN ('ChoThanhToan', 'DaXacNhan') AND lh.thoi_gian >= NOW()
  AND (l.chi_nhanh_id IS NULL OR l.hoat_dong = 0 OR TIME(lh.thoi_gian) < l.gio_mo_cua
       OR ADDTIME(TIME(lh.thoi_gian), SEC_TO_TIME(d.thoi_luong * 60)) > l.gio_dong_cua);
```

**Bước 5 — Bỏ cột giờ chung cũ** (CUỐI CÙNG, chỉ khi 4a trả về 0 dòng và không còn mã nào đọc `chi_nhanh.gio_mo_cua`/`gio_dong_cua`; đây là bước không hoàn tác được, sao lưu trước):

```sql buoc5
ALTER TABLE chi_nhanh DROP COLUMN gio_mo_cua, DROP COLUMN gio_dong_cua;
```

`thong_bao` hiện có không bị ảnh hưởng (cột mới để trống, chỉ mục UNIQUE bỏ qua NULL); `cau_hinh_he_thong.so_ngay_bao_truoc_doi_gio_lam` đã có từ trước, giá trị vẫn là [cần điền].

## 5. Chuyển đổi và khởi tạo cấu hình hệ thống (18/10/2026, đợt 2)

Thay đổi: bỏ ba cột `thoi_luong_khung_gio_mac_dinh`, `so_ngay_dat_truoc_toi_da`, `bac_si_uu_tien_id` (kèm khóa ngoại) khỏi `cau_hinh_he_thong`; đổi tên `so_lich_hen_toi_da_moi_tk` thành `so_lich_hen_toi_da_moi_ho_so` (đổi NGHĨA: từ mỗi tài khoản sang mỗi hồ sơ đi khám); thêm bảng `nhac_lich_hen`; thêm giá trị `CapNhatCauHinh` / `cau_hinh_he_thong` cho `nhat_ky_hanh_dong` kèm CHECK; thay khóa ngoại đơn `lich_hen.ho_so_nguoi_than_id` bằng khóa ngoại kép `(ho_so_nguoi_than_id, benh_nhan_id)`; thêm hai CHECK cho `cau_hinh_he_thong`.

### 5.1. Chuyển đổi DB đang ở bản đợt 1 ngày 18/10/2026

Repo chưa có `apps/api`, migration hay DB dùng thật, nên **chỉ cần tạo lại từ `clinix_mysql.sql`**. Nếu đã có DB đợt 1 (đã làm xong mục 3 và 4) và có dữ liệu cần giữ, đi theo thứ tự dưới đây, từng bước, kiểm tra xong mới sang bước sau. Bước 1 đến 6 không xóa dữ liệu; **bước 7 bỏ cột là bước KHÔNG hoàn tác**, sao lưu (`mysqldump`) trước. Các câu `CREATE`/`ADD CONSTRAINT` ở bước 3, 5, 6 chạy NGUYÊN VĂN từ `clinix_mysql.sql` (câu `COMMENT` của cột/bảng là tùy chọn, chạy lại các dòng `COMMENT` trong file SQL nếu muốn khớp lời giải thích).

**Bước 1 — Ghi lại giá trị cũ** trước khi bỏ cột (lưu kết quả vào biên bản). Ba cột bị bỏ không còn tham số tương ứng nên không chuyển giá trị đi đâu. Giá trị `so_lich_hen_toi_da_moi_tk` hiện có được giữ lại khi đổi tên nhưng nghĩa đã đổi, nên **phải được nhóm xác nhận lại [cần điền]**:

```sql cfg1
SELECT id, thoi_luong_khung_gio_mac_dinh, so_ngay_dat_truoc_toi_da, so_lich_hen_toi_da_moi_tk, bac_si_uu_tien_id FROM cau_hinh_he_thong;
```

**Bước 2 — Kiểm tra điều kiện của khóa ngoại kép.** Phải trả về 0 dòng (không có lịch hẹn gắn với hồ sơ người thân của bệnh nhân khác); nếu có, sửa dữ liệu (do nhóm quyết) rồi mới sang bước 4:

```sql cfg2
SELECT lh.lich_hen_id, lh.benh_nhan_id, lh.ho_so_nguoi_than_id FROM lich_hen lh
JOIN ho_so_nguoi_than h ON h.ho_so_nguoi_than_id = lh.ho_so_nguoi_than_id
WHERE h.benh_nhan_id <> lh.benh_nhan_id;
```

**Bước 3 — Tạo đối tượng mới** (chỉ thêm): `CREATE TABLE nhac_lich_hen`; các chỉ mục `ho_so_nguoi_than_index_chu_so_huu`, `lich_hen_index_ho_so_benh_nhan_trang_thai`, `nhac_lich_hen_index_trang_thai`; khóa ngoại của `nhac_lich_hen`; CHECK `chk_nhac_lich_hen_moc`, `chk_nhac_lich_hen_ket_qua`.

**Bước 4 — Thay khóa ngoại của `lich_hen`.** Tên khóa ngoại cũ do MySQL tự đặt nên tra trước (4a), rồi thay trong MỘT câu lệnh (4b), thay `:ten_fk_ho_so` bằng tên tra được:

```sql cfg4a
SELECT CONSTRAINT_NAME FROM information_schema.KEY_COLUMN_USAGE
WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'lich_hen' AND COLUMN_NAME = 'ho_so_nguoi_than_id' AND REFERENCED_TABLE_NAME = 'ho_so_nguoi_than';
```

```sql cfg4b
ALTER TABLE lich_hen DROP FOREIGN KEY `:ten_fk_ho_so`,
  ADD CONSTRAINT `fk_lich_hen_ho_so_chu_so_huu` FOREIGN KEY (`ho_so_nguoi_than_id`, `benh_nhan_id`) REFERENCES `ho_so_nguoi_than` (`ho_so_nguoi_than_id`, `benh_nhan_id`);
```

**Bước 5 — Nhật ký hành động**: thêm giá trị vào hai enum (thêm CUỐI danh sách nên không đổi giá trị đã lưu) rồi thêm CHECK `chk_nhat_ky_cap_nhat_cau_hinh` (nguyên văn từ `clinix_mysql.sql`; dữ liệu cũ không có `CapNhatCauHinh` nên không thể vi phạm):

```sql cfg5
ALTER TABLE nhat_ky_hanh_dong
  MODIFY `hanh_dong` ENUM ('DoiQuyen', 'OverrideLichHen', 'HoanTienDacBiet', 'DoiChiNhanhBacSi', 'ChinhNoShow', 'AnDanhGia', 'XuLyDoiLichNgoaiChinhSach', 'SuaGhiChuKham', 'BacSiHuyDotXuat', 'CapNhatCauHinh') NOT NULL,
  MODIFY `loai_doi_tuong` ENUM ('tai_khoan', 'benh_nhan', 'lich_hen', 'ho_so_kham', 'danh_gia_bac_si', 'giao_dich_thanh_toan', 'yeu_cau_doi_lich_ngoai_chinh_sach', 'cau_hinh_he_thong') NOT NULL COMMENT 'Bảng bị tác động';
```

**Bước 6 — Cấu hình**: đổi tên cột rồi thêm hai CHECK `chk_cau_hinh_gia_tri`, `chk_cau_hinh_nhac_lich` (nguyên văn từ `clinix_mysql.sql`). Nếu dòng cấu hình hiện có vi phạm, MySQL báo lỗi 3819 và không đổi gì: sửa giá trị (do nhóm quyết) rồi chạy lại:

```sql cfg6
ALTER TABLE cau_hinh_he_thong RENAME COLUMN so_lich_hen_toi_da_moi_tk TO so_lich_hen_toi_da_moi_ho_so;
```

Sau bước 6, liệt kê hồ sơ đi khám đang vượt giới hạn mới bằng truy vấn mẫu "hồ sơ đi khám đang vượt giới hạn" cuối `clinix_mysql.sql` (lịch hẹn đã đặt giữ nguyên, giới hạn chỉ chặn lần đặt mới).

**Bước 7 — Bỏ cột và khóa ngoại cũ (CUỐI CÙNG, không hoàn tác)**, chỉ khi không còn mã nào đọc ba cột này. Tra tên khóa ngoại (7a), thay `:ten_fk_uu_tien` rồi chạy 7b:

```sql cfg7a
SELECT CONSTRAINT_NAME FROM information_schema.KEY_COLUMN_USAGE
WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'cau_hinh_he_thong' AND COLUMN_NAME = 'bac_si_uu_tien_id' AND REFERENCED_TABLE_NAME IS NOT NULL;
```

```sql cfg7b
ALTER TABLE cau_hinh_he_thong DROP FOREIGN KEY `:ten_fk_uu_tien`;
ALTER TABLE cau_hinh_he_thong DROP COLUMN bac_si_uu_tien_id, DROP COLUMN so_ngay_dat_truoc_toi_da, DROP COLUMN thoi_luong_khung_gio_mac_dinh;
```

Dừng giữa chừng trước bước 7 vẫn an toàn: các bước 1 đến 6 chỉ thêm hoặc đổi tên (mã đang đọc `so_lich_hen_toi_da_moi_tk` phải đổi sang tên mới).

### 5.2. Khởi tạo dòng cấu hình (DB mới, hoặc DB chưa có dòng)

`clinix_mysql.sql` **không** chèn dòng cấu hình. Lý do: bảy cột có giá trị phải do nhóm quyết còn `[cần điền]`; nếu file schema tự chèn số liệu thì số đó sẽ trở thành quyết định ngầm. Do đó cột `NOT NULL` chưa chốt không có `DEFAULT` (thiếu giá trị thì `INSERT` báo lỗi 1364) và dịch vụ từ chối chức năng cần cấu hình khi chưa có dòng (quy tắc service 35).

Cách khởi tạo an toàn [đề xuất]:

1. Nhóm điền bảng quyết định dưới đây; cột nào còn `[cần điền]` thì CHƯA chạy mẫu `INSERT`.

| Cột | Trạng thái | Ghi chú |
|---|---|---|
| `so_lich_hen_toi_da_moi_ho_so` | [cần điền] | đặc tả đang ghi 3 [đề xuất], chưa chốt; nghĩa mới: mỗi hồ sơ đi khám |
| `so_lan_tu_doi_lich_toi_da` | [cần điền] | 2.4 đang ghi 2, chưa có xác nhận là giá trị chính thức |
| `check_in_truoc_phut`, `check_in_sau_phut` | [cần điền] | phút; nghĩa ở quy tắc service 40 |
| `so_ngay_bao_truoc_doi_gio_lam` | [cần điền] | ngày |
| `trong_so_w1`, `trong_so_w2` | [cần điền] | `Phan_Loai` ghi đề xuất 0,6 và 0,4, chưa chốt |
| `thoi_gian_giu_cho`, `thoi_han_phan_hoi_loi_moi`, `so_muc_cho_toi_da`, `nguong_no_show`, `thoi_diem_nhac_lich` | [đề xuất] đã có DEFAULT trong schema | bỏ qua cột trong `INSERT` = nhận đúng giá trị [đề xuất] đó; muốn khác thì thêm cột vào danh sách |

2. Khi đủ giá trị, thay các `:tham_so` trong mẫu rồi chạy MỘT lần (dùng `INSERT` thường, không `ON DUPLICATE`: chạy lần hai báo trùng khóa 1062 chứ không ghi đè):

```sql cfg_seed
INSERT INTO cau_hinh_he_thong
  (id, so_lich_hen_toi_da_moi_ho_so, so_lan_tu_doi_lich_toi_da, check_in_truoc_phut, check_in_sau_phut, so_ngay_bao_truoc_doi_gio_lam, trong_so_w1, trong_so_w2)
VALUES
  (1, :so_lich_hen_toi_da_moi_ho_so, :so_lan_tu_doi_lich_toi_da, :check_in_truoc_phut, :check_in_sau_phut, :so_ngay_bao_truoc_doi_gio_lam, :trong_so_w1, :trong_so_w2);
```

3. Kiểm tra, phải trả về 1:

```sql cfg_kiem_tra
SELECT COUNT(*) FROM cau_hinh_he_thong WHERE id = 1;
```

4. Từ đó mọi thay đổi đi qua 2.4.42 (kèm nhật ký, quy tắc service 36), không sửa tay bằng SQL.
5. Các giá trị trong bộ test (`tools/csdl_tests_2026-10-17/`) là **dữ liệu thử** để chạy kiểm tra, không phải quyết định; không sao chép sang dữ liệu thật.
6. [đề xuất] tài khoản ứng dụng không có quyền `DELETE` trên `cau_hinh_he_thong` (xóa dòng duy nhất làm hệ thống tự từ chối mọi chức năng cần cấu hình). Chưa dùng trigger vì không cần thiết ở quy mô hiện tại.

## 6. Chuyển đổi phụ phí bác sĩ sang mã chức danh 7 mức (19/10/2026)

Thay đổi: thêm cột `bac_si.chuc_danh` (7 mức) bên cạnh `bac_si.hoc_vi` (5 mức, giữ cho điểm xếp hạng AI); `phu_phi_bac_si` đổi cột `hoc_vi` thành `chuc_danh`, thêm `ap_dung`; thêm CHECK `chk_bac_si_kinh_nghiem`, `chk_bac_si_chuc_danh_hoc_vi`, `chk_phu_phi_bac_si_gia_tri`; khóa duy nhất của bảng phụ phí đổi thành `(chuc_danh, so_nam_kinh_nghiem_tu)`. Repo chưa có `apps/api`, migration hay DB dùng thật nên **chỉ cần tạo lại từ `clinix_mysql.sql`**. Nếu đã có DB ở bản 18/10/2026 (đã làm xong mục 5) và có dữ liệu cần giữ, đi theo thứ tự dưới đây, từng bước, kiểm tra xong mới sang bước sau. **Bước 4 bỏ cột `hoc_vi` của `phu_phi_bac_si` không hoàn tác**: sao lưu (`mysqldump`) trước.

**Ánh xạ khi chuyển đổi (một chiều, không suy đoán):** học vị cũ → chức danh: BS → `BS`, ThS → `ThS_BS`, TS → `TS_BS`, PGS → `PGS_TS_BS`, GS → `GS_TS_BS`. Học vị cũ KHÔNG cho biết bác sĩ có chuyên khoa I/II hay không nên **không có bác sĩ nào tự thành `BS_CKI`/`BS_CKII`**; những bác sĩ này do Quản trị viên sửa chức danh bằng tay sau chuyển đổi [cần điền: danh sách]. Mỗi quy tắc phụ phí cũ được gán cho chức danh tương ứng (cùng ánh xạ) và giữ nguyên giá, mốc năm; vì ánh xạ này đơn ánh nên khóa duy nhất mới không thể bị vi phạm. Quy tắc cũ đều nhận `ap_dung` = true (đang có hiệu lực thì vẫn có hiệu lực) [đề xuất]. Khi bác sĩ CKI/CKII được đổi chức danh sang `BS_CKI`/`BS_CKII`, phụ phí của họ tính theo quy tắc của chức danh mới (chưa có quy tắc thì bằng 0) cho các lịch ĐẶT MỚI; lịch đã đặt giữ nguyên `gia_snapshot`.

**Bước 1 — Xem hiện trạng** (lưu kết quả vào biên bản):

```sql pp1
SELECT hoc_vi, COUNT(*) AS so_bac_si FROM bac_si GROUP BY hoc_vi;
SELECT phu_phi_bac_si_id, hoc_vi, so_nam_kinh_nghiem_tu, phu_phi FROM phu_phi_bac_si ORDER BY hoc_vi, so_nam_kinh_nghiem_tu;
```

**Bước 2 — Thêm `chuc_danh` cho bác sĩ** (thêm cột cho phép NULL, điền theo ánh xạ, rồi mới đặt NOT NULL; cột `hoc_vi` giữ nguyên):

```sql pp2
ALTER TABLE bac_si ADD COLUMN chuc_danh ENUM ('BS', 'BS_CKI', 'BS_CKII', 'ThS_BS', 'TS_BS', 'PGS_TS_BS', 'GS_TS_BS') NULL AFTER hoc_vi;
UPDATE bac_si SET chuc_danh = CASE hoc_vi WHEN 'BS' THEN 'BS' WHEN 'ThS' THEN 'ThS_BS' WHEN 'TS' THEN 'TS_BS' WHEN 'PGS' THEN 'PGS_TS_BS' WHEN 'GS' THEN 'GS_TS_BS' END;
ALTER TABLE bac_si MODIFY chuc_danh ENUM ('BS', 'BS_CKI', 'BS_CKII', 'ThS_BS', 'TS_BS', 'PGS_TS_BS', 'GS_TS_BS') NOT NULL;
```

**Bước 3 — Thêm `chuc_danh` và `ap_dung` cho bảng phụ phí, đổi khóa duy nhất** (cột `hoc_vi` của bảng phụ phí chưa bỏ):

```sql pp3
ALTER TABLE phu_phi_bac_si ADD COLUMN chuc_danh ENUM ('BS', 'BS_CKI', 'BS_CKII', 'ThS_BS', 'TS_BS', 'PGS_TS_BS', 'GS_TS_BS') NULL AFTER phu_phi_bac_si_id, ADD COLUMN ap_dung boolean NOT NULL DEFAULT true;
UPDATE phu_phi_bac_si SET chuc_danh = CASE hoc_vi WHEN 'BS' THEN 'BS' WHEN 'ThS' THEN 'ThS_BS' WHEN 'TS' THEN 'TS_BS' WHEN 'PGS' THEN 'PGS_TS_BS' WHEN 'GS' THEN 'GS_TS_BS' END;
ALTER TABLE phu_phi_bac_si MODIFY chuc_danh ENUM ('BS', 'BS_CKI', 'BS_CKII', 'ThS_BS', 'TS_BS', 'PGS_TS_BS', 'GS_TS_BS') NOT NULL;
ALTER TABLE phu_phi_bac_si DROP INDEX phu_phi_bac_si_index_2;
CREATE UNIQUE INDEX phu_phi_bac_si_index_2 ON phu_phi_bac_si (chuc_danh, so_nam_kinh_nghiem_tu);
```

**Bước 4 — Thêm 3 CHECK** (nguyên văn từ `clinix_mysql.sql`: `chk_bac_si_kinh_nghiem`, `chk_bac_si_chuc_danh_hoc_vi`, `chk_phu_phi_bac_si_gia_tri`). Nếu dữ liệu hiện có vi phạm (vd. số năm âm, giá âm), MySQL báo lỗi 3819 và không đổi gì: sửa dữ liệu (do nhóm quyết) rồi chạy lại. Sau đó kiểm tra phép tính phụ phí không đổi so với bước 1 bằng truy vấn mẫu "phụ phí hiện hành" cuối `clinix_mysql.sql`.

**Bước 5 — Bỏ cột cũ (CUỐI CÙNG, không hoàn tác)**, chỉ khi không còn mã nào đọc `phu_phi_bac_si.hoc_vi`:

```sql pp5
ALTER TABLE phu_phi_bac_si DROP COLUMN hoc_vi;
```

`bac_si.hoc_vi` KHÔNG bị bỏ (công thức xếp hạng AI vẫn đọc cột này). Không bước nào tạo, sửa hay xóa giá phụ phí: mọi `phu_phi` giữ nguyên giá trị đã nhập.

## 7. Đồng bộ Audit Log cho nạp ví chưa cộng (19/10/2026)

UC 2.4.53 cho phép Quản trị viên xử lý thủ công giao dịch nạp ví đã xác minh Thành công nhưng chưa cộng vào ví; UC 2.4.70 yêu cầu ghi hành động nhạy cảm này. Bổ sung `XuLyNapViChuaCong` ở **cuối** enum `nhat_ky_hanh_dong.hanh_dong` để giữ thứ tự các giá trị đã lưu. `loai_doi_tuong` đã có `giao_dich_thanh_toan`, không thêm bảng hay enum mới. DB mới tạo từ `clinix_mysql.sql` đã có giá trị này. DB đang ở bản hoàn tất mục 6 và có dữ liệu cần giữ thì sao lưu trước, chạy đúng lệnh sau:

```sql audit_nap_vi
ALTER TABLE nhat_ky_hanh_dong
  MODIFY hanh_dong ENUM ('DoiQuyen', 'OverrideLichHen', 'HoanTienDacBiet', 'DoiChiNhanhBacSi', 'ChinhNoShow', 'AnDanhGia', 'XuLyDoiLichNgoaiChinhSach', 'SuaGhiChuKham', 'BacSiHuyDotXuat', 'CapNhatCauHinh', 'XuLyNapViChuaCong') NOT NULL;
```

Kiểm tra sau chuyển đổi: giá trị `DoiQuyen`/`CapNhatCauHinh` cũ còn nguyên; `XuLyNapViChuaCong` được chấp nhận với `loai_doi_tuong = giao_dich_thanh_toan` và mã đối tượng là khóa giao dịch nạp. Việc ghi nhật ký cùng giao dịch cộng ví là quy tắc tầng ứng dụng số 42; schema không tự ép (không dùng trigger).

## 8. Lịch hoạt động chi nhánh có hai khoảng nhận khám (19/10/2026)

Thay đổi: `chi_nhanh_lich_hoat_dong` bỏ cặp `gio_mo_cua`/`gio_dong_cua` (một khoảng mở–đóng mỗi ngày, không biểu diễn được giờ nghỉ trưa) và thay bằng tối đa hai khoảng nhận khám: `gio_bat_dau_sang`/`gio_ket_thuc_sang` (ca `CaSang`) và `gio_bat_dau_chieu`/`gio_ket_thuc_chieu` (ca `CaChieu`). Vẫn một dòng cho mỗi (chi nhánh, thứ). Giữ `hoat_dong` nhưng `chk_lich_hoat_dong_ngay` buộc nó khớp với các khoảng, nên không phải nguồn chỉnh sửa độc lập. Bỏ `chk_lich_hoat_dong_gio`, thêm `chk_lich_hoat_dong_khoang`, `chk_lich_hoat_dong_khong_chong`, `chk_lich_hoat_dong_ngay` (34 → 36 CHECK). Không thêm bảng hay enum. Giờ mở/đóng tổng quát để hiển thị KHÔNG còn lưu mà suy ra từ các khoảng (truy vấn mẫu cuối `clinix_mysql.sql`).

**Giờ trong tài liệu và giao diện minh họa chưa phải quyết định.** Các giờ Thứ 2–Thứ 6 07:30–11:30 và 13:30–17:00, Thứ 7 07:30–12:00, Chủ nhật nghỉ chỉ là **[đề xuất]** suy ra từ giao diện minh họa (Figma Make), chưa phải lịch chính thức của bất kỳ chi nhánh nào và không được tự áp cho mọi chi nhánh. Giao diện minh họa còn ghi cứng ca sáng 08:00–11:30 và ca chiều 13:30–17:00 trong khi lịch chi nhánh minh họa bắt đầu 07:30, tức là hai nơi chưa khớp. **[cần điền]** 07:30 là giờ bắt đầu NHẬN KHÁM hay chỉ là giờ mở cửa tiếp đón? Cột lưu ở đây là giờ nhận khám (khung giờ đặt khám phải nằm trọn trong một khoảng); nếu 07:30 chỉ là giờ tiếp đón thì khoảng nhận khám bắt đầu muộn hơn (ví dụ 08:00 như ca sáng trong giao diện), và giờ mở cửa tiếp đón hiện chưa có chỗ lưu.

Repo hiện chưa có `apps/api`, migration hay DB dùng thật, nên **chỉ cần tạo lại từ `clinix_mysql.sql`**. Nếu đã có DB ở bản trước đợt này (đã làm xong mục 4 đến 7) và có dữ liệu cần giữ, đi theo thứ tự dưới đây, từng bước, kiểm tra xong mới sang bước sau. **Bước 6 bỏ cột là bước KHÔNG hoàn tác**, sao lưu (`mysqldump`) trước. Các câu `ADD CONSTRAINT` ở bước 5 chạy NGUYÊN VĂN từ `clinix_mysql.sql` (ba câu của `chi_nhanh_lich_hoat_dong`: `chk_lich_hoat_dong_khoang`, `chk_lich_hoat_dong_khong_chong`, `chk_lich_hoat_dong_ngay`); câu `COMMENT` của cột/bảng là tùy chọn, chạy lại các dòng `COMMENT` trong file SQL nếu muốn khớp lời giải thích.

**Bước 1 — Xem trước.** 1a phải trả về 0 dòng trước khi sang bước 3: yêu cầu thay đổi chi nhánh đang chờ (`ChoDuyet`) hoặc đã duyệt chưa áp dụng mà JSON còn dạng cũ `gio_mo_cua`/`gio_dong_cua`. Dạng cũ không được tự chuyển trong JSON; nhóm xử lý từng yêu cầu bằng luồng bình thường (từ chối rồi gửi lại theo dạng mới) hoặc, với yêu cầu đã duyệt chưa áp dụng, tự quyết [cần điền]. 1b đếm số bản ghi dùng `CaToi` (dùng cho bước 7):

```sql khk1a
SELECT yeu_cau_thay_doi_chi_nhanh_id, chi_nhanh_id, trang_thai FROM yeu_cau_thay_doi_chi_nhanh
WHERE (trang_thai = 'ChoDuyet' OR (trang_thai = 'DaDuyet' AND ap_dung_luc IS NULL))
  AND (JSON_CONTAINS_PATH(noi_dung_truoc, 'one', '$.lich_hoat_dong[*].gio_mo_cua', '$.lich_hoat_dong[*].gio_dong_cua')
    OR JSON_CONTAINS_PATH(noi_dung_sau, 'one', '$.lich_hoat_dong[*].gio_mo_cua', '$.lich_hoat_dong[*].gio_dong_cua'));
```

```sql khk1b
SELECT 'lich_lam_viec' AS bang, COUNT(*) AS so_dong FROM lich_lam_viec WHERE ca = 'CaToi'
UNION ALL SELECT 'yeu_cau_nghi_phep', COUNT(*) FROM yeu_cau_nghi_phep WHERE ca = 'CaToi'
UNION ALL SELECT 'muc_cho_danh_sach_cho', COUNT(*) FROM muc_cho_danh_sach_cho WHERE ca_mong_muon = 'CaToi';
```

**Bước 2 — Thêm bốn cột mới** (cho phép NULL, chưa đổi dữ liệu cũ):

```sql khk2
ALTER TABLE chi_nhanh_lich_hoat_dong
  ADD COLUMN gio_bat_dau_sang time NULL AFTER hoat_dong,
  ADD COLUMN gio_ket_thuc_sang time NULL AFTER gio_bat_dau_sang,
  ADD COLUMN gio_bat_dau_chieu time NULL AFTER gio_ket_thuc_sang,
  ADD COLUMN gio_ket_thuc_chieu time NULL AFTER gio_bat_dau_chieu;
```

**Bước 3 — Chuyển dữ liệu cũ.** Bản cũ chỉ có MỘT khoảng liên tục nên **không có thông tin giờ nghỉ trưa**; giờ nghỉ thật của từng chi nhánh là **[cần điền]** do nhóm/chủ phòng khám xác nhận. Để không mất và không bịa dữ liệu, bước này chỉ tách khoảng cũ tại mốc 12:00 **[đề xuất: mốc phân chia sáng/chiều]**, giữ nguyên tập thời điểm đã được nhận khám: khoảng cũ hoàn toàn trước 12:00 thành khoảng sáng, hoàn toàn từ 12:00 trở đi thành khoảng chiều, khoảng cắt ngang 12:00 thành sáng `[giờ mở, 12:00]` và chiều `[12:00, giờ đóng]` (hai khoảng chạm nhau, chưa có giờ nghỉ). Sau khi chuyển, khung giờ vắt ngang 12:00 không còn hợp lệ; nhóm nhập giờ nghỉ trưa thật bằng use case "Quản lý chi nhánh / cơ sở". Ngày nghỉ giữ cả bốn giờ NULL.

```sql khk3
UPDATE chi_nhanh_lich_hoat_dong SET
  gio_bat_dau_sang   = IF(hoat_dong = 1 AND gio_mo_cua < '12:00:00', gio_mo_cua, NULL),
  gio_ket_thuc_sang  = IF(hoat_dong = 1 AND gio_mo_cua < '12:00:00', LEAST(gio_dong_cua, '12:00:00'), NULL),
  gio_bat_dau_chieu  = IF(hoat_dong = 1 AND gio_dong_cua > '12:00:00', GREATEST(gio_mo_cua, '12:00:00'), NULL),
  gio_ket_thuc_chieu = IF(hoat_dong = 1 AND gio_dong_cua > '12:00:00', gio_dong_cua, NULL);
```

**Bước 4 — Kiểm tra không mất thông tin**, phải trả về 0 dòng: khoảng sáng/chiều mới phải che đúng giờ mở và giờ đóng cũ của mọi ngày hoạt động:

```sql khk4
SELECT chi_nhanh_id, thu_trong_tuan FROM chi_nhanh_lich_hoat_dong
WHERE hoat_dong = 1 AND (COALESCE(gio_bat_dau_sang, gio_bat_dau_chieu) <> gio_mo_cua OR COALESCE(gio_ket_thuc_chieu, gio_ket_thuc_sang) <> gio_dong_cua
                         OR (gio_bat_dau_sang IS NULL AND gio_bat_dau_chieu IS NULL));
```

**Bước 5 — Thêm ba CHECK mới** (nguyên văn từ `clinix_mysql.sql`; MySQL kiểm tra dữ liệu hiện có và từ chối nếu vi phạm, khi đó không đổi gì).

**Bước 6 — Bỏ CHECK và hai cột cũ** (CUỐI CÙNG, chỉ khi bước 1a và bước 4 trả về 0 dòng và không còn mã nào đọc `gio_mo_cua`/`gio_dong_cua`; MySQL không cho bỏ cột còn nằm trong CHECK nên phải bỏ CHECK cũ trước):

```sql khk6
ALTER TABLE chi_nhanh_lich_hoat_dong DROP CHECK chk_lich_hoat_dong_gio;
ALTER TABLE chi_nhanh_lich_hoat_dong DROP COLUMN gio_mo_cua, DROP COLUMN gio_dong_cua;
```

**Bước 7 — `CaToi` (KHÔNG chạy tự động, chờ nhóm quyết).** Enum `ca_lam_viec_enum` còn `CaToi` (ở `lich_lam_viec.ca`, `yeu_cau_nghi_phep.ca`, `muc_cho_danh_sach_cho.ca_mong_muon`) nhưng lịch hoạt động không có khoảng tối, 2.4 và giao diện không có ca tối. Nếu bước 1b trả về 0 ở cả ba bảng và nhóm chốt không có ca tối, đồng bộ enum bằng ba câu dưới (sao lưu trước; nếu còn dòng `CaToi` MySQL báo lỗi 1265 và không đổi gì), rồi bỏ `CaToi` khỏi `clinix.dbml` và `clinix_mysql.sql`. Nếu nhóm muốn giữ ca tối thì phải thêm khoảng tối vào lịch hoạt động, đó là thay đổi lớn hơn và chưa nằm trong quyết định này. Trong lúc chờ, quy tắc 44 chặn ở service.

```sql khk7
ALTER TABLE lich_lam_viec MODIFY ca ENUM ('CaSang', 'CaChieu') NOT NULL;
ALTER TABLE yeu_cau_nghi_phep MODIFY ca ENUM ('CaSang', 'CaChieu') COMMENT 'Bắt buộc khi nghỉ theo ca (TheoCa)';
ALTER TABLE muc_cho_danh_sach_cho MODIFY ca_mong_muon ENUM ('CaSang', 'CaChieu') NOT NULL;
```

Kiểm tra sau chuyển đổi (bước 1 đến 6): mỗi ngày hoạt động có ít nhất một khoảng đầy đủ; ngày nghỉ cả bốn giờ NULL; lịch hẹn, ca và khung giờ cũ còn nguyên (mục này không đụng vào chúng); lịch hẹn đã đặt vắt ngang 12:00 nằm trong danh sách ảnh hưởng của lần đổi giờ nghỉ trưa kế tiếp (quy tắc 30).

## 9. Truy vết Lễ tân thu tiền mặt tại quầy (20/10/2026)

Thay đổi: `giao_dich_thanh_toan` thêm cột `nguoi_thu_id` (NULL được, khóa ngoại tới `le_tan.tai_khoan_id`, đặt sau `trang_thai_doi_soat`) và CHECK `chk_gd_tien_mat_nguoi_thu` (mục 1 dòng 39). Không thêm bảng hay enum; luồng thanh toán online không đổi: dòng không phải `TienMatTaiQuay` phải có `nguoi_thu_id` NULL, nên mọi dòng online cũ đã thỏa sẵn vì cột mới mặc định NULL. Chỉ dữ liệu `TienMatTaiQuay` cũ mới cần xử lý.

DB mới tạo từ `clinix_mysql.sql` đã có đủ. DB đang ở bản ngày 19/10/2026 (đã làm xong mục 8) và có dữ liệu cần giữ thì sao lưu trước, rồi đi từng bước, kiểm tra xong mới sang bước sau.

**Bước 1 — Xem dữ liệu tiền mặt cũ** (chỉ đọc). Dòng cũ không có thông tin Lễ tân nào trong DB.

```sql tm1
SELECT g.giao_dich_thanh_toan_id, g.lich_hen_id, g.so_tien, g.trang_thai, g.vi_noi_bo_id, g.ma_giao_dich_cong, g.thoi_diem_tao, lh.chi_nhanh_id
FROM giao_dich_thanh_toan g
LEFT JOIN lich_hen lh ON lh.lich_hen_id = g.lich_hen_id
WHERE g.phuong_thuc = 'TienMatTaiQuay'
ORDER BY g.giao_dich_thanh_toan_id;
```

**Bước 2 — Thêm cột và khóa ngoại** (không đổi dữ liệu cũ, mọi dòng cũ có `nguoi_thu_id` NULL).

```sql tm2
ALTER TABLE giao_dich_thanh_toan
  ADD COLUMN nguoi_thu_id bigint NULL
  COMMENT 'Lễ tân XÁC NHẬN ĐÃ NHẬN tiền mặt (không phải người tạo bản ghi, không phải người thanh toán); chỉ có khi phuong_thuc = TienMatTaiQuay'
  AFTER trang_thai_doi_soat;
ALTER TABLE giao_dich_thanh_toan ADD FOREIGN KEY (nguoi_thu_id) REFERENCES le_tan (tai_khoan_id);
```

**Bước 3 — Tìm dòng vi phạm quy tắc mới** (phải trả về 0 dòng trước khi sang bước 4).

```sql tm3
SELECT giao_dich_thanh_toan_id, phuong_thuc, loai, so_tien, trang_thai, lich_hen_id, vi_noi_bo_id, ma_giao_dich_cong, nguoi_thu_id
FROM giao_dich_thanh_toan
WHERE (phuong_thuc = 'TienMatTaiQuay'
       AND NOT (loai = 'ThanhToanLichHen' AND lich_hen_id IS NOT NULL AND vi_noi_bo_id IS NULL AND ma_giao_dich_cong IS NULL
                AND so_tien > 0 AND trang_thai = 'ThanhCong' AND nguoi_thu_id IS NOT NULL))
   OR (phuong_thuc <> 'TienMatTaiQuay' AND nguoi_thu_id IS NOT NULL);
```

Có dòng cũ trả về: **không tự gán một Lễ tân bất kỳ**, không xóa và không sửa số tiền hay trạng thái để lọt CHECK. Người có thẩm quyền (nhóm hoặc chủ phòng khám) đối chiếu chứng từ NGOÀI DB (phiếu thu, sổ ca, camera quầy...) để biết Lễ tân nào đã nhận từng khoản **[cần điền: danh sách (mã giao dịch → mã tài khoản Lễ tân) do nhóm xác nhận]**. Mỗi dòng đã xác nhận mới chạy khối sau (một dòng một lần, kèm ghi chú nguồn xác nhận vào biên bản):

```sql tm4
UPDATE giao_dich_thanh_toan
SET nguoi_thu_id = :le_tan_id
WHERE giao_dich_thanh_toan_id = :giao_dich_id AND phuong_thuc = 'TienMatTaiQuay' AND nguoi_thu_id IS NULL;
```

Dòng không xác định được người thu: giữ nguyên làm lịch sử, chưa thể thêm CHECK ở dạng ép buộc. **[đề xuất, chưa chốt]** Chọn một trong hai: (A) chờ xử lý hết rồi mới thêm CHECK; (B) tạm bỏ qua bước 4 và chỉ bắt buộc `nguoi_thu_id` ở service cho dòng mới, ghi rõ trong biên bản rằng DB chưa tự chặn (tắt `chk_gd_tien_mat_nguoi_thu` cho tới khi dữ liệu cũ sạch). Không có phương án nào được xóa lịch sử giao dịch để né ràng buộc.

**Bước 4 — Thêm CHECK**: chạy NGUYÊN VĂN câu `ALTER TABLE giao_dich_thanh_toan ADD CONSTRAINT chk_gd_tien_mat_nguoi_thu CHECK (...)` trong `clinix_mysql.sql` (không chép lại bằng tay). Nếu còn dòng vi phạm, MySQL trả lỗi 3819 và không đổi gì.

Kiểm tra sau chuyển đổi: dòng `TienMatTaiQuay` cũ vẫn còn đủ (cùng số tiền, trạng thái, mã lịch hẹn), chỉ khác `nguoi_thu_id`; cột, khóa ngoại, CHECK và chỉ mục giống DB tạo mới.

### 9.1. Điều DB đảm bảo và điều service phải kiểm tra

| Điều cần bảo đảm | Ai bảo đảm |
|---|---|
| Dòng tiền mặt chỉ là `ThanhToanLichHen`, có lịch hẹn và người thu, không có ví hay mã cổng, số tiền > 0, trạng thái `ThanhCong` | DB (`chk_gd_tien_mat_nguoi_thu`) |
| Phương thức khác không có người thu | DB (cùng CHECK) |
| Người thu là một Lễ tân (không phải bác sĩ, bệnh nhân, quản trị viên); không xóa được Lễ tân còn giao dịch | DB (khóa ngoại) |
| `nguoi_thu_id` đến từ phiên đăng nhập, không từ giao diện | Service |
| Lễ tân thuộc chi nhánh của lịch hẹn lúc thu, tài khoản còn hoạt động | Service (truy vấn mẫu bước 1) |
| Lịch hẹn đang `DaXacNhan`; thu đúng bằng số còn phải thu (không thiếu, không thừa) | Service (DB không biết số phải thu) |
| Tổng đã trả của lịch gốc >= giá trước khi `DaTiepDon` | Service (bước 3 chạy lại) |
| Ghi giao dịch tiền mặt và chuyển `DaTiepDon` cùng một transaction, lỗi thì ROLLBACK cả hai | Service |
| Chống thu đồng thời hoặc gửi lại làm ghi tiền trùng | Service (khóa dòng + điều kiện trạng thái); DB không có UNIQUE cho việc này |
| Lịch đã trả đủ không tạo giao dịch tiền mặt bằng 0 | Service |

### 9.2. Điểm cần nhóm chốt hoặc có thể xung đột với use case hiện có

- **Quản trị viên override sang `DaTiepDon`** (2.4 "Cập nhật trạng thái lịch hẹn"): luồng override không bị giới hạn đủ tiền hay khung giờ tiếp đón **[đề xuất]**. Khi override khi còn phải thu thì không có dòng tiền mặt và không có người thu. Mục này giữ nguyên 2.4, **[cần điền]** nhóm có muốn chặn override thiếu tiền không.
- **Khung giờ tiếp đón** (số phút trước/sau giờ hẹn): vẫn **[cần điền]** (quy tắc service 40); không thuộc thay đổi này.
- **"Chi nhánh của Lễ tân lúc thu"**: DB chỉ có `le_tan.chi_nhanh_id` hiện tại, không có lịch sử chuyển chi nhánh của Lễ tân. Báo cáo theo chi nhánh dùng `lich_hen.chi_nhanh_id` (snapshot lúc đặt), không nối `le_tan.chi_nhanh_id`. **[cần điền]** nhóm có cần lưu lịch sử gán chi nhánh của Lễ tân không (chưa thêm bảng).
- **Mỗi lịch tối đa một khoản tiền mặt?** **[đề xuất, chưa chốt]**; hiện chỉ service chống trùng. Nếu chốt thì DB có thể thêm cột sinh + UNIQUE (xem quy tắc service 46).
- **Audit Log cho thu tiền mặt**: 2.4 chưa yêu cầu; `nguoi_thu_id` và `thoi_diem_tao` đã là dấu vết, không thêm hành động enum. **[cần điền]** nếu nhóm muốn ghi cả vào `nhat_ky_hanh_dong`.
- **Hoàn tiền mặt, kết ca thu ngân, đối soát tiền mặt**: ngoài phạm vi (nhóm chỉ cần số liệu tương đối); `trang_thai_doi_soat` của dòng tiền mặt để `KhongCan`.

## 10. Chuyển đổi: dữ liệu lần đăng ký của mã xác thực (26/10/2026, module auth P3)

Chỉ cần với DB đã nạp từ bản `clinix_mysql.sql` trước ngày này. DB tạo bằng migration của task auth P3 (hoặc nạp lại file SQL mới) đã có sẵn.

Thay đổi: `ma_xac_thuc` thêm 3 cột `ho_ten_dang_ky`, `so_dien_thoai_dang_ky`, `mat_khau_bam_dang_ky` (đều NULL được) và CHECK `chk_ma_xac_thuc_du_lieu_dang_ky` (quy tắc 40 mục 1); không thêm bảng hay enum (44 bảng, 27 enum), tổng 38 CHECK. Ghi chú (COMMENT) của `tai_khoan.da_xac_minh_email`, `ma_xac_thuc` (`ma_bam`, `da_gui_luc`, `thu_hoi_luc`, `so_lan_nhap_sai`, `tao_luc`), `phien_dang_nhap` và bảng `vi_noi_bo` được cập nhật; hành vi DB không đổi.

```sql
ALTER TABLE ma_xac_thuc
  ADD COLUMN ho_ten_dang_ky varchar(100) NULL,
  ADD COLUMN so_dien_thoai_dang_ky varchar(20) NULL,
  ADD COLUMN mat_khau_bam_dang_ky varchar(255) NULL;
ALTER TABLE ma_xac_thuc ADD CONSTRAINT chk_ma_xac_thuc_du_lieu_dang_ky CHECK (
    (ho_ten_dang_ky IS NULL AND so_dien_thoai_dang_ky IS NULL AND mat_khau_bam_dang_ky IS NULL)
 OR (loai = 'DangKy' AND ho_ten_dang_ky IS NOT NULL AND so_dien_thoai_dang_ky IS NOT NULL AND mat_khau_bam_dang_ky IS NOT NULL)
);
```

Hàng `DangKy` cũ chưa dùng (nếu có) không có dữ liệu đăng ký nên không xác minh được theo luồng mới; thu hồi để người dùng đăng ký lại:

```sql
UPDATE ma_xac_thuc SET thu_hoi_luc = NOW() WHERE loai = 'DangKy' AND da_dung_luc IS NULL AND thu_hoi_luc IS NULL;
```


## P7 — Ảnh chuyên khoa Cloudinary (28/10/2026)

- anh_tai_len quản lý UUID, public_id, URL và xác nhận upload; chuyên khoa tham chiếu FK nullable UNIQUE RESTRICT. Một ảnh tối đa một chuyên khoa. Giữ anh_dai_dien cũ, không tự backfill public_id từ URL.
- Chỉ Admin Toàn hệ thống upload; khi gắn kiểm người tải, mục đích ChuyenKhoa, xác nhận thành công, ChuaGan và còn hạn trong cùng giao dịch có khóa. Ảnh ChoXoa không được gắn lại.
- Đầu vào ảnh tĩnh JPEG/PNG/WebP ≤10 MB/25 MP; ≤2 MB không chủ động resize/nén, >2 MB nén trước/resize khi cần, output ≤2 MB; mục tiêu mềm 700–800 KB. Chuẩn hóa EXIF, bỏ metadata riêng tư, giữ alpha/tỷ lệ.
- Thay/gỡ ảnh: commit DB trước network; ảnh cũ ChoXoa. ChuaGan hết hạn sau 24 giờ. Dọn mỗi giờ tối đa 50 ảnh, nhận lease 5 phút bằng DB, tối đa 5 lần xóa lỗi rồi kiểm tra thủ công. Không xóa ảnh đang tham chiếu hoặc upload chưa xác định kết quả.
- Side effect Cloudinary không nằm trong transaction. Timeout upload giữ dấu để kiểm tra thủ công; không tự retry hoặc coi đã thành công. Rollback migration khi bảng còn dữ liệu bị chặn để không mất dấu tài nguyên.

## P4 — Nhật ký phân công ca và nghỉ phép của bác sĩ (09/11/2026, module doctor)

Thêm **cuối** hai enum của `nhat_ky_hanh_dong` (không đổi thứ tự và giá trị đã lưu):

- `hanh_dong`: `PhanCongLichLamViec`, `GoLichLamViec`, `DuyetNghiPhep`, `TuChoiNghiPhep`.
- `loai_doi_tuong`: `lich_lam_viec`, `yeu_cau_nghi_phep`.

Đối tượng và nội dung (chỉ danh sách trắng, không có lý do của Bác sĩ, tên hay thông tin bệnh nhân; `chi_nhanh_id` luôn có, là chi nhánh hiện tại của bác sĩ): `PhanCongLichLamViec` ghi lên `tai_khoan` (bác sĩ), một dòng mỗi bác sĩ; `GoLichLamViec` ghi lên `lich_lam_viec` (mã ca); `DuyetNghiPhep` và `TuChoiNghiPhep` ghi lên `yeu_cau_nghi_phep` (mã yêu cầu). Cấu trúc `chi_tiet_thay_doi` do tầng ứng dụng kiểm (`apps/api/src/audit/audit-validation.ts`); schema không ép. DB mới tạo từ `clinix_mysql.sql` đã có các giá trị này. DB đang ở bản trước và có dữ liệu cần giữ thì sao lưu trước, chạy đúng lệnh sau (migration `NhatKyPhanCongNghiPhep1793361600000` chạy cùng nội dung):

```sql audit_phan_cong_nghi_phep
ALTER TABLE nhat_ky_hanh_dong
  MODIFY hanh_dong ENUM ('DoiQuyen', 'OverrideLichHen', 'HoanTienDacBiet', 'DoiChiNhanhBacSi', 'ChinhNoShow', 'AnDanhGia', 'XuLyDoiLichNgoaiChinhSach', 'SuaGhiChuKham', 'BacSiHuyDotXuat', 'CapNhatCauHinh', 'XuLyNapViChuaCong', 'TaoTaiKhoanNhanSu', 'KhoaTaiKhoan', 'MoKhoaTaiKhoan', 'MoKhoaNoShow', 'DuyetThayDoiChiNhanh', 'TuChoiThayDoiChiNhanh', 'RutThayDoiChiNhanh', 'HuyThayDoiChiNhanh', 'DoiHieuLucThayDoiChiNhanh', 'PhanCongLichLamViec', 'GoLichLamViec', 'DuyetNghiPhep', 'TuChoiNghiPhep') NOT NULL,
  MODIFY loai_doi_tuong ENUM ('tai_khoan', 'benh_nhan', 'lich_hen', 'ho_so_kham', 'danh_gia_bac_si', 'giao_dich_thanh_toan', 'yeu_cau_doi_lich_ngoai_chinh_sach', 'cau_hinh_he_thong', 'yeu_cau_thay_doi_chi_nhanh', 'lich_lam_viec', 'yeu_cau_nghi_phep') NOT NULL COMMENT 'Bảng bị tác động';
```

Kiểm tra sau chuyển đổi: mọi giá trị cũ còn nguyên; bốn hành động mới được chấp nhận với đúng loại đối tượng ở trên. Hoàn tác (revert) chỉ chạy được khi chưa có dòng nhật ký nào dùng giá trị mới (nếu còn, MySQL báo lỗi 1265 và không đổi gì).

## B3 — Phân công ca của bác sĩ (09/11/2026, module doctor; không đổi schema)

Không có `ALTER`: `POST /admin/doctor-shifts` chỉ ghi `lich_lam_viec`, `khung_gio` và `nhat_ky_hanh_dong` theo các quy tắc sau (DB không ép, service giữ):

- **Một giao dịch, all-or-none** cho cả yêu cầu (mọi bác sĩ × ngày × ca). Có ca vi phạm (ngày đã qua, ca đã kết thúc hôm nay, chi nhánh nghỉ/chưa khai báo, ca không tồn tại trong ngày đó, ca ngắn hơn một khung giờ, trùng ca đã có) thì không ghi gì; lỗi trả mã của vi phạm đầu tiên kèm tối đa 50 mục trong `chiTiet.viPham[]`.
- **Chi nhánh của ca** = `bac_si.chi_nhanh_id` đọc dưới khoá lúc phân công; ca cũ giữ chi nhánh cũ khi bác sĩ đổi chi nhánh. Thân yêu cầu không được chứa `chiNhanhId`.
- **Khung giờ sinh ngay trong giao dịch phân công** (`ConTrong`, nối liền theo `dich_vu_kham.thoi_luong`); chạy lại không đổi `trang_thai`/`giu_cho_den` của ô đã có.
- **Thứ tự khoá** (tránh deadlock): `bac_si` của mọi bác sĩ trong yêu cầu bằng MỘT câu `ORDER BY tai_khoan_id ASC FOR UPDATE`, rồi `dich_vu_kham` `FOR SHARE`; sau khoá mới kiểm lại luật. Giao dịch `READ COMMITTED`; deadlock/chờ khoá (1213/1205) chạy lại tối đa 2 lần trước commit. Trùng ca do hai người ghi cùng lúc: UNIQUE `(bac_si_id, ngay, ca)` trả lỗi 1062, service đổi thành `CA_DA_PHAN_CONG` (409).
- `CaToi` không bao giờ được phân công. Giới hạn mỗi lần: 20 bác sĩ, 92 ngày, 1.000 ca.
- **Nhật ký**: mỗi bác sĩ một dòng `PhanCongLichLamViec` cùng giao dịch (lỗi ghi nhật ký thì hoàn tác cả ca lẫn khung giờ).

## booking P7 — Thông báo gắn với lịch hẹn (10/11/2026, module booking)

Thêm cột `thong_bao.lich_hen_id` (nullable, khóa ngoại tới `lich_hen`) và UNIQUE `thong_bao_index_lich_hen` trên `(lich_hen_id, tai_khoan_id, loai_su_kien)`, theo mẫu của `yeu_cau_thay_doi_chi_nhanh_id` và `thong_bao_index_yeu_cau_chi_nhanh` (quyết định Q29 phương án A của module booking; Trung đồng ý 08/11/2026). Không thêm bảng, enum hay CHECK.

- **Ngữ nghĩa.** Cột chỉ có với thông báo sinh từ một lịch hẹn; thông báo khác để trống. UNIQUE bỏ qua NULL nên thông báo hiện có và thông báo sinh từ yêu cầu thay đổi chi nhánh không bị ảnh hưởng, nhiều dòng `lich_hen_id` NULL vẫn hợp lệ. Cùng (lịch hẹn, tài khoản, loại sự kiện) chỉ có 1 thông báo: ghi lần hai bị lỗi 1062, nơi ghi (booking, task B15) phải coi là "đã có" và không trả 500. `loai_su_kien` so theo `utf8mb4_unicode_ci` (không phân biệt hoa thường) nên dùng hằng mã sự kiện cố định.
- **Không có CHECK "đúng một nguồn".** Thông báo thường không gắn nguồn nào (cả hai cột NULL, quy tắc 28) nên "đúng một" sai; "tối đa một" chưa có chỗ nào cần: mỗi module chỉ điền cột của mình, service giữ.
- **Khóa ngoại** để mặc định (từ chối xóa): xóa `lich_hen` còn thông báo gắn vào bị MySQL chặn (lỗi 1451); lịch hẹn không bị xóa trong luồng nghiệp vụ.
- **Chuyển đổi.** DB mới tạo từ `clinix_mysql.sql` đã có cột. DB đang ở bản trước và có dữ liệu cần giữ thì sao lưu trước, chạy đúng ba lệnh sau theo thứ tự (migration `ThongBaoLichHen1793448000000` chạy cùng nội dung):

```sql thong_bao_lich_hen
ALTER TABLE `thong_bao` ADD COLUMN `lich_hen_id` bigint COMMENT 'Chỉ có với thông báo sinh từ một lịch hẹn (xác nhận, hủy, vắng mặt, khóa đặt lịch do no-show); các thông báo khác để trống. Cùng (lịch hẹn, tài khoản, loại sự kiện) chỉ có 1 thông báo nên ghi lại hoặc chạy lại không tạo thông báo trùng' AFTER `yeu_cau_thay_doi_chi_nhanh_id`;
CREATE UNIQUE INDEX `thong_bao_index_lich_hen` ON `thong_bao` (`lich_hen_id`, `tai_khoan_id`, `loai_su_kien`);
ALTER TABLE `thong_bao` ADD FOREIGN KEY (`lich_hen_id`) REFERENCES `lich_hen` (`lich_hen_id`);
```

Kiểm tra sau chuyển đổi: mọi thông báo cũ còn nguyên với `lich_hen_id` NULL; `SHOW CREATE TABLE thong_bao` có cột sau `yeu_cau_thay_doi_chi_nhanh_id`, chỉ mục UNIQUE `thong_bao_index_lich_hen` đúng ba cột, và khóa ngoại tới `lich_hen`. Hoàn tác (revert) theo thứ tự khóa ngoại, chỉ mục, cột; chỉ chạy được khi chưa có dòng nào có `lich_hen_id` khác NULL (nếu còn, migration báo lỗi và không đổi gì, để không làm mất liên kết thông báo với lịch hẹn).

Việc ghi `thong_bao` của booking (cùng giao dịch với việc đổi trạng thái lịch hẹn, bắt lỗi 1062) thuộc task B15, không nằm trong DB.

## B11 — Tạo yêu cầu nghỉ phép của bác sĩ (10/11/2026, module doctor; không đổi schema)

Không có `ALTER`: `POST /doctor/leave-requests` chỉ ghi `yeu_cau_nghi_phep` và `thong_bao` theo các quy tắc sau (DB không ép, service giữ; hai CHECK sẵn có vẫn là lưới cuối):

- **Chủ sở hữu** lấy từ token, thân yêu cầu không có `bacSiId`. Chỉ vai trò Bác sĩ; không có thao tác huỷ yêu cầu (Bác sĩ chờ Quản trị viên duyệt hoặc từ chối).
- **Hình thức**: `CaNgay` (một hoặc nhiều ngày liên tiếp, không chọn ca) hoặc `TheoCa` (một hoặc nhiều ngày liên tiếp nhưng chỉ MỘT ca, `CaSang` hoặc `CaChieu`; `CaToi` không hợp lệ; từ doctor UX7).
- **Hạn**: ngày bắt đầu không trước hôm nay (giờ Việt Nam); tối đa 31 ngày liên tiếp (tính cả hai đầu); ngày kết thúc không quá hôm nay + 90 ngày. `TheoCa` có ca của HÔM NAY trong các ca bị phủ thì chỉ nhận khi ca đó chưa kết thúc (giờ kết thúc = giờ kết thúc khoảng nhận khám của chi nhánh ghi trên ca); khoảng nhiều ngày mà hôm nay không có ca đó thì không kiểm (từ doctor UX7). Các số 31, 90 là `[đề xuất]` đã được nhóm duyệt.
- **Phải có ca trong lịch làm việc**: cả `TheoCa` lẫn `CaNgay` cần ít nhất một `(ngày, ca)` của bác sĩ bị yêu cầu phủ trong khoảng (`TheoCa` chỉ tính đúng ca đã chọn; từ doctor UX7). Ngày không có ca trong khoảng là vô hại và bị bỏ qua.
- **Chồng nhau**: từ chối nếu bác sĩ đã có yêu cầu `ChoDuyet` hoặc `DaDuyet` giao khoảng ngày và (một bên là `CaNgay` hoặc hai bên `TheoCa` cùng ca). Yêu cầu `TuChoi` không chặn.
- **Trần chờ duyệt**: tối đa 5 yêu cầu `ChoDuyet` cùng lúc cho một bác sĩ `[đề xuất]`.
- **Lý do**: chuẩn hoá NFC, cắt khoảng trắng ASCII hai đầu, 2–500 điểm mã, không có ký tự điều khiển; không bao giờ xuất hiện trong thông báo, nhật ký hay thân lỗi.
- **Khoá và giao dịch**: một giao dịch `READ COMMITTED`: khoá hàng `bac_si` của chính bác sĩ (`FOR UPDATE`) rồi mới đếm, kiểm chồng nhau và kiểm ca; nhờ đó hai yêu cầu giống nhau gửi đồng thời chỉ một cái thành công. Deadlock/hết chờ khoá (1213/1205) chạy lại tối đa 2 lần trước commit.
- **Thông báo cùng giao dịch**: `NghiPhepDaGui` cho bác sĩ và `NghiPhepChoDuyet` cho Quản trị viên có thẩm quyền; lỗi ghi thông báo hoàn tác cả yêu cầu. Khung giờ không đổi trạng thái: việc chặn đặt lịch là suy ra từ yêu cầu `ChoDuyet`/`DaDuyet`.

## B14 — Quản trị viên từ chối yêu cầu nghỉ phép (11/11/2026, module doctor; không đổi schema)

Không có `ALTER`: `POST /admin/leave-requests/:id/reject` chỉ đổi `yeu_cau_nghi_phep`, ghi `nhat_ky_hanh_dong` (hành động `TuChoiNghiPhep` của P4) và `thong_bao`. DB không ép các quy tắc dưới đây (chỉ hai CHECK sẵn có là lưới cuối), service giữ:

- **Quyền và phạm vi**: chỉ Quản trị viên. Toàn hệ thống từ chối được mọi yêu cầu; Quản trị viên Chi nhánh chỉ từ chối yêu cầu của bác sĩ có chi nhánh **hiện tại** (`bac_si.chi_nhanh_id`) là chi nhánh mình, vì bảng yêu cầu không có cột chi nhánh. Ngoài phạm vi, không có hoặc id sai dạng đều là 404 cùng thân, và 404 được quyết **trước** khi nói gì về trạng thái (không lộ yêu cầu đã xử lý hay chưa).
- **Lý do từ chối bắt buộc**: chuẩn hoá NFC, cắt khoảng trắng ASCII hai đầu, 1–255 điểm mã, không có ký tự điều khiển. Thiếu, sai kiểu hay không hợp lệ đều là 400 `LY_DO_TU_CHOI_KHONG_HOP_LE`. Schema **không có cột** lý do từ chối: lý do chỉ nằm ở `nhat_ky_hanh_dong.chi_tiet_thay_doi.ly_do_tu_choi` và trong nội dung thông báo cho bác sĩ (Q27c); đây là lý do của Quản trị viên, không phải lý do xin nghỉ của bác sĩ (cái này không bao giờ vào nhật ký hay thông báo).
- **Chỉ từ `ChoDuyet`**: yêu cầu `DaDuyet` hoặc `TuChoi` ⇒ 409 `YEU_CAU_DA_XU_LY`. Hai Quản trị viên từ chối cùng lúc: một thành công, một nhận 409 (hàng yêu cầu khoá `FOR UPDATE`, kiểm lại trạng thái dưới khoá).
- **Khoá và giao dịch**: một giao dịch `READ COMMITTED`; **chỉ khoá hàng yêu cầu**, không khoá `bac_si` (từ chối không đổi gì mà `booking` quan tâm). Phạm vi đọc lại dưới khoá nên đổi chi nhánh của bác sĩ giữa chừng không làm lọt quyền. Deadlock/hết chờ khoá (1213/1205) chạy lại tối đa 2 lần trước commit.
- **Kết quả**: `trang_thai = TuChoi`, `nguoi_xu_ly_id` = người đăng nhập (từ phiên, không từ thân yêu cầu), `thoi_diem_xu_ly` = giờ Việt Nam tại lúc xử lý (cắt giây).
- **Nhật ký và thông báo cùng giao dịch**: ghi `TuChoiNghiPhep` (danh sách trắng: `bac_si_id`, `ngay_bat_dau`, `ngay_ket_thuc`, `ca`, `ly_do_tu_choi`; `chi_nhanh_id` = chi nhánh hiện tại của bác sĩ) và thông báo `NghiPhepTuChoi` cho bác sĩ kèm lý do; lỗi ghi một trong hai hoàn tác cả việc từ chối.
- **Khung giờ không đổi trạng thái**: ô khung giờ của ngày nghỉ "nhận lịch trở lại" chỉ vì yêu cầu không còn `ChoDuyet`/`DaDuyet` (việc chặn đặt lịch là suy ra).

## booking B8 — Tạo lịch hẹn của Bệnh nhân (11/11/2026, module booking; không đổi schema)

Không có `ALTER`: `POST /booking/appointments` chỉ `INSERT` `lich_hen` và đổi `khung_gio` (qua `SlotHoldService`, nơi duy nhất ghi `khung_gio` của booking) theo các quy tắc sau (DB không ép, service giữ; UNIQUE `khung_gio_dang_giu` và `ma_lich_hen` là lưới cuối):

- **Chủ sở hữu và giá trị suy ra.** Người đặt (`benh_nhan_id`) lấy từ token; thân yêu cầu không có `bacSiId`, `chiNhanhId`, `dichVuKhamId`, `benhNhanId`, `trangThai` (khoá lạ là 400). `bac_si_id`, `chi_nhanh_id` (chi nhánh HIỆN TẠI của bác sĩ), `dich_vu_kham_id` và `thoi_gian` (= `khung_gio.ngay_gio`) suy từ khung giờ và bác sĩ, đọc dưới khoá `bac_si`.
- **Thứ tự khoá toàn cục (từ ngoài vào trong; mọi luồng ghi chỉ xin khoá theo chiều này, bỏ qua tầng không cần):** `tai_khoan` (1) → `benh_nhan` `FOR UPDATE` (2) → `ho_so_nguoi_than` `FOR UPDATE` (3) → `bac_si` (4; booking `FOR SHARE`, doctor và admin `FOR UPDATE`) → `khung_gio` `FOR UPDATE` (5) → `lich_hen` `FOR UPDATE` **theo khoá chính `lich_hen_id` hoặc `ma_lich_hen`, không bao giờ `WHERE khung_gio_id = ? FOR UPDATE`** (6; kiểu khoá đó gây deadlock 1213 với việc gỡ ca của bác sĩ, doctor M12) → `giao_dich_thanh_toan`, `vi_noi_bo`, bảng chỉ-thêm (7). Tạo lịch hẹn xin các tầng 2, 3 (chỉ khi đặt cho người thân), 4 và 5; không xin tầng 6 vì lịch vừa chèn.
- **Một giao dịch `READ COMMITTED`, kiểm DƯỚI khoá.** Sau các khoá, kiểm theo thứ tự và dừng ở lỗi đầu tiên: khoá đặt lịch do no-show, hồ sơ còn hiệu lực, trạng thái khung giờ, giờ bắt đầu sau `now` (đúng bằng `now` là đã qua), bác sĩ khả dụng và chi nhánh của ca khớp chi nhánh bác sĩ, khoảng nhận khám của chi nhánh, nghỉ phép, vùng bị loại bởi thay đổi chi nhánh đã duyệt, số lịch đang hoạt động (quy tắc 37), trùng giờ. Deadlock hay hết chờ khoá (1213/1205) chạy lại cả giao dịch tối đa 2 lần trước commit, chờ khoá tối đa 3 giây mỗi lần; hết lượt trả 503 `HE_THONG_DANG_BAN`. Một mốc `now` (cắt xuống giây) cho cả giao dịch.
- **Giữ chỗ cùng giao dịch với tạo lịch (Q1).** Hạn = `cau_hinh_he_thong.thoi_gian_giu_cho` phút tính từ lúc tạo; `lich_hen.han_thanh_toan` và `khung_gio.giu_cho_den` là MỘT giá trị. Cọc > 0: lịch `ChoThanhToan`, khung giờ `DangGiuCho`. Cọc 0đ: lịch ghi thẳng `DaXacNhan` với `han_thanh_toan` NULL, khung giờ `DaDat` với `giu_cho_den` NULL; cổng thanh toán 0đ và thông báo xác nhận chạy cùng giao dịch, lỗi ở đâu thì hoàn tác cả lịch lẫn khung giờ. Hai lối vào `DaXacNhan` (chèn lúc tạo khi cọc 0đ; xác nhận thanh toán khi cọc > 0) cùng giữ: khung giờ `DaDat` có đúng một lịch giữ nó, lịch `ChoThanhToan` thì khung giờ `DangGiuCho` với `giu_cho_den` = `han_thanh_toan`.
- **Hết hạn lười.** Khung giờ `DangGiuCho` đã quá `giu_cho_den` được coi là trống: ngay trong giao dịch tạo, lịch đang giữ (đọc thường dưới khoá khung giờ, rồi khoá THEO KHOÁ CHÍNH và kiểm lại) chuyển `DaHuy` với `ly_do_huy` = `Hết thời gian giữ chỗ` và `thoi_diem_huy` = mốc của giao dịch, khung giờ về `ConTrong`, rồi mới chèn lịch mới. Lịch cũ của chính người đặt không bị tính vào số lịch tối đa hay trùng giờ.
- **Snapshot không hồi tố, tính một lần lúc tạo.** `gia_snapshot` = giá dịch vụ + phụ phí hiện hành (chuỗi decimal, không số thực); `tien_coc_snapshot` = `dich_vu_kham.muc_dat_coc`; `chinh_sach_hoan_snapshot` = NULL khi cọc 0, mảng JSON giảm dần theo `so_gio_truoc_toi_thieu` khi cọc > 0 (mảng rỗng nếu chưa có mốc). Sửa giá, phụ phí, mốc hoàn về sau không đổi lịch đã đặt. `thoi_diem_tao` ghi bằng mốc của giao dịch (không dùng giờ DB).
- **Mã lịch hẹn.** `CLX-yyyyMMdd-XXXXX` (ngày Việt Nam của lúc đặt, 5 ký tự Crockford base32 chữ hoa không có I, L, O, U, từ bộ sinh ngẫu nhiên an toàn). Lỗi 1062 được phân biệt theo TÊN KHOÁ: `ma_lich_hen` thì sinh mã khác và chèn lại (tối đa 5 lần chèn, hết thì 500 `LOI_HE_THONG`); `khung_gio_dang_giu` thì khung giờ đã có lịch còn hiệu lực (409 `KHUNG_GIO_DA_DAT`) và hoàn tác cả giao dịch, không bao giờ 500.
- **Lý do khám không bắt buộc (Q9).** Rỗng hoặc chỉ khoảng trắng ghi `NULL`; có nhập thì chuẩn hoá NFC, cắt khoảng trắng ASCII hai đầu, 1–500 điểm mã, không có ký tự điều khiển (cho phép xuống dòng).
- **Bấm đúp.** Hai yêu cầu của cùng tài khoản tuần tự hoá ở `benh_nhan FOR UPDATE`: yêu cầu sau luôn thấy kết quả đã commit của yêu cầu trước, nên nhận 409 `KHUNG_GIO_DANG_GIU` (cọc > 0) hoặc `KHUNG_GIO_DA_DAT` (cọc 0đ); chỉ một lịch được tạo.

## booking B10 — Huỷ lịch hẹn dùng chung và hoàn cọc theo bậc (12/11/2026, module booking; không đổi schema)

Không có `ALTER`: `AppointmentCancellationService.cancel` (xuất cho module `doctor`) chỉ đổi `lich_hen` (qua `AppointmentTransitionService.cancel`, nơi duy nhất ghi `trang_thai` của booking) và `khung_gio` (qua `SlotHoldService`) theo các quy tắc sau (DB không ép, service giữ):

- **Một nơi huỷ cho bốn người gọi.** Bệnh nhân (`POST /patient/appointments/:maLichHen/cancel`), Lễ tân, Quản trị viên override và hệ thống khi duyệt nghỉ phép của bác sĩ đều gọi cùng một dịch vụ với một cặp (người gọi, lý do) hợp lệ: `BenhNhanHuy`, `LeTanHuy`, `QtvOverride`, `BacSiNghiPhep`. Hết hạn giữ chỗ KHÔNG đi đường này (không hoàn, không thông báo).
- **Sở hữu và phạm vi (404, kiểm hai lần).** Bệnh nhân chỉ huỷ lịch có `benh_nhan_id` bằng tài khoản của mình (kể cả lịch của hồ sơ người thân) và không thấy `DaDoiLich`; Lễ tân: `chi_nhanh_id` của lịch = chi nhánh của Lễ tân; Quản trị viên: chi nhánh của lịch nằm trong phạm vi; hệ thống: không giới hạn. Lịch của người khác, không có lịch và mã sai dạng cùng ra MỘT 404; kiểm ở lần đọc thường và kiểm lại dưới khoá, TRƯỚC mọi kiểm tra trạng thái.
- **Ai huỷ được từ trạng thái nào (ma trận 5.2, kiểm lại dưới khoá).** `ChoThanhToan` và `DaXacNhan`: cả bốn người gọi; `DaTiepDon` và `VangMat`: CHỈ Quản trị viên override; `HoanThanh` và `DaDoiLich`: không ai; lịch đã `DaHuy` (vì bất kỳ lý do) cho kết quả "đã huỷ" (idempotent: chạy lại không hoàn tiền và không mời danh sách chờ lần hai). Trạng thái không huỷ được là 409 `LICH_HEN_KHONG_CHO_HUY` kèm `chiTiet.trangThai` (riêng Bệnh nhân với `DaDoiLich` là 404).
- **Thứ tự khoá và ghi, MỘT giao dịch `READ COMMITTED`.** Đọc thường theo `ma_lich_hen` (lấy `lich_hen_id`, `khung_gio_id`) → `khung_gio` `FOR UPDATE` → `lich_hen` `FOR UPDATE` THEO KHOÁ CHÍNH (không bao giờ theo `khung_gio_id`: deadlock 1213 với gỡ ca của bác sĩ) → `UPDATE lich_hen` (`DaHuy`, `thoi_diem_huy` = một mốc `now` của lượt, `ly_do_huy`; `han_thanh_toan` giữ nguyên để truy vết) → khung giờ `ConTrong` (`DangGiuCho` khi lịch `ChoThanhToan`, `DaDat` còn lại) → ghi thông báo `LichHenDaHuy` cho tài khoản đặt. Lỗi ở bước nào cũng hoàn tác trọn.
- **Chữ `ly_do_huy` (Q27).** Bệnh nhân: "Bệnh nhân hủy lịch hẹn" (hoặc lý do tuỳ chọn tối đa 255 ký tự do họ nhập); Lễ tân và Quản trị viên: lý do nhập, bắt buộc, 1–255 ký tự; hệ thống vì bác sĩ nghỉ phép: "Bác sĩ nghỉ phép" (lý do nghỉ của bác sĩ là dữ liệu riêng tư, không đi vào cột này). Chữ tự do, không có mã lý do (xem TECH_DEBT dòng 106).
- **Hoàn cọc theo bậc (Q16, Q17).** Tiền hoàn tính từ TIỀN CỌC ĐÃ THU (giao dịch thanh toán thành công của lịch), không từ `tien_coc_snapshot`. Bệnh nhân và Lễ tân huỷ: theo bậc của `chinh_sach_hoan_snapshot` (không đọc `moc_hoan_tien` hiện hành, không hồi tố): lấy mốc có `so_gio_truoc_toi_thieu` LỚN NHẤT mà thời gian còn lại tới `thoi_gian` (mili giây nguyên) >= số giờ x 3.600.000 (nửa đóng: đúng 24 giờ được mốc 24, đúng 2 giờ được mốc 2); đã quá giờ hẹn hoặc không mốc nào: 0%. Quản trị viên override và hệ thống vì bác sĩ nghỉ phép: 100% (lỗi không do bệnh nhân). Số tiền = đã thu x tỷ lệ / 100 bằng BigInt đơn vị 0,01, làm tròn XUỐNG 0,01 (không số thực); chưa thu đồng nào (cọc 0đ, hay `ChoThanhToan` chưa thanh toán) thì không có số hoàn. Hộp xem trước (`cancel-preview`) dùng cùng hàm nên số "dự kiến" chỉ khác số thực tế khi giờ qua mốc (Q18).
- **Sau commit, đúng một lần.** Hoàn cọc (chỉ khi số hoàn > 0), rồi mời danh sách chờ (không khi bác sĩ nghỉ phép, không khi giờ hẹn đã tới hay qua). Lỗi của mỗi cổng chỉ ghi log và KHÔNG hoàn tác việc huỷ (HLH A3); thử lại hoàn tiền 3 lần cách 5 phút rồi giao Quản trị viên là việc của module ví.
- **Điều chưa ghi lại được.** `lich_hen` không lưu lý do huỷ dạng mã, nên khi tiến trình chết giữa commit và hoàn tiền, việc tính lại đúng số hoàn của đường 100% cần một cách khác (TECH_DEBT dòng 106).

## booking B12 — Lễ tân huỷ, tiếp đón, Vắng mặt và khoá no-show (12/11/2026, module booking; không đổi schema)

Không có `ALTER`: route của Lễ tân và hai hàm dùng chung `AppointmentTransitionService.checkIn` và `markNoShow` (nơi duy nhất ghi `trang_thai` của booking) chỉ đổi `lich_hen` và hai cột của `benh_nhan` theo các quy tắc sau (DB không ép, service giữ):

- **Một route, ba việc.** `POST /reception/appointments/:maLichHen/status` (chỉ Lễ tân; chi nhánh đọc từ `le_tan.chi_nhanh_id` ở DB mỗi request, không nhận từ client), thân `{ trangThai, lyDo? }`: `DaHuy` (cùng dịch vụ huỷ của B10, lý do `LeTanHuy`, `lyDo` bắt buộc 1–255 ký tự), `DaTiepDon` (tiếp đón) và `VangMat` (không có lý do); `lyDo` ở đích khác `DaHuy` bị bỏ qua (Q27). Chọn `HoanThanh` ra 409 `CHI_BAC_SI_HOAN_THANH`; mọi đích khác ngoài ma trận ra 409 `CHUYEN_TRANG_THAI_KHONG_HOP_LE` (riêng huỷ lịch không huỷ được ra 409 `LICH_HEN_KHONG_CHO_HUY`). Lịch ngoài chi nhánh của Lễ tân, không tồn tại và mã sai dạng cùng ra MỘT 404.
- **Thứ tự từ chối.** Phạm vi (404) → trạng thái nguồn → cấu hình → còn phải thu → cửa sổ. Thiếu `cau_hinh_he_thong`: tiếp đón và Vắng mặt ra 409 `HE_THONG_CHUA_CAU_HINH`; huỷ vẫn chạy (quy tắc 35).
- **Tiếp đón** (`DaXacNhan` → `DaTiepDon`): trong cửa sổ của quy tắc 40 (đóng hai đầu; mốc `now` cắt về giây) và đã thu đủ (số còn phải thu = 0, so bằng đơn vị 0,01, không so chuỗi; còn nợ là 409 `CON_PHAN_CHUA_THANH_TOAN` kèm số tiền). Khung giờ giữ `DaDat`. Thông báo: từ notification B6 (25/11/2026; notification Q7) ghi MỘT `thong_bao` `LichHenDaTiepDon` cho BÁC SĨ phụ trách (`lich_hen.bac_si_id`), gắn `lich_hen_id`, trong CÙNG giao dịch, SAU khi đổi trạng thái, CHỈ trong ứng dụng (không `email_thong_bao`); lỗi ghi ⇒ hoàn tác cả lần tiếp đón; trùng UNIQUE `thong_bao_index_lich_hen` ⇒ "đã có". Bệnh nhân không nhận (đang ở quầy). Thu tiền mặt tại quầy (module payment, làm sau) gọi CÙNG hàm `checkIn` với vai trò thanh toán: tự ghi tiền nên không đòi còn phải thu = 0 nhưng vẫn đòi cửa sổ (quy tắc 46, 47). Điều kiện thứ tự cho người gọi đó: gọi `checkIn` TRƯỚC mọi INSERT vào bảng có khoá ngoại tới `lich_hen`, hoặc sau khi chính nó đã `SELECT ... FOR UPDATE` hàng `lich_hen` theo khoá chính; nếu ghi bảng con trước thì hai lần thu tiền cùng một lịch cùng giữ khoá S rồi cùng nâng lên X và deadlock 1213 (thử lại xử lý được, kết quả đúng; đã đo). Không phải đua với huỷ: nâng khoá S lên X được InnoDB cấp vượt hàng đợi.
- **Vắng mặt** (`VangMat`; Lễ tân sau hết cửa sổ, Quản trị viên override không bị cửa sổ, job tự Vắng mặt theo hết ca; cùng MỘT hàm `markNoShow`): `so_lan_no_show` của TÀI KHOẢN ĐẶT (`lich_hen.benh_nhan_id`, kể cả lịch của hồ sơ người thân: schema không có cột đếm theo hồ sơ người thân, Q14) cộng 1 NGAY trong SQL (`so_lan_no_show = so_lan_no_show + 1`). Số mới >= `nguong_no_show` (đạt HOẶC vượt, Q25) và cờ đang tắt thì bật `khoa_dat_lich_do_no_show` và ghi thêm thông báo khoá, đúng MỘT lần; cờ đã bật thì chỉ tăng số, không cảnh báo lặp; sau khi Quản trị viên mở khoá mà số vẫn >= ngưỡng thì lần Vắng mặt kế tiếp khoá lại ngay (Q25). Không giải phóng khung giờ (giữ `DaDat`) và không mời danh sách chờ.
- **Thứ tự khoá, MỘT giao dịch `READ COMMITTED`.** Đọc thường `benh_nhan_id` và `chi_nhanh_id` của lịch (cột bất biến) → `benh_nhan` `FOR UPDATE` (tầng 2) → `lich_hen` `FOR UPDATE` THEO KHOÁ CHÍNH (tầng 6) → kiểm LẠI phạm vi, trạng thái và điều kiện dưới khoá → `UPDATE lich_hen` có điều kiện nguồn → cộng bộ đếm và bật cờ → thông báo (tầng 7, SAU khi đã khoá lịch). Hai lịch của cùng một tài khoản bị đánh Vắng mặt cùng lúc nối đuôi nhau ở `benh_nhan`; tiếp đón chỉ khoá `lich_hen`. Luồng "Điều chỉnh số lần no-show" làm sau phải khoá `benh_nhan` TRƯỚC, không khoá `tai_khoan` rồi `benh_nhan` (khoá ngoại `thong_bao` → `tai_khoan`).
- **Khoá ngầm đã đo, không nằm trong thứ tự trên.** Mọi `UPDATE lich_hen SET trang_thai` (huỷ, hết hạn, xác nhận, tiếp đón, hoàn thành, Vắng mặt) xin NGẦM khoá S trên hàng cha `benh_nhan` của chủ lịch NGAY SAU khi đã giữ X trên `lich_hen`, vì chỉ mục khoá ngoại `lich_hen_index_9 (benh_nhan_id, trang_thai, thoi_gian)` có cột `trang_thai`. Vì vậy Vắng mặt đua đổi trạng thái của CÙNG một lịch có thể deadlock 1213: giao dịch bị chọn hoàn tác và chạy lại thân (tối đa hai lần thử lại), kết quả luôn đúng; 503 `HE_THONG_DANG_BAN` chỉ khi ba lần liền (hiếm). Lệch thứ tự ngầm này đã được nhóm chấp nhận và ghi nợ (TECH_DEBT dòng 113).
- **Thông báo.** Ghi trong CÙNG giao dịch cho tài khoản ĐẶT và gắn với chính lịch: `LichHenVangMat` luôn, `KhoaDatLichNoShow` khi cờ vừa chuyển sang bật. Thao tác của Lễ tân không ghi nhật ký hành động và không lưu người thực hiện (Q28, TECH_DEBT dòng 111); dấu vết là `ly_do_huy`, `thoi_diem_huy`, `cap_nhat_lan_cuoi`.
## booking B14 — Quản trị viên override trạng thái lịch hẹn kèm nhật ký (13/11/2026, module booking; không đổi schema)

Không có `ALTER`: route `POST /admin/appointments/:maLichHen/override-status` và phương thức mới `AppointmentTransitionService.restoreConfirmed` chỉ đổi `lich_hen` (và, qua các hàm dùng chung đã có, `khung_gio`, `benh_nhan`, `thong_bao`) rồi ghi MỘT dòng `nhat_ky_hanh_dong`, theo các quy tắc sau (DB không ép, service giữ):

- **Ai và phạm vi.** Chỉ Quản trị viên (cả Toàn hệ thống và Chi nhánh). Quản trị viên Chi nhánh chỉ thấy lịch của chi nhánh được gán (đọc từ DB mỗi request); lịch ngoài phạm vi, không tồn tại hay mã sai dạng cùng ra 404 một thân, TRƯỚC mọi kiểm tra trạng thái.
- **Ma trận Q24 (PLAN 5.2) — 10 ô.** Nguồn `ChoThanhToan` chỉ tới `DaHuy`; nguồn `DaXacNhan`, `DaTiepDon`, `VangMat` tới hai trạng thái còn lại của nhóm {`DaXacNhan`, `DaTiepDon`, `VangMat`} và `DaHuy`. Không từ `HoanThanh`, `DaHuy`, `DaDoiLich`; không tới `HoanThanh` (chỉ Bác sĩ, 409 `CHI_BAC_SI_HOAN_THANH`), `DaDoiLich`, `ChoThanhToan`. Không khôi phục từ `DaHuy` (phải giữ lại khung giờ và đảo hoàn tiền: để sau nếu nhóm cần).
- **Lý do bắt buộc ở mọi đích:** 1 đến 255 ký tự sau khi cắt khoảng trắng, không giống mật khẩu, token hay băm (cùng bộ kiểm với nhật ký: 400 `LY_DO_BAT_BUOC`). Lý do vào `lich_hen.ly_do_huy` khi huỷ và vào `chi_tiet_thay_doi.ly_do` của nhật ký.
- **Mỗi đích dùng đúng lõi của luồng đó.** Huỷ: dịch vụ huỷ chung (hoàn 100% cọc đã thu, Q17; mời danh sách chờ nếu giờ hẹn còn ở tương lai). Vắng mặt: `markNoShow` (cộng `so_lan_no_show` của tài khoản đặt, bật cờ khoá theo ngưỡng, như mọi đường khác; thiếu `cau_hinh_he_thong` thì từ chối). Tiếp đón: `checkIn` KHÔNG bị cửa sổ và KHÔNG đòi thu đủ tiền (quy tắc 40, 47; **[cần điền]** nhóm có muốn chặn override sang `DaTiepDon` khi còn phải thu không: hiện không chặn). Khôi phục `DaXacNhan` (từ `VangMat` hay `DaTiepDon`): `restoreConfirmed`, khung giờ giữ `DaDat`, KHÔNG trừ `so_lan_no_show` và không mở cờ khoá (việc của use case "Điều chỉnh số lần no-show"); `VangMat → DaTiepDon` cũng không trừ.
- **Nhật ký hành động `OverrideLichHen` ghi CÙNG giao dịch** với việc đổi: lỗi ghi nhật ký thì hoàn tác TẤT CẢ (trạng thái, khung giờ, bộ đếm no-show, cờ, thông báo). `tai_khoan_id` là người thực hiện; `loai_doi_tuong = lich_hen`; `ma_doi_tuong = lich_hen_id`; `chi_nhanh_id` là chi nhánh của LỊCH (không phải của người thực hiện: Quản trị viên Toàn hệ thống không có chi nhánh); `ket_qua = ThanhCong`; `chi_tiet_thay_doi = { "truoc": { "trang_thai": … }, "sau": { "trang_thai": … }, "ly_do": … }`. `truoc` là trạng thái đọc DƯỚI khoá. Không ghi khung giờ, số hoàn, no-show (suy ra được) và không ghi tên, SĐT, email bệnh nhân. Lần từ chối (409, 404) không ghi dòng nào.
- **Thứ tự khoá.** Theo lõi của từng đích (PLAN 5.3): huỷ `khung_gio` rồi `lich_hen`; Vắng mặt `benh_nhan` rồi `lich_hen`; tiếp đón và khôi phục chỉ `lich_hen`; nhật ký (bảng chỉ-thêm) SAU CÙNG. Khoá S ngầm của khoá ngoại ở `UPDATE lich_hen SET trang_thai` (TECH_DEBT dòng 113) làm giao dịch `markNoShow` (kể cả do override gọi) có thể deadlock 1213 khi đua huỷ hay tiếp đón cùng một lịch; giao dịch bị hoàn tác chạy lại thân, kết quả luôn đúng (đo ở B14: 56 vòng mỗi ca, không lần nào hết lượt 503).
- **Thông báo.** Chỉ do các lõi đã có, cho tài khoản ĐẶT: huỷ (`LichHenDaHuy`), Vắng mặt (`LichHenVangMat`, và `KhoaDatLichNoShow` khi cờ vừa bật). Đích `DaTiepDon` đi qua `checkIn` nên từ notification B6 ghi `LichHenDaTiepDon` cho Bác sĩ phụ trách (chỉ trong ứng dụng, xem mục booking B12); khôi phục `DaXacNhan` KHÔNG có sự kiện.
- **Job tự Vắng mặt (B13).** Lịch được khôi phục `VangMat → DaXacNhan` (hoặc lùi `DaTiepDon → DaXacNhan`) mà ca đã kết thúc vẫn là ứng viên của job (`DaXacNhan`, giờ hẹn đã qua, ca đã kết thúc): job đánh Vắng mặt lại trong tối đa 5 phút và cộng no-show lần hai (nhóm chọn làm đúng Q24; TECH_DEBT dòng 120). Bệnh nhân đã đến thì override sang `DaTiepDon`, không phải `DaXacNhan`.

## payment P1 — Năm bảng tiền, cột loại hoàn tiền và ENUM nhật ký rút tiền (16/11/2026, module payment và wallet)

Migration `TaoBangThanhToanVi1793707200000` tạo năm bảng `giao_dich_thanh_toan`, `lich_su_hoan_tien`, `yeu_cau_rut_tien`, `giao_dich_vi`, `lan_doi_soat_nap_vi` (DDL nguyên văn từ `clinix_mysql.sql`, 35 câu) rồi mở rộng hai ENUM của `nhat_ky_hanh_dong`. Ba thay đổi so với DDL cũ của các bảng tiền (cả ba đã được Đại chốt ngày 15/11/2026):

- **`lich_su_hoan_tien.loai`** (`TuDong` | `DacBiet`, mặc định `TuDong`; Q23): phân biệt hoàn cọc tự động khi huỷ lịch (kể cả các lần thử lại) với hoàn tiền đặc biệt do Quản trị viên. Mỗi khoản thanh toán tối đa MỘT dòng `DacBiet` do service kiểm (DB không có chỉ mục riêng cho điều này).
- **Bảng mới `lan_doi_soat_nap_vi`** (Q9): mỗi dòng một lần đối soát nạp ví chưa cộng (`giao_dich_thanh_toan_id`, `so_lan_thu`, `ket_qua` `ThanhCong` | `ThatBai` | `KhongTheXuLy`, `nguoi_xu_ly_id` trống khi là job, `ly_do` ≤ 255, `thoi_diem`), UNIQUE `(giao_dich_thanh_toan_id, so_lan_thu)`. `so_lan_thu = 0` là lần cộng đầu bị lỗi lúc xác minh, `1` đến `3` là job tự động, từ `4` là Quản trị viên. `ly_do` chỉ ghi mã lỗi dạng mã hoặc lý do của Quản trị viên, không ghi văn bản lỗi gốc của cổng.
- **ENUM `nhat_ky_hanh_dong`** (Q17): `hanh_dong` thêm `DuyetRutTien`, `TuChoiRutTien`; `loai_doi_tuong` thêm `yeu_cau_rut_tien` (thêm CUỐI danh sách, không đổi thứ tự và giá trị đã lưu).

DB mới tạo từ `clinix_mysql.sql` đã có đủ. DB đang ở bản trước và cần giữ dữ liệu thì sao lưu trước rồi chạy `npm run migration:run` (migration trên). Câu mở rộng ENUM chạy cùng nội dung với:

```sql audit_rut_tien
ALTER TABLE nhat_ky_hanh_dong
  MODIFY hanh_dong ENUM ('DoiQuyen', 'OverrideLichHen', 'HoanTienDacBiet', 'DoiChiNhanhBacSi', 'ChinhNoShow', 'AnDanhGia', 'XuLyDoiLichNgoaiChinhSach', 'SuaGhiChuKham', 'BacSiHuyDotXuat', 'CapNhatCauHinh', 'XuLyNapViChuaCong', 'TaoTaiKhoanNhanSu', 'KhoaTaiKhoan', 'MoKhoaTaiKhoan', 'MoKhoaNoShow', 'DuyetThayDoiChiNhanh', 'TuChoiThayDoiChiNhanh', 'RutThayDoiChiNhanh', 'HuyThayDoiChiNhanh', 'DoiHieuLucThayDoiChiNhanh', 'PhanCongLichLamViec', 'GoLichLamViec', 'DuyetNghiPhep', 'TuChoiNghiPhep', 'DuyetRutTien', 'TuChoiRutTien') NOT NULL,
  MODIFY loai_doi_tuong ENUM ('tai_khoan', 'benh_nhan', 'lich_hen', 'ho_so_kham', 'danh_gia_bac_si', 'giao_dich_thanh_toan', 'yeu_cau_doi_lich_ngoai_chinh_sach', 'cau_hinh_he_thong', 'yeu_cau_thay_doi_chi_nhanh', 'lich_lam_viec', 'yeu_cau_nghi_phep', 'yeu_cau_rut_tien') NOT NULL COMMENT 'Bảng bị tác động';
```

**Hoàn tác (`down`)**: DDL của MySQL tự commit nên không hoàn tác nửa chừng được; migration vì vậy đếm TRƯỚC mọi câu DDL số dòng `nhat_ky_hanh_dong` còn dùng `DuyetRutTien`, `TuChoiRutTien` hoặc `yeu_cau_rut_tien`. Còn dòng nào ⇒ dừng với thông báo rõ, không xoá nhật ký, DB nguyên vẹn. Không còn dòng nào ⇒ trả ENUM về bản trước rồi xoá năm bảng (kèm mọi dòng của chúng: hệ thống chỉ dùng dữ liệu mẫu). Mục quy tắc nghiệp vụ đầy đủ của ví, thanh toán và hoàn tiền sẽ thêm ở task D1.

## doctor-exam D1 — Hồ sơ khám và đánh giá bác sĩ (17/11/2026, module doctor-exam; không đổi schema)

Không có `ALTER`: hai bảng `ho_so_kham` và `danh_gia_bac_si` do migration `TaoBangHoSoKham1793620800000` (doctor-exam P1) tạo đúng theo `clinix_mysql.sql`. DB chỉ giữ UNIQUE `lich_hen_id` ở cả hai bảng và hai CHECK `chk_danh_gia_so_sao`, `chk_danh_gia_an` (mục 1 quy tắc 14, 15); mọi quy tắc dưới đây do service giữ (DB không ép). Mã ở `apps/api/src/doctor/examination/` (riêng điểm trung bình ở `apps/api/src/search/ratings/`). Quy tắc 8 và 9 của mục 2 giữ nguyên chữ; mục này chi tiết hoá.

- **Ai ghi hồ sơ, khi nào (Q4, Q16).** Chỉ Bác sĩ phụ trách (`lich_hen.bac_si_id` = tài khoản trong access token; thân yêu cầu có khoá lạ như `bacSiId` là 400) ghi và sửa hồ sơ, và chỉ khi lịch ở `DaTiepDon` hoặc `HoanThanh`; trạng thái khác là 409 `KHONG_THE_GHI_HO_SO_KHAM`. Lịch của bác sĩ khác, không tồn tại hoặc mã sai dạng cùng ra MỘT 404, kiểm trước trạng thái. Hồ sơ độc lập với Hoàn thành (quy tắc 9 mục 2): `complete` không đòi có hồ sơ và ghi hồ sơ không đổi trạng thái lịch. Mã không có thao tác xoá hồ sơ. Quản trị viên override đưa lịch ra khỏi `DaTiepDon` không bị chặn vì đã có hồ sơ: dòng giữ nguyên, nhưng API của Bác sĩ chỉ trả nội dung khi lịch `DaTiepDon` hoặc `HoanThanh` (điều kiện nằm ở `ON` của `LEFT JOIN`), nên lịch quay lại `DaTiepDon` thì hồ sơ hiện lại.
- **Khoá khi ghi hồ sơ (PLAN 5.3, tầng 6 và 6b).** MỘT giao dịch `READ COMMITTED` (`withBookingTransaction`, thử lại 1213/1205 tối đa 2 lần): đọc thường lịch theo mã và `bac_si_id` NGOÀI giao dịch, rồi `lich_hen` `FOR UPDATE` theo khoá chính (tầng 6), kiểm LẠI bác sĩ, trạng thái và ngày tái khám dưới khoá, rồi `ho_so_kham` `FOR UPDATE` theo `lich_hen_id` (tầng 6b), kiểm `capNhatLanCuoi` người dùng đã thấy (lệch ⇒ 409 `HO_SO_KHAM_DA_THAY_DOI`), rồi `INSERT` hoặc `UPDATE`, rồi nhật ký. Khoá `lich_hen` TRƯỚC nên tuần tự hoá với hoàn thành, override và huỷ cùng một lịch; không khoá `khung_gio`, không `UPDATE lich_hen`. Hai luồng kia KHÔNG khoá `lich_hen`: gửi đánh giá không khoá tường minh (`HoanThanh` là trạng thái cuối và chủ lịch bất biến; UNIQUE `lich_hen_id` giải quyết đua), ẩn đánh giá chỉ khoá hàng `danh_gia_bac_si` (tầng 6b). `lock-order.ts` ghi hai bảng này ở tầng 6b; booking không xin khoá nào trên chúng.
- **Nhật ký sửa hồ sơ (Q3, Q15).** `SuaGhiChuKham` ghi cùng giao dịch khi và chỉ khi lịch đang `HoanThanh` và đã có dòng hồ sơ (sửa lại sau Hoàn thành); ghi lần đầu, sửa khi còn `DaTiepDon` và gửi lại đúng nội dung cũ không ghi nhật ký (gửi lại đúng nội dung cũ cũng không đổi `cap_nhat_lan_cuoi`). `chi_tiet_thay_doi` chỉ gồm trường có đổi (tối đa 4 khoá, cùng tập khoá ở `truoc` và `sau`), `chi_nhanh_id` là chi nhánh của LỊCH, không tên, SĐT, email. Lỗi ghi nhật ký hoàn tác cả lần ghi. Nội dung khám nằm trong nhật ký (`docs/TECH_DEBT.md` dòng 153: màn nhật ký sau này phải che).
- **Gửi đánh giá (Q6, Q7, Q18, Q19).** Chỉ Bệnh nhân là chủ lịch (`lich_hen.benh_nhan_id` = token, gồm lịch của hồ sơ người thân, kể cả hồ sơ đã ngừng dùng), lịch `HoanThanh` (quy tắc 8 mục 2), mỗi lịch một đánh giá (UNIQUE `lich_hen_id`; lần hai: 1062 ⇒ 409 `DA_DANH_GIA`), không giới hạn thời hạn sau Hoàn thành, không sửa, không xoá, không phụ thuộc hồ sơ khám. Số sao là số NGUYÊN 1 đến 5 (`so_sao` là `tinyint`: `3.5` phải bị chặn ở service vì MySQL làm tròn thành 4 và vẫn qua CHECK); nhận xét tuỳ chọn, rỗng sau chuẩn hoá ⇒ NULL. `bi_an` = 0 và `ly_do_an` NULL là hằng trong câu `INSERT`. Lịch của người khác hoặc không có ra 404 TRƯỚC mọi kiểm tra trạng thái; chưa `HoanThanh` ⇒ 409 `LICH_HEN_CHUA_HOAN_THANH`. Không ghi nhật ký, không thông báo. Bệnh nhân VẪN thấy đánh giá của mình khi đã bị ẩn, như chưa ẩn và không thấy lý do (Q19).
- **Ẩn đánh giá MỘT chiều (Q8).** Quản trị viên chỉ ẨN: `bi_an` từ 0 sang 1 kèm `ly_do_an` bắt buộc, 10 đến 255 đơn vị UTF-16 sau chuẩn hoá (DB chỉ đòi có lý do và tối đa 255). Không có đường hiện lại: không route `PUT`, `PATCH`, `DELETE` hay hiện lại, không câu `UPDATE` nào đặt `bi_an` về 0 trong mã vận hành, và tầng `audit` từ chối dòng `AnDanhGia` không đi từ `bi_an` false sang true. Hiện lại cần giá trị mới ở ENUM `hanh_dong` của `nhat_ky_hanh_dong` (đổi schema) nên để sau. Ẩn lần hai ⇒ 409 `DANH_GIA_DA_AN` (không lộ lý do cũ), không ghi nhật ký. Nhật ký `AnDanhGia` cùng giao dịch: `chi_nhanh_id` là chi nhánh của LỊCH được đánh giá (không phải của Quản trị viên), `ma_doi_tuong` là `danh_gia_bac_si_id`, `chi_tiet_thay_doi` = `{ "truoc": { "bi_an": false }, "sau": { "bi_an": true }, "ly_do": …, "bac_si_id": … }` (không nhận xét, không tên); lỗi ghi nhật ký hoàn tác cả việc ẩn. Phạm vi: Toàn hệ thống ẩn mọi đánh giá; Quản trị viên Chi nhánh chỉ đánh giá của lịch có `lich_hen.chi_nhanh_id` = chi nhánh được gán (chi nhánh lúc đặt, bất biến); ngoài phạm vi, không có hoặc id sai dạng ra MỘT 404, quyết TRƯỚC khoá và mọi ghi. Ẩn không đổi `so_sao`, `nhan_xet`, `thoi_diem_tao`.
- **Điểm trung bình tính khi đọc, loại đánh giá đã ẩn (Q9 đã chốt; triển khai ở task B9, issue #405).** Điểm trung bình và số lượt của bác sĩ KHÔNG lưu thành cột và không cache: tính bằng một câu `GROUP BY` trên `danh_gia_bac_si` nối `lich_hen` (bác sĩ suy qua `lich_hen.bac_si_id`), chỉ lấy `bi_an = 0`, một chữ số thập phân; ẩn một đánh giá làm điểm và số lượt đổi ngay ở lần đọc kế tiếp; bác sĩ chưa có lượt nào thì điểm `null` và 0 lượt. Không đổi schema (đã đo ở task X1, M5 và M6). Câu mẫu ở cuối `clinix_mysql.sql`.
- **Ai đọc nội dung hồ sơ (Q4, Q21; PLAN H10).** Chỉ Bác sĩ phụ trách (lịch `DaTiepDon` hoặc `HoanThanh`, qua `GET /doctor/appointments/…`) và Bệnh nhân là chủ lịch (CHỈ lịch `HoanThanh`, qua `GET /patient/exam-records/:maLichHen`; chưa có hồ sơ thì `hoSoKham` là `null`, không nội dung giả). Lễ tân và Quản trị viên (cả hai phạm vi) KHÔNG có route nào trả nội dung hồ sơ hay cờ "có hồ sơ"; màn kiểm duyệt của Quản trị viên chỉ trả đánh giá bằng danh sách trắng khoá phản hồi (không SĐT, email, `ly_do_kham`, nội dung hồ sơ). API đặt lịch của Bệnh nhân không thêm khoá hồ sơ hay đánh giá (Bệnh nhân đọc qua API riêng của `doctor`).

## booking B19 — Mốc thời gian từng bước của lịch hẹn (18/11/2026, module booking)

Thêm ba cột `lich_hen.thoi_diem_xac_nhan`, `lich_hen.thoi_diem_tiep_don`, `lich_hen.thoi_diem_hoan_thanh` (datetime, NULL được, không DEFAULT, không CHECK, không chỉ mục) ngay sau `thoi_diem_tao`, để chi tiết lịch hẹn của Bệnh nhân, Bác sĩ, Lễ tân và Quản trị viên hiện giờ THẬT của từng bước (issue #551; Đại chọn phương án "ba cột mốc" ngày 18/11/2026; TECH_DEBT dòng 111). Mốc nằm trong CÙNG câu `UPDATE` hoặc `INSERT` với `trang_thai`, trong cùng giao dịch và dưới khoá `lich_hen` đã giữ, nên không thêm khoá và không thêm câu ghi.

- **Ai ghi mốc nào.** `thoi_diem_xac_nhan`: tạo lịch cọc 0đ (`INSERT` thẳng `DaXacNhan`) bằng `thoi_diem_tao`; xác nhận thanh toán (`confirmPaid` của `payment`) bằng giờ của lượt thanh toán. `thoi_diem_tiep_don`: `checkIn` của Lễ tân, của thanh toán tiền mặt tại quầy và của Quản trị viên override. `thoi_diem_hoan_thanh`: `complete` của Bác sĩ. Mọi mốc là `toSecond(now)` của lượt ghi (giờ Việt Nam, như `thoi_diem_huy`).
- **Quy tắc xoá (Quản trị viên override).** Đưa lịch về `DaXacNhan` hoặc sang `VangMat` XOÁ `thoi_diem_tiep_don` (một quy tắc theo trạng thái ĐÍCH, không rẽ theo nguồn); `thoi_diem_xac_nhan` giữ nguyên (lịch vẫn là lịch đã xác nhận lúc đó). `thoi_diem_hoan_thanh` không bao giờ phải xoá: không vai nào đi ra khỏi `HoanThanh` (ma trận Q24). Huỷ (mọi người gọi, kể cả hết hạn giữ chỗ) GIỮ NGUYÊN mọi mốc đã có: đó là sự thật đã xảy ra, thời điểm huỷ nằm ở `thoi_diem_huy`. Nhật ký `OverrideLichHen` vẫn giữ lịch sử đổi trạng thái.
- **Bất biến (INV-06, kiểm bằng test).** `thoi_diem_hoan_thanh` khác NULL chỉ khi `trang_thai` = `HoanThanh`; `thoi_diem_tiep_don` khác NULL chỉ khi `DaTiepDon`, `HoanThanh` hoặc `DaHuy`.
- **Lịch cũ và bước bỏ qua.** Lịch tạo trước B19 có cả ba cột NULL và hiện dấu "—", KHÔNG điền giả; các lần đổi trạng thái sau đó chỉ ghi mốc của đúng bước vừa làm. Override tiến bỏ bước không xảy ra theo ma trận hiện tại; nếu sau này mở, mốc của bước bị bỏ qua để NULL và mốc bước đích là giờ override. `VangMat` và `DaHuy` không có cột riêng (`DaHuy` đã có `thoi_diem_huy`).
- **Đổi lịch (đã có mã, reschedule B1, B4).** Lịch mới `INSERT` qua cùng hàm tạo lịch (mốc xác nhận theo quy tắc trên), lịch cũ thành `DaDoiLich` giữ nguyên mọi mốc. Cột bộ đếm `so_lan_tu_doi_lich` của lịch mới: mục "reschedule P1".
- **Chuyển đổi.** DB mới tạo từ `clinix_mysql.sql` đã có ba cột. DB đang ở bản trước thì sao lưu trước, chạy đúng ba lệnh sau theo thứ tự (migration `MocThoiGianLichHen1793793600000` chạy cùng nội dung); lịch cũ không phải điền lại:

```sql lich_hen_moc_thoi_gian
ALTER TABLE `lich_hen` ADD COLUMN `thoi_diem_xac_nhan` datetime COMMENT 'Lúc lịch thành DaXacNhan lần đầu (booking B19): lịch cọc 0đ bằng thoi_diem_tao, lịch có cọc là lúc xác nhận thanh toán. NULL khi chưa xác nhận hoặc lịch tạo trước B19 (không điền giả). Giữ nguyên khi lịch lùi trạng thái hoặc bị hủy' AFTER `thoi_diem_tao`;
ALTER TABLE `lich_hen` ADD COLUMN `thoi_diem_tiep_don` datetime COMMENT 'Lúc lịch thành DaTiepDon (Lễ tân tiếp đón, thu tiền mặt tại quầy hoặc Quản trị viên chuyển trạng thái, booking B19). Bị xóa (NULL) khi lịch về DaXacNhan hoặc sang VangMat, giữ nguyên khi hủy. NULL ở lịch tạo trước B19' AFTER `thoi_diem_xac_nhan`;
ALTER TABLE `lich_hen` ADD COLUMN `thoi_diem_hoan_thanh` datetime COMMENT 'Lúc Bác sĩ hoàn thành ca khám, lịch thành HoanThanh (booking B19). HoanThanh là trạng thái cuối nên mốc này không bị xóa. NULL khi chưa hoàn thành hoặc lịch tạo trước B19' AFTER `thoi_diem_tiep_don`;
```

Kiểm tra sau chuyển đổi: mọi lịch cũ còn nguyên với ba cột NULL; `SHOW CREATE TABLE lich_hen` có ba cột theo thứ tự sau `thoi_diem_tao` và trước `cap_nhat_lan_cuoi`. Hoàn tác (`down`) gỡ ba cột theo thứ tự ngược; migration CHẶN (không đổi gì) khi còn lịch có mốc khác NULL, để không làm mất dữ liệu im lặng.

## payment D1 — Ví, thanh toán và hoàn tiền (21/11/2026, module payment và wallet; không đổi schema)

Không có `ALTER`: năm bảng tiền do migration của payment P1 tạo đúng theo `clinix_mysql.sql` (mục "payment P1" ở trên). Mục này gom các quy tắc mà SERVICE giữ (DB không ép) cho đúng mã đã viết ở payment B2 đến B18; chi tiết từng quy tắc ở mục 2, dòng 54 đến 62 (bổ sung quy tắc 12 và 42). Mã: `apps/api/src/wallet/` và `apps/api/src/payment/`; số [đề xuất] và quyết định đã chốt ở `docs/features/payment/PLAN.md` và `TRACKING.md`.

- **DB bảo vệ** (mục 1): `chk_vi_so_du` (số dư và đang giữ không âm, đang giữ ≤ số dư), `chk_gd_thanh_toan_loai`, `chk_gd_tien_mat_nguoi_thu`, `chk_gd_vi_tham_chieu` (mỗi dòng sổ cái trỏ đúng MỘT nguồn theo loại), `chk_gd_vi_dau_so_tien` (dấu số tiền theo loại), `chk_rut_tien_xu_ly`, UNIQUE `(phuong_thuc, ma_giao_dich_cong)`, UNIQUE `(giao_dich_thanh_toan_id, so_lan_thu)` của `lich_su_hoan_tien` và của `lan_doi_soat_nap_vi`, UNIQUE `vi_noi_bo.benh_nhan_id`.
- **Service bảo vệ, DB KHÔNG ép** (kiểm bằng bất biến IVT-01 đến IVT-07 trên MySQL thật sau mọi test ghi ví): `so_du` = tổng sổ cái (IVT-01); `so_tien_dang_giu` = tổng yêu cầu rút `ChoDuyet` (IVT-02); nạp `ThanhCong` không `ChoDoiSoat` có đúng một dòng `Nap` (IVT-04); thanh toán cọc qua ví có đúng một dòng `ThanhToan` cùng độ lớn (IVT-05); tổng hoàn `ThanhCong` ≤ đã thanh toán, mỗi dòng hoàn có đúng một dòng `HoanTien` (IVT-06); mỗi chuỗi lịch tối đa một khoản `Vi` > 0 và một khoản tiền mặt (IVT-07); một `DacBiet` mỗi khoản; một yêu cầu rút `ChoDuyet` mỗi Bệnh nhân.
- **Quyền** (PLAN payment Q10): Bệnh nhân chỉ thao tác ví của chính mình (chủ sở hữu từ phiên đăng nhập; lịch của người khác ⇒ 404 cùng thân); Lễ tân chỉ thu tiền mặt lịch ở chi nhánh được gán (quy tắc 45 đến 47); MỌI thao tác tài chính của Quản trị viên (duyệt rút, hoàn đặc biệt, nạp ví chưa cộng, cấu hình cọc) chỉ phạm vi Toàn hệ thống vì ví không thuộc chi nhánh nào; Bác sĩ không có quyền nào trên tiền.
- **Dữ liệu mẫu** (payment B18): `npm run seed:payment-demo` gắn cọc và mốc cho hai dịch vụ mẫu và nạp ví mẫu qua đúng `WalletLedger` (`docs/DEV_SETUP.md`); test tự động không dùng seed.
- **Truy vấn mẫu** cuối `clinix_mysql.sql`: hàng đợi "nạp ví chưa cộng", số còn hoàn được của các khoản (hoàn đặc biệt), và kiểm sổ cái khớp số dư (IVT-01).

## admin D6 — Yêu cầu thay đổi chi nhánh: rút, hủy, quá hạn, dời hiệu lực (22/11/2026, module admin; không đổi schema)

Không có `ALTER`: cột, trạng thái và ràng buộc (`DaRut`, `DaHuy`, cột hủy, `qua_han_luc`, `so_lan_doi_hieu_luc`, cột sinh UNIQUE `dang_mo_chi_nhanh`, `chk_yc_chi_nhanh_xu_ly`, `email_thong_bao.BoQua`) đã có từ migration admin P3 (Q47, Q48). Mục này gom phần SERVICE giữ, đúng mã đã viết ở admin B9, B10, B11, B21, B22 (`apps/api/src/admin/branch-change-requests/`) và C4 (`apps/api/src/notification/`); quy tắc 30 đến 34 ở mục 2 đã cập nhật theo. Câu chữ thông báo là [đề xuất], đối chiếu Figma ở admin X1.

- **Mã sự kiện `thong_bao.loai_su_kien` của yêu cầu thay đổi chi nhánh.** UNIQUE `thong_bao_index_yeu_cau_chi_nhanh` là `(yêu cầu, tài khoản, loại sự kiện)`, nên loại có thể báo LẠI cùng một người mang hậu tố phiên bản `:v{n}`. Tám mã (mã thứ tám thêm 15/12/2026):

  | Mã | Người nhận | Thư | Khi nào |
  |---|---|---|---|
  | `KetQuaYeuCauThayDoiChiNhanh` | người đề xuất | có | duyệt hoặc từ chối (loại trừ nhau nên một mã) |
  | `ThayDoiChiNhanhAnhHuongLichHen:v{n}` | bệnh nhân có lịch bị ảnh hưởng | có | duyệt; `n` = `so_lan_doi_hieu_luc` + 1 (lúc duyệt luôn `v1`) |
  | `HuyThayDoiChiNhanh` | bệnh nhân đã được báo, người đề xuất | có | hủy; câu cho bệnh nhân KHÔNG có lý do (lý do là ghi chú nội bộ) |
  | `DoiHieuLucThayDoiChiNhanh:v{n}` | bệnh nhân (quy tắc 33) | có | dời; `n` = `so_lan_doi_hieu_luc` sau khi tăng |
  | `KetQuaDoiHieuLucThayDoiChiNhanh:v{n}` [đề xuất] | người đề xuất | không | dời (tách khỏi mã của bệnh nhân để người đề xuất không nhận thư viết cho bệnh nhân và không bị lần hủy sau tính là "bệnh nhân đã được báo") |
  | `YeuCauThayDoiChiNhanhQuaHan:v{n}` | mọi Quản trị viên Toàn hệ thống đang hoạt động, người đề xuất | không | job đánh dấu quá hạn; `n` = `so_lan_doi_hieu_luc` + 1, nên quá hạn lại sau khi dời là cảnh báo mới |
  | `RutThayDoiChiNhanh` [đề xuất] | Quản trị viên Toàn hệ thống đang hoạt động (trừ chính người rút) | không | rút |
  | `ThayDoiChiNhanhChoDuyet` [đề xuất] | Quản trị viên Toàn hệ thống đang hoạt động (trừ chính người gửi) | không | gửi yêu cầu mới (bổ sung Q9, 15/12/2026), cùng giao dịch tạo yêu cầu |

  Chú thích cột `thong_bao.loai_su_kien` trong `CREATE TABLE` (cả `clinix_mysql.sql` và `clinix.dbml`) mới liệt kê hai mã đầu; bảng trên thay thế.
- **"Bệnh nhân đã được báo"** (dùng khi hủy và khi dời) = tài khoản đã có thông báo `ThayDoiChiNhanhAnhHuongLichHen:v*` hoặc `DoiHieuLucThayDoiChiNhanh:v*` của yêu cầu. Hủy và dời chuyển thư còn chờ của hai loại này sang `BoQua` TRƯỚC khi xếp thư mới (quy tắc 34); thư kết quả của người đề xuất không bị dừng.
- **Hai mốc thời gian (Q48).** `hieu_luc_tu` là thời điểm DỰ KIẾN có hiệu lực: người duyệt chọn (Q5), phải `>=` lúc duyệt + `so_ngay_bao_truoc` ngày và sau lúc duyệt; dời được khi quá hạn. `ap_dung_luc` là lúc THỰC SỰ áp dụng. Giao diện ghi đúng hai nhãn "dự kiến có hiệu lực" và "đã áp dụng lúc". Chú thích cột `hieu_luc_tu` trong `CREATE TABLE` ("thời điểm thay đổi bắt đầu có hiệu lực", câu hỏi ai chọn) đã lỗi thời; ý ở đây thay thế.
- **Tự duyệt (Q4).** Được phép (quy tắc 32). Chú thích cột `nguoi_duyet_id` trong `CREATE TABLE` còn ghi "[cần điền]" là lỗi thời.
- **Nhật ký hành động** (cùng giao dịch với thao tác; ghi lỗi thì hoàn tác cả thao tác): `DuyetThayDoiChiNhanh`, `TuChoiThayDoiChiNhanh`, `RutThayDoiChiNhanh`, `HuyThayDoiChiNhanh` (`{ly_do_huy, hieu_luc_tu, qua_han, so_benh_nhan_da_bao}`), `DoiHieuLucThayDoiChiNhanh` (`{truoc:{hieu_luc_tu}, sau:{hieu_luc_tu}, so_lan_doi_hieu_luc, so_benh_nhan_thong_bao_lai}`); áp dụng bởi job không ghi.
- **Chạy đua.** Mọi thao tác khoá hàng yêu cầu (`FOR UPDATE`) rồi `UPDATE` có điều kiện trạng thái: rút và duyệt đồng thời, hai lần hủy, hai lần dời, hủy và job áp dụng đồng thời đều chỉ một bên thắng (test YCB-30, CN-103, CN-96).

## doctor UX7 — Nghỉ theo ca nhiều ngày: một yêu cầu cho khoảng ngày và MỘT ca (23/11/2026, module doctor; ĐỔI CHECK)

Đổi nhánh `TheoCa` của CHECK `chk_nghi_phep_hinh_thuc` (bảng `yeu_cau_nghi_phep`) từ `ngay_bat_dau = ngay_ket_thuc` thành `ngay_bat_dau <= ngay_ket_thuc` (nhánh `CaNgay` và điều kiện `ca` bắt buộc khi `TheoCa` giữ nguyên), và đổi câu COMMENT của bảng cho khớp. Không thêm cột, không đổi dòng nào (issue #582; G7 phương án A, T3 của kế hoạch cải tiến giao diện doctor ngày 19/11/2026; Trung đã đồng ý). Yêu cầu theo ca của Bác sĩ nay có thể kéo dài nhiều ngày, Admin duyệt MỘT lần, và chỉ ca đã chọn ở mỗi ngày bị chặn hay huỷ lịch.

- **Tác động theo ca.** Mọi nơi đã dùng `(ngày, ca)` đúng cho khoảng mà không đổi mã: `leaveCoversShift` (ca bị phủ khi ngày thuộc khoảng và đúng ca), chặn đặt lịch (D4), lưới lịch làm việc, tìm lịch hẹn bị ảnh hưởng (`tuNgay`, `denNgay` và `ca` trong cùng một lọc) và đếm lịch theo từng ca. Cổng giữa `doctor` và `booking` KHÔNG đổi.
- **Quy tắc ở API (không đổi schema thêm).** `TheoCa` cần `ca` ∈ {`CaSang`, `CaChieu`} và `tuNgay <= denNgay`; mã lỗi `NGHI_THEO_CA_CHI_MOT_NGAY` không còn. Các hạn 31 ngày liên tiếp, hôm nay + 90 ngày, tối đa 5 yêu cầu chờ duyệt và quy tắc chồng nhau (Q21: hai yêu cầu `TheoCa` chỉ chồng khi giao ngày VÀ cùng ca) áp nguyên cho `TheoCa` nhiều ngày. Nhật ký `DuyetNghiPhep` và `TuChoiNghiPhep` nhận `ca` khác NULL với khoảng nhiều ngày.
- **Chuyển đổi.** DB mới tạo từ `clinix_mysql.sql` đã có CHECK mới. DB đang ở bản trước thì sao lưu trước, chạy đúng hai lệnh sau theo thứ tự (migration `NghiTheoCaNhieuNgay1793880000000` chạy cùng nội dung); mọi dòng `TheoCa` cũ (một ngày) thoả CHECK mới nên không phải sửa:

```sql yeu_cau_nghi_phep_theo_ca_nhieu_ngay
ALTER TABLE `yeu_cau_nghi_phep` DROP CHECK `chk_nghi_phep_hinh_thuc`, ADD CONSTRAINT `chk_nghi_phep_hinh_thuc` CHECK (
    (`hinh_thuc_nghi` = 'CaNgay' AND `ca` IS NULL AND `ngay_bat_dau` <= `ngay_ket_thuc`)
    OR (`hinh_thuc_nghi` = 'TheoCa' AND `ca` IS NOT NULL AND `ngay_bat_dau` <= `ngay_ket_thuc`)
);
ALTER TABLE `yeu_cau_nghi_phep` COMMENT = 'Ràng buộc theo hình thức nghỉ. CaNgay: không có ca, ngày bắt đầu <= ngày kết thúc (được nghỉ nhiều ngày). TheoCa: bắt buộc có ca, ngày bắt đầu <= ngày kết thúc (được nghỉ nhiều ngày, một ca).';
```

Kiểm tra sau chuyển đổi: `SHOW CREATE TABLE yeu_cau_nghi_phep` có hai CHECK `chk_nghi_phep_hinh_thuc` (nhánh `TheoCa` dùng `<=`) và `chk_nghi_phep_xu_ly`, và COMMENT mới; chèn thử một dòng `TheoCa` nhiều ngày thành công, một dòng `TheoCa` không có `ca` hay có `ngay_bat_dau` sau `ngay_ket_thuc` bị từ chối. Hoàn tác (`down`) đưa CHECK và COMMENT về chữ cũ; migration CHẶN (không đổi gì, báo số dòng) khi còn yêu cầu `TheoCa` có `ngay_bat_dau` khác `ngay_ket_thuc` (ở mọi trạng thái), để không xoá hay tách dữ liệu của người dùng.

## reschedule P1 — Bộ đếm tự đổi lịch, cột thông báo yêu cầu đổi lịch và hành động DoiLichHo (24/11/2026, module booking, scope #9 "Đổi lịch hẹn"; ĐỔI SCHEMA)

Một migration (`DoiLich1793966400000`, issue #634) dựng nền dữ liệu cho scope đổi lịch (use case 2.4.9, 2.4.30, 2.4.31). Đại đã trả lời trực tiếp Q1, Q5, Q6, Q7 (a) ngày 24/11/2026 và duyệt kế hoạch P1 cùng ngày.

- **Bảng `yeu_cau_doi_lich_ngoai_chinh_sach`.** Bảng đã có trong `clinix_mysql.sql` từ trước nhưng KHÔNG migration nào tạo (kiểm ngày 24/11/2026: file SQL có 46 bảng, migration tạo 36; migration vận hành chỉ nhắc tên bảng trong ENUM `loai_doi_tuong`). Khóa ngoại của `thong_bao` và entity mới cần bảng nên migration này tạo bằng đúng tám câu của file SQL chính thức (bảng, chỉ mục `(trang_thai, thoi_diem_tao)`, COMMENT bảng, ba khóa ngoại, hai CHECK `chk_doi_lich_xu_ly` và `chk_doi_lich_nguoi_xu_ly`). Không đổi bảng; không thêm UNIQUE chặn nhiều yêu cầu `ChoDuyet` cho một lịch (Q4: service khoá `lich_hen` rồi kiểm).
- **`lich_hen.so_lan_tu_doi_lich`** (`int NOT NULL DEFAULT 0`, đặt sau `lich_hen_truoc_id`, CHECK `chk_lich_hen_so_lan_tu_doi` `>= 0`). Là bộ đếm số lần Bệnh nhân TỰ đổi trong chuỗi đổi lịch (Q1), không phải độ sâu chuỗi: lịch mới = lịch cũ + 1 khi Bệnh nhân tự đổi, bằng lịch cũ khi Lễ tân đổi hộ hoặc Lễ tân/Quản trị viên duyệt yêu cầu ngoài chính sách, lịch cũ giữ nguyên. Lịch có trước nhận 0, KHÔNG điền giả. Kiểu `int` cùng kiểu `cau_hinh_he_thong.so_lan_tu_doi_lich_toi_da` để không tràn khi cấu hình lớn `[đề xuất]`. CHECK chỉ tham chiếu cột mới (không tham chiếu cột AUTO_INCREMENT nên không dính lỗi 3818 của quy tắc service 27).
- **`thong_bao.yeu_cau_doi_lich_ngoai_chinh_sach_id`** (nullable, khóa ngoại tới bảng yêu cầu, đặt sau `lich_hen_id`) và UNIQUE `thong_bao_index_yeu_cau_doi_lich (yeu_cau_doi_lich_ngoai_chinh_sach_id, tai_khoan_id, loai_su_kien)` (Q5, nếp `thong_bao_index_yeu_cau_chi_nhanh`). Thông báo của yêu cầu để `lich_hen_id` trống để không trùng UNIQUE `thong_bao_index_lich_hen` khi một lịch có nhiều yêu cầu theo thời gian; thông báo không thuộc yêu cầu để cột này NULL (nhiều dòng NULL được phép).
- **ENUM `nhat_ky_hanh_dong.hanh_dong`** thêm `DoiLichHo` Ở CUỐI (Q6; 26 giá trị cũ giữ nguyên thứ tự, nay 27). Luật kiểm của nó ở `audit/` là việc của reschedule P2: cho đến lúc đó `audit-validation.ts` chưa có `case` cho `DoiLichHo` (giống `XuLyDoiLichNgoaiChinhSach` hiện nay). `loai_doi_tuong` không đổi.
- **Quy tắc.** Quy tắc service 2 (đổi lịch chỉ cho khi lịch cũ ở `DaXacNhan`) đã được xác nhận (Q7 (a)), bỏ chữ "[đề xuất, chưa xác nhận]". Thêm quy tắc DB 43 (CHECK bộ đếm), sửa quy tắc DB 28 (thêm UNIQUE mới), thêm quy tắc service 63 (ý nghĩa và cách dùng bộ đếm) và 64 (độ dài chuỗi, mỗi lịch cũ một lịch mới). Quy tắc service 27 giữ nguyên ("CHƯA có mã triển khai" vẫn đúng); reschedule B1 sửa khi có mã.
- **Chuyển đổi.** DB mới tạo từ `clinix_mysql.sql` đã đủ. DB đang ở bản trước thì sao lưu trước, nếu CHƯA có bảng `yeu_cau_doi_lich_ngoai_chinh_sach` thì tạo bảng bằng đúng tám câu của nó trong `clinix_mysql.sql` (migration `DoiLich1793966400000` làm việc này và các câu sau theo đúng thứ tự); rồi chạy:

```sql reschedule_p1_doi_lich
ALTER TABLE `lich_hen` ADD COLUMN `so_lan_tu_doi_lich` int NOT NULL DEFAULT 0 COMMENT 'Số lần Bệnh nhân đã TỰ đổi trong chuỗi đổi lịch tính tới lịch này (reschedule P1, Q1). Lịch mới = lịch cũ + 1 khi Bệnh nhân tự đổi; bằng lịch cũ khi Lễ tân đổi hộ hoặc Lễ tân/QTV duyệt yêu cầu ngoài chính sách; lịch không phải do đổi lịch tạo, và mọi lịch tạo trước P1, = 0' AFTER `lich_hen_truoc_id`;
ALTER TABLE `lich_hen` ADD CONSTRAINT `chk_lich_hen_so_lan_tu_doi` CHECK (
    `so_lan_tu_doi_lich` >= 0
);
ALTER TABLE `thong_bao` ADD COLUMN `yeu_cau_doi_lich_ngoai_chinh_sach_id` bigint COMMENT 'Chỉ có với thông báo sinh từ một yêu cầu đổi lịch ngoài chính sách (reschedule P1, Q5); khi có thì thông báo không gắn lịch hẹn (tránh trùng UNIQUE thong_bao_index_lich_hen khi một lịch có nhiều yêu cầu theo thời gian). Cùng (yêu cầu, tài khoản, loại sự kiện) chỉ có 1 thông báo' AFTER `lich_hen_id`;
CREATE UNIQUE INDEX `thong_bao_index_yeu_cau_doi_lich` ON `thong_bao` (`yeu_cau_doi_lich_ngoai_chinh_sach_id`, `tai_khoan_id`, `loai_su_kien`);
ALTER TABLE `thong_bao` ADD FOREIGN KEY (`yeu_cau_doi_lich_ngoai_chinh_sach_id`) REFERENCES `yeu_cau_doi_lich_ngoai_chinh_sach` (`yeu_cau_doi_lich_ngoai_chinh_sach_id`);
ALTER TABLE `nhat_ky_hanh_dong` MODIFY `hanh_dong` ENUM ('DoiQuyen', 'OverrideLichHen', 'HoanTienDacBiet', 'DoiChiNhanhBacSi', 'ChinhNoShow', 'AnDanhGia', 'XuLyDoiLichNgoaiChinhSach', 'SuaGhiChuKham', 'BacSiHuyDotXuat', 'CapNhatCauHinh', 'XuLyNapViChuaCong', 'TaoTaiKhoanNhanSu', 'KhoaTaiKhoan', 'MoKhoaTaiKhoan', 'MoKhoaNoShow', 'DuyetThayDoiChiNhanh', 'TuChoiThayDoiChiNhanh', 'RutThayDoiChiNhanh', 'HuyThayDoiChiNhanh', 'DoiHieuLucThayDoiChiNhanh', 'PhanCongLichLamViec', 'GoLichLamViec', 'DuyetNghiPhep', 'TuChoiNghiPhep', 'DuyetRutTien', 'TuChoiRutTien', 'DoiLichHo') NOT NULL;
```

Kiểm tra sau chuyển đổi: `SHOW CREATE TABLE lich_hen` có cột `so_lan_tu_doi_lich` ngay sau `lich_hen_truoc_id` và CHECK `chk_lich_hen_so_lan_tu_doi`, mọi lịch cũ có giá trị 0; `SHOW CREATE TABLE thong_bao` có cột mới ngay sau `lich_hen_id`, UNIQUE `thong_bao_index_yeu_cau_doi_lich` và một khóa ngoại mới (`thong_bao_ibfk_4`); `SHOW COLUMNS FROM nhat_ky_hanh_dong LIKE 'hanh_dong'` có 27 giá trị, `DoiLichHo` cuối cùng; chèn `so_lan_tu_doi_lich = -1` bị từ chối (lỗi 3819). Hoàn tác (`down`) bỏ khóa ngoại, chỉ mục và cột của `thong_bao`, CHECK và cột của `lich_hen`, đưa ENUM về 26 giá trị và xoá bảng yêu cầu; migration CHẶN (không đổi gì, báo SỐ dòng, không lộ id, tên hay lý do) khi còn lịch hẹn có `so_lan_tu_doi_lich` khác 0, thông báo gắn yêu cầu đổi lịch, dòng nhật ký `DoiLichHo` hoặc yêu cầu đổi lịch ngoài chính sách, để không xoá hay làm mất dữ liệu im lặng.

## notification P2 — Chỉ mục danh sách thông báo theo tài khoản (25/11/2026, scope #10 "Thông báo"; ĐỔI SCHEMA: chỉ thêm chỉ mục)

Một migration (`ChiMucThongBaoTaiKhoan1794139200000`, issue #657) thêm chỉ mục `thong_bao_index_tai_khoan_thoi_diem (tai_khoan_id, thoi_diem_tao, thong_bao_id)` cho danh sách "Tất cả" của Trung tâm thông báo (use case 2.4.59; câu `WHERE tai_khoan_id = ? ORDER BY thoi_diem_tao DESC, thong_bao_id DESC LIMIT ? OFFSET ?`).

- **Lý do (số đo X1 M1, 25/11/2026).** Với một tài khoản 20.000 thông báo, câu không lọc `trang_thai_doc` chỉ dùng được tiền tố `tai_khoan_id` của `thong_bao_index_25 (tai_khoan_id, trang_thai_doc, thoi_diem_tao)` nên phải `Using filesort`; hai bộ lọc "Chưa đọc", "Đã đọc" vẫn dùng `thong_bao_index_25` và không filesort. Tiêu chí đặt trước của M1 coi filesort ở "Tất cả" là không đạt, nên chỉ mục này được thêm trước khi có API danh sách (notification B2).
- **Không đổi gì khác.** Không đổi bảng, cột, enum, CHECK, UNIQUE hay khóa ngoại; `thong_bao_index_25` giữ nguyên (vẫn phục vụ đếm chưa đọc và hai bộ lọc). Không thêm chỉ mục `lich_hen (trang_thai, thoi_gian)`: số đo X1 M3 đạt nên phần (a) của task P2 không làm, nợ kỹ thuật dòng 90 giữ nguyên.
- **Chuyển đổi.** DB mới tạo từ `clinix_mysql.sql` đã đủ. DB đang ở bản trước chạy một câu (chỉ thêm, không đổi dữ liệu):

```sql notification_p2_chi_muc_thong_bao
CREATE INDEX `thong_bao_index_tai_khoan_thoi_diem` ON `thong_bao` (`tai_khoan_id`, `thoi_diem_tao`, `thong_bao_id`);
```

Kiểm tra sau chuyển đổi: `SHOW CREATE TABLE thong_bao` có `KEY thong_bao_index_tai_khoan_thoi_diem (tai_khoan_id, thoi_diem_tao, thong_bao_id)`; `EXPLAIN` câu danh sách "Tất cả" của một tài khoản dùng chỉ mục này và không còn `Using filesort`. Hoàn tác (`down`) chỉ xoá chỉ mục, không chặn (không mất dữ liệu).

## notification D1 — Thông báo và email sau scope #10 (26/11/2026, scope #10 "Thông báo"; KHÔNG đổi schema)

Không có `ALTER`. Gom các quy tắc service mà scope "Thông báo" (task B1 đến B6, đã merge 25/11/2026) thêm hay đổi, để đọc một chỗ (chi tiết: `docs/features/notification/PLAN.md`):

- **Danh mục mã sự kiện.** Mọi mã `thong_bao.loai_su_kien` hợp lệ nằm ở MỘT sổ chỉ đọc `apps/api/src/notification/catalog/notification-catalog.ts` (tên, nhóm, người nhận, có thư hay không, liên kết); test đối chiếu sổ với hằng của mọi module ghi thông báo. `COMMENT` của `thong_bao.loai_su_kien` (chỉ liệt kê vài mã) là lỗi thời, sổ này và mục "admin D6" là bản đúng.
- **Loại có thư (worker `email_thong_bao`): 21 loại** = 4 của đặt lịch (`LichHenDaXacNhan`, `LichHenDaHuy`, `LichHenVangMat`, `KhoaDatLichNoShow`) + 5 của thanh toán, ví + 4 của yêu cầu thay đổi chi nhánh + 4 của đổi lịch + `LichHenHoanThanh` (notification B4) + `NghiPhepDaGui`, `NghiPhepDaDuyet`, `NghiPhepTuChoi` (notification B5). Loại khác (kể cả `NghiPhepChoDuyet`, `LichHenDaTiepDon`) chỉ trong ứng dụng: không có dòng `email_thong_bao`, worker không chọn.
- **Thư hoàn thành lịch khám** (`LichHenHoanThanh`): dòng thư ghi cùng giao dịch hoàn thành ca khám; thư dựng từ lịch lúc gửi, KHÔNG có `ly_do_kham`, SĐT hay dữ liệu khám.
- **Thư nghỉ phép** (ba loại gửi Bác sĩ): dòng thư ghi cùng giao dịch của yêu cầu nghỉ; thân thư là `thong_bao.noi_dung` (khoảng ngày, ca, lý do TỪ CHỐI của Quản trị viên nếu có), KHÔNG có lý do xin nghỉ của Bác sĩ (doctor Q33). `NghiPhepChoDuyet` gửi Quản trị viên không có thư.
- **Tiếp đón** (`LichHenDaTiepDon`): xem mục booking B12.
- **Không gửi bù:** thông báo đã ghi TRƯỚC khi loại của nó có thư không được tạo dòng thư về sau.
- **Nhắc lịch:** quy tắc 41 (đã sửa cách tạo dòng theo số đo M4). Nhắc lịch không có `thong_bao` hay `email_thong_bao`.
- **Trung tâm thông báo** (đọc, đánh dấu đã đọc): mọi câu có `tai_khoan_id` = người gọi trong `WHERE`; đánh dấu tất cả chạy từng lô 500 dòng, MỖI LÔ một giao dịch `READ COMMITTED` riêng (không giữ khóa khoảng, không chặn giao dịch đang ghi thông báo mới; số đo X1 M5 và X2 CTB-02: 0 lần 1213, 1205). Thông báo giữ mãi, không có job dọn (notification Q4).

## reschedule D1 — Đổi lịch sau scope #9 (26/11/2026; KHÔNG đổi schema)

Không có `ALTER`. Quy tắc service của reschedule B1 đến B9 (chi tiết: `docs/features/reschedule/PLAN.md`):

- **Một giao dịch:** khoá `benh_nhan`, `ho_so_nguoi_than` (nếu có), `bac_si`, hai `khung_gio` theo id tăng dần, `lich_hen` cũ, yêu cầu (khi duyệt); kiểm lại dưới khoá; `INSERT` lịch mới `DaXacNhan` (`lich_hen_truoc_id` = lịch cũ, sao chép ba bản chụp); đặt khung giờ mới, thả khung giờ cũ; lịch cũ `DaDoiLich`.
- **Cổng thay đổi chi nhánh** kiểm khung giờ ĐÍCH dưới khoá.
- **Yêu cầu ngoài chính sách:** tối đa một `ChoDuyet` mỗi lịch (khoá `lich_hen` rồi kiểm, không UNIQUE); từ chối chỉ khoá hàng yêu cầu, không đụng khung giờ.
- **Thông báo** `LichHenDaDoiLich`, `YeuCauDoiLichDangCho`, `YeuCauDoiLichDaDuyet`, `YeuCauDoiLichBiTuChoi`: cùng giao dịch, có thư.
- **Nhật ký** `DoiLichHo` và `XuLyDoiLichNgoaiChinhSach` cùng giao dịch, luật kiểm ở `audit/` (reschedule P2); câu "chưa có `case` cho `DoiLichHo`" ở mục "reschedule P1" là tình trạng lúc P1.
- **Sau commit:** `onSlotReleased(khung giờ cũ)` khi giờ cũ còn ở tương lai.

## chat P2 — Chỉ mục tin nhắn theo người gửi và thời điểm (26/11/2026, scope #11 "Nhắn tin"; ĐỔI SCHEMA: chỉ thêm chỉ mục)

Một migration (`ChiMucTinNhanNguoiGui1794312000000`, issue #707) thêm chỉ mục `tin_nhan_index_nguoi_gui_thoi_diem (nguoi_gui_id, thoi_diem_gui)` cho câu đếm giới hạn tốc độ gửi tin (tối đa 20 tin trong 60 giây gần nhất theo người gửi; câu `SELECT COUNT(*) FROM (SELECT 1 FROM tin_nhan WHERE nguoi_gui_id = ? AND thoi_diem_gui > ? LIMIT 20) t`, PLAN chat 5.5).

- **Lý do (số đo X1 M4, 26/11/2026).** Khi chỉ có UNIQUE `tin_nhan_index_nguoi_gui_ma_gui (nguoi_gui_id, ma_gui)`, câu đếm chỉ dùng được tiền tố `nguoi_gui_id` rồi phải đọc từng tin của người gửi để lọc `thoi_diem_gui` (mã gửi là UUID nên không dừng sớm): p95 18,2 ms ở người gửi 20.000 tin, vượt ngưỡng đặt trước 10 ms. Chỉ mục này được thêm trước khi có lõi gửi tin (chat B1).
- **Không đổi gì khác.** Không đổi bảng, cột, enum, CHECK, UNIQUE hay khóa ngoại; khóa ngoại `nguoi_gui_id` vẫn dùng `tin_nhan_index_nguoi_gui_ma_gui`. Phần (a) của task P2 (cột `hoi_thoai.tin_nhan_cuoi_id` cho danh sách hội thoại) **không làm** vì số đo X1 M1, M2 đạt.
- **Chuyển đổi.** DB mới tạo từ `clinix_mysql.sql` đã đủ. DB đang ở bản trước chạy một câu (chỉ thêm, không đổi dữ liệu):

```sql chat_p2_chi_muc_tin_nhan
CREATE INDEX `tin_nhan_index_nguoi_gui_thoi_diem` ON `tin_nhan` (`nguoi_gui_id`, `thoi_diem_gui`);
```

Kiểm tra sau chuyển đổi: `SHOW CREATE TABLE tin_nhan` có `KEY tin_nhan_index_nguoi_gui_thoi_diem (nguoi_gui_id, thoi_diem_gui)`; `EXPLAIN` câu đếm giới hạn tốc độ dùng chỉ mục này (`range`, `Using index`). Hoàn tác (`down`) chỉ xoá chỉ mục, không chặn (không mất dữ liệu).

## chat B6 — Thông báo tin nhắn mới (27/11/2026, scope #11 "Nhắn tin"; KHÔNG đổi schema)

Không có `ALTER`, không đổi bảng, cột, enum, CHECK, UNIQUE hay chỉ mục. Quy tắc service của task chat B6 (issue #716; chi tiết: `docs/features/chat/PLAN.md` mục 5.10, quyết định Q11):

- **Mã sự kiện mới `TinNhanMoi`** (danh mục `notification-catalog.ts`, nhóm `TinNhan`, người nhận Bệnh nhân, Bác sĩ, Lễ tân). **Chỉ trong ứng dụng:** không có dòng `email_thong_bao` (worker thư không chọn), không có `nhat_ky_hanh_dong`. Số **21 loại có thư** ở mục "notification D1" không đổi.
- **Dạng hậu tố thứ hai `:{hoiThoaiId}`.** Mã lưu là `thong_bao.loai_su_kien = 'TinNhanMoi:{hoiThoaiId}'` (id hội thoại BIGINT, dài nhất 30 ký tự, trong giới hạn 100). Đây là dạng hậu tố thứ hai, bên cạnh `:v{n}` của yêu cầu thay đổi chi nhánh (mục "admin D6"): phần gốc vẫn là phần trước dấu `:` đầu tiên (cùng cách tra danh mục và worker thư). Trung tâm thông báo tách id từ hậu tố để trả liên kết `{ kieu: 'HoiThoai', hoiThoaiId }`; hậu tố hỏng thì không có liên kết.
- **Gộp theo hội thoại:** mỗi tài khoản có tối đa MỘT dòng chưa đọc `TinNhanMoi:{id}` cho mỗi hội thoại. Ghi trong giao dịch gửi tin, dưới khoá `hoi_thoai` (mọi lần gửi vào một hội thoại tuần tự), bằng một câu `INSERT … SELECT … WHERE NOT EXISTS (dòng chưa đọc cùng tài khoản, cùng mã)`; không có UNIQUE cho việc này (cột `lich_hen_id` và hai cột yêu cầu đều NULL nên ba UNIQUE của `thong_bao` không áp dụng). Đã đọc rồi (kể cả "đánh dấu tất cả" của Trung tâm thông báo) thì tin sau ghi dòng mới.
- **Người nhận:** Bệnh nhân gửi ở hội thoại bác sĩ ⇒ Bác sĩ của hội thoại; ở hộp thư chung ⇒ mọi Lễ tân `DangHoatDong` của chi nhánh (đọc lúc gửi); Bác sĩ hay Lễ tân gửi ⇒ Bệnh nhân chủ hội thoại (đồng nghiệp Lễ tân không nhận). Người nhận không `DangHoatDong` thì không ghi.
- **Đã đọc:** người dùng đánh dấu đọc hội thoại mà sau mốc mới KHÔNG còn tin của người khác ⇒ các dòng `TinNhanMoi:{id}` chưa đọc của CHÍNH người đó thành đã đọc (cùng giao dịch, sau khi cập nhật mốc `tai_khoan_hoi_thoai`). Đọc một phần thì giữ chưa đọc.
- **Nội dung (`noi_dung`, ≤ 500):** chỉ họ tên Bệnh nhân, chức danh và họ tên Bác sĩ, hay tên chi nhánh. KHÔNG BAO GIỜ có nội dung tin, tên tệp, SĐT, email; Bệnh nhân không thấy tên Lễ tân.
- **Thứ tự khoá:** dòng `thong_bao` là tầng 7c, sau `hoi_thoai`, `tin_nhan`, `tai_khoan_hoi_thoai` (PLAN chat 5.4); "đánh dấu tất cả" của Trung tâm thông báo không xin khoá bảng chat nên không tạo chu trình.

## article B4 — Ảnh đại diện của bài viết qua Cloudinary (28/11/2026, scope "Bài viết và cẩm nang sức khỏe", issue #801; ĐỔI SCHEMA)

Một migration (`AnhDaiDienBaiViet1794484800000`) cho bài viết dùng cơ chế ảnh của P7 (bảng `anh_tai_len`, tải qua máy chủ, URL do máy chủ đặt): thêm cột `bai_viet.anh_tai_len_id` và mở CHECK mục đích ảnh cho giá trị `'BaiViet'`.

- **Thay đổi.** `bai_viet` thêm `anh_tai_len_id char(36) CHARACTER SET ascii COLLATE ascii_bin NULL` (cột cuối bảng), UNIQUE `uq_bai_viet_anh` và khóa ngoại `fk_bai_viet_anh` tới `anh_tai_len` `ON DELETE RESTRICT`; `anh_tai_len.chk_anh_muc_dich` đổi từ `= 'ChuyenKhoa'` thành `IN ('ChuyenKhoa','BaiViet')` (MySQL không sửa CHECK tại chỗ nên `DROP CHECK` rồi `ADD CONSTRAINT` cùng tên; lúc đó chk này chuyển xuống cuối danh sách CHECK của bảng, không ảnh hưởng nghĩa).
- **Không đổi gì khác.** Cột `bai_viet.anh_dai_dien varchar(255)` GIỮ NGUYÊN và luôn NULL với bài mới (không dùng được để chứa URL Cloudinary vì chỉ 255 ký tự); số bảng, enum, các CHECK còn lại không đổi. Hai câu `CREATE TABLE bai_viet` và `CREATE TABLE anh_tai_len` ở `clinix_mysql.sql` KHÔNG sửa: năm câu `ALTER` nằm ở cuối file (cùng nếp P7 với `chuyen_khoa`) vì khóa ngoại phải đứng sau `CREATE TABLE anh_tai_len`.
- **Quy tắc.** Quy tắc DB 49 và quy tắc service 70 ở trên. API: `anhDaiDien` (URL hoặc `null`) ở quản trị và công khai; khóa `imageUploadId` ở thân tạo và sửa bài.
- **Chuyển đổi.** DB mới tạo từ `clinix_mysql.sql` đã đủ. DB đang ở bản trước chạy đúng năm câu theo thứ tự (migration chạy cùng nội dung; DB đã có ảnh chuyên khoa vẫn chạy được vì mọi dòng `anh_tai_len` hiện có đều là `'ChuyenKhoa'`, thỏa CHECK mới):

```sql article_b4_anh_dai_dien_bai_viet
ALTER TABLE `bai_viet` ADD COLUMN `anh_tai_len_id` char(36) CHARACTER SET ascii COLLATE ascii_bin NULL;
ALTER TABLE `bai_viet` ADD UNIQUE KEY `uq_bai_viet_anh` (`anh_tai_len_id`);
ALTER TABLE `bai_viet` ADD CONSTRAINT `fk_bai_viet_anh` FOREIGN KEY (`anh_tai_len_id`) REFERENCES `anh_tai_len` (`anh_tai_len_id`) ON DELETE RESTRICT;
ALTER TABLE `anh_tai_len` DROP CHECK `chk_anh_muc_dich`;
ALTER TABLE `anh_tai_len` ADD CONSTRAINT `chk_anh_muc_dich` CHECK (`muc_dich` IN ('ChuyenKhoa','BaiViet'));
```

Kiểm tra sau chuyển đổi: `SHOW CREATE TABLE bai_viet` có cột `anh_tai_len_id`, `UNIQUE KEY uq_bai_viet_anh` và `CONSTRAINT fk_bai_viet_anh ... ON DELETE RESTRICT`; `SHOW CREATE TABLE anh_tai_len` có `chk_anh_muc_dich CHECK (muc_dich in ('ChuyenKhoa','BaiViet'))`. Hoàn tác (`down`) TỪ CHỐI khi `anh_tai_len` còn dòng mục đích `BaiViet` (thêm lại CHECK chỉ-`'ChuyenKhoa'` sẽ lỗi giữa chừng vì DDL của MySQL không hoàn tác được, và bỏ cột làm mất dấu ảnh còn trên Cloudinary); xử lý các ảnh đó rồi mới hạ.

## search B1-01, B2-01 — Mô tả nhóm dịch vụ và dịch vụ khám (01/12/2026, giao diện đặt lịch theo Figma; ĐỔI SCHEMA)

Một migration (`MoTaNhomVaDichVu1794571200000`) thêm mô tả ngắn cho thẻ nhóm dịch vụ (bước 1 đặt lịch, Trang chủ, bảng quản trị) và thẻ dịch vụ khám (bước 2).

- **Thay đổi.** `nhom_dich_vu` và `dich_vu_kham` mỗi bảng thêm cột `mo_ta varchar(255) NULL` ở cuối bảng, có COMMENT.
- **Không đổi gì khác.** Không CHECK, không chỉ mục; số bảng, số enum không đổi. Hai câu `CREATE TABLE` ở `clinix_mysql.sql` KHÔNG sửa: hai câu `ALTER` nằm ở cuối file (cùng nếp article B4). Mỗi dịch vụ có mô tả riêng, không lấy từ chuyên khoa (giữ search Q10).
- **Quy tắc.** Quy tắc service 71 ở trên. API: khóa `moTa` (chuỗi hoặc `null`) ở thân tạo, sửa và ở phản hồi của quản trị; ở phản hồi công khai `GET /public/service-groups`, `GET /public/services`.
- **Chuyển đổi.** DB mới tạo từ `clinix_mysql.sql` đã đủ. DB đang ở bản trước chạy đúng hai câu (migration chạy cùng nội dung); dòng cũ nhận NULL:

```sql search_mo_ta_nhom_va_dich_vu
ALTER TABLE `nhom_dich_vu` ADD COLUMN `mo_ta` varchar(255) NULL COMMENT 'Mô tả ngắn hiện dưới tên nhóm (bước 1 đặt lịch, Trang chủ, trang quản trị), NULL thì không hiện';
ALTER TABLE `dich_vu_kham` ADD COLUMN `mo_ta` varchar(255) NULL COMMENT 'Mô tả ngắn trên thẻ dịch vụ ở bước 2 đặt lịch (tối đa 2 dòng), NULL thì không hiện';
```

Kiểm tra sau chuyển đổi: `SHOW CREATE TABLE nhom_dich_vu` và `SHOW CREATE TABLE dich_vu_kham` có cột `mo_ta varchar(255) DEFAULT NULL` đứng cuối danh sách cột. Hoàn tác (`down`) TỪ CHỐI khi một trong hai bảng còn dòng `mo_ta IS NOT NULL` (bỏ cột làm mất mô tả đã nhập); không còn thì bỏ cả hai cột. Chạy lại image bản trước KHÔNG cần `down`: mã cũ không chọn cột mới.

## ảnh đại diện người dùng — Cột ảnh của tài khoản qua Cloudinary (03/12/2026; ĐỔI SCHEMA)

Một migration (`AnhDaiDienTaiKhoan1794657600000`) cho người dùng tự đặt ảnh đại diện bằng cơ chế ảnh của P7 và article B4 (bảng `anh_tai_len`): thêm cột `tai_khoan.anh_tai_len_id` và mở CHECK mục đích ảnh cho giá trị `'AnhDaiDien'`.

- **Thay đổi.** `tai_khoan` thêm `anh_tai_len_id char(36) CHARACTER SET ascii COLLATE ascii_bin NULL` (cột cuối bảng), UNIQUE `uq_tai_khoan_anh` và khóa ngoại `fk_tai_khoan_anh` tới `anh_tai_len` `ON DELETE RESTRICT`; `anh_tai_len.chk_anh_muc_dich` nhận thêm `'AnhDaiDien'`.
- **Khóa ngoại vòng.** `anh_tai_len.nguoi_tai_len_id` đã trỏ về `tai_khoan`, nay `tai_khoan` trỏ lại `anh_tai_len`. Đường xóa tài khoản duy nhất là xóa Bệnh nhân chưa xác minh email; tài khoản đó chưa đăng nhập được nên không thể có ảnh.
- **Không đổi gì khác.** Cột `tai_khoan.anh_dai_dien varchar(255)` GIỮ NGUYÊN; số bảng, số enum, các CHECK còn lại không đổi. Hai câu `CREATE TABLE tai_khoan` và `CREATE TABLE anh_tai_len` ở `clinix_mysql.sql` KHÔNG sửa.
- **Quy tắc.** Quy tắc DB 50 và quy tắc service 72 ở trên.
- **Chuyển đổi.** DB mới tạo từ `clinix_mysql.sql` đã đủ. DB đang ở bản trước chạy đúng năm câu theo thứ tự (migration chạy cùng nội dung; mọi dòng hiện có nhận NULL):

```sql anh_dai_dien_nguoi_dung
ALTER TABLE `tai_khoan` ADD COLUMN `anh_tai_len_id` char(36) CHARACTER SET ascii COLLATE ascii_bin NULL;
ALTER TABLE `tai_khoan` ADD UNIQUE KEY `uq_tai_khoan_anh` (`anh_tai_len_id`);
ALTER TABLE `tai_khoan` ADD CONSTRAINT `fk_tai_khoan_anh` FOREIGN KEY (`anh_tai_len_id`) REFERENCES `anh_tai_len` (`anh_tai_len_id`) ON DELETE RESTRICT;
ALTER TABLE `anh_tai_len` DROP CHECK `chk_anh_muc_dich`;
ALTER TABLE `anh_tai_len` ADD CONSTRAINT `chk_anh_muc_dich` CHECK (`muc_dich` IN ('ChuyenKhoa','BaiViet','AnhDaiDien'));
```

Kiểm tra sau chuyển đổi: `SHOW CREATE TABLE tai_khoan` có cột `anh_tai_len_id`, `UNIQUE KEY uq_tai_khoan_anh` và `CONSTRAINT fk_tai_khoan_anh ... ON DELETE RESTRICT`; `SHOW CREATE TABLE anh_tai_len` có `chk_anh_muc_dich` nhận ba giá trị. Hoàn tác (`down`) TỪ CHỐI khi `anh_tai_len` còn dòng mục đích `'AnhDaiDien'` (thu hẹp CHECK sẽ lỗi giữa chừng và bỏ cột làm mất dấu ảnh trên Cloudinary).

## dịch vụ khám theo chuyên khoa — Cột chuyên khoa của dịch vụ (10/12/2026; ĐỔI SCHEMA)

Một migration (`DichVuChuyenKhoa1794744000000`) cho dịch vụ khám khai chuyên khoa, để không gán được bác sĩ khoa này vào dịch vụ của khoa khác.

- **Thay đổi.** `dich_vu_kham` thêm `chuyen_khoa_id bigint NULL` (cột cuối bảng) và khóa ngoại `fk_dich_vu_kham_chuyen_khoa` tới `chuyen_khoa` `ON DELETE RESTRICT`. Số bảng, số enum không đổi.
- **Quy tắc.** Quy tắc service 73 ở trên. API: khóa `chuyenKhoaId` (chuỗi hoặc `null`) ở thân tạo, sửa dịch vụ; phản hồi quản trị thêm `chuyenKhoaId`, `tenChuyenKhoa`. API công khai không đổi.
- **Chuyển đổi.** DB mới tạo từ `clinix_mysql.sql` đã đủ. DB đang ở bản trước chạy đúng hai câu (migration chạy cùng nội dung); dịch vụ hiện có nhận NULL nên hành vi không đổi cho đến khi Quản trị viên chọn chuyên khoa:

```sql dich_vu_chuyen_khoa
ALTER TABLE `dich_vu_kham` ADD COLUMN `chuyen_khoa_id` bigint NULL COMMENT 'Chỉ bác sĩ cùng chuyên khoa được nhận dịch vụ này, NULL thì mọi chuyên khoa';
ALTER TABLE `dich_vu_kham` ADD CONSTRAINT `fk_dich_vu_kham_chuyen_khoa` FOREIGN KEY (`chuyen_khoa_id`) REFERENCES `chuyen_khoa` (`chuyen_khoa_id`) ON DELETE RESTRICT;
```

Kiểm tra sau chuyển đổi: `SHOW CREATE TABLE dich_vu_kham` có cột `chuyen_khoa_id` đứng cuối và `CONSTRAINT fk_dich_vu_kham_chuyen_khoa`. Hoàn tác (`down`) TỪ CHỐI khi còn dịch vụ đã khai chuyên khoa.

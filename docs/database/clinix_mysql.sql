-- ============================================================================
-- CLINIX - Database (MySQL 8.0.17+) - bản 2
-- Sinh từ clinix.dbml (bản 2, 38 bảng, 23 enum) rồi bổ sung CHECK, cột sinh, charset.
-- 17/10/2026: sửa TAY trực tiếp trong file này cho khớp quyết định auth (thêm bảng phien_dang_nhap
-- => 39 bảng; cột tai_khoan.so_lan_dang_nhap_sai, khoa_dang_nhap_den; ma_xac_thuc.tao_luc). Từ nay
-- docs/database/ là bản chuẩn; script sinh DDL cũ không còn dùng, giữ DBML và SQL đồng bộ bằng tay.
-- 17/10/2026 (đợt 2): đồng bộ luồng kích hoạt tài khoản nhân sự theo 2.4: tai_khoan.trang_thai thêm ChoKichHoat
-- (DBML có enum riêng trang_thai_tai_khoan_enum, tổng 24 enum), mat_khau_bam cho phép NULL kèm CHECK, bỏ
-- bat_buoc_doi_mat_khau; ma_xac_thuc thêm da_gui_luc, thu_hoi_luc, kich_hoat_dang_hieu_luc; thêm chỉ mục
-- lich_hen (chi_nhanh_id, benh_nhan_id). Chuyển đổi từ DB cũ: xem clinix_quy_tac_nghiep_vu.md mục 3.
-- Đã bỏ CHECK chk_lich_hen_truoc: MySQL 8.4 báo lỗi 3818 (CHECK không được tham chiếu cột AUTO_INCREMENT) và làm dừng việc nạp file bằng
-- lệnh thường. Quy tắc "lịch không tự trỏ chính nó" chuyển sang service (chưa có mã triển khai).
-- 18/10/2026: lịch hoạt động THEO TỪNG THỨ của chi nhánh (bảng con chi_nhanh_lich_hoat_dong; bỏ gio_mo_cua/gio_dong_cua chung khỏi chi_nhanh),
-- yêu cầu thay đổi chi nhánh chờ duyệt (yeu_cau_thay_doi_chi_nhanh + yeu_cau_thay_doi_chi_nhanh_lich_hen), thong_bao gắn được với yêu cầu đó,
-- email_thong_bao ghi nhận/gửi lại email của thông báo => 43 bảng, 26 enum. Chuyển đổi từ DB cũ: clinix_quy_tac_nghiep_vu.md mục 4.
-- 18/10/2026 (đợt 2): đồng bộ CẤU HÌNH HỆ THỐNG — bỏ cau_hinh_he_thong.so_ngay_dat_truoc_toi_da, bac_si_uu_tien_id (kèm khóa ngoại), thoi_luong_khung_gio_mac_dinh;
-- so_lich_hen_toi_da_moi_tk đổi tên thành so_lich_hen_toi_da_moi_ho_so (đếm theo hồ sơ đi khám); thêm bảng nhac_lich_hen; nhat_ky_hanh_dong thêm CapNhatCauHinh +
-- cau_hinh_he_thong; lich_hen có khóa ngoại kép tới ho_so_nguoi_than => 44 bảng, 26 enum. KHÔNG tạo sẵn dòng cấu hình (xem mục 5 của clinix_quy_tac_nghiep_vu.md).
-- Chuyển đổi từ DB cũ: clinix_quy_tac_nghiep_vu.md mục 5.
-- 19/10/2026: phụ phí bác sĩ tra theo CHỨC DANH 7 mức (chuc_danh ENUM ở bac_si và phu_phi_bac_si; hoc_vi 5 mức giữ cho điểm xếp hạng AI); phu_phi_bac_si thêm ap_dung
-- (quy tắc tắt bị loại khỏi phép tính); CHECK chức danh – học vị tương thích => 44 bảng, 27 enum. Chuyển đổi từ DB cũ: clinix_quy_tac_nghiep_vu.md mục 6.
-- 19/10/2026 (đợt đồng bộ UC 53/70): thêm XuLyNapViChuaCong vào ENUM nhật ký; chuyển đổi từ DB cũ: mục 7 của clinix_quy_tac_nghiep_vu.md.
-- 19/10/2026 (quy tắc đổi chi nhánh bác sĩ): chỉ sửa comment của bac_si.chi_nhanh_id và mô tả quy tắc; không đổi bảng, cột, enum, constraint.
-- 20/10/2026 (cách chia khung giờ): chỉ sửa comment của bảng khung_gio và mô tả quy tắc 39/mục (b) của clinix_quy_tac_nghiep_vu.md: các khung giờ nối liền nhau theo thời lượng khám, phần dư cuối khoảng nhận khám không sinh khung giờ; không đổi bảng, cột, enum, constraint.
-- 19/10/2026 (lịch hoạt động chi nhánh hai khoảng nhận khám): chi_nhanh_lich_hoat_dong bỏ gio_mo_cua/gio_dong_cua, thay bằng gio_bat_dau_sang, gio_ket_thuc_sang,
-- gio_bat_dau_chieu, gio_ket_thuc_chieu (CaSang dùng khoảng sáng, CaChieu dùng khoảng chiều); bỏ chk_lich_hoat_dong_gio, thêm chk_lich_hoat_dong_khoang,
-- chk_lich_hoat_dong_khong_chong, chk_lich_hoat_dong_ngay => 44 bảng, 27 enum (không thêm bảng/enum), 36 CHECK. Chuyển đổi từ DB cũ: mục 8 của clinix_quy_tac_nghiep_vu.md.
-- 20/10/2026 (truy vết Lễ tân thu tiền mặt tại quầy): giao_dich_thanh_toan thêm nguoi_thu_id (khóa ngoại tới le_tan.tai_khoan_id) và chk_gd_tien_mat_nguoi_thu
-- => 44 bảng, 27 enum (không thêm bảng/enum), 37 CHECK. Chuyển đổi từ DB cũ: mục 9 của clinix_quy_tac_nghiep_vu.md.
-- 26/10/2026 (module auth, task P3): ma_xac_thuc thêm 3 cột dữ liệu lần đăng ký (ho_ten_dang_ky, so_dien_thoai_dang_ky, mat_khau_bam_dang_ky) và
-- chk_ma_xac_thuc_du_lieu_dang_ky; da_gui_luc/thu_hoi_luc dùng cả cho OTP; tài khoản Bệnh nhân chưa xác minh giữ 24 giờ; phien_dang_nhap chốt tên và
-- thời hạn (bỏ [đề xuất]); vi_noi_bo tạo cùng benh_nhan khi xác minh OTP; chỉ đổi cột/CHECK/ghi chú của ma_xac_thuc, không thêm bảng hoặc enum => 44
-- bảng, 27 enum, 38 CHECK. Chuyển đổi từ DB cũ: mục 10 của clinix_quy_tac_nghiep_vu.md.
-- 26/10/2026 (admin P1): UNIQUE chuyen_khoa.ten (Q12) và dich_vu_kham (nhom_dich_vu_id, ten) (Q16); migration kiểm trùng sau chuẩn hóa trước khi thêm UNIQUE.
-- 27/10/2026 (admin P3 #47): đồng bộ trạng thái rút/hủy/quá hạn, email BoQua và enum audit mở rộng; DBML tách enum trạng thái yêu cầu/email thông báo khỏi enum dùng chung. Tổng thể: 44 bảng, 29 enum DBML, 38 CHECK.
-- 06/11/2026 (module patient, task B3): chỉ sửa chữ ở dòng chú thích và khối quy tắc service, không đổi bảng, cột, enum, constraint và KHÔNG sửa câu
-- CREATE TABLE nào: COMMENT nội tuyến của tai_khoan.gioi_tinh, ho_so_nguoi_than.gioi_tinh, ho_so_nguoi_than.moi_quan_he còn lời cũ (không nêu tập giá trị, còn [đề xuất])
-- vì migration phải khớp từng câu; lời đúng nằm ở clinix.dbml và quy tắc 50, 51 của clinix_quy_tac_nghiep_vu.md mục 2.
-- 07/11/2026 (module patient, task B5): chỉ sửa chữ ở dòng chú thích, không đổi bảng, cột, enum, constraint và KHÔNG sửa câu CREATE TABLE nào: bỏ [cần điền] ở tập trạng thái
-- lịch hẹn "đang hoạt động" (ChoThanhToan, DaXacNhan, DaTiepDon; nhóm chốt 03/11/2026, PLAN patient Q12) trong khối TRUY VẤN MẪU đếm lịch hẹn; quy tắc 37 và quy tắc mới 52
-- ("Ngừng sử dụng hồ sơ người thân") nằm ở clinix_quy_tac_nghiep_vu.md mục 2.
-- 07/11/2026 (module patient, task B6): chỉ sửa chữ ở dòng chú thích, không đổi bảng, cột, enum, constraint và KHÔNG sửa câu CREATE TABLE nào: thêm quy tắc 53
-- ("Tra cứu hồ sơ bệnh nhân của Lễ tân") ở clinix_quy_tac_nghiep_vu.md mục 2: phạm vi toàn hệ thống, chỉ Bệnh nhân đã xác minh kể cả NgungHoatDong, chỉ đọc, không ghi nhật ký hành động.
-- 08/11/2026 (module patient, task B7): chỉ sửa chữ ở dòng chú thích, không đổi bảng, cột, enum, constraint và KHÔNG sửa câu CREATE TABLE nào: mở rộng quy tắc 53 ở
-- clinix_quy_tac_nghiep_vu.md mục 2 thêm phần chi tiết một bệnh nhân (GET /reception/patients/:id): mười trường, người thân ở cả hai trạng thái hiệu lực, 404 chung, chỉ đọc, không ghi nhật ký hành động.
-- 10/11/2026 (module booking, task P7): thong_bao thêm lich_hen_id (nullable, khóa ngoại tới lich_hen) và UNIQUE
-- thong_bao_index_lich_hen (lich_hen_id, tai_khoan_id, loai_su_kien) để thông báo của một lịch hẹn không bị ghi trùng; không thêm
-- bảng, enum hay CHECK nên các số bảng, enum, CHECK ở các dòng trên không đổi. Chuyển đổi từ DB cũ: mục "booking P7" ở cuối
-- clinix_quy_tac_nghiep_vu.md.
-- 16/11/2026 (module payment và wallet, task P1): lich_su_hoan_tien thêm cột loai (TuDong | DacBiet; Q23); bảng mới lan_doi_soat_nap_vi (mỗi dòng một lần đối soát nạp ví,
-- UNIQUE (giao_dich_thanh_toan_id, so_lan_thu), nguoi_xu_ly_id trống cho job; Q9); ENUM nhat_ky_hanh_dong.hanh_dong thêm DuyetRutTien, TuChoiRutTien và
-- loai_doi_tuong thêm yeu_cau_rut_tien (Q17); DBML thêm hai khối Enum (loai_hoan_tien_enum, ket_qua_doi_soat_enum) => 46 bảng, 32 khối Enum DBML. Chuyển đổi từ DB cũ: mục "payment P1" ở cuối clinix_quy_tac_nghiep_vu.md.
-- 17/11/2026 (module doctor-exam, task D1): chỉ sửa chữ ở dòng chú thích, không đổi bảng, cột, enum, constraint và KHÔNG sửa câu CREATE TABLE hay ALTER TABLE nào: COMMENT của ho_so_kham và
-- danh_gia_bac_si đứng trong phần được schema-parity so với migration nên giữ nguyên. Thêm mục "doctor-exam D1" (hồ sơ khám và đánh giá bác sĩ) ở cuối clinix_quy_tac_nghiep_vu.md, ba dòng
-- quy tắc service ở khối bên dưới và bốn khối TRUY VẤN MẪU ở cuối file; các số bảng, enum, CHECK ở các dòng trên không đổi.
-- 18/11/2026 (module booking, task B19): lich_hen thêm ba cột mốc thời gian từng bước thoi_diem_xac_nhan, thoi_diem_tiep_don, thoi_diem_hoan_thanh (datetime NULL,
-- không DEFAULT, không CHECK, đặt sau thoi_diem_tao) ghi cùng câu với trang_thai để chi tiết lịch hẹn hiện giờ thật của từng bước (TECH_DEBT dòng 111); không thêm bảng, enum hay
-- CHECK nên các số bảng, enum, CHECK ở các dòng trên không đổi. Chuyển đổi từ DB cũ: mục "booking B19" ở cuối clinix_quy_tac_nghiep_vu.md.
-- 21/11/2026 (module payment và wallet, task D1): chỉ sửa chữ ở dòng chú thích, không đổi bảng, cột, enum, constraint và KHÔNG sửa câu CREATE TABLE hay ALTER TABLE nào
-- (COMMENT của năm bảng tiền đứng trong phần được schema-parity so với migration nên giữ nguyên). Thêm quy tắc service 54 đến 62 (ví, thanh toán, hoàn tiền) và mục
-- "payment D1" ở clinix_quy_tac_nghiep_vu.md, chín dòng ở khối quy tắc service bên dưới và ba khối TRUY VẤN MẪU ở cuối file; các số bảng, enum, CHECK ở các dòng trên không đổi.
-- 22/11/2026 (module admin, task D6): chỉ sửa chữ ở dòng chú thích, không đổi bảng, cột, enum, constraint và KHÔNG sửa câu CREATE TABLE hay ALTER TABLE nào:
-- dòng "Đã chốt" ở khối quy tắc service (tự duyệt, một yêu cầu mở mỗi chi nhánh, quá hạn, chặn đặt). COMMENT của nguoi_duyet_id, hieu_luc_tu, thong_bao.loai_su_kien
-- đã lỗi thời và được thay bằng quy tắc 30 đến 34 cùng mục "admin D6" (bảy mã sự kiện) ở clinix_quy_tac_nghiep_vu.md; các số bảng, enum, CHECK ở các dòng trên không đổi.
-- 24/11/2026 (module booking, scope #9 "Đổi lịch hẹn", task P1, issue #634): lich_hen thêm so_lan_tu_doi_lich (int NOT NULL DEFAULT 0, đặt sau lich_hen_truoc_id) và CHECK
-- chk_lich_hen_so_lan_tu_doi (>= 0): bộ đếm số lần Bệnh nhân TỰ đổi lịch (Q1); thong_bao thêm yeu_cau_doi_lich_ngoai_chinh_sach_id (nullable, khóa ngoại tới
-- yeu_cau_doi_lich_ngoai_chinh_sach) và UNIQUE thong_bao_index_yeu_cau_doi_lich (yeu_cau_doi_lich_ngoai_chinh_sach_id, tai_khoan_id, loai_su_kien) (Q5); ENUM
-- nhat_ky_hanh_dong.hanh_dong thêm DoiLichHo Ở CUỐI (Q6; 27 giá trị). Không thêm bảng hay khối Enum mới: bảng yeu_cau_doi_lich_ngoai_chinh_sach đã có trong file này, chỉ nay mới có
-- migration (migration DoiLich1793966400000 tạo bảng này cùng các thay đổi trên). Quy tắc service 2 (đổi lịch chỉ khi lịch cũ ở DaXacNhan) đã được xác nhận (Q7 (a)).
-- Chuyển đổi từ DB cũ: mục "reschedule P1" ở cuối clinix_quy_tac_nghiep_vu.md.
-- 25/11/2026 (scope #10 "Thông báo", task notification P2, issue #657): thong_bao thêm chỉ mục thong_bao_index_tai_khoan_thoi_diem (tai_khoan_id, thoi_diem_tao, thong_bao_id)
-- cho danh sách "Tất cả" của Trung tâm thông báo (ORDER BY thoi_diem_tao DESC, thong_bao_id DESC): số đo X1 M1 cho thấy thong_bao_index_25 phải filesort khi không lọc trang_thai_doc.
-- Không đổi bảng, cột, enum, constraint. Chuyển đổi từ DB cũ: mục "notification P2" ở cuối clinix_quy_tac_nghiep_vu.md.
-- 26/11/2026 (scope #10 "Thông báo", task notification D1, issue #668): chỉ sửa chữ ở dòng chú thích, không đổi bảng, cột, enum, constraint và KHÔNG sửa câu CREATE TABLE
-- hay ALTER TABLE nào (migration chép nguyên văn). COMMENT của bảng nhac_lich_hen ("INSERT ... ON DUPLICATE KEY UPDATE; ROW_COUNT 1 = vừa tạo" và hai chỗ "Chưa chốt") và của
-- thong_bao.loai_su_kien đã lỗi thời: bản đúng là quy tắc 41 (INSERT thường + bắt 1062, số đo M4; 3 lần gồm lần đầu, cách 5 phút, trễ tối đa 10 phút) và mục "notification D1"
-- ở clinix_quy_tac_nghiep_vu.md (danh mục mã ở notification/catalog/, 21 loại có thư). Truy vấn mẫu nhắc lịch ở cuối file cập nhật hai tham số đã chốt.
-- 26/11/2026 (scope #9 "Đổi lịch hẹn", task reschedule D1, issue #651): chỉ sửa chữ ở dòng chú thích, không đổi bảng, cột, enum, constraint và KHÔNG sửa câu CREATE TABLE
-- hay ALTER TABLE nào (migration chép nguyên văn). Quy tắc service 27 (lịch không tự trỏ chính nó) đã có mã: xem quy tắc 27 và mục "reschedule D1" ở clinix_quy_tac_nghiep_vu.md.
-- 27/11/2026 (scope #11 "Nhắn tin", task chat P1, issue #706): tin_nhan thêm ma_gui (char(36), mã ý định gửi của client, chống gửi trùng), tep_ten_goc, tep_loai, tep_dung_luong
-- (metadata tệp đính kèm), UNIQUE tin_nhan_index_nguoi_gui_ma_gui (nguoi_gui_id, ma_gui) và hai CHECK chk_tin_nhan_tep (bốn cột tệp cùng trống hay cùng có, 1 byte đến 10 MB),
-- chk_tin_nhan_noi_dung (nội dung rỗng chỉ khi có tệp); thêm COMMENT cho noi_dung, tep_dinh_kem. hoi_thoai, tai_khoan_hoi_thoai không đổi. Ba bảng chat lần đầu có migration
-- (TaoBangChat1794225600000) chép nguyên văn DDL dưới đây. DB cũ chưa có ba bảng: chạy migration; không có dữ liệu cần chuyển.
-- 26/11/2026 (scope #11 "Nhắn tin", task chat P2 phần (b), issue #707): tin_nhan thêm chỉ mục tin_nhan_index_nguoi_gui_thoi_diem (nguoi_gui_id, thoi_diem_gui) cho câu đếm
-- giới hạn tốc độ gửi (20 tin trong 60 giây theo người gửi): số đo X1 M4 cho thấy UNIQUE (nguoi_gui_id, ma_gui) buộc đọc từng tin của người gửi. Không đổi bảng, cột, enum,
-- constraint; phần (a) (hoi_thoai.tin_nhan_cuoi_id) không làm vì X1 M1, M2 đạt. Chuyển đổi từ DB cũ: mục "chat P2" ở cuối clinix_quy_tac_nghiep_vu.md.
-- 28/11/2026 (scope article, task B4, issue #801): bai_viet thêm anh_tai_len_id (char(36) ascii_bin, nullable) kèm UNIQUE uq_bai_viet_anh (một ảnh tối đa một bài) và khóa ngoại
-- fk_bai_viet_anh tới anh_tai_len ON DELETE RESTRICT; CHECK chk_anh_muc_dich của anh_tai_len mở từ chỉ 'ChuyenKhoa' thành ('ChuyenKhoa','BaiViet') (DROP CHECK rồi ADD CONSTRAINT cùng tên).
-- Cột cũ bai_viet.anh_dai_dien giữ nguyên (luôn NULL với bài mới). Năm câu ALTER nằm ở CUỐI file (khóa ngoại phải đứng sau CREATE TABLE anh_tai_len; cùng nếp P7 với chuyen_khoa) nên hai câu
-- CREATE TABLE bai_viet và CREATE TABLE anh_tai_len ở trên KHÔNG đổi chữ nào; migration AnhDaiDienBaiViet1794484800000 chép nguyên văn năm câu đó. Không đổi số bảng, enum, CHECK.
-- Chuyển đổi từ DB cũ: mục "article B4" ở cuối clinix_quy_tac_nghiep_vu.md.
-- 03/12/2026 (ảnh đại diện người dùng, đảo Q4 của PLAN patient): tai_khoan thêm anh_tai_len_id (char(36) ascii_bin, nullable) kèm UNIQUE uq_tai_khoan_anh (một ảnh tối đa một tài khoản)
-- và khóa ngoại fk_tai_khoan_anh tới anh_tai_len ON DELETE RESTRICT; CHECK chk_anh_muc_dich của anh_tai_len mở thêm 'AnhDaiDien' (DROP CHECK rồi ADD CONSTRAINT cùng tên).
-- Cột cũ tai_khoan.anh_dai_dien giữ nguyên (không nơi nào ghi). Năm câu ALTER nằm ở CUỐI file nên hai câu CREATE TABLE tai_khoan và CREATE TABLE anh_tai_len ở trên KHÔNG đổi chữ nào;
-- migration AnhDaiDienTaiKhoan1794657600000 chép nguyên văn năm câu đó. Không đổi số bảng, enum. Chuyển đổi từ DB cũ: mục "ảnh đại diện người dùng" ở cuối clinix_quy_tac_nghiep_vu.md.
-- Cần MySQL >= 8.0.17: CHECK thật sự được thực thi từ 8.0.16 (bản cũ chỉ phân tích cú pháp); hàm JSON_SCHEMA_VALID của chk_cau_hinh_nhac_lich cần 8.0.17. Đã nạp thử trên MySQL 8.4.
-- ============================================================================
-- QUY TẮC DO DATABASE BẢO VỆ (CHECK / UNIQUE / cột sinh)
--   * Mỗi khung giờ chỉ có 1 lịch hẹn còn hiệu lực  [lich_hen.khung_gio_dang_giu]
--   * Mỗi khung giờ chỉ có 1 người đang được mời từ danh sách chờ  [muc_cho_danh_sach_cho.khung_gio_dang_moi]
--   * Trạng thái DaMoi thì phải có khung giờ được mời  [chk_muc_cho_da_moi]
--   * 1 lịch cũ chỉ sinh tối đa 1 lịch mới khi đổi lịch  [lich_hen.lich_hen_truoc_id UNIQUE]
--   * Số lần tự đổi lịch của lịch hẹn >= 0 (bộ đếm; lịch có trước nhận 0)  [chk_lich_hen_so_lan_tu_doi]
--   * Quản trị viên: phạm vi Chi nhánh phải có chi_nhanh_id, Toàn hệ thống thì không  [chk_qtv_pham_vi]
--   * Tỷ lệ hoàn tiền từ 0 đến 100  [chk_moc_hoan_ty_le]
--   * Mỗi lần thử hoàn tiền và mỗi lần đối soát nạp ví một dòng, không trùng số lần thử trong cùng giao dịch  [lich_su_hoan_tien_index_20, lan_doi_soat_nap_vi_index_lan_thu]
--   * Nghỉ phép: CaNgay (không có ca, được nghỉ nhiều ngày) hoặc TheoCa (bắt buộc có ca, được nghỉ nhiều ngày, một ca)  [chk_nghi_phep_hinh_thuc]
--   * Yêu cầu đổi lịch đã xử lý (khác ChoDuyet) phải có ghi chú xử lý  [chk_doi_lich_xu_ly]
--   * Yêu cầu nghỉ phép, đổi lịch ngoài chính sách, rút tiền: ChoDuyet thì chưa có người và thời điểm xử lý; DaDuyet hoặc TuChoi thì phải có cả hai  [chk_nghi_phep_xu_ly, chk_doi_lich_nguoi_xu_ly, chk_rut_tien_xu_ly]
--   * Ví: số dư >= 0, tiền đang giữ >= 0 và không vượt số dư  [chk_vi_so_du]
--   * Giao dịch thanh toán: NapVi không gắn lịch hẹn, ThanhToanLichHen bắt buộc gắn lịch hẹn  [chk_gd_thanh_toan_loai]
--   * Thu tiền mặt tại quầy (TienMatTaiQuay): chỉ ThanhToanLichHen, có lich_hen_id và nguoi_thu_id (Lễ tân xác nhận đã nhận tiền; khóa ngoại tới le_tan nên không thể là vai trò khác), không có vi_noi_bo_id và ma_giao_dich_cong, so_tien > 0, trang_thai = ThanhCong; phương thức khác thì nguoi_thu_id để trống  [chk_gd_tien_mat_nguoi_thu, FK nguoi_thu_id]
--   * Sổ cái ví: mỗi dòng tham chiếu đúng 1 nguồn theo loại (Nap/ThanhToan, HoanTien, Rut)  [chk_gd_vi_tham_chieu]
--   * Sổ cái ví: Nap/HoanTien là số dương, ThanhToan/Rut là số âm [đề xuất]  [chk_gd_vi_dau_so_tien]
--   * Đánh giá: 1 đến 5 sao; ẩn đánh giá thì bắt buộc có lý do, không ẩn thì không có lý do  [chk_danh_gia_so_sao, chk_danh_gia_an]
--   * Mỗi lịch hẹn có tối đa 1 đánh giá, 1 hồ sơ khám  [danh_gia_bac_si.lich_hen_id, ho_so_kham.lich_hen_id]
--   * Hội thoại với Lễ tân phải có chi nhánh, hội thoại với Bác sĩ thì không  [chk_hoi_thoai_chi_nhanh]
--   * Tin nhắn: bốn cột tệp cùng trống hoặc cùng có, dung lượng 1 byte đến 10 MB; nội dung rỗng chỉ khi có tệp  [chk_tin_nhan_tep, chk_tin_nhan_noi_dung]
--   * Mỗi người gửi không trùng mã gửi (gửi lại cùng mã trả về đúng tin cũ; NULL không tính)  [tin_nhan_index_nguoi_gui_ma_gui]
--   * Bảng cấu hình hệ thống và thông tin phòng khám chỉ có đúng 1 dòng (id = 1)  [chk_cau_hinh_mot_dong, chk_phong_kham_mot_dong]
--   * Không trùng khung giờ trong 1 lịch làm việc; không trùng lịch làm việc (bác sĩ, ngày, ca)  [khung_gio, lich_lam_viec]
--   * Không trùng mã giao dịch cổng thanh toán trong cùng phương thức (chống xử lý lặp)  [giao_dich_thanh_toan (phuong_thuc, ma_giao_dich_cong)]
--   * Tài khoản: ChoKichHoat thì chưa có mật khẩu, DangHoatDong bắt buộc có mật khẩu; Bệnh nhân không bao giờ ChoKichHoat  [chk_tai_khoan_mat_khau, chk_tai_khoan_cho_kich_hoat_nhan_su]
--   * Mã xác thực: mỗi tài khoản tối đa 1 liên kết KichHoatNhanSu hợp lệ (đã gửi, chưa thu hồi, chưa dùng); mã đã dùng không bị thu hồi; liên kết đã dùng phải đã được gửi  [ma_xac_thuc.kich_hoat_dang_hieu_luc UNIQUE, chk_ma_xac_thuc_dung_hoac_thu_hoi, chk_ma_xac_thuc_kich_hoat_da_gui]
--   * Mã xác thực loại DangKy mang dữ liệu của lần đăng ký (họ tên, SĐT, mật khẩu băm): ba cột cùng có giá trị hoặc cùng NULL; loại khác không có dữ liệu này  [chk_ma_xac_thuc_du_lieu_dang_ky]
--   * Lịch hoạt động chi nhánh: thứ 1 đến 7; mỗi (chi nhánh, thứ) tối đa 1 dòng; tối đa hai khoảng nhận khám (sáng, chiều), mỗi khoảng hoặc để trống cả hai giờ hoặc đủ giờ với bắt đầu < kết thúc trong ngày (không qua đêm); hai khoảng không chồng nhau; hoat_dong = true thì có ít nhất một khoảng, ngày nghỉ thì cả bốn giờ để trống  [chk_lich_hoat_dong_thu, chk_lich_hoat_dong_khoang, chk_lich_hoat_dong_khong_chong, chk_lich_hoat_dong_ngay, PRIMARY KEY]
--   * Tên chuyên khoa duy nhất; tên dịch vụ duy nhất trong cùng nhóm dịch vụ  [chuyen_khoa_index_ten, dich_vu_kham_index_nhom_ten]
--   * Yêu cầu thay đổi chi nhánh: nội dung trước/sau là JSON object không rỗng; ChoDuyet chưa có người duyệt và hiệu lực; DaDuyet có người duyệt, số ngày báo trước và hieu_luc_tu >= thời điểm duyệt + số ngày báo trước; TuChoi bắt buộc có lý do  [chk_yc_chi_nhanh_noi_dung, chk_yc_chi_nhanh_xu_ly]
--   * Mỗi thông báo có tối đa 1 dòng email; thông báo của 1 yêu cầu thay đổi chi nhánh, của 1 yêu cầu đổi lịch ngoài chính sách hoặc của 1 lịch hẹn không trùng theo (yêu cầu hoặc lịch hẹn, tài khoản, loại sự kiện); email DaGui phải có da_gui_luc, ThatBai phải có lỗi  [email_thong_bao.thong_bao_id UNIQUE, thong_bao_index_yeu_cau_chi_nhanh, thong_bao_index_lich_hen, thong_bao_index_yeu_cau_doi_lich, chk_email_thong_bao_ket_qua]
--   * Cấu hình hệ thống: thời gian giữ chỗ, thời hạn phản hồi lời mời > 0; ngưỡng no-show và số lịch hẹn tối đa mỗi hồ sơ >= 1; các số còn lại >= 0 [đề xuất, chưa có giới hạn trên]; mốc nhắc lịch là mảng số nguyên dương không trùng  [chk_cau_hinh_gia_tri, chk_cau_hinh_nhac_lich]
--   * Cột cấu hình chưa chốt là NOT NULL không DEFAULT: không tạo được dòng cấu hình khi thiếu giá trị, không có giá trị ngầm (lỗi 1364)  [cau_hinh_he_thong]
--   * Hồ sơ người thân của lịch hẹn phải thuộc đúng bệnh nhân đặt lịch (lịch của bản thân, ho_so_nguoi_than_id NULL, không bị kiểm tra)  [fk_lich_hen_ho_so_chu_so_huu]
--   * Nhắc lịch: mỗi (lịch hẹn, mốc) tối đa 1 dòng; DaGui phải có da_gui_luc, ThatBai phải có lỗi; mốc >= 1 giờ  [nhac_lich_hen PRIMARY KEY, chk_nhac_lich_hen_moc, chk_nhac_lich_hen_ket_qua]
--   * Phụ phí bác sĩ: mỗi (chuc_danh, so_nam_kinh_nghiem_tu) tối đa 1 dòng kể cả dòng đã tắt; phu_phi >= 0, mốc năm >= 0; số năm kinh nghiệm của bác sĩ >= 0 [đề xuất]  [phu_phi_bac_si_index_2 UNIQUE, chk_phu_phi_bac_si_gia_tri, chk_bac_si_kinh_nghiem]
--   * Chức danh (7 mức) và học vị (5 mức) của bác sĩ phải tương thích: BS, BS_CKI, BS_CKII <-> BS (BS_CKI/BS_CKII là [đề xuất]); ThS_BS <-> ThS; TS_BS <-> TS; PGS_TS_BS <-> PGS; GS_TS_BS <-> GS  [chk_bac_si_chuc_danh_hoc_vi]
--   * Nhật ký CapNhatCauHinh: đối tượng cau_hinh_he_thong mã 1, chi_tiet_thay_doi có truoc/sau cùng tập khóa và ly_do không rỗng [đề xuất]  [chk_nhat_ky_cap_nhat_cau_hinh]
--   * Mỗi ảnh tải lên gắn tối đa một bài viết (và tối đa một chuyên khoa); xóa dòng ảnh còn bài viết tham chiếu bị chặn; mục đích ảnh chỉ nhận 'ChuyenKhoa', 'BaiViet' hoặc 'AnhDaiDien'  [bai_viet.uq_bai_viet_anh, fk_bai_viet_anh ON DELETE RESTRICT, anh_tai_len.chk_anh_muc_dich]
--   * Mỗi ảnh tải lên gắn tối đa một tài khoản làm ảnh đại diện; xóa dòng ảnh còn tài khoản tham chiếu bị chặn  [tai_khoan.uq_tai_khoan_anh, fk_tai_khoan_anh ON DELETE RESTRICT]
--
-- QUY TẮC DO TẦNG ỨNG DỤNG (SERVICE) BẢO VỆ - database không tự kiểm tra
--   * Cặp (chi nhánh, dịch vụ) của bác sĩ và của lịch hẹn phải có trong chi_nhanh_dich_vu_kham
--   * Đổi lịch: tạo lịch mới, đổi lịch cũ sang DaDoiLich trong CÙNG 1 giao dịch; chỉ cho đổi khi lịch cũ ở DaXacNhan (Q7 (a), Đại xác nhận 24/11/2026)
--   * Lịch mới do đổi lịch sao chép gia_snapshot, tien_coc_snapshot, chinh_sach_hoan_snapshot từ lịch trước
--   * Tài chính sau đổi lịch: không tạo giao dịch thanh toán mới; lần theo lich_hen_truoc_id về lịch gốc để tìm giao dịch (xem truy vấn mẫu cuối file)
--   * Bộ đếm lich_hen.so_lan_tu_doi_lich: lịch mới = lịch cũ + 1 khi Bệnh nhân TỰ đổi; bằng lịch cũ khi Lễ tân đổi hộ hoặc Lễ tân/Quản trị viên duyệt yêu cầu ngoài chính sách; lịch không phải do đổi lịch tạo = 0. So với cau_hinh_he_thong.so_lan_tu_doi_lich_toi_da ở service, cùng giao dịch và dưới khóa lich_hen
--   * Chuỗi đổi lịch (lich_hen_truoc_id nối tiếp) dài tối đa MAX_CHAIN_DEPTH - 1 lịch (hằng của PaymentChain) [đề xuất]; vượt thì service từ chối TRƯỚC khi chạm. Mỗi lịch cũ chỉ có MỘT lịch mới: DB đã ép bằng UNIQUE nên service chỉ bắt lỗi 1062 thành kết quả có kiểu
--   * lich_hen.bac_si_id, chi_nhanh_id, thoi_gian khớp với khung giờ (dữ liệu snapshot)
--   * loai_tai_khoan của tai_khoan khớp đúng 1 bảng con (benh_nhan / bac_si / le_tan / quan_tri_vien); nhân sự được tạo cùng hồ sơ vai trò trong 1 giao dịch, kể cả khi ChoKichHoat
--   * Chỉ cho đánh giá khi lịch hẹn ở trạng thái HoanThanh
--   * Ghi hồ sơ khám độc lập với Hoàn thành ca khám (ghi khi Đã tiếp đón hoặc sau Hoàn thành); KHÔNG bắt buộc đã có hồ sơ khám trước khi Hoàn thành; khi bác sĩ lưu thì triệu chứng, chẩn đoán sơ bộ, hướng xử lý phải có nội dung (service, DB cho phép NULL)
--   * Danh sách chờ: không đăng ký trùng (bệnh nhân, bác sĩ, ngày, ca) khi còn DangCho hoặc DaMoi
--   * Phụ phí bác sĩ = phu_phi của dòng cùng CHỨC DANH, ap_dung = true, so_nam_kinh_nghiem_tu lớn nhất nhưng không vượt số năm kinh nghiệm; không có dòng thì 0 (truy vấn mẫu cuối file); giá chốt lúc đặt ở lich_hen.gia_snapshot, đổi quy tắc/chức danh/học vị về sau không đổi lịch đã đặt
--   * Rút tiền: tạo yêu cầu tăng so_tien_dang_giu; duyệt ghi giao_dich_vi loại Rut và giảm cả so_du lẫn so_tien_dang_giu; từ chối chỉ giảm so_tien_dang_giu
--   * Đổi chi nhánh công tác của bác sĩ (chỉ Quản trị viên Toàn hệ thống, sửa trực tiếp hồ sơ, không có yêu cầu riêng) chỉ khi bác sĩ không còn lịch hẹn đang hoạt động và không còn ca lich_lam_viec có ngay từ hôm nay trở đi ở chi nhánh hiện tại; ca và lịch hẹn đã qua giữ để truy vết; ghi nhật ký DoiChiNhanhBacSi
--   * Mốc đã đọc của chat (tin_nhan_cuoi_da_doc_id) phải thuộc cùng hội thoại
--   * Lịch hẹn không tự trỏ chính nó (lich_hen_truoc_id khác lich_hen_id): KHÔNG có CHECK vì MySQL từ chối CHECK tham chiếu cột AUTO_INCREMENT (lỗi 3818); kiểm tra ở service — đã có mã (reschedule B1, B4): chỉ ghi lúc INSERT lịch mới, không UPDATE cột này; ca HDL-08, INV-9 (xem quy tắc 27)
--   * Liên kết KichHoatNhanSu: gửi lại thành công thì thu hồi liên kết cũ rồi đặt da_gui_luc cho liên kết mới (1 giao dịch); gửi thất bại thì chỉ thu hồi liên kết mới, liên kết cũ còn hạn vẫn hợp lệ; kích hoạt ghi da_dung_luc + mat_khau_bam + trang_thai = DangHoatDong trong 1 giao dịch. Thời hạn [đề xuất: 24 giờ]
--   * Quản trị viên Chi nhánh xem Bệnh nhân qua lich_hen (benh_nhan_id + chi_nhanh_id), không có cột chi nhánh ở benh_nhan; không khoá/sửa Bệnh nhân (xem truy vấn mẫu cuối file)
--   * Chi nhánh có đủ 7 dòng chi_nhanh_lich_hoat_dong; thứ chưa khai báo coi như KHÔNG nhận phân công/đặt lịch
--   * Không phân công lịch làm việc, không sinh/hiển thị ConTrong và không giữ chỗ/đặt lịch ngoài KHOẢNG NHẬN KHÁM của chi nhánh: ngày nghỉ, chi nhánh chưa khai báo, ca không có khoảng tương ứng (CaSang cần khoảng sáng, CaChieu cần khoảng chiều; Cả ngày chỉ khi có đủ cả hai), hoặc khung giờ không nằm TRỌN trong khoảng của ca (không xuyên giờ nghỉ trưa, không vượt giờ kết thúc); báo lý do rõ (xem truy vấn mẫu cuối file)
--   * yeu_cau_thay_doi_chi_nhanh.noi_dung_truoc/sau: mỗi phần tử lich_hoat_dong là toàn bộ dòng của một thứ với đủ 6 khóa (khoảng không tồn tại ghi null); áp dụng tại hieu_luc_tu bằng cách thay cả dòng. Giờ mở/đóng tổng quát chỉ để hiển thị, suy ra từ các khoảng, không lưu và không chỉnh sửa riêng
--   * Đổi lịch hoạt động hoặc dịch vụ khả dụng: phát hiện lịch hẹn ChoThanhToan/DaXacNhan bị ảnh hưởng TRƯỚC khi chấp nhận; có ảnh hưởng thì tạo yeu_cau_thay_doi_chi_nhanh (ChoDuyet), KHÔNG áp dụng dữ liệu đề xuất; chỉ Quản trị viên Toàn hệ thống duyệt; duyệt xong tạo thông báo + email cho bệnh nhân (lich_hen.benh_nhan_id) trước hieu_luc_tu; áp dụng vào bảng đang áp dụng khi đến hieu_luc_tu
--   * Email lỗi chỉ đổi email_thong_bao sang ThatBai, không xóa thong_bao và không hoàn tác yêu cầu đã duyệt; gửi lại bằng UPDATE có điều kiện để không gửi trùng
--   * Đã chốt 25/10/2026 (không nằm trong DB): Quản trị viên Toàn hệ thống được tự duyệt đề xuất của mình (Q4); mỗi chi nhánh một yêu cầu chưa hoàn tất (Q3, cột sinh dang_mo_chi_nhanh); còn lịch hẹn hay ca bị ảnh hưởng thì KHÔNG áp dụng mà đánh dấu quá hạn, chỉ dời hiệu lực hoặc hủy mới thoát (Q7, Q48); booking chặn đặt và đổi lịch vào vùng sẽ bị loại trong thời gian chờ (Q6). Chi tiết: quy tắc 30 đến 34 và mục "admin D6" ở clinix_quy_tac_nghiep_vu.md
--   * Cấu hình hệ thống KHÔNG có dòng tạo sẵn; thiếu dòng id = 1 thì từ chối chức năng cần cấu hình (đặt lịch, giữ chỗ, đổi lịch, tiếp đón, nhắc lịch...), không dùng số cứng trong mã
--   * Sửa cấu hình và ghi nhat_ky_hanh_dong (CapNhatCauHinh, có truoc/sau/ly_do) trong CÙNG 1 giao dịch; DB không tự ép mọi UPDATE cấu hình đều có nhật ký
--   * Giới hạn số lịch hẹn đang hoạt động tính theo HỒ SƠ ĐI KHÁM (benh_nhan_id, ho_so_nguoi_than_id; NULL = bản thân, so sánh bằng <=>), không theo tài khoản; đếm và tạo lịch hẹn trong cùng giao dịch; tập trạng thái "đang hoạt động" [cần điền], xem truy vấn mẫu
--   * Không có giới hạn số ngày đặt trước cố định: đặt được tới ngày bác sĩ đã có khung giờ ConTrong; thời lượng khung giờ = dich_vu_kham.thoi_luong
--   * Tiếp đón (check-in) chỉ trong cửa sổ [thoi_gian - check_in_truoc_phut, thoi_gian + check_in_sau_phut] [đề xuất cách hiểu; giá trị [cần điền]]
--   * Nhắc lịch: tạo dòng nhac_lich_hen khi mốc đến hạn, nhận việc gửi bằng UPDATE có điều kiện để không gửi trùng; thử lại theo 2.4.69 là hằng số của service
--   * Khoá/mở khoá tài khoản theo ma trận quyền của 2.4: cấm tự khoá, cấm khoá Quản trị viên Toàn hệ thống cuối cùng đang hoạt động, không chuyển ChoKichHoat sang DangHoatDong bằng Mở khoá
--   * Thu tiền mặt tại quầy: nguoi_thu_id lấy từ PHIÊN ĐĂNG NHẬP của Lễ tân (không nhận từ giao diện); Lễ tân đang hoạt động và có le_tan.chi_nhanh_id = lich_hen.chi_nhanh_id lúc thu; chỉ lịch hẹn DaXacNhan; so_tien = gia_snapshot - tổng giao dịch ThanhToanLichHen ThanhCong của LỊCH GỐC (thu đủ, không thu thiếu hay thừa)
--   * Thu tiền mặt tại quầy chạy trong MỘT giao dịch: khóa dòng lich_hen (FOR UPDATE) TRƯỚC khi đọc tổng đã trả, ghi giao dịch tiền mặt bằng INSERT ... SELECT có điều kiện, kiểm tra lại tổng đã trả >= giá, UPDATE DaXacNhan -> DaTiepDon phải ảnh hưởng đúng 1 dòng, lỗi thì ROLLBACK cả hai; chống ghi trùng bằng khóa dòng + điều kiện trạng thái, KHÔNG UNIQUE theo lich_hen_id (xem truy vấn mẫu cuối file)
--   * Lịch đã trả đủ trước khi đến quầy: tiếp đón theo luồng Cập nhật trạng thái lịch hẹn, KHÔNG tạo giao dịch tiền mặt bằng 0
--   * Giới tính (tai_khoan.gioi_tinh, ho_so_nguoi_than.gioi_tinh) chỉ nhận Nam, Nu, Khac (mã ASCII; giao diện hiển thị Nam, Nữ, Khác); DB không có CHECK nên service là chốt chặn duy nhất; tai_khoan.gioi_tinh được để trống, ho_so_nguoi_than.gioi_tinh bắt buộc (patient Q3)
--   * Mối quan hệ của hồ sơ người thân (ho_so_nguoi_than.moi_quan_he) đã chốt đúng 8 giá trị Cha, Me, Vo, Chong, Con, AnhChiEm, OngBa, Khac (Khac cho quan hệ không có trong danh sách), do ENUM bảo vệ; bỏ [đề xuất] (patient Q15)
--   * Hồ sơ khám và đánh giá (doctor-exam D1): chỉ Bác sĩ phụ trách của lịch ghi và sửa hồ sơ, khi lịch DaTiepDon hoặc HoanThanh, trong MỘT giao dịch khóa lich_hen theo khóa chính rồi ho_so_kham theo lich_hen_id (tầng 6b) trước khi INSERT/UPDATE; gửi đánh giá (Bệnh nhân chủ lịch, lịch HoanThanh) không khóa tường minh, UNIQUE lich_hen_id chống đua (lỗi 1062 là DA_DANH_GIA); chỉ Bác sĩ phụ trách và Bệnh nhân chủ lịch (lịch HoanThanh) đọc nội dung hồ sơ, Lễ tân và Quản trị viên không đọc
--   * Ẩn đánh giá (doctor-exam D1) MỘT chiều, không có đường hiện lại: Quản trị viên chỉ đặt bi_an = 1 kèm ly_do_an 10 đến 255 ký tự; chỉ khóa danh_gia_bac_si (không khóa lich_hen); ghi nhật ký AnDanhGia cùng giao dịch với chi_nhanh_id của lịch; Quản trị viên Chi nhánh chỉ ẩn đánh giá của lịch thuộc chi nhánh mình (ngoài phạm vi là 404)
--   * Điểm trung bình của bác sĩ tính khi đọc bằng GROUP BY, chỉ lấy bi_an = 0, không lưu cột và không cache (Q9 đã chốt; triển khai ở task B9, issue #405); xem truy vấn mẫu cuối file
--   * Ví (payment D1, quy tắc 54): WalletLedger là nơi DUY NHẤT đổi so_du, so_tien_dang_giu và ghi giao_dich_vi (chỉ thêm); so_du = tổng so_tien có dấu (IVT-01); "không đủ số dư" kiểm dưới khoá ví, không dựa vào chk_vi_so_du
--   * Nạp ví (quy tắc 55): 50.000đ đến 2.000.000đ; IPN kiểm chữ ký, dòng NapVi đúng cổng, số tiền, rồi DƯỚI khoá dòng nạp; tín hiệu lặp không cộng lần hai; cộng lỗi ⇒ ThanhCong + ChoDoiSoat + lần đối soát 0
--   * Đối soát (quy tắc 56, bổ sung 42): job thử lại tối đa 3 lần cách 5 phút; hết lượt thì Quản trị viên Toàn hệ thống Cộng ví đúng một lần hoặc Không thể xử lý (lý do 10 đến 255), ghi XuLyNapViChuaCong
--   * Thanh toán cọc bằng ví (quy tắc 57): số tiền = tien_coc_snapshot; confirmPaid TRƯỚC khoá ví; thiếu số dư hoàn tác cả lần xác nhận; chống trừ hai lần theo trạng thái lịch dưới khoá
--   * Rút tiền (quy tắc 58, chi tiết hoá 12): ≥ 10.000đ, mỗi Bệnh nhân tối đa một yêu cầu ChoDuyet; chỉ Quản trị viên Toàn hệ thống duyệt/từ chối; ghi chú ≤ 200, không giống bí mật, không có cột
--   * Hoàn cọc tự động (quy tắc 59): chỉ về ví, chỉ khoản Vi của lịch gốc, theo chinh_sach_hoan_snapshot; tối đa 4 lần mỗi khoản (1 + 3 job cách 5 phút); 21/11/2026 booking chưa nối REFUND_PORT thật (#459)
--   * Hoàn tiền đặc biệt (quy tắc 60): chỉ Toàn hệ thống; trần dùng chung với hoàn tự động (IVT-06); mỗi khoản tối đa một dòng DacBiet ThanhCong; lý do 10 đến 255; nhật ký HoanTienDacBiet cùng giao dịch
--   * Thứ tự khoá tiền (quy tắc 61): 7a hàng đã có của giao_dich_thanh_toan / yeu_cau_rut_tien → 7b vi_noi_bo → 7c hàng mới của lich_su_hoan_tien, giao_dich_vi, lan_doi_soat_nap_vi
--   * Thông báo của tiền (quy tắc 62): cùng giao dịch với luồng tiền; chỉ NapViThatBai, HoanCocThanhCong, HoanTienDacBiet, RutTienDuocDuyet, RutTienBiTuChoi có thêm email_thong_bao
--   * Ảnh đại diện bài viết (quy tắc 70, article B4): gắn, thay, gỡ trong CÙNG giao dịch lưu bài, sau khóa bài và thẻ; ảnh phải do chính người lưu tải lên, ChuaGan, đã xác nhận, còn hạn, mục đích BaiViet; ảnh cũ sang ChoXoa; dọn ảnh KHÔNG xóa ảnh còn chuyên khoa hoặc bài viết tham chiếu (kiểm ở hai chỗ: lúc nhận việc và ngay trước khi xóa trên Cloudinary)
--   * Ảnh đại diện người dùng (quy tắc 72): chỉ chủ tài khoản tự đổi hoặc bỏ; ảnh cũ sang ChoXoa trong cùng giao dịch; dọn ảnh KHÔNG xóa ảnh còn chuyên khoa, bài viết hoặc tài khoản tham chiếu (kiểm ở hai chỗ)
-- ============================================================================

SET NAMES utf8mb4;
CREATE DATABASE IF NOT EXISTS `clinix` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE `clinix`;
CREATE TABLE `tai_khoan` (
  `tai_khoan_id` bigint PRIMARY KEY AUTO_INCREMENT,
  `ho_ten` varchar(100) NOT NULL,
  `ngay_sinh` date COMMENT 'Có thể để trống: lúc đăng ký chỉ nhập họ tên, email, SĐT, mật khẩu',
  `gioi_tinh` varchar(10) COMMENT 'Có thể để trống (như ngày sinh)',
  `so_dien_thoai` varchar(20) NOT NULL,
  `anh_dai_dien` varchar(255),
  `dia_chi` varchar(255),
  `email` varchar(255) UNIQUE NOT NULL,
  `mat_khau_bam` varchar(255) COMMENT 'NULL chỉ khi trang_thai = ChoKichHoat (nhân sự chưa tự đặt mật khẩu qua liên kết kích hoạt). DangHoatDong bắt buộc có mật khẩu (chk_tai_khoan_mat_khau)',
  `trang_thai` ENUM ('ChoKichHoat', 'DangHoatDong', 'NgungHoatDong') NOT NULL DEFAULT 'DangHoatDong' COMMENT 'ChoKichHoat chỉ cho nhân sự vừa tạo, chưa đăng nhập được; chỉ chuyển sang DangHoatDong khi nhân sự đặt mật khẩu qua liên kết kích hoạt, không chuyển bằng Mở khóa',
  `da_xac_minh_email` boolean NOT NULL DEFAULT false COMMENT 'false thì không được đặt lịch. Đăng ký tạo tài khoản ngay với false; OTP đúng thì đặt true. Tài khoản Bệnh nhân chưa xác minh bị xóa sau 24 giờ kể từ thoi_diem_tao (không gia hạn khi gửi lại OTP; không bao giờ xóa tài khoản nhân sự). Nhân sự: đặt true khi kích hoạt thành công vì liên kết gửi tới đúng email này [đề xuất]',
  `so_lan_dang_nhap_sai` int NOT NULL DEFAULT 0 COMMENT 'Số lần đăng nhập sai liên tiếp, về 0 khi đăng nhập đúng. Email không tồn tại thì không đếm',
  `khoa_dang_nhap_den` datetime COMMENT 'Còn ở tương lai thì đang bị khóa đăng nhập (5 lần sai liên tiếp, khóa 15 phút); NULL = không khóa',
  `loai_tai_khoan` ENUM ('BenhNhan', 'BacSi', 'LeTan', 'QuanTriVien') NOT NULL COMMENT 'Cột đề xuất thêm để biết nhanh loại tài khoản, không cần JOIN 4 bảng con',
  `thoi_diem_tao` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'Thời điểm đăng ký tài khoản'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `benh_nhan` (
  `tai_khoan_id` bigint PRIMARY KEY,
  `khoa_dat_lich_do_no_show` boolean NOT NULL DEFAULT false COMMENT 'Quản trị viên mở khóa thủ công nên là trạng thái độc lập',
  `so_lan_no_show` int NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `bac_si` (
  `tai_khoan_id` bigint PRIMARY KEY,
  `mo_ta_chuyen_mon` text COMMENT 'Tùy chọn, được để trống: biểu mẫu Tạo tài khoản nhân sự không bắt buộc nhập',
  `so_nam_kinh_nghiem` int NOT NULL DEFAULT 0 COMMENT '>= 0 (chk_bac_si_kinh_nghiem) [đề xuất]',
  `hoc_vi` ENUM ('BS', 'ThS', 'TS', 'PGS', 'GS') NOT NULL COMMENT 'Học vị 5 mức: dùng cho điểm xếp hạng AI (kinh_nghiem_norm = min(số năm kinh nghiệm + năm quy đổi học vị, 20) / 20), KHÔNG dùng tra phụ phí. Phải tương thích với chuc_danh (chk_bac_si_chuc_danh_hoc_vi)',
  `chuc_danh` ENUM ('BS', 'BS_CKI', 'BS_CKII', 'ThS_BS', 'TS_BS', 'PGS_TS_BS', 'GS_TS_BS') NOT NULL COMMENT 'Chức danh 7 mức: CHỈ dùng tra phụ phí (phu_phi_bac_si.chuc_danh) và hiển thị. Tương thích với hoc_vi: BS, BS_CKI, BS_CKII <-> BS (BS_CKI và BS_CKII <-> BS là [đề xuất], chưa chốt bác sĩ CKI/CKII có thể mang học vị ThS không); ThS_BS <-> ThS; TS_BS <-> TS; PGS_TS_BS <-> PGS; GS_TS_BS <-> GS. ENUM NOT NULL tự lấy giá trị đầu (BS) nếu bỏ trống: service phải bắt buộc nhập tường minh (test GAP)',
  `chuyen_khoa_id` bigint NOT NULL,
  `chi_nhanh_id` bigint NOT NULL COMMENT 'Chỉ Quản trị viên Toàn hệ thống đổi trực tiếp trong hồ sơ bác sĩ; chỉ khi bác sĩ không còn lịch hẹn đang hoạt động ở chi nhánh hiện tại và không còn lich_lam_viec có ngay từ hôm nay trở đi ở chi nhánh hiện tại (kiểm tra ở service ngay trước khi lưu; lịch hẹn và ca đã qua giữ để truy vết); ghi nhật ký DoiChiNhanhBacSi',
  `dich_vu_kham_id` bigint NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `le_tan` (
  `tai_khoan_id` bigint PRIMARY KEY,
  `chi_nhanh_id` bigint NOT NULL COMMENT 'Lễ tân luôn được gán đúng 1 chi nhánh'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `quan_tri_vien` (
  `tai_khoan_id` bigint PRIMARY KEY,
  `pham_vi_quan_tri` ENUM ('ToanHeThong', 'ChiNhanh') NOT NULL,
  `chi_nhanh_id` bigint
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `ho_so_nguoi_than` (
  `ho_so_nguoi_than_id` bigint PRIMARY KEY AUTO_INCREMENT,
  `benh_nhan_id` bigint NOT NULL,
  `ho_ten` varchar(100) NOT NULL,
  `ngay_sinh` date NOT NULL,
  `gioi_tinh` varchar(10) NOT NULL,
  `dia_chi` varchar(255),
  `moi_quan_he` ENUM ('Cha', 'Me', 'Vo', 'Chong', 'Con', 'AnhChiEm', 'OngBa', 'Khac') NOT NULL COMMENT '[đề xuất] danh sách giá trị; Khac cho quan hệ không có trong danh sách',
  `so_dien_thoai` varchar(20),
  `trang_thai_hieu_luc` boolean NOT NULL DEFAULT true COMMENT 'Không xóa thật, chỉ đổi trạng thái'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `ma_xac_thuc` (
  `ma_xac_thuc_id` bigint PRIMARY KEY AUTO_INCREMENT,
  `tai_khoan_id` bigint NOT NULL,
  `loai` ENUM ('DangKy', 'QuenMatKhau', 'KichHoatNhanSu') NOT NULL,
  `ma_bam` varchar(255) NOT NULL COMMENT 'Lưu bản băm, không lưu bản rõ: OTP (DangKy, QuenMatKhau) = HMAC-SHA-256 với khóa bí mật riêng, dữ liệu băm gồm tai_khoan_id, loai, ma_xac_thuc_id và mã (không dùng SHA-256 trơn); liên kết kích hoạt = băm của token',
  `het_han_luc` datetime NOT NULL,
  `da_dung_luc` datetime COMMENT 'Để trống = chưa dùng; liên kết kích hoạt chỉ dùng 1 lần',
  `da_gui_luc` datetime COMMENT 'Thời điểm dịch vụ email xác nhận đã gửi THÀNH CÔNG; để trống = mới tạo hoặc gửi lỗi, chưa có hiệu lực. KichHoatNhanSu: liên kết chưa gửi thì chưa hợp lệ. OTP (DangKy, QuenMatKhau): mã chưa gửi thành công không xác minh được và không thay thế mã cũ; chỉ mã mới nhất ĐÃ GỬI THÀNH CÔNG mới thay thế mã cũ',
  `thu_hoi_luc` datetime COMMENT 'Thời điểm mã bị vô hiệu; để trống = chưa thu hồi. KichHoatNhanSu: gửi lại thành công thì liên kết cũ bị thu hồi; liên kết mới gửi thất bại thì chính nó bị thu hồi. OTP: bị thu hồi khi mã mới gửi thành công, khi gửi lỗi (chính hàng mới), khi nhập sai đủ 5 lần, hoặc khi đặt lại mật khẩu thành công trên tài khoản chưa xác minh',
  `kich_hoat_dang_hieu_luc` bigint GENERATED ALWAYS AS (IF(`loai` = 'KichHoatNhanSu' AND `da_gui_luc` IS NOT NULL AND `thu_hoi_luc` IS NULL AND `da_dung_luc` IS NULL, `tai_khoan_id`, NULL)) STORED UNIQUE COMMENT 'Bằng tai_khoan_id khi liên kết kích hoạt đã gửi, chưa thu hồi, chưa dùng; NULL ở mọi trường hợp khác. UNIQUE => mỗi tài khoản tối đa 1 liên kết kích hoạt hợp lệ (hết hạn kiểm tra ở service)',
  `so_lan_nhap_sai` int NOT NULL DEFAULT 0 COMMENT 'Số lần nhập sai của MÃ NÀY (OTP: đủ 5 lần thì thu hồi mã)',
  `tao_luc` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'Dùng đếm giới hạn gửi lại OTP: cách mã trước ≥ 60 giây, tối đa 5 mã/giờ theo (tai_khoan_id, loai); tính cả hàng gửi lỗi',
  `ho_ten_dang_ky` varchar(100) COMMENT 'Chỉ loai = DangKy: họ tên của LẦN ĐĂNG KÝ gắn với mã này; chỉ được ghi vào tai_khoan khi chính mã này được xác minh đúng. NULL khi không phải DangKy, hoặc sau khi mã đã dùng/bị thu hồi do đặt lại mật khẩu (ba cột dữ liệu đăng ký cùng NULL hoặc cùng có giá trị: chk_ma_xac_thuc_du_lieu_dang_ky)',
  `so_dien_thoai_dang_ky` varchar(20) COMMENT 'Số điện thoại của lần đăng ký này (xem ho_ten_dang_ky)',
  `mat_khau_bam_dang_ky` varchar(255) COMMENT 'Bản băm Argon2id của mật khẩu của lần đăng ký này, không bao giờ lưu bản rõ (xem ho_ten_dang_ky)'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Phiên đăng nhập (tên bảng và cột đã chốt, Q10): refresh token ngẫu nhiên 256 bit chỉ lưu bản băm; xoay tại chỗ mỗi lần làm mới; đăng xuất hoặc dùng lại token cũ thì đặt thu_hoi_luc.
CREATE TABLE `phien_dang_nhap` (
  `phien_dang_nhap_id` bigint PRIMARY KEY AUTO_INCREMENT,
  `tai_khoan_id` bigint NOT NULL,
  `refresh_token_bam` varchar(255) UNIQUE NOT NULL COMMENT 'Lưu SHA-256 của refresh token (chuỗi ngẫu nhiên 256 bit, dạng sid.ngẫu nhiên.chữ ký), không lưu bản rõ; thay bằng băm mới mỗi lần làm mới (xoay tại chỗ)',
  `tao_luc` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'Thời điểm đăng nhập; mốc tính trần tuyệt đối 8 giờ',
  `het_han_luc` datetime NOT NULL COMMENT 'Hết hạn trượt: lúc đăng nhập = tao_luc + 30 phút (không hoạt động); mỗi lần làm mới = min(bây giờ + 30 phút, tao_luc + 8 giờ). Quá het_han_luc hoặc quá trần 8 giờ kể từ tao_luc thì refresh bị từ chối',
  `thu_hoi_luc` datetime COMMENT 'Để trống = còn hiệu lực. Ghi thời điểm khi: đăng xuất, phát hiện dùng lại refresh token cũ, đặt lại hoặc đổi mật khẩu (các phiên khác), khóa tài khoản'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `chi_nhanh` (
  `chi_nhanh_id` bigint PRIMARY KEY AUTO_INCREMENT,
  `ten` varchar(100) NOT NULL,
  `dia_chi` varchar(255) NOT NULL,
  `toa_do_lat` decimal(10,7),
  `toa_do_lng` decimal(10,7)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `chi_nhanh_lich_hoat_dong` (
  `chi_nhanh_id` bigint,
  `thu_trong_tuan` tinyint COMMENT '1 = Thứ Hai ... 7 = Chủ nhật (ISO 8601), khớp WEEKDAY(ngay) + 1 của MySQL. Ràng buộc: 1 đến 7',
  `hoat_dong` boolean NOT NULL COMMENT 'true = chi nhánh nhận khám vào thứ này (có ít nhất một khoảng nhận khám đầy đủ); false = nghỉ cả ngày (cả bốn cột giờ để trống). chk_lich_hoat_dong_ngay giữ cột này khớp với các khoảng nên đây không phải nguồn chỉnh sửa độc lập',
  `gio_bat_dau_sang` time COMMENT 'Khoảng nhận khám buổi sáng (ca CaSang), cùng gio_ket_thuc_sang: cả hai để trống = không có buổi sáng; có thì bắt đầu < kết thúc',
  `gio_ket_thuc_sang` time COMMENT 'Xem gio_bat_dau_sang. Phải <= gio_bat_dau_chieu khi có cả hai khoảng (không chồng nhau; chạm nhau là hợp lệ); không qua đêm (trong 00:00:00 đến 23:59:59)',
  `gio_bat_dau_chieu` time COMMENT 'Khoảng nhận khám buổi chiều (ca CaChieu), cùng gio_ket_thuc_chieu: cả hai để trống = không có buổi chiều; có thì bắt đầu < kết thúc',
  `gio_ket_thuc_chieu` time COMMENT 'Xem gio_bat_dau_chieu. Không qua đêm (trong 00:00:00 đến 23:59:59)',
  PRIMARY KEY (`chi_nhanh_id`, `thu_trong_tuan`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `chuyen_khoa` (
  `chuyen_khoa_id` bigint PRIMARY KEY AUTO_INCREMENT,
  `ten` varchar(100) NOT NULL COMMENT 'Lĩnh vực chuyên môn của bác sĩ. Ví dụ: Cơ Xương Khớp, Thần kinh, Tiêu hóa, Nội tổng quát, Y học gia đình, Tâm thần',
  `mo_ta` text,
  `anh_dai_dien` varchar(255) COMMENT 'Đường dẫn ảnh minh họa hiển thị trên thẻ chuyên khoa; có thể để trống',
  `trang_thai_hoat_dong` ENUM ('DangHoatDong', 'NgungHoatDong') NOT NULL DEFAULT 'DangHoatDong'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `nhom_dich_vu` (
  `nhom_dich_vu_id` bigint PRIMARY KEY AUTO_INCREMENT,
  `ten` varchar(100) UNIQUE NOT NULL COMMENT 'Ví dụ: Khám chuyên khoa, Khám tổng quát, Khám từ xa, Xét nghiệm y học, Sức khỏe tinh thần, Khám nha khoa',
  `thu_tu_hien_thi` int NOT NULL DEFAULT 0 COMMENT '[đề xuất] Thứ tự hiển thị trên màn điều hướng'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `dich_vu_kham` (
  `dich_vu_kham_id` bigint PRIMARY KEY AUTO_INCREMENT,
  `nhom_dich_vu_id` bigint NOT NULL,
  `ten` varchar(100) NOT NULL,
  `thoi_luong` int NOT NULL COMMENT 'phút',
  `gia_mac_dinh` decimal(12,2) NOT NULL,
  `muc_dat_coc` decimal(12,2) NOT NULL DEFAULT 0 COMMENT 'Mức cọc cố định theo dịch vụ; 0 = không đặt cọc'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `moc_hoan_tien` (
  `moc_hoan_tien_id` bigint PRIMARY KEY AUTO_INCREMENT,
  `dich_vu_kham_id` bigint NOT NULL,
  `so_gio_truoc_toi_thieu` int NOT NULL COMMENT 'Hủy trước giờ hẹn ít nhất bấy nhiêu giờ thì áp dụng tỷ lệ này',
  `ty_le_hoan` tinyint NOT NULL COMMENT 'Ràng buộc: 0 đến 100. Ví dụ [đề xuất]: 24 giờ -> 100, 2 giờ -> 50, 0 giờ -> 0'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `chi_nhanh_dich_vu_kham` (
  `chi_nhanh_id` bigint,
  `dich_vu_kham_id` bigint,
  PRIMARY KEY (`chi_nhanh_id`, `dich_vu_kham_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `yeu_cau_thay_doi_chi_nhanh` (
  `yeu_cau_thay_doi_chi_nhanh_id` bigint PRIMARY KEY AUTO_INCREMENT,
  `chi_nhanh_id` bigint NOT NULL,
  `nguoi_de_xuat_id` bigint NOT NULL COMMENT 'Người gửi yêu cầu (Quản trị viên Chi nhánh của chi nhánh đó, hoặc Toàn hệ thống). Phạm vi kiểm tra ở service',
  `noi_dung_truoc` json NOT NULL COMMENT 'Bản chụp phần SẮP BỊ ĐỔI tại lúc đề xuất, cùng khóa với noi_dung_sau. Ví dụ: {"lich_hoat_dong":[{"thu_trong_tuan":6,"hoat_dong":true,"gio_bat_dau_sang":"07:30:00","gio_ket_thuc_sang":"12:00:00","gio_bat_dau_chieu":null,"gio_ket_thuc_chieu":null}],"dich_vu_kham_ids":[1,2,3]}',
  `noi_dung_sau` json NOT NULL COMMENT 'Phần đề xuất, chỉ gồm các khóa lich_hoat_dong và/hoặc dich_vu_kham_ids muốn đổi (lich_hoat_dong: mỗi phần tử là TOÀN BỘ dòng của một thứ muốn đổi, luôn đủ 6 khóa thu_trong_tuan, hoat_dong, gio_bat_dau_sang, gio_ket_thuc_sang, gio_bat_dau_chieu, gio_ket_thuc_chieu, khoảng không tồn tại ghi null tường minh, khi áp dụng thì thay cả dòng của thứ đó; dich_vu_kham_ids: danh sách MỚI đầy đủ). KHÔNG áp dụng vào chi_nhanh_lich_hoat_dong / chi_nhanh_dich_vu_kham khi mới gửi hoặc mới duyệt, chỉ áp dụng ở hieu_luc_tu',
  `trang_thai` ENUM ('ChoDuyet', 'DaDuyet', 'TuChoi', 'DaRut', 'DaHuy') NOT NULL DEFAULT 'ChoDuyet',
  `thoi_diem_tao` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `nguoi_duyet_id` bigint COMMENT 'Phải là Quản trị viên Toàn hệ thống (kiểm tra ở service). Chưa chốt: Quản trị viên Toàn hệ thống có được tự duyệt đề xuất của chính mình không [cần điền]; DB chưa chặn',
  `thoi_diem_duyet` datetime COMMENT 'Thời điểm duyệt hoặc từ chối',
  `ly_do_tu_choi` varchar(255) COMMENT 'Bắt buộc khi TuChoi [đề xuất], để trống ở trạng thái khác',
  `so_ngay_bao_truoc` int COMMENT 'Chỉ khi DaDuyet: bản chụp cau_hinh_he_thong.so_ngay_bao_truoc_doi_gio_lam tại lúc duyệt (ngày), để cấu hình đổi sau này không làm sai lịch sử',
  `hieu_luc_tu` datetime COMMENT 'Chỉ khi DaDuyet: thời điểm thay đổi bắt đầu có hiệu lực. Ràng buộc: >= thoi_diem_duyet + so_ngay_bao_truoc ngày, nên thông báo luôn đi trước. Ai chọn thời điểm này (hệ thống tự tính hay người duyệt nhập) [cần điền]',
  `ap_dung_luc` datetime COMMENT 'Lúc hệ thống thực sự ghi thay đổi vào bảng đang áp dụng; để trống = chưa áp dụng. Không thể sớm hơn hieu_luc_tu',
  `nguoi_huy_id` bigint COMMENT 'Quản trị viên Toàn hệ thống hủy yêu cầu đã duyệt (Q47)',
  `thoi_diem_huy` datetime,
  `ly_do_huy` varchar(255) COMMENT 'Bắt buộc khi DaHuy, sau trim không rỗng',
  `qua_han_luc` datetime COMMENT 'Đánh dấu yêu cầu DaDuyet bị hoãn vì còn lịch hẹn/ca chưa xử lý; job không tự áp dụng muộn',
  `so_lan_doi_hieu_luc` int NOT NULL DEFAULT 0 COMMENT 'Tăng mỗi lần Admin Toàn hệ thống dời hiệu lực',
  `dang_mo_chi_nhanh` bigint GENERATED ALWAYS AS (IF((`trang_thai` = 'ChoDuyet' OR (`trang_thai` = 'DaDuyet' AND `ap_dung_luc` IS NULL)), `chi_nhanh_id`, NULL)) STORED
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `yeu_cau_thay_doi_chi_nhanh_lich_hen` (
  `yeu_cau_thay_doi_chi_nhanh_id` bigint,
  `lich_hen_id` bigint,
  `ly_do_anh_huong` ENUM ('NgayNghi', 'NgoaiGioHoatDong', 'BoDichVu') NOT NULL,
  PRIMARY KEY (`yeu_cau_thay_doi_chi_nhanh_id`, `lich_hen_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `phu_phi_bac_si` (
  `phu_phi_bac_si_id` bigint PRIMARY KEY AUTO_INCREMENT,
  `chuc_danh` ENUM ('BS', 'BS_CKI', 'BS_CKII', 'ThS_BS', 'TS_BS', 'PGS_TS_BS', 'GS_TS_BS') NOT NULL COMMENT 'Mã chức danh 7 mức (KHÁC hoc_vi 5 mức dùng cho AI); khớp bac_si.chuc_danh',
  `so_nam_kinh_nghiem_tu` int NOT NULL DEFAULT 0 COMMENT 'Áp dụng từ mốc số năm này trở lên; >= 0',
  `phu_phi` decimal(12,2) NOT NULL COMMENT 'Giá trị [cần điền]; các mức ở prototype chỉ là dữ liệu demo, CHƯA phải quyết định; >= 0',
  `ap_dung` boolean NOT NULL DEFAULT true COMMENT 'false = quy tắc đang TẮT, bị loại khỏi phép tính phụ phí nhưng giữ lại để bật lại; mặc định true [đề xuất]'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `thong_tin_phong_kham` (
  `id` tinyint PRIMARY KEY COMMENT 'Luôn bằng 1, bảng chỉ có 1 dòng',
  `ten_thuong_hieu` varchar(100),
  `dia_chi_tru_so` varchar(255),
  `duong_day_nong` varchar(20),
  `email` varchar(255)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `cau_hinh_he_thong` (
  `id` tinyint PRIMARY KEY COMMENT 'Luôn bằng 1, bảng chỉ có 1 dòng',
  `thoi_gian_giu_cho` int NOT NULL DEFAULT 15 COMMENT 'phút; [đề xuất] 15',
  `thoi_diem_nhac_lich` json NOT NULL DEFAULT (json_array(72,24,2)) COMMENT 'Mảng các mốc nhắc, mỗi phần tử là số giờ NGUYÊN DƯƠNG trước giờ hẹn, không trùng nhau (chk_cau_hinh_nhac_lich); [đề xuất] 72, 24, 2; mảng rỗng được DB chấp nhận (nghĩa là không nhắc, chưa chốt có cho tắt không). Mỗi (lịch hẹn, mốc) được ghi ở nhac_lich_hen theo CHÍNH số giờ này',
  `so_lich_hen_toi_da_moi_ho_so` int NOT NULL COMMENT 'Số lịch hẹn đang hoạt động tối đa của MỘT hồ sơ đi khám (bản thân hoặc từng hồ sơ người thân), KHÔNG phải mỗi tài khoản; >= 1; [cần điền]. Hồ sơ đi khám = (lich_hen.benh_nhan_id, lich_hen.ho_so_nguoi_than_id), NULL = bản thân; tập trạng thái đang hoạt động xem clinix_quy_tac_nghiep_vu.md',
  `so_lan_tu_doi_lich_toi_da` int NOT NULL COMMENT '[cần điền]',
  `check_in_truoc_phut` int NOT NULL COMMENT 'Số PHÚT trước giờ hẹn (lich_hen.thoi_gian) từ khi được tiếp đón (chuyển Đã tiếp đón); >= 0; [cần điền]. Cách hiểu cửa sổ tiếp đón là [đề xuất], xem clinix_quy_tac_nghiep_vu.md',
  `check_in_sau_phut` int NOT NULL COMMENT 'Số PHÚT sau giờ hẹn vẫn còn được tiếp đón; >= 0; [cần điền]. KHÔNG phải thời điểm tự đánh Vắng mặt (tự Vắng mặt tính theo hết ca làm việc)',
  `thoi_han_phan_hoi_loi_moi` int NOT NULL DEFAULT 60 COMMENT 'phút; [đề xuất] 60',
  `so_muc_cho_toi_da` int NOT NULL DEFAULT 2 COMMENT '[đề xuất] 2',
  `nguong_no_show` int NOT NULL DEFAULT 3 COMMENT '[đề xuất] 3 lần',
  `so_ngay_bao_truoc_doi_gio_lam` int NOT NULL COMMENT '[cần điền]',
  `trong_so_w1` decimal(3,2) NOT NULL COMMENT '[cần điền]',
  `trong_so_w2` decimal(3,2) NOT NULL COMMENT '[cần điền]'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `lich_lam_viec` (
  `lich_lam_viec_id` bigint PRIMARY KEY AUTO_INCREMENT,
  `bac_si_id` bigint NOT NULL,
  `chi_nhanh_id` bigint NOT NULL COMMENT 'Chi nhánh tại thời điểm phân công, giữ nguyên khi bác sĩ đổi chi nhánh',
  `ngay` date NOT NULL,
  `ca` ENUM ('CaSang', 'CaChieu', 'CaToi') NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `khung_gio` (
  `khung_gio_id` bigint PRIMARY KEY AUTO_INCREMENT,
  `lich_lam_viec_id` bigint NOT NULL,
  `ngay_gio` datetime NOT NULL,
  `trang_thai` ENUM ('ConTrong', 'DaDat', 'DangGiuCho', 'HetHan') NOT NULL DEFAULT 'ConTrong',
  `giu_cho_den` datetime COMMENT 'Hạn giữ chỗ tạm; để trống khi không giữ'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `yeu_cau_nghi_phep` (
  `yeu_cau_nghi_phep_id` bigint PRIMARY KEY AUTO_INCREMENT,
  `bac_si_id` bigint NOT NULL,
  `hinh_thuc_nghi` ENUM ('CaNgay', 'TheoCa') NOT NULL,
  `ngay_bat_dau` date NOT NULL,
  `ngay_ket_thuc` date NOT NULL,
  `ca` ENUM ('CaSang', 'CaChieu', 'CaToi') COMMENT 'Bắt buộc khi nghỉ theo ca (TheoCa)',
  `ly_do` text NOT NULL,
  `trang_thai` ENUM ('ChoDuyet', 'DaDuyet', 'TuChoi') NOT NULL DEFAULT 'ChoDuyet',
  `nguoi_xu_ly_id` bigint,
  `thoi_diem_xu_ly` datetime COMMENT 'Ràng buộc: ChoDuyet thì người xử lý và thời điểm xử lý đều trống; DaDuyet hoặc TuChoi thì cả hai đều có',
  `thoi_diem_tao` datetime NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `lich_hen` (
  `lich_hen_id` bigint PRIMARY KEY AUTO_INCREMENT,
  `ma_lich_hen` varchar(20) UNIQUE NOT NULL,
  `khung_gio_id` bigint NOT NULL COMMENT 'KHÔNG unique: lịch đã hủy hoặc đã đổi vẫn giữ khung_gio_id để truy vết',
  `khung_gio_dang_giu` bigint GENERATED ALWAYS AS (IF(`trang_thai` IN ('ChoThanhToan','DaXacNhan','DaTiepDon','HoanThanh','VangMat'), `khung_gio_id`, NULL)) STORED UNIQUE COMMENT 'Bằng khung_gio_id khi lịch còn hiệu lực (ChoThanhToan, DaXacNhan, DaTiepDon, HoanThanh, VangMat); NULL khi DaHuy hoặc DaDoiLich. Cột sinh STORED + UNIQUE: mỗi slot chỉ có 1 lịch còn hiệu lực.',
  `lich_hen_truoc_id` bigint UNIQUE COMMENT 'Lịch cũ bị thay thế khi đổi lịch. UNIQUE: 1 lịch cũ chỉ sinh tối đa 1 lịch mới. Chỉ tạo lịch mới trong cùng giao dịch với việc chuyển lịch cũ sang DaDoiLich. Lịch không tự trỏ chính nó: kiểm tra ở service (không có CHECK vì MySQL cấm CHECK tham chiếu cột AUTO_INCREMENT). Chi tiết xem tài liệu quy tắc nghiệp vụ.',
  `so_lan_tu_doi_lich` int NOT NULL DEFAULT 0 COMMENT 'Số lần Bệnh nhân đã TỰ đổi trong chuỗi đổi lịch tính tới lịch này (reschedule P1, Q1). Lịch mới = lịch cũ + 1 khi Bệnh nhân tự đổi; bằng lịch cũ khi Lễ tân đổi hộ hoặc Lễ tân/QTV duyệt yêu cầu ngoài chính sách; lịch không phải do đổi lịch tạo, và mọi lịch tạo trước P1, = 0',
  `benh_nhan_id` bigint NOT NULL COMMENT 'Người đặt',
  `ho_so_nguoi_than_id` bigint COMMENT 'NULL = chính bệnh nhân đi khám (bản thân); có giá trị = hồ sơ người thân và PHẢI thuộc cùng benh_nhan_id (khóa ngoại kép fk_lich_hen_ho_so_chu_so_huu, DB chặn). Hồ sơ đi khám = (benh_nhan_id, ho_so_nguoi_than_id); khi đếm hoặc so sánh dùng <=> vì NULL = NULL không đúng',
  `bac_si_id` bigint NOT NULL,
  `chi_nhanh_id` bigint NOT NULL COMMENT 'Snapshot chi nhánh tại thời điểm đặt',
  `dich_vu_kham_id` bigint NOT NULL COMMENT 'Snapshot dịch vụ tại thời điểm đặt',
  `thoi_gian` datetime NOT NULL COMMENT 'Sao chép từ khung_gio.ngay_gio, không đổi',
  `gia_snapshot` decimal(12,2) NOT NULL COMMENT 'Giá cuối = giá mặc định + phụ phí lúc đặt; lịch mới do đổi lịch sao chép từ lịch trước',
  `tien_coc_snapshot` decimal(12,2) NOT NULL DEFAULT 0 COMMENT 'Lịch mới do đổi lịch sao chép từ lịch trước',
  `chinh_sach_hoan_snapshot` json COMMENT 'Bản sao các mốc hoàn tiền lúc đặt (chính sách không hồi tố); lịch mới do đổi lịch sao chép từ lịch trước',
  `trang_thai` ENUM ('ChoThanhToan', 'DaXacNhan', 'DaTiepDon', 'HoanThanh', 'DaHuy', 'DaDoiLich', 'VangMat') NOT NULL,
  `han_thanh_toan` datetime COMMENT 'Quá hạn mà chưa thanh toán thì tự hủy',
  `thoi_diem_huy` datetime,
  `ly_do_huy` varchar(255),
  `ly_do_kham` text,
  `thoi_diem_tao` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'Thời điểm đặt lịch',
  `thoi_diem_xac_nhan` datetime COMMENT 'Lúc lịch thành DaXacNhan lần đầu (booking B19): lịch cọc 0đ bằng thoi_diem_tao, lịch có cọc là lúc xác nhận thanh toán. NULL khi chưa xác nhận hoặc lịch tạo trước B19 (không điền giả). Giữ nguyên khi lịch lùi trạng thái hoặc bị hủy',
  `thoi_diem_tiep_don` datetime COMMENT 'Lúc lịch thành DaTiepDon (Lễ tân tiếp đón, thu tiền mặt tại quầy hoặc Quản trị viên chuyển trạng thái, booking B19). Bị xóa (NULL) khi lịch về DaXacNhan hoặc sang VangMat, giữ nguyên khi hủy. NULL ở lịch tạo trước B19',
  `thoi_diem_hoan_thanh` datetime COMMENT 'Lúc Bác sĩ hoàn thành ca khám, lịch thành HoanThanh (booking B19). HoanThanh là trạng thái cuối nên mốc này không bị xóa. NULL khi chưa hoàn thành hoặc lịch tạo trước B19',
  `cap_nhat_lan_cuoi` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT 'Tự cập nhật mỗi khi dòng thay đổi (ON UPDATE trong SQL)'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `yeu_cau_doi_lich_ngoai_chinh_sach` (
  `yeu_cau_doi_lich_ngoai_chinh_sach_id` bigint PRIMARY KEY AUTO_INCREMENT,
  `lich_hen_id` bigint NOT NULL,
  `khung_gio_mong_muon_id` bigint NOT NULL,
  `ly_do_yeu_cau` text NOT NULL COMMENT 'Lý do bệnh nhân cần đổi lịch',
  `trang_thai` ENUM ('ChoDuyet', 'DaDuyet', 'TuChoi') NOT NULL DEFAULT 'ChoDuyet',
  `ghi_chu_xu_ly` varchar(255) COMMENT 'Ghi chú của Lễ tân hoặc Quản trị viên khi duyệt hoặc từ chối',
  `nguoi_xu_ly_id` bigint COMMENT 'Lễ tân hoặc Quản trị viên',
  `thoi_diem_xu_ly` datetime COMMENT 'Ràng buộc: ChoDuyet thì người xử lý và thời điểm xử lý đều trống; DaDuyet hoặc TuChoi thì cả hai đều có',
  `thoi_diem_tao` datetime NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `ho_so_kham` (
  `ho_so_kham_id` bigint PRIMARY KEY AUTO_INCREMENT,
  `lich_hen_id` bigint UNIQUE NOT NULL,
  `trieu_chung` text,
  `chan_doan_so_bo` text,
  `huong_xu_ly` text,
  `ngay_tai_kham_du_kien` date,
  `cap_nhat_lan_cuoi` datetime NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `muc_cho_danh_sach_cho` (
  `muc_cho_danh_sach_cho_id` bigint PRIMARY KEY AUTO_INCREMENT,
  `benh_nhan_id` bigint NOT NULL,
  `bac_si_id` bigint NOT NULL,
  `ngay_mong_muon` date NOT NULL,
  `ca_mong_muon` ENUM ('CaSang', 'CaChieu', 'CaToi') NOT NULL,
  `thoi_diem_dang_ky` datetime NOT NULL COMMENT 'Dùng để xếp thứ hạng',
  `trang_thai` ENUM ('DangCho', 'DaMoi', 'DaChapNhan', 'DaTuChoi', 'HetHan') NOT NULL DEFAULT 'DangCho',
  `khung_gio_duoc_moi_id` bigint COMMENT 'Slot đang giữ cho lời mời',
  `khung_gio_dang_moi` bigint GENERATED ALWAYS AS (IF(`trang_thai` = 'DaMoi', `khung_gio_duoc_moi_id`, NULL)) STORED UNIQUE COMMENT 'Bằng khung_gio_duoc_moi_id khi trạng thái = DaMoi, còn lại NULL. Cột sinh STORED + UNIQUE: mỗi lúc chỉ 1 ứng viên cho 1 slot',
  `thoi_han_phan_hoi` datetime
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `vi_noi_bo` (
  `vi_noi_bo_id` bigint PRIMARY KEY AUTO_INCREMENT,
  `benh_nhan_id` bigint UNIQUE NOT NULL,
  `so_du` decimal(12,2) NOT NULL DEFAULT 0,
  `so_tien_dang_giu` decimal(12,2) NOT NULL DEFAULT 0 COMMENT 'Tiền đang giữ cho yêu cầu rút chờ duyệt'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `giao_dich_thanh_toan` (
  `giao_dich_thanh_toan_id` bigint PRIMARY KEY AUTO_INCREMENT,
  `vi_noi_bo_id` bigint COMMENT 'NapVi hoặc thanh toán bằng ví; để trống khi thu tiền mặt tại quầy',
  `lich_hen_id` bigint COMMENT 'Chỉ có khi ThanhToanLichHen; trỏ LỊCH GỐC của chuỗi đổi lịch, không đổi khi đổi lịch',
  `loai` ENUM ('NapVi', 'ThanhToanLichHen') NOT NULL,
  `phuong_thuc` ENUM ('Vi', 'VNPay', 'MoMo', 'TienMatTaiQuay') NOT NULL,
  `so_tien` decimal(12,2) NOT NULL,
  `trang_thai` ENUM ('KhoiTao', 'DangXuLy', 'ThanhCong', 'ThatBai', 'HetHan') NOT NULL DEFAULT 'KhoiTao',
  `ma_giao_dich_cong` varchar(100) COMMENT 'Mã cổng thanh toán trả về; chống xử lý trùng (idempotent)',
  `trang_thai_doi_soat` ENUM ('KhongCan', 'ChoDoiSoat', 'DaDoiSoat') NOT NULL DEFAULT 'KhongCan',
  `nguoi_thu_id` bigint COMMENT 'Lễ tân XÁC NHẬN ĐÃ NHẬN tiền mặt (không phải người tạo bản ghi, không phải người thanh toán). Bắt buộc khi phuong_thuc = TienMatTaiQuay, để trống với mọi phương thức khác (chk_gd_tien_mat_nguoi_thu). Khóa ngoại tới le_tan nên không thể là bác sĩ, bệnh nhân hay quản trị viên. Service lấy từ phiên đăng nhập của Lễ tân (không nhận từ giao diện) và kiểm tra Lễ tân thuộc chi nhánh của lịch hẹn lúc thu; DB không chặn chi nhánh',
  `thoi_diem_tao` datetime NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `lich_su_hoan_tien` (
  `lich_su_hoan_tien_id` bigint PRIMARY KEY AUTO_INCREMENT,
  `giao_dich_thanh_toan_id` bigint NOT NULL COMMENT 'Khoản cọc được hoàn = giao dịch thanh toán của lịch gốc',
  `vi_noi_bo_id` bigint NOT NULL COMMENT 'Tiền hoàn chỉ về ví, không hoàn tiền mặt',
  `loai` ENUM ('TuDong', 'DacBiet') NOT NULL DEFAULT 'TuDong' COMMENT 'TuDong: hoàn cọc khi huỷ lịch (kể cả các lần thử lại); DacBiet: Quản trị viên hoàn tiền đặc biệt, mỗi khoản thanh toán tối đa một dòng DacBiet (kiểm ở service)',
  `so_tien` decimal(12,2) NOT NULL,
  `ly_do` varchar(255),
  `trang_thai` ENUM ('ThanhCong', 'ThatBai') NOT NULL,
  `so_lan_thu` int NOT NULL DEFAULT 1 COMMENT 'Mỗi dòng = 1 lần thử, kể cả thất bại',
  `thoi_diem` datetime NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `yeu_cau_rut_tien` (
  `yeu_cau_rut_tien_id` bigint PRIMARY KEY AUTO_INCREMENT,
  `vi_noi_bo_id` bigint NOT NULL,
  `so_tien` decimal(12,2) NOT NULL,
  `trang_thai` ENUM ('ChoDuyet', 'DaDuyet', 'TuChoi') NOT NULL DEFAULT 'ChoDuyet',
  `nguoi_xu_ly_id` bigint,
  `thoi_diem_yeu_cau` datetime NOT NULL,
  `thoi_diem_xu_ly` datetime COMMENT 'Ràng buộc: ChoDuyet thì người xử lý và thời điểm xử lý đều trống; DaDuyet hoặc TuChoi thì cả hai đều có'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `giao_dich_vi` (
  `giao_dich_vi_id` bigint PRIMARY KEY AUTO_INCREMENT,
  `vi_noi_bo_id` bigint NOT NULL,
  `loai` ENUM ('Nap', 'ThanhToan', 'HoanTien', 'Rut') NOT NULL,
  `so_tien` decimal(12,2) NOT NULL COMMENT 'Có dấu: dương = tiền vào, âm = tiền ra',
  `so_du_sau` decimal(12,2) NOT NULL,
  `giao_dich_thanh_toan_id` bigint,
  `lich_su_hoan_tien_id` bigint,
  `yeu_cau_rut_tien_id` bigint,
  `thoi_diem` datetime NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `lan_doi_soat_nap_vi` (
  `lan_doi_soat_nap_vi_id` bigint PRIMARY KEY AUTO_INCREMENT,
  `giao_dich_thanh_toan_id` bigint NOT NULL COMMENT 'Giao dịch nạp ví (loai = NapVi) đã được cổng xác nhận thành công nhưng chưa cộng được vào ví',
  `so_lan_thu` int NOT NULL COMMENT '0 = lần cộng đầu bị lỗi lúc xác minh; 1 đến 3 = job tự động; từ 4 = Quản trị viên xử lý',
  `ket_qua` ENUM ('ThanhCong', 'ThatBai', 'KhongTheXuLy') NOT NULL,
  `nguoi_xu_ly_id` bigint COMMENT 'Quản trị viên xử lý; để trống khi là job tự động',
  `ly_do` varchar(255) COMMENT 'Mã lỗi dạng mã hoặc lý do của Quản trị viên; không ghi văn bản lỗi gốc của cổng',
  `thoi_diem` datetime NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `danh_gia_bac_si` (
  `danh_gia_bac_si_id` bigint PRIMARY KEY AUTO_INCREMENT,
  `lich_hen_id` bigint UNIQUE NOT NULL COMMENT 'Tối đa 1 đánh giá cho mỗi lịch hẹn; bác sĩ và bệnh nhân suy ra qua lich_hen',
  `so_sao` tinyint NOT NULL COMMENT 'Ràng buộc: 1 đến 5',
  `nhan_xet` text,
  `bi_an` boolean NOT NULL DEFAULT false,
  `ly_do_an` varchar(255) COMMENT 'Bắt buộc khi bi_an = true; để trống khi bi_an = false. Người ẩn và thời điểm ẩn nằm trong nhat_ky_hanh_dong (AnDanhGia)',
  `thoi_diem_tao` datetime NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `bai_viet` (
  `bai_viet_id` bigint PRIMARY KEY AUTO_INCREMENT,
  `tac_gia_id` bigint NOT NULL,
  `tieu_de` varchar(255) NOT NULL,
  `mo_ta_ngan` varchar(500),
  `noi_dung` text NOT NULL,
  `anh_dai_dien` varchar(255),
  `trang_thai` ENUM ('BanNhap', 'DaXuatBan', 'LuuTruAn') NOT NULL DEFAULT 'BanNhap',
  `thoi_diem_xuat_ban` datetime,
  `thoi_diem_tao` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `cap_nhat_lan_cuoi` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT 'Tự cập nhật mỗi khi dòng thay đổi (ON UPDATE trong SQL)'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `hashtag` (
  `hashtag_id` bigint PRIMARY KEY AUTO_INCREMENT,
  `ten` varchar(50) UNIQUE NOT NULL COMMENT 'Chuẩn hóa chữ thường',
  `trang_thai_hoat_dong` boolean NOT NULL DEFAULT true
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `bai_viet_hashtag` (
  `bai_viet_id` bigint,
  `hashtag_id` bigint,
  PRIMARY KEY (`bai_viet_id`, `hashtag_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `benh_nhan_danh_gia_bai_viet` (
  `benh_nhan_id` bigint,
  `bai_viet_id` bigint,
  `loai` ENUM ('Thich', 'KhongThich') NOT NULL,
  PRIMARY KEY (`benh_nhan_id`, `bai_viet_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `thong_bao` (
  `thong_bao_id` bigint PRIMARY KEY AUTO_INCREMENT,
  `tai_khoan_id` bigint NOT NULL,
  `noi_dung` varchar(500) NOT NULL,
  `loai_su_kien` varchar(100) NOT NULL COMMENT 'Mã sự kiện nghiệp vụ. Sự kiện báo bệnh nhân về thay đổi chi nhánh sắp có hiệu lực: [đề xuất] ThayDoiChiNhanhAnhHuongLichHen; kết quả cho người đề xuất: [đề xuất] KetQuaYeuCauThayDoiChiNhanh. Chưa có danh mục mã sự kiện chung',
  `trang_thai_doc` boolean NOT NULL DEFAULT false,
  `yeu_cau_thay_doi_chi_nhanh_id` bigint COMMENT 'Chỉ có với thông báo sinh từ yêu cầu thay đổi chi nhánh; các thông báo khác để trống. Cùng (yêu cầu, tài khoản, loại sự kiện) chỉ có 1 thông báo nên duyệt lại/chạy lại không tạo thông báo trùng',
  `lich_hen_id` bigint COMMENT 'Chỉ có với thông báo sinh từ một lịch hẹn (xác nhận, hủy, vắng mặt, khóa đặt lịch do no-show); các thông báo khác để trống. Cùng (lịch hẹn, tài khoản, loại sự kiện) chỉ có 1 thông báo nên ghi lại hoặc chạy lại không tạo thông báo trùng',
  `yeu_cau_doi_lich_ngoai_chinh_sach_id` bigint COMMENT 'Chỉ có với thông báo sinh từ một yêu cầu đổi lịch ngoài chính sách (reschedule P1, Q5); khi có thì thông báo không gắn lịch hẹn (tránh trùng UNIQUE thong_bao_index_lich_hen khi một lịch có nhiều yêu cầu theo thời gian). Cùng (yêu cầu, tài khoản, loại sự kiện) chỉ có 1 thông báo',
  `thoi_diem_tao` datetime NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `email_thong_bao` (
  `email_thong_bao_id` bigint PRIMARY KEY AUTO_INCREMENT,
  `thong_bao_id` bigint UNIQUE NOT NULL COMMENT 'UNIQUE: mỗi thông báo có đúng 1 dòng email; gửi lại cập nhật chính dòng này, không tạo dòng mới',
  `trang_thai` ENUM ('ChoGui', 'DaGui', 'ThatBai', 'BoQua') NOT NULL DEFAULT 'ChoGui',
  `so_lan_thu` int NOT NULL DEFAULT 0 COMMENT 'Số lần đã thử gửi, tăng khi nhận việc gửi',
  `lan_thu_cuoi_luc` datetime,
  `da_gui_luc` datetime COMMENT 'Chỉ có khi DaGui',
  `loi_cuoi` varchar(500) COMMENT 'Bắt buộc khi ThatBai: lỗi của Dịch vụ Email ở lần thử cuối',
  `thoi_diem_tao` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `nhac_lich_hen` (
  `lich_hen_id` bigint,
  `so_gio_truoc` int COMMENT 'Mốc nhắc = số giờ trước giờ hẹn, là CHÍNH một phần tử của cau_hinh_he_thong.thoi_diem_nhac_lich tại lúc tạo dòng (không phải vị trí trong mảng nên đổi mảng không làm lệch lịch sử); >= 1 (chk_nhac_lich_hen_moc)',
  `trang_thai` ENUM ('ChoGui', 'DaGui', 'ThatBai') NOT NULL DEFAULT 'ChoGui',
  `so_lan_thu` int NOT NULL DEFAULT 0 COMMENT 'Số lần đã thử gửi, tăng khi nhận việc gửi',
  `lan_thu_cuoi_luc` datetime,
  `da_gui_luc` datetime COMMENT 'Chỉ có khi DaGui',
  `loi_cuoi` varchar(500) COMMENT 'Bắt buộc khi ThatBai: lỗi của Dịch vụ Email ở lần thử cuối',
  `thoi_diem_tao` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`lich_hen_id`, `so_gio_truoc`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `hoi_thoai` (
  `hoi_thoai_id` bigint PRIMARY KEY AUTO_INCREMENT,
  `loai` ENUM ('BenhNhan_BacSi', 'BenhNhan_LeTan') NOT NULL,
  `chi_nhanh_id` bigint COMMENT 'BenhNhan_LeTan: bắt buộc (hộp thư chung chi nhánh); BenhNhan_BacSi: để trống',
  `nguoi_tao_id` bigint NOT NULL,
  `thoi_diem_tao` datetime NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `tai_khoan_hoi_thoai` (
  `tai_khoan_id` bigint,
  `hoi_thoai_id` bigint,
  `tin_nhan_cuoi_da_doc_id` bigint COMMENT 'Tin mới nhất người này đã đọc; để trống = chưa đọc gì',
  PRIMARY KEY (`tai_khoan_id`, `hoi_thoai_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `tin_nhan` (
  `tin_nhan_id` bigint PRIMARY KEY AUTO_INCREMENT,
  `hoi_thoai_id` bigint NOT NULL,
  `nguoi_gui_id` bigint NOT NULL,
  `ma_gui` char(36) COMMENT 'Mã ý định gửi do client sinh (UUID); NULL cho tin nạp sẵn. Duy nhất theo người gửi',
  `noi_dung` text NOT NULL COMMENT 'Văn bản thuần; rỗng chỉ khi có tệp đính kèm',
  `tep_dinh_kem` varchar(255) COMMENT 'Khoá lưu trữ của tệp trên volume riêng; NULL nếu không có tệp',
  `tep_ten_goc` varchar(255),
  `tep_loai` varchar(100) COMMENT 'Kiểu MIME do máy chủ xác định từ nội dung tệp',
  `tep_dung_luong` int COMMENT 'Số byte đã lưu',
  `thoi_diem_gui` datetime NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `nhat_ky_hanh_dong` (
  `nhat_ky_hanh_dong_id` bigint PRIMARY KEY AUTO_INCREMENT,
  `tai_khoan_id` bigint NOT NULL COMMENT 'Người thực hiện',
  `chi_nhanh_id` bigint COMMENT 'Chi nhánh liên quan, để Quản trị viên phạm vi Chi nhánh lọc nhật ký',
  `hanh_dong` ENUM ('DoiQuyen', 'OverrideLichHen', 'HoanTienDacBiet', 'DoiChiNhanhBacSi', 'ChinhNoShow', 'AnDanhGia', 'XuLyDoiLichNgoaiChinhSach', 'SuaGhiChuKham', 'BacSiHuyDotXuat', 'CapNhatCauHinh', 'XuLyNapViChuaCong', 'TaoTaiKhoanNhanSu', 'KhoaTaiKhoan', 'MoKhoaTaiKhoan', 'MoKhoaNoShow', 'DuyetThayDoiChiNhanh', 'TuChoiThayDoiChiNhanh', 'RutThayDoiChiNhanh', 'HuyThayDoiChiNhanh', 'DoiHieuLucThayDoiChiNhanh', 'PhanCongLichLamViec', 'GoLichLamViec', 'DuyetNghiPhep', 'TuChoiNghiPhep', 'DuyetRutTien', 'TuChoiRutTien', 'DoiLichHo') NOT NULL,
  `loai_doi_tuong` ENUM ('tai_khoan', 'benh_nhan', 'lich_hen', 'ho_so_kham', 'danh_gia_bac_si', 'giao_dich_thanh_toan', 'yeu_cau_doi_lich_ngoai_chinh_sach', 'cau_hinh_he_thong', 'yeu_cau_thay_doi_chi_nhanh', 'lich_lam_viec', 'yeu_cau_nghi_phep', 'yeu_cau_rut_tien') NOT NULL COMMENT 'Bảng bị tác động',
  `ma_doi_tuong` bigint NOT NULL COMMENT 'Khóa chính của bản ghi bị tác động; không có FK để nhật ký còn nguyên khi bản ghi gốc bị xóa hoặc ẩn',
  `thoi_diem` datetime NOT NULL,
  `ket_qua` ENUM ('ThanhCong', 'ThatBai') NOT NULL,
  `chi_tiet_thay_doi` json COMMENT 'Nội dung trước và sau khi thay đổi. Với hanh_dong = CapNhatCauHinh BẮT BUỘC có dạng {"truoc":{<tham số>:<giá trị cũ>},"sau":{<cùng tập tham số>:<giá trị mới>},"ly_do":"..."}: truoc và sau cùng tập khóa (chỉ tham số có đổi, ít nhất 1), ly_do là chuỗi không rỗng [đề xuất: bắt buộc]; lần tạo dòng cấu hình đầu tiên ghi truoc = null cho từng tham số (chk_nhat_ky_cap_nhat_cau_hinh)'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX `ma_xac_thuc_index_0` ON `ma_xac_thuc` (`tai_khoan_id`, `loai`, `het_han_luc`);

CREATE INDEX `ma_xac_thuc_index_tao_luc` ON `ma_xac_thuc` (`tai_khoan_id`, `loai`, `tao_luc`);

CREATE INDEX `phien_dang_nhap_index_tai_khoan` ON `phien_dang_nhap` (`tai_khoan_id`, `thu_hoi_luc`);

-- Q12, Q16: tránh trùng tên chuyên khoa và trùng tên dịch vụ trong cùng nhóm
CREATE UNIQUE INDEX `chuyen_khoa_index_ten` ON `chuyen_khoa` (`ten`);

CREATE UNIQUE INDEX `dich_vu_kham_index_nhom_ten` ON `dich_vu_kham` (`nhom_dich_vu_id`, `ten`);

CREATE UNIQUE INDEX `moc_hoan_tien_index_1` ON `moc_hoan_tien` (`dich_vu_kham_id`, `so_gio_truoc_toi_thieu`);

-- Mỗi (chức danh, mốc năm) tối đa 1 dòng, KỂ CẢ dòng đã tắt (ap_dung = false)
CREATE UNIQUE INDEX `phu_phi_bac_si_index_2` ON `phu_phi_bac_si` (`chuc_danh`, `so_nam_kinh_nghiem_tu`);

CREATE UNIQUE INDEX `lich_lam_viec_index_3` ON `lich_lam_viec` (`bac_si_id`, `ngay`, `ca`);

CREATE INDEX `lich_lam_viec_index_4` ON `lich_lam_viec` (`chi_nhanh_id`, `ngay`);

CREATE UNIQUE INDEX `khung_gio_index_5` ON `khung_gio` (`lich_lam_viec_id`, `ngay_gio`);

CREATE INDEX `khung_gio_index_6` ON `khung_gio` (`trang_thai`, `ngay_gio`);

CREATE INDEX `khung_gio_index_7` ON `khung_gio` (`trang_thai`, `giu_cho_den`);

CREATE INDEX `yeu_cau_nghi_phep_index_8` ON `yeu_cau_nghi_phep` (`bac_si_id`, `ngay_bat_dau`, `trang_thai`);

CREATE INDEX `lich_hen_index_9` ON `lich_hen` (`benh_nhan_id`, `trang_thai`, `thoi_gian`);

CREATE INDEX `lich_hen_index_10` ON `lich_hen` (`bac_si_id`, `thoi_gian`);

CREATE INDEX `lich_hen_index_11` ON `lich_hen` (`trang_thai`, `han_thanh_toan`);

-- Quản trị viên Chi nhánh xem Bệnh nhân có lịch hẹn tại chi nhánh mình (không có chi_nhanh_id ở benh_nhan)
CREATE INDEX `lich_hen_index_chi_nhanh_benh_nhan` ON `lich_hen` (`chi_nhanh_id`, `benh_nhan_id`);

-- Đếm lịch hẹn đang hoạt động theo hồ sơ đi khám; đồng thời là chỉ mục của khóa ngoại kép fk_lich_hen_ho_so_chu_so_huu (2 cột đầu đúng thứ tự khóa ngoại)
CREATE INDEX `lich_hen_index_ho_so_benh_nhan_trang_thai` ON `lich_hen` (`ho_so_nguoi_than_id`, `benh_nhan_id`, `trang_thai`);

-- Để lich_hen tham chiếu bằng khóa ngoại kép: DB chặn gắn lịch hẹn với hồ sơ người thân của bệnh nhân khác
CREATE UNIQUE INDEX `ho_so_nguoi_than_index_chu_so_huu` ON `ho_so_nguoi_than` (`ho_so_nguoi_than_id`, `benh_nhan_id`);

CREATE INDEX `yeu_cau_doi_lich_ngoai_chinh_sach_index_12` ON `yeu_cau_doi_lich_ngoai_chinh_sach` (`trang_thai`, `thoi_diem_tao`);

CREATE INDEX `muc_cho_danh_sach_cho_index_13` ON `muc_cho_danh_sach_cho` (`bac_si_id`, `ngay_mong_muon`, `ca_mong_muon`, `trang_thai`, `thoi_diem_dang_ky`);

CREATE INDEX `muc_cho_danh_sach_cho_index_14` ON `muc_cho_danh_sach_cho` (`trang_thai`, `thoi_han_phan_hoi`);

CREATE INDEX `muc_cho_danh_sach_cho_index_15` ON `muc_cho_danh_sach_cho` (`benh_nhan_id`, `trang_thai`);

CREATE UNIQUE INDEX `giao_dich_thanh_toan_index_16` ON `giao_dich_thanh_toan` (`phuong_thuc`, `ma_giao_dich_cong`);

CREATE INDEX `giao_dich_thanh_toan_index_17` ON `giao_dich_thanh_toan` (`vi_noi_bo_id`, `thoi_diem_tao`);

CREATE INDEX `giao_dich_thanh_toan_index_18` ON `giao_dich_thanh_toan` (`trang_thai`, `thoi_diem_tao`);

CREATE INDEX `giao_dich_thanh_toan_index_19` ON `giao_dich_thanh_toan` (`trang_thai_doi_soat`);

CREATE UNIQUE INDEX `lich_su_hoan_tien_index_20` ON `lich_su_hoan_tien` (`giao_dich_thanh_toan_id`, `so_lan_thu`);

CREATE INDEX `yeu_cau_rut_tien_index_21` ON `yeu_cau_rut_tien` (`trang_thai`, `thoi_diem_yeu_cau`);

CREATE INDEX `giao_dich_vi_index_22` ON `giao_dich_vi` (`vi_noi_bo_id`, `thoi_diem`);

CREATE UNIQUE INDEX `lan_doi_soat_nap_vi_index_lan_thu` ON `lan_doi_soat_nap_vi` (`giao_dich_thanh_toan_id`, `so_lan_thu`);

CREATE INDEX `bai_viet_hashtag_index_23` ON `bai_viet_hashtag` (`hashtag_id`, `bai_viet_id`);

CREATE INDEX `benh_nhan_danh_gia_bai_viet_index_24` ON `benh_nhan_danh_gia_bai_viet` (`bai_viet_id`, `loai`);

CREATE INDEX `thong_bao_index_25` ON `thong_bao` (`tai_khoan_id`, `trang_thai_doc`, `thoi_diem_tao`);

CREATE UNIQUE INDEX `thong_bao_index_yeu_cau_chi_nhanh` ON `thong_bao` (`yeu_cau_thay_doi_chi_nhanh_id`, `tai_khoan_id`, `loai_su_kien`);

CREATE UNIQUE INDEX `thong_bao_index_lich_hen` ON `thong_bao` (`lich_hen_id`, `tai_khoan_id`, `loai_su_kien`);

CREATE UNIQUE INDEX `thong_bao_index_yeu_cau_doi_lich` ON `thong_bao` (`yeu_cau_doi_lich_ngoai_chinh_sach_id`, `tai_khoan_id`, `loai_su_kien`);

CREATE INDEX `thong_bao_index_tai_khoan_thoi_diem` ON `thong_bao` (`tai_khoan_id`, `thoi_diem_tao`, `thong_bao_id`);

CREATE INDEX `email_thong_bao_index_trang_thai` ON `email_thong_bao` (`trang_thai`, `lan_thu_cuoi_luc`);

CREATE INDEX `nhac_lich_hen_index_trang_thai` ON `nhac_lich_hen` (`trang_thai`, `lan_thu_cuoi_luc`);

CREATE INDEX `yeu_cau_thay_doi_chi_nhanh_index_chi_nhanh` ON `yeu_cau_thay_doi_chi_nhanh` (`chi_nhanh_id`, `trang_thai`);

CREATE INDEX `yeu_cau_thay_doi_chi_nhanh_index_hieu_luc` ON `yeu_cau_thay_doi_chi_nhanh` (`trang_thai`, `hieu_luc_tu`);

CREATE UNIQUE INDEX `yeu_cau_thay_doi_chi_nhanh_unique_dang_mo` ON `yeu_cau_thay_doi_chi_nhanh` (`dang_mo_chi_nhanh`);

CREATE INDEX `yeu_cau_thay_doi_chi_nhanh_lich_hen_index_lich_hen` ON `yeu_cau_thay_doi_chi_nhanh_lich_hen` (`lich_hen_id`);

CREATE INDEX `hoi_thoai_index_26` ON `hoi_thoai` (`chi_nhanh_id`, `loai`, `thoi_diem_tao`);

CREATE INDEX `tai_khoan_hoi_thoai_index_27` ON `tai_khoan_hoi_thoai` (`hoi_thoai_id`, `tai_khoan_id`);

CREATE INDEX `tin_nhan_index_28` ON `tin_nhan` (`hoi_thoai_id`, `tin_nhan_id`);

CREATE UNIQUE INDEX `tin_nhan_index_nguoi_gui_ma_gui` ON `tin_nhan` (`nguoi_gui_id`, `ma_gui`);

CREATE INDEX `tin_nhan_index_nguoi_gui_thoi_diem` ON `tin_nhan` (`nguoi_gui_id`, `thoi_diem_gui`);

CREATE INDEX `nhat_ky_hanh_dong_index_29` ON `nhat_ky_hanh_dong` (`loai_doi_tuong`, `ma_doi_tuong`, `thoi_diem`);

CREATE INDEX `nhat_ky_hanh_dong_index_30` ON `nhat_ky_hanh_dong` (`tai_khoan_id`, `thoi_diem`);

CREATE INDEX `nhat_ky_hanh_dong_index_31` ON `nhat_ky_hanh_dong` (`chi_nhanh_id`, `thoi_diem`);

ALTER TABLE `bac_si` COMMENT = '1 bác sĩ thuộc 1 chuyên khoa và nhận 1 dịch vụ khám chính; chuyên khoa và dịch vụ là hai chiều phân loại độc lập. Giá khám = giá mặc định của dịch vụ + phụ phí (bảng phu_phi_bac_si, tra theo chuc_danh và so_nam_kinh_nghiem; hoc_vi chỉ cho điểm AI). Ràng buộc (kiểm tra ở service): cặp (chi_nhanh_id, dich_vu_kham_id) phải có trong chi_nhanh_dich_vu_kham.';

ALTER TABLE `quan_tri_vien` COMMENT = 'Ràng buộc: phạm vi Chi nhánh thì bắt buộc có chi_nhanh_id; phạm vi Toàn hệ thống thì để trống.';

ALTER TABLE `nhom_dich_vu` COMMENT = 'Chỉ để phân loại và điều hướng, không dùng trực tiếp để đặt lịch hay tính giá.';

ALTER TABLE `chi_nhanh_dich_vu_kham` COMMENT = 'Dịch vụ của bác sĩ phải nằm trong danh sách này của chi nhánh bác sĩ công tác. Lúc đặt lịch, cặp (chi nhánh, dịch vụ) cũng phải có ở đây. Bỏ một dịch vụ khỏi danh sách đang có lịch hẹn Chờ thanh toán/Đã xác nhận thì phải đi qua yeu_cau_thay_doi_chi_nhanh.';

ALTER TABLE `phu_phi_bac_si` COMMENT = 'Quy tắc phụ phí do Quản trị viên Toàn hệ thống cấu hình, KHÔNG có dòng nào tạo sẵn. Phụ phí hiện hành của bác sĩ = phu_phi của dòng cùng CHỨC DANH, ap_dung = true, so_nam_kinh_nghiem_tu lớn nhất nhưng không vượt số năm của bác sĩ; không có dòng thì bằng 0. Dòng ap_dung = false bị loại khỏi phép tính: tắt mốc cao thì bác sĩ rơi xuống mốc thấp hơn đang áp dụng, không về 0 [cần điền: nhóm xác nhận]. Giá chốt lưu ở lich_hen.gia_snapshot lúc đặt; sửa/tắt/xóa quy tắc hay đổi chức danh, học vị, số năm kinh nghiệm sau đó không đổi lịch đã đặt.';

ALTER TABLE `cau_hinh_he_thong` COMMENT = 'Bảng 1 dòng (id = 1), KHÔNG có dòng nào được tạo sẵn: cột chưa có mặc định là [cần điền] và NOT NULL nên dòng chỉ tạo được khi nhóm đã chốt đủ giá trị (mẫu INSERT ở clinix_quy_tac_nghiep_vu.md mục 5; thiếu giá trị thì MySQL báo lỗi 1364); chưa có dòng thì dịch vụ từ chối chức năng đọc cấu hình. Thời lượng khung giờ lấy theo dich_vu_kham.thoi_luong; không có giới hạn số ngày đặt trước cố định; không còn ghim ưu tiên bác sĩ. Sửa cấu hình phải ghi nhat_ky_hanh_dong (CapNhatCauHinh) trong cùng giao dịch. so_ngay_bao_truoc_doi_gio_lam: số NGÀY (>= 0) phải thông báo cho bệnh nhân bị ảnh hưởng trước khi thay đổi ngày/giờ hoạt động hoặc dịch vụ khả dụng của chi nhánh có hiệu lực; được chụp vào yeu_cau_thay_doi_chi_nhanh.so_ngay_bao_truoc khi duyệt.';

ALTER TABLE `chi_nhanh` COMMENT = 'Ngày và giờ hoạt động nằm ở bảng con chi_nhanh_lich_hoat_dong (mỗi thứ trong tuần 1 dòng); 2 cột gio_mo_cua/gio_dong_cua chung của bản trước (17/10/2026) đã bỏ. Chi nhánh mới phải có đủ 7 dòng lịch hoạt động (service); thứ chưa khai báo coi như chưa khai báo và không nhận phân công, không nhận đặt lịch.';

ALTER TABLE `chi_nhanh_lich_hoat_dong` COMMENT = 'Lịch NHẬN KHÁM hằng tuần của chi nhánh, mỗi thứ tối đa 1 dòng và tối đa 2 khoảng nhận khám: buổi sáng (gio_bat_dau_sang đến gio_ket_thuc_sang, dùng cho ca CaSang) và buổi chiều (gio_bat_dau_chieu đến gio_ket_thuc_chieu, dùng cho ca CaChieu); mỗi khoảng có thể không tồn tại (cả hai giờ để trống). Ngày nghỉ: hoat_dong = false và cả bốn giờ để trống. Ngày hoạt động: có ít nhất một khoảng đầy đủ, bắt đầu < kết thúc, hai khoảng không chồng nhau (kết thúc sáng <= bắt đầu chiều), không có ca qua đêm (chk_lich_hoat_dong_khoang, chk_lich_hoat_dong_khong_chong, chk_lich_hoat_dong_ngay). Giờ mở và giờ đóng tổng quát để hiển thị KHÔNG lưu riêng mà suy ra từ các khoảng (giờ bắt đầu sớm nhất, giờ kết thúc muộn nhất; truy vấn mẫu cuối file). Giờ lưu ở đây là giờ nhận khám: khung giờ đặt khám phải nằm trọn trong một khoảng. Giờ mở cửa tiếp đón (nếu sớm hơn giờ nhận khám) chưa có chỗ lưu [cần điền: 07:30 trong giao diện minh họa là giờ bắt đầu nhận khám hay chỉ giờ mở cửa tiếp đón]. Chưa có lịch nghỉ lễ (chưa có quyết định). Là trạng thái ĐANG ÁP DỤNG: thay đổi ảnh hưởng lịch hẹn chỉ được ghi vào đây khi đến hieu_luc_tu của yeu_cau_thay_doi_chi_nhanh. DB không chặn phân công/đặt lịch ngoài khoảng nhận khám hoặc vào ca không tồn tại: service kiểm tra (truy vấn mẫu cuối file).';

ALTER TABLE `yeu_cau_thay_doi_chi_nhanh` COMMENT = 'Vòng đời: ChoDuyet -> DaDuyet/TuChoi/DaRut; DaDuyet -> DaHuy hoặc áp dụng. Mỗi chi nhánh chỉ có một yêu cầu ChoDuyet hoặc DaDuyet chưa áp dụng (dang_mo_chi_nhanh). hieu_luc_tu là lúc dự kiến có hiệu lực; ap_dung_luc là lúc thực sự áp dụng. Job đến hạn tính lại ảnh hưởng; còn lịch/ca thì ghi qua_han_luc và không tự áp dụng muộn. Admin Toàn hệ thống có thể dời hiệu lực (xóa qua_han_luc, tăng so_lan_doi_hieu_luc) hoặc hủy yêu cầu DaDuyet chưa áp dụng; người gửi chỉ rút khi ChoDuyet. Khi hủy, email thay đổi còn chờ được dừng bằng BoQua.';

ALTER TABLE `yeu_cau_thay_doi_chi_nhanh_lich_hen` COMMENT = 'Danh sách lịch hẹn (Chờ thanh toán, Đã xác nhận) bị ảnh hưởng, chụp lúc duyệt, tính với thời điểm có hiệu lực. Là cơ sở tạo thông báo cho đúng bệnh nhân đặt lịch (lich_hen.benh_nhan_id). Chưa lưu cách xử lý từng lịch hẹn [cần điền].';

ALTER TABLE `lich_lam_viec` COMMENT = 'Quy tắc service (DB không chặn): lich_lam_viec.chi_nhanh_id là chi nhánh tại thời điểm phân công. Chỉ phân công vào ngày chi nhánh có hoat_dong = true theo thứ của ngay VÀ ca phải có khoảng nhận khám tương ứng: CaSang cần khoảng sáng, CaChieu cần khoảng chiều; không phân công ca không tồn tại ở ngày đó (thao tác Cả ngày = CaSang + CaChieu chỉ hợp lệ khi cả hai khoảng tồn tại); không phân công vào ngày nghỉ hay chi nhánh chưa khai báo lịch hoạt động. Giờ của ca không có cột riêng: giờ ca là khoảng tương ứng của chi nhánh vào thứ đó [đề xuất]. CaToi vẫn còn trong enum nhưng lịch hoạt động không có khoảng tối nên không phân công được CaToi (nhóm quyết giữ hay bỏ khỏi enum: xem mục 8 của clinix_quy_tac_nghiep_vu.md).';

ALTER TABLE `khung_gio` COMMENT = 'Khung giờ chỉ được sinh, hiển thị ConTrong và được giữ chỗ/đặt khi ngày của ngay_gio là ngày hoạt động của chi nhánh và [ngay_gio, ngay_gio + dich_vu_kham.thoi_luong] nằm TRỌN trong đúng một khoảng nhận khám của chi nhánh vào thứ đó, là khoảng ứng với ca của lich_lam_viec (CaSang: khoảng sáng; CaChieu: khoảng chiều). Không sinh khung giờ xuyên giờ nghỉ trưa hay kết thúc sau giờ kết thúc của khoảng. Các khung giờ trong cùng một khoảng nối liền nhau: khung đầu bắt đầu đúng giờ bắt đầu khoảng, mỗi khung dài đúng dich_vu_kham.thoi_luong, khung sau bắt đầu đúng lúc khung trước kết thúc (khoảng cách giữa các giờ bắt đầu = thời lượng khám); phần dư cuối khoảng không đủ một khung thì không sinh khung giờ (nhóm đồng ý 20/10/2026). Kiểm tra ở service (lúc sinh khung giờ, tính khung giờ trống, giữ chỗ/đặt lịch), DB không chặn.';

ALTER TABLE `thong_bao` COMMENT = 'Thông báo trong ứng dụng. "Đẩy tức thời" là cách giao diện hiển thị ngay cho phiên đang mở, không phải thông báo đẩy trên thiết bị di động; CSDL không có bảng token thiết bị. Email của thông báo nằm ở email_thong_bao.';

ALTER TABLE `email_thong_bao` COMMENT = 'Ghi nhận và gửi lại email của thông báo sự kiện. Email lỗi chỉ đổi dòng này sang ThatBai, KHÔNG xóa thông báo và KHÔNG hoàn tác nghiệp vụ. Hủy/dời yêu cầu thay đổi chi nhánh chuyển email chưa gửi sang BoQua; worker chỉ nhận ChoGui/ThatBai. DaGui là trạng thái cuối; email đã nhận việc có thể vẫn tới người nhận. Email nhắc lịch hẹn không đi qua bảng này mà ghi ở nhac_lich_hen.';

ALTER TABLE `nhac_lich_hen` COMMENT = 'Ghi nhận việc gửi email nhắc lịch hẹn theo từng mốc (use case Gửi nhắc lịch hẹn theo lịch trình). Nhắc lịch chỉ qua email, không có thong_bao đi kèm. Dòng chỉ được tạo khi mốc đến hạn (INSERT ... ON DUPLICATE KEY UPDATE lich_hen_id = lich_hen_id; ROW_COUNT 1 = vừa tạo). Nhận việc gửi bằng UPDATE có điều kiện (trang_thai khác DaGui và so_lan_thu còn đúng giá trị đã đọc), chỉ worker có ROW_COUNT = 1 được gửi. Thử lại theo 2.4.69 (3 lần, cách 5 phút, chỉ khi lịch hẹn còn DaXacNhan và chưa tới giờ hẹn) là hằng số của service; hết lần thì giữ ThatBai, không gửi bù mốc khác. Lịch hẹn đổi giờ tạo lich_hen mới nên tự có bộ mốc mới. Chưa chốt [cần điền]: lần gửi đầu có tính vào số lần thử lại không; cho phép trễ tối đa bao lâu sau khi đạt mốc.';

ALTER TABLE `nhat_ky_hanh_dong` COMMENT = 'Audit dùng hanh_dong_nhay_cam_enum và loai_doi_tuong_enum. Các hành động Admin mới gồm TaoTaiKhoanNhanSu, KhoaTaiKhoan, MoKhoaTaiKhoan, MoKhoaNoShow, DuyetThayDoiChiNhanh, TuChoiThayDoiChiNhanh, RutThayDoiChiNhanh, HuyThayDoiChiNhanh, DoiHieuLucThayDoiChiNhanh. CapNhatCauHinh: đối tượng cau_hinh_he_thong mã 1, không có chi nhánh, ghi cùng giao dịch sửa cấu hình. XuLyNapViChuaCong: đối tượng giao_dich_thanh_toan; ghi cùng giao dịch cộng ví/đánh dấu đối soát. Quyền và dữ liệu chi tiết do service kiểm soát; không ghi mật khẩu/token/băm.';

ALTER TABLE `yeu_cau_nghi_phep` COMMENT = 'Ràng buộc theo hình thức nghỉ. CaNgay: không có ca, ngày bắt đầu <= ngày kết thúc (được nghỉ nhiều ngày). TheoCa: bắt buộc có ca, ngày bắt đầu <= ngày kết thúc (được nghỉ nhiều ngày, một ca).';

ALTER TABLE `yeu_cau_doi_lich_ngoai_chinh_sach` COMMENT = 'Ràng buộc: khi đã xử lý (khác ChoDuyet) thì bắt buộc có ghi_chu_xu_ly.';

ALTER TABLE `ho_so_kham` COMMENT = 'Ghi hồ sơ khám là thao tác độc lập với xác nhận hoàn thành ca khám: bác sĩ ghi được khi lịch hẹn Đã tiếp đón hoặc sau khi Hoàn thành; KHÔNG bắt buộc đã có dòng ho_so_kham trước khi Hoàn thành (quyết định 17/10/2026). Khi bác sĩ lưu, các trường bắt buộc (triệu chứng, chẩn đoán sơ bộ, hướng xử lý) phải có nội dung (kiểm tra ở service; DB cho phép NULL). Chưa có hồ sơ thì giao diện bệnh nhân hiển thị "Chưa có hồ sơ khám", không tạo nội dung giả.';

ALTER TABLE `muc_cho_danh_sach_cho` COMMENT = 'Không cho đăng ký trùng tiêu chí (bệnh nhân, bác sĩ, ngày, ca) khi còn DangCho hoặc DaMoi (kiểm tra ở service).';

ALTER TABLE `vi_noi_bo` COMMENT = 'Ràng buộc: so_du >= 0, so_tien_dang_giu >= 0 và so_tien_dang_giu <= so_du. Số dư khả dụng = so_du - so_tien_dang_giu (tính khi đọc, không lưu). Ví được tạo cùng giao dịch với benh_nhan khi xác minh OTP đăng ký (so_du = 0, so_tien_dang_giu = 0); mỗi bệnh nhân đúng một ví.';

ALTER TABLE `giao_dich_thanh_toan` COMMENT = 'Ràng buộc: NapVi thì lich_hen_id để trống và có vi_noi_bo_id; ThanhToanLichHen thì bắt buộc có lich_hen_id. Thu tiền mặt tại quầy (phuong_thuc = TienMatTaiQuay): chỉ ThanhToanLichHen, bắt buộc có lich_hen_id (lịch gốc) và nguoi_thu_id, không có vi_noi_bo_id và ma_giao_dich_cong, so_tien > 0, trang_thai = ThanhCong (dòng chỉ được tạo khi Lễ tân đã thu đủ phần còn lại; thu không thành công thì không tạo dòng); mọi phương thức khác thì nguoi_thu_id để trống (chk_gd_tien_mat_nguoi_thu). Một lịch hẹn có thể có nhiều dòng (khoản cọc và khoản thu còn lại) nên KHÔNG có UNIQUE theo lich_hen_id. Service chịu trách nhiệm: lấy nguoi_thu_id từ phiên đăng nhập, Lễ tân đúng chi nhánh của lịch hẹn, thu đủ đúng số còn phải thu, chống ghi trùng và ghi cùng giao dịch với việc chuyển DaTiepDon (xem clinix_quy_tac_nghiep_vu.md mục 2 dòng 45 đến 47).';

ALTER TABLE `yeu_cau_rut_tien` COMMENT = 'Tạo yêu cầu: so_tien_dang_giu tăng so_tien. Duyệt: ghi giao_dich_vi loại Rut, so_du và so_tien_dang_giu cùng giảm so_tien. Từ chối: so_tien_dang_giu giảm so_tien.';

ALTER TABLE `giao_dich_vi` COMMENT = 'Sổ cái lịch sử nạp/trừ/hoàn/rút, chỉ thêm không sửa. Ràng buộc: đúng 1 trong 3 cột tham chiếu có giá trị, tùy theo loại.';

ALTER TABLE `lan_doi_soat_nap_vi` COMMENT = 'Lịch sử các lần đối soát nạp ví, chỉ thêm không sửa; mỗi dòng một lần thử. Job tự động ghi tối đa 3 lần (nguoi_xu_ly_id trống); Quản trị viên chọn Cộng ví (ThanhCong) hoặc Không thể xử lý (KhongTheXuLy, bắt buộc ly_do, kiểm ở service).';

ALTER TABLE `danh_gia_bac_si` COMMENT = 'Chỉ cho đánh giá khi lịch hẹn ở trạng thái HoanThanh (kiểm tra ở service). Ràng buộc: bi_an = false thì ly_do_an để trống; bi_an = true thì bắt buộc có ly_do_an.';

ALTER TABLE `hoi_thoai` COMMENT = 'Ràng buộc: BenhNhan_LeTan thì bắt buộc có chi_nhanh_id; BenhNhan_BacSi thì để trống. Hội thoại không có trạng thái đóng.';

ALTER TABLE `tai_khoan_hoi_thoai` COMMENT = 'Tin chưa đọc = tin có tin_nhan_id lớn hơn mốc đã đọc (hoặc tất cả nếu để trống) và người gửi khác chính mình. Mốc phải thuộc cùng hội thoại (kiểm tra ở service). Hộp thư chung Lễ tân: mỗi Lễ tân có dòng riêng, tạo khi mở hoặc trả lời hội thoại lần đầu; chưa có dòng thì coi như chưa đọc.';

ALTER TABLE `benh_nhan` ADD FOREIGN KEY (`tai_khoan_id`) REFERENCES `tai_khoan` (`tai_khoan_id`);

ALTER TABLE `bac_si` ADD FOREIGN KEY (`tai_khoan_id`) REFERENCES `tai_khoan` (`tai_khoan_id`);

ALTER TABLE `bac_si` ADD FOREIGN KEY (`chuyen_khoa_id`) REFERENCES `chuyen_khoa` (`chuyen_khoa_id`);

ALTER TABLE `bac_si` ADD FOREIGN KEY (`chi_nhanh_id`) REFERENCES `chi_nhanh` (`chi_nhanh_id`);

ALTER TABLE `bac_si` ADD FOREIGN KEY (`dich_vu_kham_id`) REFERENCES `dich_vu_kham` (`dich_vu_kham_id`);

ALTER TABLE `le_tan` ADD FOREIGN KEY (`tai_khoan_id`) REFERENCES `tai_khoan` (`tai_khoan_id`);

ALTER TABLE `le_tan` ADD FOREIGN KEY (`chi_nhanh_id`) REFERENCES `chi_nhanh` (`chi_nhanh_id`);

ALTER TABLE `quan_tri_vien` ADD FOREIGN KEY (`tai_khoan_id`) REFERENCES `tai_khoan` (`tai_khoan_id`);

ALTER TABLE `quan_tri_vien` ADD FOREIGN KEY (`chi_nhanh_id`) REFERENCES `chi_nhanh` (`chi_nhanh_id`);

ALTER TABLE `ho_so_nguoi_than` ADD FOREIGN KEY (`benh_nhan_id`) REFERENCES `benh_nhan` (`tai_khoan_id`);

ALTER TABLE `ma_xac_thuc` ADD FOREIGN KEY (`tai_khoan_id`) REFERENCES `tai_khoan` (`tai_khoan_id`);

ALTER TABLE `phien_dang_nhap` ADD FOREIGN KEY (`tai_khoan_id`) REFERENCES `tai_khoan` (`tai_khoan_id`);

ALTER TABLE `dich_vu_kham` ADD FOREIGN KEY (`nhom_dich_vu_id`) REFERENCES `nhom_dich_vu` (`nhom_dich_vu_id`);

ALTER TABLE `moc_hoan_tien` ADD FOREIGN KEY (`dich_vu_kham_id`) REFERENCES `dich_vu_kham` (`dich_vu_kham_id`);

ALTER TABLE `chi_nhanh_dich_vu_kham` ADD FOREIGN KEY (`chi_nhanh_id`) REFERENCES `chi_nhanh` (`chi_nhanh_id`);

ALTER TABLE `chi_nhanh_dich_vu_kham` ADD FOREIGN KEY (`dich_vu_kham_id`) REFERENCES `dich_vu_kham` (`dich_vu_kham_id`);

ALTER TABLE `chi_nhanh_lich_hoat_dong` ADD FOREIGN KEY (`chi_nhanh_id`) REFERENCES `chi_nhanh` (`chi_nhanh_id`);

ALTER TABLE `yeu_cau_thay_doi_chi_nhanh` ADD FOREIGN KEY (`chi_nhanh_id`) REFERENCES `chi_nhanh` (`chi_nhanh_id`);

ALTER TABLE `yeu_cau_thay_doi_chi_nhanh` ADD FOREIGN KEY (`nguoi_de_xuat_id`) REFERENCES `quan_tri_vien` (`tai_khoan_id`);

ALTER TABLE `yeu_cau_thay_doi_chi_nhanh` ADD FOREIGN KEY (`nguoi_duyet_id`) REFERENCES `quan_tri_vien` (`tai_khoan_id`);

ALTER TABLE `yeu_cau_thay_doi_chi_nhanh` ADD FOREIGN KEY (`nguoi_huy_id`) REFERENCES `quan_tri_vien` (`tai_khoan_id`);

ALTER TABLE `yeu_cau_thay_doi_chi_nhanh_lich_hen` ADD FOREIGN KEY (`yeu_cau_thay_doi_chi_nhanh_id`) REFERENCES `yeu_cau_thay_doi_chi_nhanh` (`yeu_cau_thay_doi_chi_nhanh_id`);

ALTER TABLE `yeu_cau_thay_doi_chi_nhanh_lich_hen` ADD FOREIGN KEY (`lich_hen_id`) REFERENCES `lich_hen` (`lich_hen_id`);

ALTER TABLE `lich_lam_viec` ADD FOREIGN KEY (`bac_si_id`) REFERENCES `bac_si` (`tai_khoan_id`);

ALTER TABLE `lich_lam_viec` ADD FOREIGN KEY (`chi_nhanh_id`) REFERENCES `chi_nhanh` (`chi_nhanh_id`);

ALTER TABLE `khung_gio` ADD FOREIGN KEY (`lich_lam_viec_id`) REFERENCES `lich_lam_viec` (`lich_lam_viec_id`);

ALTER TABLE `yeu_cau_nghi_phep` ADD FOREIGN KEY (`bac_si_id`) REFERENCES `bac_si` (`tai_khoan_id`);

ALTER TABLE `yeu_cau_nghi_phep` ADD FOREIGN KEY (`nguoi_xu_ly_id`) REFERENCES `quan_tri_vien` (`tai_khoan_id`);

ALTER TABLE `lich_hen` ADD FOREIGN KEY (`khung_gio_id`) REFERENCES `khung_gio` (`khung_gio_id`);

ALTER TABLE `lich_hen` ADD FOREIGN KEY (`lich_hen_truoc_id`) REFERENCES `lich_hen` (`lich_hen_id`);

ALTER TABLE `lich_hen` ADD FOREIGN KEY (`benh_nhan_id`) REFERENCES `benh_nhan` (`tai_khoan_id`);

-- Khóa ngoại kép: ho_so_nguoi_than_id NULL (bản thân) thì MySQL không kiểm tra; có giá trị thì hồ sơ phải thuộc đúng benh_nhan_id của lịch hẹn
ALTER TABLE `lich_hen` ADD CONSTRAINT `fk_lich_hen_ho_so_chu_so_huu` FOREIGN KEY (`ho_so_nguoi_than_id`, `benh_nhan_id`) REFERENCES `ho_so_nguoi_than` (`ho_so_nguoi_than_id`, `benh_nhan_id`);

ALTER TABLE `lich_hen` ADD FOREIGN KEY (`bac_si_id`) REFERENCES `bac_si` (`tai_khoan_id`);

ALTER TABLE `lich_hen` ADD FOREIGN KEY (`chi_nhanh_id`) REFERENCES `chi_nhanh` (`chi_nhanh_id`);

ALTER TABLE `lich_hen` ADD FOREIGN KEY (`dich_vu_kham_id`) REFERENCES `dich_vu_kham` (`dich_vu_kham_id`);

ALTER TABLE `yeu_cau_doi_lich_ngoai_chinh_sach` ADD FOREIGN KEY (`lich_hen_id`) REFERENCES `lich_hen` (`lich_hen_id`);

ALTER TABLE `yeu_cau_doi_lich_ngoai_chinh_sach` ADD FOREIGN KEY (`khung_gio_mong_muon_id`) REFERENCES `khung_gio` (`khung_gio_id`);

ALTER TABLE `yeu_cau_doi_lich_ngoai_chinh_sach` ADD FOREIGN KEY (`nguoi_xu_ly_id`) REFERENCES `tai_khoan` (`tai_khoan_id`);

ALTER TABLE `ho_so_kham` ADD FOREIGN KEY (`lich_hen_id`) REFERENCES `lich_hen` (`lich_hen_id`);

ALTER TABLE `muc_cho_danh_sach_cho` ADD FOREIGN KEY (`benh_nhan_id`) REFERENCES `benh_nhan` (`tai_khoan_id`);

ALTER TABLE `muc_cho_danh_sach_cho` ADD FOREIGN KEY (`bac_si_id`) REFERENCES `bac_si` (`tai_khoan_id`);

ALTER TABLE `muc_cho_danh_sach_cho` ADD FOREIGN KEY (`khung_gio_duoc_moi_id`) REFERENCES `khung_gio` (`khung_gio_id`);

ALTER TABLE `vi_noi_bo` ADD FOREIGN KEY (`benh_nhan_id`) REFERENCES `benh_nhan` (`tai_khoan_id`);

ALTER TABLE `giao_dich_thanh_toan` ADD FOREIGN KEY (`vi_noi_bo_id`) REFERENCES `vi_noi_bo` (`vi_noi_bo_id`);

ALTER TABLE `giao_dich_thanh_toan` ADD FOREIGN KEY (`lich_hen_id`) REFERENCES `lich_hen` (`lich_hen_id`);

ALTER TABLE `giao_dich_thanh_toan` ADD FOREIGN KEY (`nguoi_thu_id`) REFERENCES `le_tan` (`tai_khoan_id`);

ALTER TABLE `lich_su_hoan_tien` ADD FOREIGN KEY (`giao_dich_thanh_toan_id`) REFERENCES `giao_dich_thanh_toan` (`giao_dich_thanh_toan_id`);

ALTER TABLE `lich_su_hoan_tien` ADD FOREIGN KEY (`vi_noi_bo_id`) REFERENCES `vi_noi_bo` (`vi_noi_bo_id`);

ALTER TABLE `yeu_cau_rut_tien` ADD FOREIGN KEY (`vi_noi_bo_id`) REFERENCES `vi_noi_bo` (`vi_noi_bo_id`);

ALTER TABLE `yeu_cau_rut_tien` ADD FOREIGN KEY (`nguoi_xu_ly_id`) REFERENCES `quan_tri_vien` (`tai_khoan_id`);

ALTER TABLE `giao_dich_vi` ADD FOREIGN KEY (`vi_noi_bo_id`) REFERENCES `vi_noi_bo` (`vi_noi_bo_id`);

ALTER TABLE `giao_dich_vi` ADD FOREIGN KEY (`giao_dich_thanh_toan_id`) REFERENCES `giao_dich_thanh_toan` (`giao_dich_thanh_toan_id`);

ALTER TABLE `giao_dich_vi` ADD FOREIGN KEY (`lich_su_hoan_tien_id`) REFERENCES `lich_su_hoan_tien` (`lich_su_hoan_tien_id`);

ALTER TABLE `giao_dich_vi` ADD FOREIGN KEY (`yeu_cau_rut_tien_id`) REFERENCES `yeu_cau_rut_tien` (`yeu_cau_rut_tien_id`);

ALTER TABLE `lan_doi_soat_nap_vi` ADD FOREIGN KEY (`giao_dich_thanh_toan_id`) REFERENCES `giao_dich_thanh_toan` (`giao_dich_thanh_toan_id`);

ALTER TABLE `lan_doi_soat_nap_vi` ADD FOREIGN KEY (`nguoi_xu_ly_id`) REFERENCES `quan_tri_vien` (`tai_khoan_id`);

ALTER TABLE `danh_gia_bac_si` ADD FOREIGN KEY (`lich_hen_id`) REFERENCES `lich_hen` (`lich_hen_id`);

ALTER TABLE `bai_viet` ADD FOREIGN KEY (`tac_gia_id`) REFERENCES `quan_tri_vien` (`tai_khoan_id`);

ALTER TABLE `bai_viet_hashtag` ADD FOREIGN KEY (`bai_viet_id`) REFERENCES `bai_viet` (`bai_viet_id`);

ALTER TABLE `bai_viet_hashtag` ADD FOREIGN KEY (`hashtag_id`) REFERENCES `hashtag` (`hashtag_id`);

ALTER TABLE `benh_nhan_danh_gia_bai_viet` ADD FOREIGN KEY (`benh_nhan_id`) REFERENCES `benh_nhan` (`tai_khoan_id`);

ALTER TABLE `benh_nhan_danh_gia_bai_viet` ADD FOREIGN KEY (`bai_viet_id`) REFERENCES `bai_viet` (`bai_viet_id`);

ALTER TABLE `thong_bao` ADD FOREIGN KEY (`tai_khoan_id`) REFERENCES `tai_khoan` (`tai_khoan_id`);

ALTER TABLE `thong_bao` ADD FOREIGN KEY (`yeu_cau_thay_doi_chi_nhanh_id`) REFERENCES `yeu_cau_thay_doi_chi_nhanh` (`yeu_cau_thay_doi_chi_nhanh_id`);

ALTER TABLE `thong_bao` ADD FOREIGN KEY (`lich_hen_id`) REFERENCES `lich_hen` (`lich_hen_id`);

ALTER TABLE `thong_bao` ADD FOREIGN KEY (`yeu_cau_doi_lich_ngoai_chinh_sach_id`) REFERENCES `yeu_cau_doi_lich_ngoai_chinh_sach` (`yeu_cau_doi_lich_ngoai_chinh_sach_id`);

ALTER TABLE `email_thong_bao` ADD FOREIGN KEY (`thong_bao_id`) REFERENCES `thong_bao` (`thong_bao_id`);

ALTER TABLE `nhac_lich_hen` ADD FOREIGN KEY (`lich_hen_id`) REFERENCES `lich_hen` (`lich_hen_id`);

ALTER TABLE `hoi_thoai` ADD FOREIGN KEY (`chi_nhanh_id`) REFERENCES `chi_nhanh` (`chi_nhanh_id`);

ALTER TABLE `hoi_thoai` ADD FOREIGN KEY (`nguoi_tao_id`) REFERENCES `tai_khoan` (`tai_khoan_id`);

ALTER TABLE `tai_khoan_hoi_thoai` ADD FOREIGN KEY (`tai_khoan_id`) REFERENCES `tai_khoan` (`tai_khoan_id`);

ALTER TABLE `tai_khoan_hoi_thoai` ADD FOREIGN KEY (`hoi_thoai_id`) REFERENCES `hoi_thoai` (`hoi_thoai_id`);

ALTER TABLE `tai_khoan_hoi_thoai` ADD FOREIGN KEY (`tin_nhan_cuoi_da_doc_id`) REFERENCES `tin_nhan` (`tin_nhan_id`);

ALTER TABLE `tin_nhan` ADD FOREIGN KEY (`hoi_thoai_id`) REFERENCES `hoi_thoai` (`hoi_thoai_id`);

ALTER TABLE `tin_nhan` ADD FOREIGN KEY (`nguoi_gui_id`) REFERENCES `tai_khoan` (`tai_khoan_id`);

ALTER TABLE `nhat_ky_hanh_dong` ADD FOREIGN KEY (`tai_khoan_id`) REFERENCES `tai_khoan` (`tai_khoan_id`);

ALTER TABLE `nhat_ky_hanh_dong` ADD FOREIGN KEY (`chi_nhanh_id`) REFERENCES `chi_nhanh` (`chi_nhanh_id`);

-- ============================================================================
-- RÀNG BUỘC CHECK (đặt sau khi tạo bảng và khóa ngoại)
-- ============================================================================
ALTER TABLE `tai_khoan` ADD CONSTRAINT `chk_tai_khoan_mat_khau` CHECK (
    (`trang_thai` = 'ChoKichHoat' AND `mat_khau_bam` IS NULL)
 OR (`trang_thai` = 'DangHoatDong' AND `mat_khau_bam` IS NOT NULL)
 OR `trang_thai` = 'NgungHoatDong'
);
ALTER TABLE `tai_khoan` ADD CONSTRAINT `chk_tai_khoan_cho_kich_hoat_nhan_su` CHECK (
    `trang_thai` <> 'ChoKichHoat' OR `loai_tai_khoan` <> 'BenhNhan'
);
ALTER TABLE `ma_xac_thuc` ADD CONSTRAINT `chk_ma_xac_thuc_dung_hoac_thu_hoi` CHECK (
    `da_dung_luc` IS NULL OR `thu_hoi_luc` IS NULL
);
ALTER TABLE `ma_xac_thuc` ADD CONSTRAINT `chk_ma_xac_thuc_kich_hoat_da_gui` CHECK (
    `loai` <> 'KichHoatNhanSu' OR `da_dung_luc` IS NULL OR `da_gui_luc` IS NOT NULL
);
ALTER TABLE `ma_xac_thuc` ADD CONSTRAINT `chk_ma_xac_thuc_du_lieu_dang_ky` CHECK (
    (`ho_ten_dang_ky` IS NULL AND `so_dien_thoai_dang_ky` IS NULL AND `mat_khau_bam_dang_ky` IS NULL)
 OR (`loai` = 'DangKy' AND `ho_ten_dang_ky` IS NOT NULL AND `so_dien_thoai_dang_ky` IS NOT NULL AND `mat_khau_bam_dang_ky` IS NOT NULL)
);
ALTER TABLE `quan_tri_vien` ADD CONSTRAINT `chk_qtv_pham_vi` CHECK (
    (`pham_vi_quan_tri` = 'ChiNhanh' AND `chi_nhanh_id` IS NOT NULL) OR (`pham_vi_quan_tri` = 'ToanHeThong' AND `chi_nhanh_id` IS NULL)
);
ALTER TABLE `moc_hoan_tien` ADD CONSTRAINT `chk_moc_hoan_ty_le` CHECK (
    `ty_le_hoan` BETWEEN 0 AND 100
);
ALTER TABLE `yeu_cau_nghi_phep` ADD CONSTRAINT `chk_nghi_phep_hinh_thuc` CHECK (
    (`hinh_thuc_nghi` = 'CaNgay' AND `ca` IS NULL AND `ngay_bat_dau` <= `ngay_ket_thuc`)
    OR (`hinh_thuc_nghi` = 'TheoCa' AND `ca` IS NOT NULL AND `ngay_bat_dau` <= `ngay_ket_thuc`)
);
ALTER TABLE `yeu_cau_doi_lich_ngoai_chinh_sach` ADD CONSTRAINT `chk_doi_lich_xu_ly` CHECK (
    `trang_thai` = 'ChoDuyet' OR `ghi_chu_xu_ly` IS NOT NULL
);
ALTER TABLE `yeu_cau_nghi_phep` ADD CONSTRAINT `chk_nghi_phep_xu_ly` CHECK (
    (`trang_thai` = 'ChoDuyet' AND `nguoi_xu_ly_id` IS NULL AND `thoi_diem_xu_ly` IS NULL) OR (`trang_thai` IN ('DaDuyet','TuChoi') AND `nguoi_xu_ly_id` IS NOT NULL AND `thoi_diem_xu_ly` IS NOT NULL)
);
ALTER TABLE `yeu_cau_doi_lich_ngoai_chinh_sach` ADD CONSTRAINT `chk_doi_lich_nguoi_xu_ly` CHECK (
    (`trang_thai` = 'ChoDuyet' AND `nguoi_xu_ly_id` IS NULL AND `thoi_diem_xu_ly` IS NULL) OR (`trang_thai` IN ('DaDuyet','TuChoi') AND `nguoi_xu_ly_id` IS NOT NULL AND `thoi_diem_xu_ly` IS NOT NULL)
);
ALTER TABLE `yeu_cau_rut_tien` ADD CONSTRAINT `chk_rut_tien_xu_ly` CHECK (
    (`trang_thai` = 'ChoDuyet' AND `nguoi_xu_ly_id` IS NULL AND `thoi_diem_xu_ly` IS NULL) OR (`trang_thai` IN ('DaDuyet','TuChoi') AND `nguoi_xu_ly_id` IS NOT NULL AND `thoi_diem_xu_ly` IS NOT NULL)
);
ALTER TABLE `lich_hen` ADD CONSTRAINT `chk_lich_hen_so_lan_tu_doi` CHECK (
    `so_lan_tu_doi_lich` >= 0
);
-- (không có chk_lich_hen_truoc cho lich_hen: xem ghi chú đầu file; quy tắc lịch không tự trỏ chính nó nằm ở service)
ALTER TABLE `muc_cho_danh_sach_cho` ADD CONSTRAINT `chk_muc_cho_da_moi` CHECK (
    `trang_thai` <> 'DaMoi' OR `khung_gio_duoc_moi_id` IS NOT NULL
);
ALTER TABLE `vi_noi_bo` ADD CONSTRAINT `chk_vi_so_du` CHECK (
    `so_du` >= 0 AND `so_tien_dang_giu` >= 0 AND `so_tien_dang_giu` <= `so_du`
);
ALTER TABLE `giao_dich_thanh_toan` ADD CONSTRAINT `chk_gd_thanh_toan_loai` CHECK (
    (`loai` = 'NapVi' AND `lich_hen_id` IS NULL AND `vi_noi_bo_id` IS NOT NULL) OR (`loai` = 'ThanhToanLichHen' AND `lich_hen_id` IS NOT NULL)
);
ALTER TABLE `giao_dich_thanh_toan` ADD CONSTRAINT `chk_gd_tien_mat_nguoi_thu` CHECK (
    (`phuong_thuc` = 'TienMatTaiQuay' AND `loai` = 'ThanhToanLichHen' AND `lich_hen_id` IS NOT NULL AND `vi_noi_bo_id` IS NULL
       AND `ma_giao_dich_cong` IS NULL AND `so_tien` > 0 AND `trang_thai` = 'ThanhCong' AND `nguoi_thu_id` IS NOT NULL)
 OR (`phuong_thuc` <> 'TienMatTaiQuay' AND `nguoi_thu_id` IS NULL)
);
ALTER TABLE `giao_dich_vi` ADD CONSTRAINT `chk_gd_vi_tham_chieu` CHECK (
    (`loai` IN ('Nap','ThanhToan') AND `giao_dich_thanh_toan_id` IS NOT NULL AND `lich_su_hoan_tien_id` IS NULL AND `yeu_cau_rut_tien_id` IS NULL)
    OR (`loai` = 'HoanTien' AND `lich_su_hoan_tien_id` IS NOT NULL AND `giao_dich_thanh_toan_id` IS NULL AND `yeu_cau_rut_tien_id` IS NULL)
    OR (`loai` = 'Rut' AND `yeu_cau_rut_tien_id` IS NOT NULL AND `giao_dich_thanh_toan_id` IS NULL AND `lich_su_hoan_tien_id` IS NULL)
);
ALTER TABLE `giao_dich_vi` ADD CONSTRAINT `chk_gd_vi_dau_so_tien` CHECK (
    (`loai` IN ('Nap','HoanTien') AND `so_tien` > 0) OR (`loai` IN ('ThanhToan','Rut') AND `so_tien` < 0)
);
ALTER TABLE `danh_gia_bac_si` ADD CONSTRAINT `chk_danh_gia_so_sao` CHECK (
    `so_sao` BETWEEN 1 AND 5
);
ALTER TABLE `danh_gia_bac_si` ADD CONSTRAINT `chk_danh_gia_an` CHECK (
    (`bi_an` = 0 AND `ly_do_an` IS NULL) OR (`bi_an` = 1 AND `ly_do_an` IS NOT NULL)
);
ALTER TABLE `hoi_thoai` ADD CONSTRAINT `chk_hoi_thoai_chi_nhanh` CHECK (
    (`loai` = 'BenhNhan_LeTan' AND `chi_nhanh_id` IS NOT NULL) OR (`loai` = 'BenhNhan_BacSi' AND `chi_nhanh_id` IS NULL)
);
ALTER TABLE `tin_nhan` ADD CONSTRAINT `chk_tin_nhan_tep` CHECK (
    (`tep_dinh_kem` IS NULL AND `tep_ten_goc` IS NULL AND `tep_loai` IS NULL AND `tep_dung_luong` IS NULL)
 OR (`tep_dinh_kem` IS NOT NULL AND `tep_ten_goc` IS NOT NULL AND `tep_loai` IS NOT NULL
     AND `tep_dung_luong` IS NOT NULL AND `tep_dung_luong` BETWEEN 1 AND 10485760)
);
ALTER TABLE `tin_nhan` ADD CONSTRAINT `chk_tin_nhan_noi_dung` CHECK (
    `noi_dung` <> '' OR `tep_dinh_kem` IS NOT NULL
);
ALTER TABLE `chi_nhanh_lich_hoat_dong` ADD CONSTRAINT `chk_lich_hoat_dong_thu` CHECK (
    `thu_trong_tuan` BETWEEN 1 AND 7
);
ALTER TABLE `chi_nhanh_lich_hoat_dong` ADD CONSTRAINT `chk_lich_hoat_dong_khoang` CHECK (
    ((`gio_bat_dau_sang` IS NULL AND `gio_ket_thuc_sang` IS NULL)
      OR (`gio_bat_dau_sang` IS NOT NULL AND `gio_ket_thuc_sang` IS NOT NULL AND `gio_bat_dau_sang` >= '00:00:00' AND `gio_bat_dau_sang` < `gio_ket_thuc_sang` AND `gio_ket_thuc_sang` <= '23:59:59'))
    AND ((`gio_bat_dau_chieu` IS NULL AND `gio_ket_thuc_chieu` IS NULL)
      OR (`gio_bat_dau_chieu` IS NOT NULL AND `gio_ket_thuc_chieu` IS NOT NULL AND `gio_bat_dau_chieu` >= '00:00:00' AND `gio_bat_dau_chieu` < `gio_ket_thuc_chieu` AND `gio_ket_thuc_chieu` <= '23:59:59'))
);
ALTER TABLE `chi_nhanh_lich_hoat_dong` ADD CONSTRAINT `chk_lich_hoat_dong_khong_chong` CHECK (
    `gio_ket_thuc_sang` IS NULL OR `gio_bat_dau_chieu` IS NULL OR `gio_ket_thuc_sang` <= `gio_bat_dau_chieu`
);
ALTER TABLE `chi_nhanh_lich_hoat_dong` ADD CONSTRAINT `chk_lich_hoat_dong_ngay` CHECK (
    (`hoat_dong` = 1 AND (`gio_bat_dau_sang` IS NOT NULL OR `gio_bat_dau_chieu` IS NOT NULL))
 OR (`hoat_dong` = 0 AND `gio_bat_dau_sang` IS NULL AND `gio_ket_thuc_sang` IS NULL AND `gio_bat_dau_chieu` IS NULL AND `gio_ket_thuc_chieu` IS NULL)
);
ALTER TABLE `yeu_cau_thay_doi_chi_nhanh` ADD CONSTRAINT `chk_yc_chi_nhanh_noi_dung` CHECK (
    JSON_TYPE(`noi_dung_truoc`) = 'OBJECT' AND JSON_LENGTH(`noi_dung_truoc`) > 0 AND JSON_TYPE(`noi_dung_sau`) = 'OBJECT' AND JSON_LENGTH(`noi_dung_sau`) > 0
);
ALTER TABLE `yeu_cau_thay_doi_chi_nhanh` ADD CONSTRAINT `chk_yc_chi_nhanh_xu_ly` CHECK (
    `so_lan_doi_hieu_luc` >= 0 AND (
       (`trang_thai` = 'ChoDuyet' AND `nguoi_duyet_id` IS NULL AND `thoi_diem_duyet` IS NULL AND `ly_do_tu_choi` IS NULL AND `so_ngay_bao_truoc` IS NULL AND `hieu_luc_tu` IS NULL AND `ap_dung_luc` IS NULL AND `nguoi_huy_id` IS NULL AND `thoi_diem_huy` IS NULL AND `ly_do_huy` IS NULL AND `qua_han_luc` IS NULL AND `so_lan_doi_hieu_luc` = 0)
    OR (`trang_thai` = 'DaDuyet' AND `nguoi_duyet_id` IS NOT NULL AND `thoi_diem_duyet` IS NOT NULL AND `ly_do_tu_choi` IS NULL AND `so_ngay_bao_truoc` IS NOT NULL AND `so_ngay_bao_truoc` >= 0 AND `hieu_luc_tu` IS NOT NULL AND `hieu_luc_tu` >= DATE_ADD(`thoi_diem_duyet`, INTERVAL `so_ngay_bao_truoc` DAY) AND (`ap_dung_luc` IS NULL OR `ap_dung_luc` >= `hieu_luc_tu`) AND `nguoi_huy_id` IS NULL AND `thoi_diem_huy` IS NULL AND `ly_do_huy` IS NULL AND (`qua_han_luc` IS NULL OR `qua_han_luc` >= `hieu_luc_tu`))
    OR (`trang_thai` = 'TuChoi' AND `nguoi_duyet_id` IS NOT NULL AND `thoi_diem_duyet` IS NOT NULL AND `ly_do_tu_choi` IS NOT NULL AND `so_ngay_bao_truoc` IS NULL AND `hieu_luc_tu` IS NULL AND `ap_dung_luc` IS NULL AND `nguoi_huy_id` IS NULL AND `thoi_diem_huy` IS NULL AND `ly_do_huy` IS NULL AND `qua_han_luc` IS NULL AND `so_lan_doi_hieu_luc` = 0)
    OR (`trang_thai` = 'DaRut' AND `nguoi_duyet_id` IS NULL AND `thoi_diem_duyet` IS NULL AND `ly_do_tu_choi` IS NULL AND `so_ngay_bao_truoc` IS NULL AND `hieu_luc_tu` IS NULL AND `ap_dung_luc` IS NULL AND `nguoi_huy_id` IS NULL AND `thoi_diem_huy` IS NULL AND `ly_do_huy` IS NULL AND `qua_han_luc` IS NULL AND `so_lan_doi_hieu_luc` = 0)
    OR (`trang_thai` = 'DaHuy' AND `nguoi_duyet_id` IS NOT NULL AND `thoi_diem_duyet` IS NOT NULL AND `ly_do_tu_choi` IS NULL AND `so_ngay_bao_truoc` IS NOT NULL AND `so_ngay_bao_truoc` >= 0 AND `hieu_luc_tu` IS NOT NULL AND `hieu_luc_tu` >= DATE_ADD(`thoi_diem_duyet`, INTERVAL `so_ngay_bao_truoc` DAY) AND `ap_dung_luc` IS NULL AND `nguoi_huy_id` IS NOT NULL AND `thoi_diem_huy` IS NOT NULL AND `ly_do_huy` IS NOT NULL AND CHAR_LENGTH(TRIM(`ly_do_huy`)) >= 1 AND (`qua_han_luc` IS NULL OR `qua_han_luc` >= `hieu_luc_tu`))
    )
);
ALTER TABLE `email_thong_bao` ADD CONSTRAINT `chk_email_thong_bao_ket_qua` CHECK (
    (`trang_thai` = 'ChoGui' AND `da_gui_luc` IS NULL)
 OR (`trang_thai` = 'DaGui' AND `da_gui_luc` IS NOT NULL AND `so_lan_thu` >= 1)
 OR (`trang_thai` = 'ThatBai' AND `da_gui_luc` IS NULL AND `loi_cuoi` IS NOT NULL AND `so_lan_thu` >= 1)
 OR (`trang_thai` = 'BoQua' AND `da_gui_luc` IS NULL)
);
ALTER TABLE `nhac_lich_hen` ADD CONSTRAINT `chk_nhac_lich_hen_moc` CHECK (
    `so_gio_truoc` >= 1
);
ALTER TABLE `nhac_lich_hen` ADD CONSTRAINT `chk_nhac_lich_hen_ket_qua` CHECK (
    (`trang_thai` = 'ChoGui' AND `da_gui_luc` IS NULL)
 OR (`trang_thai` = 'DaGui' AND `da_gui_luc` IS NOT NULL AND `so_lan_thu` >= 1)
 OR (`trang_thai` = 'ThatBai' AND `da_gui_luc` IS NULL AND `loi_cuoi` IS NOT NULL AND `so_lan_thu` >= 1)
);
ALTER TABLE `nhat_ky_hanh_dong` ADD CONSTRAINT `chk_nhat_ky_cap_nhat_cau_hinh` CHECK (
    `hanh_dong` <> 'CapNhatCauHinh'
 OR (`loai_doi_tuong` = 'cau_hinh_he_thong' AND `ma_doi_tuong` = 1 AND `chi_nhanh_id` IS NULL
     AND `chi_tiet_thay_doi` IS NOT NULL AND JSON_TYPE(`chi_tiet_thay_doi`) = 'OBJECT'
     AND JSON_CONTAINS_PATH(`chi_tiet_thay_doi`, 'all', '$.truoc', '$.sau', '$.ly_do')
     AND JSON_TYPE(JSON_EXTRACT(`chi_tiet_thay_doi`, '$.truoc')) = 'OBJECT'
     AND JSON_TYPE(JSON_EXTRACT(`chi_tiet_thay_doi`, '$.sau')) = 'OBJECT'
     AND JSON_LENGTH(JSON_EXTRACT(`chi_tiet_thay_doi`, '$.truoc')) >= 1
     AND JSON_KEYS(JSON_EXTRACT(`chi_tiet_thay_doi`, '$.truoc')) = JSON_KEYS(JSON_EXTRACT(`chi_tiet_thay_doi`, '$.sau'))
     AND JSON_TYPE(JSON_EXTRACT(`chi_tiet_thay_doi`, '$.ly_do')) = 'STRING'
     AND CHAR_LENGTH(TRIM(JSON_UNQUOTE(JSON_EXTRACT(`chi_tiet_thay_doi`, '$.ly_do')))) >= 1)
);
ALTER TABLE `bac_si` ADD CONSTRAINT `chk_bac_si_kinh_nghiem` CHECK (
    `so_nam_kinh_nghiem` >= 0
);
-- Chức danh 7 mức <-> học vị 5 mức. BS_CKI và BS_CKII <-> BS là [đề xuất]; muốn cho bác sĩ CKI/CKII mang học vị ThS thì sửa CHECK này
ALTER TABLE `bac_si` ADD CONSTRAINT `chk_bac_si_chuc_danh_hoc_vi` CHECK (
    (`chuc_danh` IN ('BS', 'BS_CKI', 'BS_CKII') AND `hoc_vi` = 'BS')
 OR (`chuc_danh` = 'ThS_BS' AND `hoc_vi` = 'ThS')
 OR (`chuc_danh` = 'TS_BS' AND `hoc_vi` = 'TS')
 OR (`chuc_danh` = 'PGS_TS_BS' AND `hoc_vi` = 'PGS')
 OR (`chuc_danh` = 'GS_TS_BS' AND `hoc_vi` = 'GS')
);
ALTER TABLE `phu_phi_bac_si` ADD CONSTRAINT `chk_phu_phi_bac_si_gia_tri` CHECK (
    `phu_phi` >= 0 AND `so_nam_kinh_nghiem_tu` >= 0
);
ALTER TABLE `cau_hinh_he_thong` ADD CONSTRAINT `chk_cau_hinh_mot_dong` CHECK (
    `id` = 1
);
-- [đề xuất] miền giá trị tối thiểu; giới hạn trên của từng tham số là [cần điền]
ALTER TABLE `cau_hinh_he_thong` ADD CONSTRAINT `chk_cau_hinh_gia_tri` CHECK (
    `thoi_gian_giu_cho` > 0 AND `thoi_han_phan_hoi_loi_moi` > 0 AND `so_lich_hen_toi_da_moi_ho_so` >= 1 AND `nguong_no_show` >= 1
    AND `so_lan_tu_doi_lich_toi_da` >= 0 AND `so_muc_cho_toi_da` >= 0 AND `check_in_truoc_phut` >= 0 AND `check_in_sau_phut` >= 0
    AND `so_ngay_bao_truoc_doi_gio_lam` >= 0 AND `trong_so_w1` >= 0 AND `trong_so_w2` >= 0
);
ALTER TABLE `cau_hinh_he_thong` ADD CONSTRAINT `chk_cau_hinh_nhac_lich` CHECK (
    JSON_SCHEMA_VALID('{"type":"array","uniqueItems":true,"items":{"type":"integer","minimum":1}}', `thoi_diem_nhac_lich`)
);
ALTER TABLE `thong_tin_phong_kham` ADD CONSTRAINT `chk_phong_kham_mot_dong` CHECK (
    `id` = 1
);

-- ============================================================================
-- TÙY CHỌN (đang tắt): khóa ngoại kép để DB tự chặn bác sĩ nhận dịch vụ mà chi nhánh không cung cấp.
-- Nhóm chọn kiểm tra ở service nên để comment. Nếu bật, khi chuyển chi nhánh phải cập nhật cả 2 cột.
-- ============================================================================
-- ALTER TABLE `bac_si` ADD CONSTRAINT `fk_bac_si_chi_nhanh_dich_vu`
--   FOREIGN KEY (`chi_nhanh_id`, `dich_vu_kham_id`)
--   REFERENCES `chi_nhanh_dich_vu_kham` (`chi_nhanh_id`, `dich_vu_kham_id`);

-- ============================================================================
-- TRUY VẤN MẪU (comment): từ 1 lịch hẹn lần ngược về LỊCH GỐC của chuỗi đổi lịch để lấy giao dịch thanh toán
-- ============================================================================
-- WITH RECURSIVE chuoi AS (
--   SELECT lich_hen_id, lich_hen_truoc_id FROM lich_hen WHERE lich_hen_id = :lich_hen_hien_tai
--   UNION ALL
--   SELECT l.lich_hen_id, l.lich_hen_truoc_id FROM lich_hen l JOIN chuoi c ON l.lich_hen_id = c.lich_hen_truoc_id
-- )
-- SELECT g.* FROM giao_dich_thanh_toan g
-- JOIN chuoi c ON g.lich_hen_id = c.lich_hen_id
-- WHERE c.lich_hen_truoc_id IS NULL;

-- ============================================================================
-- TRUY VẤN MẪU (comment): Quản trị viên Chi nhánh xem Bệnh nhân có ít nhất 1 lịch hẹn (mọi trạng thái) tại chi nhánh mình
-- ============================================================================
-- SELECT t.* FROM tai_khoan t
-- WHERE t.loai_tai_khoan = 'BenhNhan'
--   AND EXISTS (SELECT 1 FROM lich_hen l WHERE l.benh_nhan_id = t.tai_khoan_id AND l.chi_nhanh_id = :chi_nhanh_cua_quan_tri_vien);

-- ============================================================================
-- TRUY VẤN MẪU (comment): liên kết kích hoạt nhân sự còn hợp lệ (sau đó so token băm với ma_bam)
-- ============================================================================
-- SELECT * FROM ma_xac_thuc
-- WHERE ma_xac_thuc_id = :id AND loai = 'KichHoatNhanSu'
--   AND da_gui_luc IS NOT NULL AND thu_hoi_luc IS NULL AND da_dung_luc IS NULL AND het_han_luc > NOW();

-- ============================================================================
-- TRUY VẤN MẪU (comment): giờ mở – đóng TỔNG QUÁT để hiển thị, suy ra từ các khoảng nhận khám (không có cột giờ mở/đóng riêng); tham số :cn
-- Giờ mở = giờ bắt đầu sớm nhất (sáng nếu có, không thì chiều); giờ đóng = giờ kết thúc muộn nhất (chiều nếu có, không thì sáng); ngày nghỉ => NULL
-- ============================================================================
-- SELECT thu_trong_tuan, hoat_dong,
--        COALESCE(gio_bat_dau_sang, gio_bat_dau_chieu) AS gio_mo_hien_thi, COALESCE(gio_ket_thuc_chieu, gio_ket_thuc_sang) AS gio_dong_hien_thi,
--        gio_bat_dau_sang, gio_ket_thuc_sang, gio_bat_dau_chieu, gio_ket_thuc_chieu
-- FROM chi_nhanh_lich_hoat_dong WHERE chi_nhanh_id = :cn ORDER BY thu_trong_tuan;

-- ============================================================================
-- TRUY VẤN MẪU (comment): kiểm tra PHÂN CÔNG một ca (use case Phân công lịch làm việc cho bác sĩ). Tham số: :cn (chi nhánh công tác hiện tại), :ngay, :ca.
-- Mã trả về: ChuaKhaiBao = chưa khai báo lịch của thứ đó; NgayNghi; CaKhongTonTai = ngày hoạt động nhưng không có khoảng cho ca đó (CaToi luôn thuộc nhóm này); HopLe.
-- Thao tác Cả ngày = chạy 2 lần (CaSang, CaChieu), chỉ hợp lệ khi cả hai trả về HopLe.
-- ============================================================================
-- SELECT CASE
--          WHEN l.chi_nhanh_id IS NULL THEN 'ChuaKhaiBao'
--          WHEN l.hoat_dong = 0 THEN 'NgayNghi'
--          WHEN :ca = 'CaSang' AND l.gio_bat_dau_sang IS NOT NULL THEN 'HopLe'
--          WHEN :ca = 'CaChieu' AND l.gio_bat_dau_chieu IS NOT NULL THEN 'HopLe'
--          ELSE 'CaKhongTonTai' END AS ket_qua, l.gio_bat_dau_sang, l.gio_ket_thuc_sang, l.gio_bat_dau_chieu, l.gio_ket_thuc_chieu
-- FROM (SELECT 1) x
-- LEFT JOIN chi_nhanh_lich_hoat_dong l ON l.chi_nhanh_id = :cn AND l.thu_trong_tuan = WEEKDAY(:ngay) + 1;

-- ============================================================================
-- TRUY VẤN MẪU (comment): kiểm tra MỘT khung giờ với khoảng nhận khám của chi nhánh (service dùng khi sinh/tính khung giờ trống, giữ chỗ, đặt lịch, đổi lịch)
-- Tham số: :cn, :ngay_gio = thời điểm bắt đầu, :thoi_luong_phut, :ca = lich_lam_viec.ca của khung giờ. Khung giờ phải nằm TRỌN trong khoảng của ca (biên hai đầu hợp lệ).
-- Mã trả về: ChuaKhaiBao; NgayNghi; CaKhongTonTai (ca không có khoảng, kể cả CaToi); NgoaiGioHoatDong (ngoài khoảng, xuyên giờ nghỉ trưa hoặc vượt giờ kết thúc); HopLe.
-- ============================================================================
-- SELECT CASE
--          WHEN l.chi_nhanh_id IS NULL THEN 'ChuaKhaiBao'
--          WHEN l.hoat_dong = 0 THEN 'NgayNghi'
--          WHEN :ca = 'CaSang' AND l.gio_bat_dau_sang IS NOT NULL AND TIME(:ngay_gio) >= l.gio_bat_dau_sang
--               AND ADDTIME(TIME(:ngay_gio), SEC_TO_TIME(:thoi_luong_phut * 60)) <= l.gio_ket_thuc_sang THEN 'HopLe'
--          WHEN :ca = 'CaChieu' AND l.gio_bat_dau_chieu IS NOT NULL AND TIME(:ngay_gio) >= l.gio_bat_dau_chieu
--               AND ADDTIME(TIME(:ngay_gio), SEC_TO_TIME(:thoi_luong_phut * 60)) <= l.gio_ket_thuc_chieu THEN 'HopLe'
--          WHEN (:ca = 'CaSang' AND l.gio_bat_dau_sang IS NULL) OR (:ca = 'CaChieu' AND l.gio_bat_dau_chieu IS NULL) OR :ca NOT IN ('CaSang', 'CaChieu') THEN 'CaKhongTonTai'
--          ELSE 'NgoaiGioHoatDong' END AS ket_qua, l.gio_bat_dau_sang, l.gio_ket_thuc_sang, l.gio_bat_dau_chieu, l.gio_ket_thuc_chieu
-- FROM (SELECT 1) x
-- LEFT JOIN chi_nhanh_lich_hoat_dong l ON l.chi_nhanh_id = :cn AND l.thu_trong_tuan = WEEKDAY(:ngay_gio) + 1;

-- ============================================================================
-- TRUY VẤN MẪU (comment): lịch hẹn bị ảnh hưởng nếu đổi lịch hoạt động của MỘT thứ (chạy lúc đề xuất với :tu_luc = NOW(), chạy lại lúc duyệt với :tu_luc = hieu_luc_tu)
-- Tham số: :cn, :thu (1-7), :hoat_dong_moi (0/1), :bd_sang_moi, :kt_sang_moi, :bd_chieu_moi, :kt_chieu_moi (NULL khi khoảng đó không còn), :tu_luc.
-- Bị ảnh hưởng khi thứ chuyển nghỉ, hoặc [thoi_gian, thoi_gian + thời lượng] không còn nằm TRỌN trong khoảng mới ứng với ca của lịch (khoảng bị bỏ, bị thu hẹp hoặc rơi vào giờ nghỉ mới).
-- ============================================================================
-- SELECT lh.lich_hen_id, lh.benh_nhan_id, lh.thoi_gian,
--        IF(:hoat_dong_moi = 0, 'NgayNghi', 'NgoaiGioHoatDong') AS ly_do_anh_huong
-- FROM lich_hen lh
-- JOIN dich_vu_kham d ON d.dich_vu_kham_id = lh.dich_vu_kham_id
-- JOIN khung_gio kg ON kg.khung_gio_id = lh.khung_gio_id
-- JOIN lich_lam_viec v ON v.lich_lam_viec_id = kg.lich_lam_viec_id
-- WHERE lh.chi_nhanh_id = :cn AND lh.trang_thai IN ('ChoThanhToan', 'DaXacNhan') AND lh.thoi_gian >= :tu_luc
--   AND WEEKDAY(lh.thoi_gian) + 1 = :thu
--   AND (:hoat_dong_moi = 0 OR NOT COALESCE(
--       (v.ca = 'CaSang' AND TIME(lh.thoi_gian) >= :bd_sang_moi AND ADDTIME(TIME(lh.thoi_gian), SEC_TO_TIME(d.thoi_luong * 60)) <= :kt_sang_moi)
--       OR (v.ca = 'CaChieu' AND TIME(lh.thoi_gian) >= :bd_chieu_moi AND ADDTIME(TIME(lh.thoi_gian), SEC_TO_TIME(d.thoi_luong * 60)) <= :kt_chieu_moi), 0));

-- ============================================================================
-- TRUY VẤN MẪU (comment): ca làm việc TƯƠNG LAI không còn khoảng tương ứng khi đổi lịch hoạt động của MỘT thứ (liệt kê cho người duyệt; cùng tham số với truy vấn trên)
-- ============================================================================
-- SELECT v.lich_lam_viec_id, v.bac_si_id, v.ngay, v.ca, 'CaKhongTonTai' AS ly_do_anh_huong
-- FROM lich_lam_viec v
-- WHERE v.chi_nhanh_id = :cn AND v.ngay >= DATE(:tu_luc) AND WEEKDAY(v.ngay) + 1 = :thu
--   AND (:hoat_dong_moi = 0 OR (v.ca = 'CaSang' AND :bd_sang_moi IS NULL) OR (v.ca = 'CaChieu' AND :bd_chieu_moi IS NULL) OR v.ca NOT IN ('CaSang', 'CaChieu'));

-- ============================================================================
-- TRUY VẤN MẪU (comment): khung giờ ConTrong nằm ngoài lịch hoạt động mới của MỘT thứ (liệt kê cho người duyệt; cùng tham số với truy vấn lịch hẹn bị ảnh hưởng)
-- ============================================================================
-- SELECT kg.khung_gio_id, kg.ngay_gio, v.bac_si_id, v.ca
-- FROM khung_gio kg
-- JOIN lich_lam_viec v ON v.lich_lam_viec_id = kg.lich_lam_viec_id
-- JOIN bac_si b ON b.tai_khoan_id = v.bac_si_id
-- JOIN dich_vu_kham d ON d.dich_vu_kham_id = b.dich_vu_kham_id
-- WHERE v.chi_nhanh_id = :cn AND kg.trang_thai = 'ConTrong' AND kg.ngay_gio >= :tu_luc AND WEEKDAY(kg.ngay_gio) + 1 = :thu
--   AND (:hoat_dong_moi = 0 OR NOT COALESCE(
--       (v.ca = 'CaSang' AND TIME(kg.ngay_gio) >= :bd_sang_moi AND ADDTIME(TIME(kg.ngay_gio), SEC_TO_TIME(d.thoi_luong * 60)) <= :kt_sang_moi)
--       OR (v.ca = 'CaChieu' AND TIME(kg.ngay_gio) >= :bd_chieu_moi AND ADDTIME(TIME(kg.ngay_gio), SEC_TO_TIME(d.thoi_luong * 60)) <= :kt_chieu_moi), 0));

-- ============================================================================
-- TRUY VẤN MẪU (comment): lịch hẹn bị ảnh hưởng nếu BỎ MỘT dịch vụ khỏi chi nhánh (:cn, :dich_vu_kham_id, :tu_luc)
-- ============================================================================
-- SELECT lh.lich_hen_id, lh.benh_nhan_id, lh.thoi_gian, 'BoDichVu' AS ly_do_anh_huong
-- FROM lich_hen lh
-- WHERE lh.chi_nhanh_id = :cn AND lh.dich_vu_kham_id = :dich_vu_kham_id AND lh.trang_thai IN ('ChoThanhToan', 'DaXacNhan') AND lh.thoi_gian >= :tu_luc;

-- ============================================================================
-- TRUY VẤN MẪU (comment): chi nhánh chưa đủ 7 dòng lịch hoạt động (phải rỗng trước khi nhận phân công/đặt lịch)
-- ============================================================================
-- SELECT c.chi_nhanh_id, c.ten FROM chi_nhanh c
-- WHERE (SELECT COUNT(*) FROM chi_nhanh_lich_hoat_dong l WHERE l.chi_nhanh_id = c.chi_nhanh_id) <> 7;

-- ============================================================================
-- TRUY VẤN MẪU (comment): đếm lịch hẹn đang hoạt động của MỘT hồ sơ đi khám và so với giới hạn cấu hình (dùng lúc đặt lịch, trong cùng giao dịch với việc tạo lịch hẹn)
-- Tham số: :benh_nhan_id, :ho_so_nguoi_than_id (NULL = bản thân; bắt buộc so sánh bằng <=>). "Đang hoạt động" = ChoThanhToan, DaXacNhan, DaTiepDon (nhóm đã chốt 03/11/2026, PLAN patient Q12).
-- da_cham_gioi_han = 1 => từ chối; NULL (chưa có dòng cấu hình) => cũng từ chối (fail-closed), không coi là chưa chạm giới hạn.
-- ============================================================================
-- SELECT COUNT(*) AS so_lich_dang_hoat_dong,
--        COUNT(*) >= (SELECT so_lich_hen_toi_da_moi_ho_so FROM cau_hinh_he_thong WHERE id = 1) AS da_cham_gioi_han
-- FROM lich_hen
-- WHERE benh_nhan_id = :benh_nhan_id AND ho_so_nguoi_than_id <=> :ho_so_nguoi_than_id
--   AND trang_thai IN ('ChoThanhToan', 'DaXacNhan', 'DaTiepDon');

-- ============================================================================
-- TRUY VẤN MẪU (comment): hồ sơ đi khám đang vượt giới hạn hiện hành (kiểm tra sau khi đổi nghĩa/giá trị cấu hình hoặc sau migration; lịch hẹn cũ giữ nguyên, giới hạn chỉ chặn lần đặt mới)
-- ============================================================================
-- SELECT benh_nhan_id, ho_so_nguoi_than_id, COUNT(*) AS so_lich_dang_hoat_dong
-- FROM lich_hen WHERE trang_thai IN ('ChoThanhToan', 'DaXacNhan', 'DaTiepDon')
-- GROUP BY benh_nhan_id, ho_so_nguoi_than_id
-- HAVING COUNT(*) > (SELECT so_lich_hen_toi_da_moi_ho_so FROM cau_hinh_he_thong WHERE id = 1);

-- ============================================================================
-- TRUY VẤN MẪU (comment): mốc nhắc lịch ĐẾN HẠN (mỗi mốc của mỗi lịch hẹn DaXacNhan, chưa tới giờ hẹn, chưa có dòng hoặc đang chờ thử lại)
-- Tham số: :bay_gio (service truyền NOW()); :cua_so_tre_phut = lịch hẹn đạt mốc trễ tối đa bao lâu vẫn còn gửi (đã chốt 10 phút, notification Q2);
--   :so_lan_thu_toi_da, :khoang_cach_thu_lai_phut = số lần thử và khoảng cách thử lại (đã chốt 3 lần GỒM lần đầu, cách 5 phút, notification Q3).
-- Mã thật (notification B3) tách thành một câu cho mỗi mốc theo khoảng hẹp trên thoi_gian và tạo dòng bằng INSERT thường + bắt 1062 (quy tắc 41); câu dưới chỉ để minh hoạ.
-- Mốc đã DaGui không bao giờ xuất hiện lại. Dòng ChoGui = đã tạo nhưng chưa có worker nhận (vd. worker chết); luôn được nhặt lại, việc nhận vẫn qua UPDATE có điều kiện.
-- ============================================================================
-- SELECT lh.lich_hen_id, m.so_gio_truoc, IFNULL(n.so_lan_thu, 0) AS so_lan_thu
-- FROM cau_hinh_he_thong c
-- CROSS JOIN JSON_TABLE(c.thoi_diem_nhac_lich, '$[*]' COLUMNS (so_gio_truoc INT PATH '$')) m
-- JOIN lich_hen lh ON lh.trang_thai = 'DaXacNhan' AND lh.thoi_gian > :bay_gio AND DATE_SUB(lh.thoi_gian, INTERVAL m.so_gio_truoc HOUR) <= :bay_gio
-- LEFT JOIN nhac_lich_hen n ON n.lich_hen_id = lh.lich_hen_id AND n.so_gio_truoc = m.so_gio_truoc
-- WHERE c.id = 1
--   AND ((n.lich_hen_id IS NULL AND DATE_SUB(lh.thoi_gian, INTERVAL m.so_gio_truoc HOUR) >= DATE_SUB(:bay_gio, INTERVAL :cua_so_tre_phut MINUTE))
--     OR n.trang_thai = 'ChoGui'
--     OR (n.trang_thai = 'ThatBai' AND n.so_lan_thu < :so_lan_thu_toi_da AND n.lan_thu_cuoi_luc <= DATE_SUB(:bay_gio, INTERVAL :khoang_cach_thu_lai_phut MINUTE)));

-- ============================================================================
-- TRUY VẤN MẪU (comment): PHỤ PHÍ hiện hành của một bác sĩ (dùng lúc hiển thị giá khám và lúc đặt lịch để ghi gia_snapshot)
-- Tham số: :bac_si_id. Dòng ap_dung = 0 bị loại; lấy mốc so_nam_kinh_nghiem_tu LỚN NHẤT không vượt số năm kinh nghiệm; không có dòng phù hợp thì 0.
-- Giá chốt: lich_hen.gia_snapshot = dich_vu_kham.gia_mac_dinh (dịch vụ khám chính của bác sĩ) + phu_phi, tính MỘT lần lúc đặt, không tính lại cho lịch đã có.
-- ============================================================================
-- SELECT b.tai_khoan_id, IFNULL((SELECT p.phu_phi FROM phu_phi_bac_si p
--                                WHERE p.chuc_danh = b.chuc_danh AND p.ap_dung = 1 AND p.so_nam_kinh_nghiem_tu <= b.so_nam_kinh_nghiem
--                                ORDER BY p.so_nam_kinh_nghiem_tu DESC LIMIT 1), 0) AS phu_phi
-- FROM bac_si b WHERE b.tai_khoan_id = :bac_si_id;

-- ============================================================================
-- TRUY VẤN MẪU (comment): THU TIỀN MẶT TẠI QUẦY, bước 1 — Lễ tân của PHIÊN ĐĂNG NHẬP có đúng chi nhánh của lịch hẹn không
-- Tham số: :le_tan_phien (lấy từ phiên đăng nhập, không nhận từ giao diện), :lich_hen_hien_tai. 0 dòng = từ chối (Lễ tân khác chi nhánh hoặc không còn hoạt động).
-- ============================================================================
-- SELECT lt.tai_khoan_id AS le_tan_dung_chi_nhanh
-- FROM le_tan lt
-- JOIN tai_khoan t ON t.tai_khoan_id = lt.tai_khoan_id AND t.trang_thai = 'DangHoatDong'
-- JOIN lich_hen lh ON lh.chi_nhanh_id = lt.chi_nhanh_id
-- WHERE lt.tai_khoan_id = :le_tan_phien AND lh.lich_hen_id = :lich_hen_hien_tai;

-- ============================================================================
-- TRUY VẤN MẪU (comment): THU TIỀN MẶT TẠI QUẦY, bước 2 — sau START TRANSACTION, KHÓA dòng lịch hẹn TRƯỚC khi đọc tổng đã trả
-- Hai thao tác thu đồng thời hoặc gửi lại cùng yêu cầu: lượt đến sau chờ ở đây rồi thấy trạng thái mới. Không đọc tổng đã trả bằng truy vấn không khóa TRƯỚC câu này (ảnh chụp cũ).
-- ============================================================================
-- SELECT lich_hen_id, trang_thai, chi_nhanh_id, gia_snapshot FROM lich_hen WHERE lich_hen_id = :lich_hen_hien_tai FOR UPDATE;

-- ============================================================================
-- TRUY VẤN MẪU (comment): THU TIỀN MẶT TẠI QUẦY, bước 3 — tổng đã thanh toán thành công của LỊCH GỐC và số còn phải thu (dùng lại để kiểm tra lần cuối)
-- Tham số: :lich_hen_hien_tai. con_phai_thu <= 0 thì KHÔNG tạo giao dịch tiền mặt (tiếp đón theo luồng Cập nhật trạng thái lịch hẹn).
-- ============================================================================
-- WITH RECURSIVE chuoi AS (
--   SELECT lich_hen_id, lich_hen_truoc_id FROM lich_hen WHERE lich_hen_id = :lich_hen_hien_tai
--   UNION ALL
--   SELECT l.lich_hen_id, l.lich_hen_truoc_id FROM lich_hen l JOIN chuoi c ON l.lich_hen_id = c.lich_hen_truoc_id
-- )
-- SELECT lh.lich_hen_id, lh.trang_thai, lh.gia_snapshot, goc.lich_hen_id AS lich_goc_id,
--        IFNULL(SUM(g.so_tien), 0) AS da_thanh_toan,
--        lh.gia_snapshot - IFNULL(SUM(g.so_tien), 0) AS con_phai_thu
-- FROM lich_hen lh
-- JOIN chuoi goc ON goc.lich_hen_truoc_id IS NULL
-- LEFT JOIN giao_dich_thanh_toan g ON g.lich_hen_id = goc.lich_hen_id AND g.loai = 'ThanhToanLichHen' AND g.trang_thai = 'ThanhCong'
-- WHERE lh.lich_hen_id = :lich_hen_hien_tai
-- GROUP BY lh.lich_hen_id, lh.trang_thai, lh.gia_snapshot, goc.lich_hen_id;

-- ============================================================================
-- TRUY VẤN MẪU (comment): THU TIỀN MẶT TẠI QUẦY, bước 4 — ghi giao dịch tiền mặt, CHỈ khi lịch vẫn DaXacNhan và còn phải thu
-- Tham số: :lich_goc_id và :da_thanh_toan (từ bước 3), :le_tan_phien, :lich_hen_hien_tai. Số dòng ảnh hưởng (ROW_COUNT) = 0 thì ROLLBACK, không ghi gì.
-- ============================================================================
-- INSERT INTO giao_dich_thanh_toan (lich_hen_id, loai, phuong_thuc, so_tien, trang_thai, nguoi_thu_id, thoi_diem_tao)
-- SELECT :lich_goc_id, 'ThanhToanLichHen', 'TienMatTaiQuay', lh.gia_snapshot - :da_thanh_toan, 'ThanhCong', :le_tan_phien, NOW()
-- FROM lich_hen lh
-- WHERE lh.lich_hen_id = :lich_hen_hien_tai AND lh.trang_thai = 'DaXacNhan' AND lh.gia_snapshot > :da_thanh_toan;

-- ============================================================================
-- TRUY VẤN MẪU (comment): THU TIỀN MẶT TẠI QUẦY, bước 5 — chuyển DaTiepDon trong CÙNG giao dịch, sau khi bước 3 chạy lại cho thấy con_phai_thu <= 0
-- Phải ảnh hưởng đúng 1 dòng; khác 1 thì ROLLBACK cả giao dịch tiền mặt ở bước 4.
-- ============================================================================
-- UPDATE lich_hen SET trang_thai = 'DaTiepDon' WHERE lich_hen_id = :lich_hen_hien_tai AND trang_thai = 'DaXacNhan';

-- ============================================================================
-- TRUY VẤN MẪU (comment): TẠO LỊCH HẸN (booking B8), bước 1 — khóa theo THỨ TỰ CỐ ĐỊNH trong MỘT giao dịch READ COMMITTED
-- Thứ tự khóa toàn cục (từ ngoài vào trong; luồng ghi nào cũng chỉ xin theo chiều này, bỏ qua tầng không cần): tai_khoan (1) -> benh_nhan (2) -> ho_so_nguoi_than (3) -> bac_si (4)
-- -> khung_gio (5) -> lich_hen THEO KHÓA CHÍNH lich_hen_id hoặc ma_lich_hen (6; KHÔNG BAO GIỜ WHERE khung_gio_id = ? FOR UPDATE: deadlock với gỡ ca của bác sĩ) -> giao_dich_thanh_toan, vi_noi_bo, bảng chỉ-thêm (7).
-- Tạo lịch hẹn xin tầng 2, 3 (chỉ khi đặt cho người thân), 4 (FOR SHARE) và 5; mọi kiểm tra (no-show, hồ sơ còn hiệu lực, trạng thái khung giờ, bác sĩ khả dụng, giờ nhận khám, nghỉ phép,
-- số lịch tối đa, trùng giờ) chạy SAU các khóa này. Tham số: :benh_nhan_id, :ho_so_nguoi_than_id, :bac_si_id (suy từ khung giờ), :khung_gio_id.
-- ============================================================================
-- SELECT khoa_dat_lich_do_no_show FROM benh_nhan WHERE tai_khoan_id = :benh_nhan_id FOR UPDATE;
-- SELECT trang_thai_hieu_luc FROM ho_so_nguoi_than WHERE ho_so_nguoi_than_id = :ho_so_nguoi_than_id AND benh_nhan_id = :benh_nhan_id FOR UPDATE;
-- SELECT chi_nhanh_id, dich_vu_kham_id FROM bac_si WHERE tai_khoan_id = :bac_si_id FOR SHARE;
-- SELECT khung_gio_id, lich_lam_viec_id, ngay_gio, trang_thai, giu_cho_den FROM khung_gio WHERE khung_gio_id = :khung_gio_id FOR UPDATE;

-- ============================================================================
-- TRUY VẤN MẪU (comment): TẠO LỊCH HẸN (booking B8), bước 2 — chèn lịch hẹn và giữ chỗ khung giờ (cùng giao dịch với bước 1)
-- bac_si_id, chi_nhanh_id, dich_vu_kham_id, thoi_gian lấy từ khung giờ và bác sĩ đọc DƯỚI khóa (không từ client). :han = toSecond(now) + cau_hinh_he_thong.thoi_gian_giu_cho phút: MỘT giá trị cho cả
-- han_thanh_toan và khung_gio.giu_cho_den. Cọc > 0: trang_thai = 'ChoThanhToan', han_thanh_toan = :han. Cọc 0đ: trang_thai = 'DaXacNhan' (INSERT thẳng), han_thanh_toan = NULL, chinh_sach_hoan_snapshot = NULL.
-- chinh_sach_hoan_snapshot là CHUỖI JSON (mảng truyền thẳng bị MySQL từ chối), sắp giảm dần theo so_gio_truoc_toi_thieu; cọc > 0 chưa có mốc ghi '[]'; cọc 0đ ghi SQL NULL, không ghi chuỗi 'null'.
-- Lỗi 1062: khóa lich_hen.ma_lich_hen => sinh mã khác rồi chèn lại (tối đa 5 lần chèn); khóa lich_hen.khung_gio_dang_giu => khung giờ đã có lịch còn hiệu lực (KHUNG_GIO_DA_DAT), hoàn tác cả giao dịch.
-- ============================================================================
-- INSERT INTO lich_hen (ma_lich_hen, khung_gio_id, benh_nhan_id, ho_so_nguoi_than_id, bac_si_id, chi_nhanh_id, dich_vu_kham_id, thoi_gian, gia_snapshot, tien_coc_snapshot, chinh_sach_hoan_snapshot, trang_thai, han_thanh_toan, ly_do_kham, thoi_diem_tao)
-- VALUES (:ma_lich_hen, :khung_gio_id, :benh_nhan_id, :ho_so_nguoi_than_id, :bac_si_id, :chi_nhanh_id, :dich_vu_kham_id, :ngay_gio, :gia_ap_dung, :muc_dat_coc, :chinh_sach_json_hoac_null, :trang_thai, :han_hoac_null, :ly_do_kham_hoac_null, :now);
-- UPDATE khung_gio SET trang_thai = 'DangGiuCho', giu_cho_den = :han WHERE khung_gio_id = :khung_gio_id AND trang_thai = 'ConTrong';   -- phải ảnh hưởng đúng 1 dòng
-- UPDATE khung_gio SET trang_thai = 'DaDat', giu_cho_den = NULL WHERE khung_gio_id = :khung_gio_id AND trang_thai = 'DangGiuCho';   -- chỉ cọc 0đ (cùng giao dịch); cọc > 0 do bước xác nhận thanh toán làm

-- ============================================================================
-- TRUY VẤN MẪU (comment): TẠO LỊCH HẸN (booking B8) — hết hạn LƯỜI của khung giờ DangGiuCho đã quá hạn (giu_cho_den <= :now), chạy sau bước 1 và TRƯỚC bước 2
-- Tìm lịch đang giữ khung giờ bằng ĐỌC THƯỜNG (đang dưới khóa khung_gio), rồi khóa lịch đó THEO KHÓA CHÍNH, kiểm lại còn ChoThanhToan và han_thanh_toan <= :now, huỷ, rồi đặt khung giờ về ConTrong (có điều kiện giu_cho_den).
-- ============================================================================
-- SELECT lich_hen_id FROM lich_hen WHERE khung_gio_dang_giu = :khung_gio_id;
-- SELECT trang_thai, han_thanh_toan FROM lich_hen WHERE lich_hen_id = :lich_hen_id FOR UPDATE;
-- UPDATE lich_hen SET trang_thai = 'DaHuy', thoi_diem_huy = :now, ly_do_huy = 'Hết thời gian giữ chỗ' WHERE lich_hen_id = :lich_hen_id AND trang_thai = 'ChoThanhToan';
-- UPDATE khung_gio SET trang_thai = 'ConTrong', giu_cho_den = NULL WHERE khung_gio_id = :khung_gio_id AND trang_thai = 'DangGiuCho' AND giu_cho_den <=> :giu_cho_den_da_doc;

-- ============================================================================
-- TRUY VẤN MẪU (comment): tra lịch hẹn theo mã công khai (cột utf8mb4_unicode_ci: không phân biệt hoa thường, dấu, khoảng trắng cuối; service chuẩn hoá chữ hoa trước khi tra)
-- ============================================================================
-- SELECT lich_hen_id, trang_thai FROM lich_hen WHERE ma_lich_hen = :ma_lich_hen;

-- ============================================================================
-- TRUY VẤN MẪU (comment): HUỶ LỊCH HẸN dùng chung (booking B10) — MỘT giao dịch READ COMMITTED; thứ tự khóa: khung_gio (5) rồi lich_hen THEO KHÓA CHÍNH (6)
-- (KHÔNG BAO GIỜ WHERE khung_gio_id = ? FOR UPDATE: deadlock 1213 với gỡ ca của bác sĩ, doctor M12). Bệnh nhân, Lễ tân, Quản trị viên override và hệ thống (bác sĩ nghỉ phép) đi CÙNG chuỗi:
-- đọc thường theo ma_lich_hen để biết lich_hen_id và khung_gio_id (cột bất biến), rồi khóa, rồi KIỂM LẠI sở hữu/phạm vi và trạng thái dưới khóa (ma trận trạng thái 5.2 theo vai trò).
-- ============================================================================
-- SELECT lich_hen_id, khung_gio_id, benh_nhan_id, chi_nhanh_id, trang_thai FROM lich_hen WHERE ma_lich_hen = :ma_lich_hen;
-- SELECT khung_gio_id, trang_thai, giu_cho_den FROM khung_gio WHERE khung_gio_id = :khung_gio_id FOR UPDATE;
-- SELECT benh_nhan_id, chi_nhanh_id, trang_thai, thoi_gian, chinh_sach_hoan_snapshot FROM lich_hen WHERE lich_hen_id = :lich_hen_id FOR UPDATE;
-- UPDATE lich_hen SET trang_thai = 'DaHuy', thoi_diem_huy = :now, ly_do_huy = :ly_do WHERE lich_hen_id = :lich_hen_id AND trang_thai = :trang_thai_nguon_da_doc;   -- đúng 1 dòng
-- UPDATE khung_gio SET trang_thai = 'ConTrong', giu_cho_den = NULL WHERE khung_gio_id = :khung_gio_id AND trang_thai = :DangGiuCho_hoac_DaDat AND giu_cho_den <=> :giu_cho_den_da_doc;   -- DangGiuCho khi lịch ChoThanhToan, DaDat (giu_cho_den NULL) với các trạng thái còn lại

-- ============================================================================
-- TRUY VẤN MẪU (comment): MỐC HOÀN áp dụng khi Bệnh nhân hay Lễ tân huỷ lúc :now (booking B10; RefundCalculator đọc CHỈ chinh_sach_hoan_snapshot của lịch, không đọc moc_hoan_tien hiện hành: không hồi tố)
-- Lấy mốc có so_gio_truoc_toi_thieu LỚN NHẤT mà thời gian còn lại >= số giờ x 3600 giây (nửa đóng: đúng 24 giờ được mốc 24); đã quá giờ hẹn (thoi_gian < :now) hoặc không mốc nào: không có dòng = 0%.
-- Tiền hoàn = số tiền ĐÃ THU x ty_le_hoan / 100, làm tròn XUỐNG 0,01 (ứng dụng tính bằng BigInt đơn vị 0,01, không số thực). Quản trị viên override và bác sĩ nghỉ phép: 100%, bỏ qua bậc.
-- ============================================================================
-- SELECT m.so_gio_truoc_toi_thieu, m.ty_le_hoan
--   FROM lich_hen lh,
--        JSON_TABLE(lh.chinh_sach_hoan_snapshot, '$[*]' COLUMNS (so_gio_truoc_toi_thieu INT PATH '$.so_gio_truoc_toi_thieu', ty_le_hoan INT PATH '$.ty_le_hoan')) AS m
--  WHERE lh.ma_lich_hen = :ma_lich_hen AND lh.thoi_gian >= :now
--    AND TIMESTAMPDIFF(SECOND, :now, lh.thoi_gian) >= m.so_gio_truoc_toi_thieu * 3600
--  ORDER BY m.so_gio_truoc_toi_thieu DESC LIMIT 1;

-- ============================================================================
-- TRUY VẤN MẪU (comment): LỄ TÂN TIẾP ĐÓN (booking B12; cùng hàm checkIn với thu tiền mặt tại quầy của payment) — chỉ khóa lich_hen THEO KHÓA CHÍNH (6); KHÔNG khóa khung_gio, KHÔNG khóa benh_nhan, không thông báo.
-- Kiểm LẠI phạm vi chi nhánh, trạng thái, cửa sổ tiếp đón (quy tắc 40: thoi_gian - check_in_truoc_phut <= :now <= thoi_gian + check_in_sau_phut) và còn phải thu = 0 DƯỚI khóa, rồi UPDATE có điều kiện nguồn.
-- Người gọi payment: gọi checkIn TRƯỚC mọi INSERT vào bảng có khóa ngoại tới lich_hen, hoặc sau khi đã SELECT ... FOR UPDATE hàng lich_hen (ghi bảng con trước rồi mới khóa X: hai lần thu tiền cùng một lịch deadlock 1213).
-- ============================================================================
-- SELECT benh_nhan_id, chi_nhanh_id, trang_thai, thoi_gian, chinh_sach_hoan_snapshot FROM lich_hen WHERE lich_hen_id = :lich_hen_id FOR UPDATE;
-- UPDATE lich_hen SET trang_thai = 'DaTiepDon' WHERE lich_hen_id = :lich_hen_id AND trang_thai = 'DaXacNhan';   -- đúng 1 dòng

-- ============================================================================
-- TRUY VẤN MẪU (comment): ĐÁNH VẮNG MẶT một lịch (booking B12; cùng hàm markNoShow cho Lễ tân, job tự Vắng mặt B13 và Quản trị viên override B14) — MỘT giao dịch READ COMMITTED;
-- thứ tự khóa: benh_nhan (2) rồi lich_hen THEO KHÓA CHÍNH (6); KHÔNG khóa khung_gio (khung giờ giữ DaDat). benh_nhan_id là tài khoản ĐẶT, kể cả lịch của hồ sơ người thân (Q14).
-- Lưu ý đã đo: mọi UPDATE lich_hen SET trang_thai xin NGẦM khóa S trên hàng benh_nhan của chủ lịch (chỉ mục khóa ngoại lich_hen_index_9 có cột trang_thai) nên có thể deadlock 1213 với đổi trạng thái của CÙNG lịch; thử lại ≤ 2 lần.
-- ============================================================================
-- SELECT benh_nhan_id, chi_nhanh_id FROM lich_hen WHERE lich_hen_id = :lich_hen_id;   -- đọc thường, cột bất biến
-- SELECT so_lan_no_show, khoa_dat_lich_do_no_show FROM benh_nhan WHERE tai_khoan_id = :benh_nhan_id FOR UPDATE;
-- SELECT benh_nhan_id, chi_nhanh_id, trang_thai, thoi_gian, chinh_sach_hoan_snapshot FROM lich_hen WHERE lich_hen_id = :lich_hen_id FOR UPDATE;
-- UPDATE lich_hen SET trang_thai = 'VangMat' WHERE lich_hen_id = :lich_hen_id AND trang_thai = :trang_thai_nguon_da_doc;   -- đúng 1 dòng
-- UPDATE benh_nhan SET so_lan_no_show = so_lan_no_show + 1 WHERE tai_khoan_id = :benh_nhan_id;
-- SELECT so_lan_no_show, khoa_dat_lich_do_no_show FROM benh_nhan WHERE tai_khoan_id = :benh_nhan_id;
-- UPDATE benh_nhan SET khoa_dat_lich_do_no_show = 1 WHERE tai_khoan_id = :benh_nhan_id AND khoa_dat_lich_do_no_show = 0;   -- chỉ khi số mới >= nguong_no_show và cờ đang tắt; ROW_COUNT 1 = vừa khóa

-- ============================================================================
-- TRUY VẤN MẪU (comment): GHI VÀ SỬA HỒ SƠ KHÁM của Bác sĩ (doctor-exam B2) — MỘT giao dịch READ COMMITTED; thứ tự khóa: lich_hen THEO KHÓA CHÍNH (6) rồi ho_so_kham THEO lich_hen_id (6b); KHÔNG khóa khung_gio.
-- Đọc thường lịch theo mã và bac_si_id = tài khoản trong token NGOÀI giao dịch để lấy lich_hen_id; SAU khi khóa KIỂM LẠI bác sĩ, trạng thái (chỉ DaTiepDon hoặc HoanThanh) và ngày tái khám (không trước ngày khám, không quá 365 ngày sau).
-- Chưa có dòng ho_so_kham thì INSERT (cap_nhat_lan_cuoi = :now cắt giây); có dòng thì so token cap_nhat_lan_cuoi người dùng đã thấy rồi UPDATE (cap_nhat_lan_cuoi = max(:now, cũ + 1 giây)); nhật ký SuaGhiChuKham chỉ khi lịch HoanThanh và đã có dòng hồ sơ.
-- ============================================================================
-- SELECT bac_si_id, trang_thai, chi_nhanh_id, DATE_FORMAT(thoi_gian, '%Y-%m-%d') AS ngay_kham FROM lich_hen WHERE lich_hen_id = :lich_hen_id FOR UPDATE;
-- SELECT ho_so_kham_id, trieu_chung, chan_doan_so_bo, huong_xu_ly, DATE_FORMAT(ngay_tai_kham_du_kien, '%Y-%m-%d') AS ngay_tai_kham_du_kien, cap_nhat_lan_cuoi FROM ho_so_kham WHERE lich_hen_id = :lich_hen_id FOR UPDATE;
-- INSERT INTO ho_so_kham (lich_hen_id, trieu_chung, chan_doan_so_bo, huong_xu_ly, ngay_tai_kham_du_kien, cap_nhat_lan_cuoi) VALUES (:lich_hen_id, :trieu_chung, :chan_doan_so_bo, :huong_xu_ly, :ngay_tai_kham_hoac_null, :now);
-- UPDATE ho_so_kham SET trieu_chung = :trieu_chung, chan_doan_so_bo = :chan_doan_so_bo, huong_xu_ly = :huong_xu_ly, ngay_tai_kham_du_kien = :ngay_tai_kham_hoac_null, cap_nhat_lan_cuoi = :moc_moi WHERE ho_so_kham_id = :ho_so_kham_id;

-- ============================================================================
-- TRUY VẤN MẪU (comment): GỬI ĐÁNH GIÁ bác sĩ của Bệnh nhân (doctor-exam B6) — sở hữu TRƯỚC trạng thái; KHÔNG khóa lich_hen tường minh (HoanThanh là trạng thái cuối, chủ lịch bất biến); UNIQUE lich_hen_id chống gửi hai lần (lỗi 1062 là DA_DANH_GIA, không phải 500).
-- bi_an = 0 và ly_do_an = NULL là hằng trong câu (chk_danh_gia_an); so_sao phải là số nguyên 1 đến 5 (service chặn 3.5 vì tinyint làm tròn).
-- ============================================================================
-- SELECT lich_hen_id, trang_thai FROM lich_hen WHERE benh_nhan_id = :benh_nhan_id AND ma_lich_hen = :ma_lich_hen;   -- đọc thường, không có dòng => 404; trang_thai khác HoanThanh => 409 LICH_HEN_CHUA_HOAN_THANH
-- INSERT INTO danh_gia_bac_si (lich_hen_id, so_sao, nhan_xet, bi_an, ly_do_an, thoi_diem_tao) VALUES (:lich_hen_id, :so_sao, :nhan_xet_hoac_null, 0, NULL, :now);

-- ============================================================================
-- TRUY VẤN MẪU (comment): ẨN ĐÁNH GIÁ của Quản trị viên (doctor-exam B8) — MỘT chiều, không có câu nào đặt bi_an về 0. Đọc thường NGOÀI giao dịch đánh giá kèm chi_nhanh_id của lịch để kiểm phạm vi (ngoài phạm vi => 404, TRƯỚC mọi khóa);
-- trong giao dịch chỉ khóa danh_gia_bac_si (6b), KHÔNG khóa lich_hen. UPDATE phải ảnh hưởng đúng 1 dòng (0 dòng = đã ẩn => 409 DANH_GIA_DA_AN, không nhật ký); rồi ghi nhat_ky_hanh_dong (hanh_dong = 'AnDanhGia', loai_doi_tuong = 'danh_gia_bac_si',
-- ma_doi_tuong = :danh_gia_bac_si_id, chi_nhanh_id = chi nhánh của LỊCH, chi_tiet_thay_doi = {"truoc":{"bi_an":false},"sau":{"bi_an":true},"ly_do":"...","bac_si_id":"..."}) trong CÙNG giao dịch.
-- ============================================================================
-- SELECT dg.danh_gia_bac_si_id, lh.bac_si_id, lh.chi_nhanh_id FROM danh_gia_bac_si dg INNER JOIN lich_hen lh ON lh.lich_hen_id = dg.lich_hen_id WHERE dg.danh_gia_bac_si_id = :danh_gia_bac_si_id;
-- SELECT bi_an FROM danh_gia_bac_si WHERE danh_gia_bac_si_id = :danh_gia_bac_si_id FOR UPDATE;
-- UPDATE danh_gia_bac_si SET bi_an = 1, ly_do_an = :ly_do_an WHERE danh_gia_bac_si_id = :danh_gia_bac_si_id AND bi_an = 0;   -- đúng 1 dòng

-- ============================================================================
-- TRUY VẤN MẪU (comment): ĐIỂM TRUNG BÌNH và số lượt của các bác sĩ (Q9 đã chốt; triển khai ở task B9, issue #405) — tính khi đọc, loại đánh giá đã ẩn; bác sĩ suy qua lich_hen.bac_si_id (danh_gia_bac_si không có cột bác sĩ).
-- Bác sĩ không có dòng nào thì không có hàng trả về (nơi gọi đổi thành điểm null và 0 lượt); ROUND trên DECIMAL làm tròn nửa lên (đã đo ở task X1, M5).
-- ============================================================================
-- SELECT lh.bac_si_id, ROUND(AVG(dg.so_sao), 1) AS diem, COUNT(*) AS so_danh_gia FROM danh_gia_bac_si dg JOIN lich_hen lh ON lh.lich_hen_id = dg.lich_hen_id WHERE dg.bi_an = 0 AND lh.bac_si_id IN (:bac_si_id_1, :bac_si_id_2) GROUP BY lh.bac_si_id;

-- ============================================================================
-- TRUY VẤN MẪU (comment): HÀNG ĐỢI "NẠP VÍ CHƯA CỘNG" của Quản trị viên (payment B15; quy tắc 56) — nạp ThanhCong + ChoDoiSoat đã hết lượt job (lần thử lớn nhất >= :so_luot_job, hiện 3).
-- Chỉ ĐỌC. Xử lý một dòng thì khoá lại dòng nạp FOR UPDATE (7a), KIỂM LẠI chưa có giao_dich_vi loại Nap của giao dịch đó, rồi khoá ví (7b) mới cộng.
-- ============================================================================
-- SELECT g.giao_dich_thanh_toan_id, g.phuong_thuc, g.ma_giao_dich_cong, t.ho_ten, g.so_tien, g.thoi_diem_tao,
--        SUM(a.so_lan_thu BETWEEN 1 AND :so_luot_job) AS so_lan_thu_tu_dong, MAX(a.so_lan_thu) AS lan_thu_lon_nhat
-- FROM giao_dich_thanh_toan g
-- JOIN vi_noi_bo v ON v.vi_noi_bo_id = g.vi_noi_bo_id
-- JOIN tai_khoan t ON t.tai_khoan_id = v.benh_nhan_id
-- JOIN lan_doi_soat_nap_vi a ON a.giao_dich_thanh_toan_id = g.giao_dich_thanh_toan_id
-- WHERE g.loai = 'NapVi' AND g.trang_thai = 'ThanhCong' AND g.trang_thai_doi_soat = 'ChoDoiSoat'
-- GROUP BY g.giao_dich_thanh_toan_id, g.phuong_thuc, g.ma_giao_dich_cong, t.ho_ten, g.so_tien, g.thoi_diem_tao
-- HAVING MAX(a.so_lan_thu) >= :so_luot_job
-- ORDER BY g.giao_dich_thanh_toan_id;
-- SELECT 1 FROM giao_dich_vi WHERE giao_dich_thanh_toan_id = :giao_dich_nap AND loai = 'Nap';   -- có dòng ⇒ đã cộng, 409 GIAO_DICH_NAP_DA_DOI_SOAT

-- ============================================================================
-- TRUY VẤN MẪU (comment): SỐ CÒN HOÀN ĐƯỢC của các khoản thanh toán qua ví của MỘT lịch gốc (payment B13; quy tắc 59, 60) — trần chung của hoàn tự động và hoàn đặc biệt (IVT-06).
-- :lich_goc là lịch gốc của chuỗi đổi lịch (truy vấn mẫu đầu tiên). Hoàn đặc biệt: khoản đã có dòng DacBiet ThanhCong thì không còn chọn được. Khi GHI, khoá khoản FOR UPDATE (7a) rồi tính lại dưới khoá.
-- ============================================================================
-- SELECT g.giao_dich_thanh_toan_id, g.so_tien AS da_thanh_toan,
--        COALESCE(SUM(CASE WHEN h.trang_thai = 'ThanhCong' THEN h.so_tien END), 0) AS da_hoan,
--        GREATEST(g.so_tien - COALESCE(SUM(CASE WHEN h.trang_thai = 'ThanhCong' THEN h.so_tien END), 0), 0) AS con_co_the_hoan,
--        MAX(h.loai = 'DacBiet' AND h.trang_thai = 'ThanhCong') AS da_hoan_dac_biet
-- FROM giao_dich_thanh_toan g
-- LEFT JOIN lich_su_hoan_tien h ON h.giao_dich_thanh_toan_id = g.giao_dich_thanh_toan_id
-- WHERE g.lich_hen_id = :lich_goc AND g.loai = 'ThanhToanLichHen' AND g.phuong_thuc = 'Vi' AND g.trang_thai = 'ThanhCong' AND g.so_tien > 0
-- GROUP BY g.giao_dich_thanh_toan_id, g.so_tien;

-- ============================================================================
-- TRUY VẤN MẪU (comment): KIỂM SỔ CÁI KHỚP SỐ DƯ (IVT-01, IVT-02; quy tắc 54) — dữ liệu đúng thì KHÔNG có dòng nào. Dùng sau sự cố hay sau khi sửa tay dữ liệu ví.
-- ============================================================================
-- SELECT v.vi_noi_bo_id, v.so_du, COALESCE(s.tong, 0) AS tong_so_cai, v.so_tien_dang_giu, COALESCE(r.dang_giu, 0) AS tong_rut_cho_duyet
-- FROM vi_noi_bo v
-- LEFT JOIN (SELECT vi_noi_bo_id, SUM(so_tien) AS tong FROM giao_dich_vi GROUP BY vi_noi_bo_id) s ON s.vi_noi_bo_id = v.vi_noi_bo_id
-- LEFT JOIN (SELECT vi_noi_bo_id, SUM(so_tien) AS dang_giu FROM yeu_cau_rut_tien WHERE trang_thai = 'ChoDuyet' GROUP BY vi_noi_bo_id) r ON r.vi_noi_bo_id = v.vi_noi_bo_id
-- WHERE v.so_du <> COALESCE(s.tong, 0) OR v.so_tien_dang_giu <> COALESCE(r.dang_giu, 0);


-- P7 (28/10/2026): bổ sung quản lý ảnh Cloudinary; giữ URL chuyên khoa cũ.
CREATE TABLE `anh_tai_len` (
  `anh_tai_len_id` char(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  `public_id` varchar(255) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `secure_url` varchar(2048),
  `nguoi_tai_len_id` bigint NOT NULL,
  `muc_dich` varchar(32) NOT NULL DEFAULT 'ChuyenKhoa',
  `trang_thai` ENUM ('ChuaGan','DaGan','ChoXoa') NOT NULL DEFAULT 'ChuaGan',
  `tao_luc` datetime NOT NULL,
  `het_han_gan_luc` datetime NOT NULL,
  `upload_xac_nhan_luc` datetime,
  `so_lan_thu_xoa` int NOT NULL DEFAULT 0,
  `thu_xoa_lai_luc` datetime,
  `khoa_don_token` char(36) CHARACTER SET ascii COLLATE ascii_bin,
  `khoa_don_den_luc` datetime,
  `ma_loi_cuoi` varchar(64),
  UNIQUE KEY `uq_anh_public_id` (`public_id`),
  KEY `ix_anh_don` (`trang_thai`, `thu_xoa_lai_luc`, `het_han_gan_luc`),
  CONSTRAINT `fk_anh_nguoi_tai` FOREIGN KEY (`nguoi_tai_len_id`) REFERENCES `tai_khoan` (`tai_khoan_id`) ON DELETE RESTRICT,
  CONSTRAINT `chk_anh_muc_dich` CHECK (`muc_dich` = 'ChuyenKhoa'),
  CONSTRAINT `chk_anh_so_lan` CHECK (`so_lan_thu_xoa` BETWEEN 0 AND 5),
  CONSTRAINT `chk_anh_xac_nhan` CHECK ((`upload_xac_nhan_luc` IS NULL AND `secure_url` IS NULL) OR (`upload_xac_nhan_luc` IS NOT NULL AND `secure_url` IS NOT NULL)),
  CONSTRAINT `chk_anh_da_gan` CHECK (`trang_thai` <> 'DaGan' OR `upload_xac_nhan_luc` IS NOT NULL),
  CONSTRAINT `chk_anh_khoa` CHECK ((`khoa_don_token` IS NULL AND `khoa_don_den_luc` IS NULL) OR (`khoa_don_token` IS NOT NULL AND `khoa_don_den_luc` IS NOT NULL))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
ALTER TABLE `chuyen_khoa` ADD COLUMN `anh_tai_len_id` char(36) CHARACTER SET ascii COLLATE ascii_bin NULL;
ALTER TABLE `chuyen_khoa` ADD UNIQUE KEY `uq_chuyen_khoa_anh` (`anh_tai_len_id`);
ALTER TABLE `chuyen_khoa` ADD CONSTRAINT `fk_chuyen_khoa_anh` FOREIGN KEY (`anh_tai_len_id`) REFERENCES `anh_tai_len` (`anh_tai_len_id`) ON DELETE RESTRICT;

-- article B4 (28/11/2026, issue #801): ảnh đại diện bài viết qua anh_tai_len (mục đích BaiViet). Đứng SAU khối P7 vì khóa ngoại cần bảng anh_tai_len đã có.
ALTER TABLE `bai_viet` ADD COLUMN `anh_tai_len_id` char(36) CHARACTER SET ascii COLLATE ascii_bin NULL;
ALTER TABLE `bai_viet` ADD UNIQUE KEY `uq_bai_viet_anh` (`anh_tai_len_id`);
ALTER TABLE `bai_viet` ADD CONSTRAINT `fk_bai_viet_anh` FOREIGN KEY (`anh_tai_len_id`) REFERENCES `anh_tai_len` (`anh_tai_len_id`) ON DELETE RESTRICT;
ALTER TABLE `anh_tai_len` DROP CHECK `chk_anh_muc_dich`;
ALTER TABLE `anh_tai_len` ADD CONSTRAINT `chk_anh_muc_dich` CHECK (`muc_dich` IN ('ChuyenKhoa','BaiViet'));

-- search B1-01, B2-01 (01/12/2026, giao diện đặt lịch theo Figma): mô tả ngắn của nhóm dịch vụ và của dịch vụ khám. Cột nullable đứng cuối bảng; NULL thì giao diện không hiện dòng mô tả.
ALTER TABLE `nhom_dich_vu` ADD COLUMN `mo_ta` varchar(255) NULL COMMENT 'Mô tả ngắn hiện dưới tên nhóm (bước 1 đặt lịch, Trang chủ, trang quản trị), NULL thì không hiện';
ALTER TABLE `dich_vu_kham` ADD COLUMN `mo_ta` varchar(255) NULL COMMENT 'Mô tả ngắn trên thẻ dịch vụ ở bước 2 đặt lịch (tối đa 2 dòng), NULL thì không hiện';

-- ảnh đại diện người dùng (03/12/2026): ảnh của tài khoản qua anh_tai_len (mục đích AnhDaiDien). Đứng SAU khối P7 và article B4: khóa ngoại cần bảng anh_tai_len, CHECK nối tiếp CHECK của B4.
ALTER TABLE `tai_khoan` ADD COLUMN `anh_tai_len_id` char(36) CHARACTER SET ascii COLLATE ascii_bin NULL;
ALTER TABLE `tai_khoan` ADD UNIQUE KEY `uq_tai_khoan_anh` (`anh_tai_len_id`);
ALTER TABLE `tai_khoan` ADD CONSTRAINT `fk_tai_khoan_anh` FOREIGN KEY (`anh_tai_len_id`) REFERENCES `anh_tai_len` (`anh_tai_len_id`) ON DELETE RESTRICT;
ALTER TABLE `anh_tai_len` DROP CHECK `chk_anh_muc_dich`;
ALTER TABLE `anh_tai_len` ADD CONSTRAINT `chk_anh_muc_dich` CHECK (`muc_dich` IN ('ChuyenKhoa','BaiViet','AnhDaiDien'));

-- Dịch vụ khám theo chuyên khoa (10/12/2026): chuyên khoa của dịch vụ; chỉ bác sĩ cùng chuyên khoa được nhận. Cột nullable đứng cuối bảng; NULL thì mọi chuyên khoa.
ALTER TABLE `dich_vu_kham` ADD COLUMN `chuyen_khoa_id` bigint NULL COMMENT 'Chỉ bác sĩ cùng chuyên khoa được nhận dịch vụ này, NULL thì mọi chuyên khoa';
ALTER TABLE `dich_vu_kham` ADD CONSTRAINT `fk_dich_vu_kham_chuyen_khoa` FOREIGN KEY (`chuyen_khoa_id`) REFERENCES `chuyen_khoa` (`chuyen_khoa_id`) ON DELETE RESTRICT;

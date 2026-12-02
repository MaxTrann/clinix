# Đề xuất mở một phần L10: thêm số liệu Figma cho trang Tổng quan Quản trị viên

> **Trạng thái: ĐÃ LÀM (02/12/2026).** Trung chọn các đề xuất Q23 (a), Q24 (dịch vụ khám), Q25, làm ngay (Q26); Đại duyệt khi review PR. Đã đưa vào `PLAN.md` (L10, 5.6 (9), 5.7, mục 7) và `TRACKING.md` (Q23 đến Q26, dòng 02/12/2026). X1b (đo lại) còn chờ. Soạn ngày 02/12/2026 (Trung `junUTE`, với Claude Code). Khoá cuối cùng khác bản nháp ở mục 4: `dichVuNhieu` là hai danh sách `theoLuotKham`, `theoTienKham`.
> Nếu Đại duyệt, các mục được chọn sẽ được đưa vào `PLAN.md` (L10, 5.6, 5.7, 5.11, 6.5, mục 7) và `TRACKING.md` (Q mới) trong cùng PR với mã; tài liệu này khi đó chỉ còn để truy vết.

## 1. Vì sao có đề xuất này

Ngày 02/12/2026, trang Tổng quan Quản trị viên (`/admin`) đã được đối chiếu với Figma `507:2`, `518:2`, `587:2` và mã Make `AdminDashboard`
(ảnh hai bên, xem `TRACKING.md` dòng 02/12/2026). Bố cục đã khớp, nhưng trang **vẫn khác Figma rõ rệt** vì ba khối nội dung bị L10 loại
("Figma: doanh thu, so sánh kỳ trước, lọc dịch vụ, danh sách chờ, biểu đồ Recharts — không làm"). Trung muốn trang giống thiết kế hơn, nên đề xuất
mở L10 cho **ba khối** dưới đây. Cả ba cần API mới nên cần Đại duyệt (AGENTS mục 1, quy tắc 5).

| Khối trong Figma | Hiện tại | Đề xuất |
|---|---|---|
| A. "Tiền khám đã thu": thẻ số và biểu đồ theo ngày, nút "Doanh thu / Số lượt khám" | biểu đồ cột "Xu hướng đăng ký khám" (Q5) | thêm thẻ và biểu đồ (mục 3) |
| B. "Dịch vụ được sử dụng nhiều" (thanh ngang, "Theo lượt khám / Theo doanh thu") | không có | thêm (mục 4) |
| C. "Tỷ lệ sử dụng khung giờ" theo ngày (biểu đồ cột cả bề ngang) | chỉ có thẻ tổng | thêm (mục 5) |

**Vẫn KHÔNG đề xuất:** "so với kỳ trước" (+3 giờ ở 6.5; gấp đôi số câu đọc, phải đo lại M1 đến M4), ô lọc dịch vụ cho biểu đồ (+4 giờ ở 6.5),
"Danh sách chờ" (F-4 ngoài phạm vi), thư viện Recharts (Q8: vẫn vẽ SVG tự viết, kèm bảng số).

## 2. Nguyên tắc giữ nguyên

- Vẫn **một** route `GET /admin/dashboard` (T2), mọi câu trong **một** `runReadOnly`; chỉ thêm khoá vào hợp đồng 5.7, không đổi khoá cũ (web cũ không vỡ).
- Phạm vi chi nhánh như cũ (K1, T3); tiền là chuỗi decimal, phần trăm do máy chủ tính (T5); SQL đọc riêng trong `dashboard/queries/` (T4).
- Gom nhóm theo ngày khi khoảng ≤ 62 ngày, theo tuần (thứ Hai) khi dài hơn, trả đủ điểm kể cả 0 (Q5, T8): dùng lại `trend-buckets.rules.ts`.
- Chữ trên giao diện dùng **"Tiền khám đã thu"**, không dùng "doanh thu": đây là tiền đã nhận, không phải doanh thu kế toán (chưa trừ hoàn, không gồm nạp ví).

## 3. Khối A: "Tiền khám đã thu" và "Số lượt khám" theo ngày

**Dữ liệu có sẵn:** `giao_dich_thanh_toan` có `loai = 'ThanhToanLichHen'`, `trang_thai = 'ThanhCong'`, `phuong_thuc` gồm `Vi` (cọc qua ví) và
`TienMatTaiQuay` (Lễ tân thu phần còn lại, quy tắc nghiệp vụ dòng 39, 45 đến 47); `lich_hen_id` trỏ lịch gốc nên chi nhánh lấy theo lịch gốc (MH6).

**Câu hỏi cho Đại (Q23 `[đề xuất]`): "Tiền khám đã thu" tính thế nào?**

| Phương án | Định nghĩa | Ưu | Nhược |
|---|---|---|---|
| **(a) theo ngày giao dịch** `[đề xuất]` | Σ `so_tien` của `ThanhToanLichHen` thành công, `so_tien > 0`, mọi phương thức, `thoi_diem_tao` trong khoảng; **không trừ hoàn** (hoàn đã có thẻ riêng) | cùng cách với thẻ cọc (Q3); khớp sổ thu của quầy và ví; không phụ thuộc trạng thái lịch | lịch bị huỷ sau khi cọc vẫn tính tiền cọc vào ngày cọc |
| (b) theo ngày khám, lịch hoàn thành (cách của Make) | Σ tiền đã trả của các lịch `HoanThanh` có `thoi_gian` trong khoảng | gắn với ca khám thật | lệch với thẻ cọc (khác mốc ngày); tiền cọc của lịch chưa khám không hiện ở đâu |

**Thẻ số:** "Tiền khám đã thu trong kỳ": tổng tiền, số khoản, tách dòng phụ "Tiền mặt tại quầy: …" (để thấy phần ngoài ví).

**Biểu đồ:** thay biểu đồ cột hiện tại bằng một khối có **ba nút**: "Tiền khám đã thu" (mặc định như Figma), "Số lượt khám" (lịch `HoanThanh` theo
`thoi_gian`), "Lịch đặt mới" (chuỗi Q5 đang có, giữ lại để không mất số đã làm). Vẫn là cột SVG và bảng số (Q8); đường cong như Figma là việc làm sau.

**Khoá mới `[đề xuất]`:** `tienKham: { soKhoan, tongTien, tienMat: { soKhoan, tongTien } }`; thêm vào mỗi điểm của `xuHuong.diem` hai số
`tienKham` (chuỗi decimal) và `hoanThanh` (số nguyên) để ba chuỗi dùng chung một trục thời gian.

## 4. Khối B: "Dịch vụ được sử dụng nhiều"

**Dữ liệu có sẵn:** `lich_hen.dich_vu_kham_id` là **snapshot** dịch vụ lúc đặt, nên nhóm theo đó không bị lệch khi dịch vụ đổi tên hay tắt sau này.
(Make đặt tên "dịch vụ" nhưng thật ra nhóm theo chuyên khoa của bác sĩ; nhóm theo chuyên khoa thì phải đọc `bac_si.chuyen_khoa_id` **hiện tại**, có thể lệch.)

**Câu hỏi cho Đại (Q24 `[đề xuất]`):** nhóm theo **dịch vụ khám** (snapshot) `[đề xuất]` hay theo **chuyên khoa** (như Make)?

**Định nghĩa `[đề xuất]`:** đếm lịch `HoanThanh` có `thoi_gian` trong khoảng, nhóm theo dịch vụ, lấy **6** nhóm lớn nhất (như Make), hoà thì theo tên.
Nút "Theo tiền thu" chỉ làm nếu Q23 được duyệt (tiền của lịch tính như phương án (a), gom theo dịch vụ của lịch gốc). Rỗng: "Chưa có dữ liệu trong kỳ này".

**Khoá mới `[đề xuất]`:** `dichVuNhieu: [{ dichVuKhamId, ten, luotKham, tienKham }]` (tối đa 6 phần tử).

## 5. Khối C: "Tỷ lệ sử dụng khung giờ" theo ngày

**Dữ liệu có sẵn:** câu `slot-usage.query.ts` (Q2: mẫu số là mọi khung của ca trong khoảng, trừ ca bị nghỉ phép **đã duyệt** phủ; tử số là khung `DaDat`)
đã được tối ưu ở X1. Chỉ cần thêm `GROUP BY` theo `lich_lam_viec.ngay` (hoặc theo tuần), **cùng định nghĩa**, nên tổng các điểm khớp thẻ tổng.

**Định nghĩa `[đề xuất]`:** mỗi điểm trả `tuSo`, `mauSo`, `phanTram` (một chữ số lẻ, `null` khi mẫu 0: hiện "Chưa có ca"); trục dọc 0 đến 100 %.
Có bảng số như biểu đồ F2.

**Khoá mới `[đề xuất]`:** `khungGioTheoNgay: { donVi, diem: [{ tuNgay, denNgay, tuSo, mauSo, phanTram }] }`.

## 6. Ảnh hưởng

- **Hiệu năng (T13, Q10):** thêm khoảng ba câu đọc (tiền theo ngày, dịch vụ, khung giờ theo ngày); phải **đo lại** M1 đến M4 ở bộ 100.000 lịch với
  tiêu chí đã đặt, không đổi tiêu chí sau khi thấy số. Không đạt thì hỏi Đại trước khi thêm chỉ mục (Q10).
- **Dữ liệu demo (R4):** cần lịch `HoanThanh` có thu tiền mặt, nhiều dịch vụ, ca làm việc trải trên 30 ngày. Seed hiện có (`payment-demo`, `exam-demo`)
  chưa kiểm đủ `[cần điền]`.
- **Đặc tả 2.4:** chưa rõ use case "Xem thống kê & báo cáo vận hành" có cho phép số tiền khám ngoài cọc và hoàn không `[cần điền]` (PLAN L4 chỉ nói
  "số liệu cọc/hoàn tiền"). Nếu duyệt thì cần `[ĐỒNG BỘ TL]` 2.4 (Đại).
- **Lịch (L9, L15, R14):** hạn F-5 là 21/12/2026; phần Quản trị viên còn X1, X2. Đề xuất này cộng thêm giờ vào tải một người.

## 7. Task và giờ `[đề xuất]`

| Mã | Việc | Giờ | Phụ thuộc |
|---|---|---|---|
| B4 | API: khoá `tienKham`, `xuHuong.diem[].tienKham/hoanThanh`, `dichVuNhieu`, `khungGioTheoNgay`; test tích hợp trên MySQL thật với bộ D0 tính tay | 5 | Q23, Q24 |
| F6 | Web: thẻ "Tiền khám đã thu", ba nút của biểu đồ, khối dịch vụ, biểu đồ khung giờ theo ngày (SVG, bảng số, rỗng, 375 px) | 4 | B4 |
| X1b | Đo lại M1 đến M4 sau B4 | 1,5 | B4 |
| | **Tổng** | **10,5** | |

Mã test mới `[đề xuất]`: DTK-01… (tiền khám: hai phương thức, loại `NapVi`, loại thất bại, chi nhánh theo lịch gốc, tổng lớn không mất chữ số),
DDV-01… (dịch vụ: snapshot, top 6, hoà, rỗng), DKN-01… (khung giờ theo ngày: tổng các điểm bằng thẻ tổng, nghỉ đã duyệt bị trừ, mẫu 0 ra `null`),
DWB-15… (web: ba nút, bảng số, rỗng từng khối).

## 8. Cần Đại trả lời

| Mã | Câu hỏi | Đề xuất |
|---|---|---|
| Q23 | Mở L10 cho khối A? Nếu có, "Tiền khám đã thu" theo (a) ngày giao dịch hay (b) ngày khám lịch hoàn thành? | có, (a) |
| Q24 | Mở L10 cho khối B? Nhóm theo dịch vụ khám (snapshot) hay chuyên khoa? | có, dịch vụ khám |
| Q25 | Mở L10 cho khối C (khung giờ theo ngày, cùng định nghĩa Q2)? | có |
| Q26 | Thêm 10,5 giờ (B4, F6, X1b) trước 21/12/2026, hay để sau hạn F-5? | Đại quyết theo tải chung |

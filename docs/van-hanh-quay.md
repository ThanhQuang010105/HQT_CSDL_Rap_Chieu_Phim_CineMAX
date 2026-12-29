# Bán vé tại quầy và ưu đãi

[README](../README.md) · [Cơ sở dữ liệu](co-so-du-lieu.md) · [API](api.md)

> Tài liệu tham khảo cho người phát triển. Các bước nâng cấp thủ công dành cho CSDL cũ. Nếu chạy [Docker demo](chay-demo.md), Compose đã cài các thủ tục cần thiết.

## Quầy bán vé và ưu đãi (TV3, schema `quay`)

### Cài SQL

Database mới cài phần quầy vé qua [script khởi tạo](../sql/docker-init.sql). Với volume tạo trước khi có phần quầy vé, mở `CineMaxDB` trong SSMS (`127.0.0.1,14333`) và chạy các file theo thứ tự dưới đây để bổ sung schema `quay` và giữ dữ liệu. Các file đều chạy lại được.

1. `sql/dv/02_phieu_dich_vu.sql`, `sql/dv/03_danh_muc_tai_quay.sql`, `sql/dv/04_thanh_toan_va_giao_mon.sql` (của TV4, nếu chưa cài). Món mua kèm tại quầy vé gọi lại các thủ tục này.
2. `sql/00_contracts/04_cap_nhat_csdl_da_chot.sql`: thêm `VE.TienThucTra`, bảng `HOAN_GIAO_DICH_TRE`, tham số `PhuThuGheVIP = 20000`, `HeSoGheDoi = 2` trong `THAM_SO_HE_THONG`. File này cũng tạo các chỉ mục. Vé cũ của hóa đơn có `TongGiam > 0` được chia tiền giảm theo tỷ trọng giá vé, phần dư do làm tròn dồn vào vé cuối. Nếu script báo đã điền `TienThucTra` cho vé cũ, đối chiếu vé của hóa đơn có giảm giá với dữ liệu lịch sử trước khi hủy vé, hoàn tiền.
3. `sql/rap/01` đến `04` (của TV1, nếu chưa cài): giữ ghế, trả ghế, bán ghế, sơ đồ ghế, tính giá. Sau đó chạy `sql/quay/00_khoi_tao_quay.sql` để cài kiểu tham số bảng `quay.DanhSachMa` và các hàm dùng trong thủ tục của quầy.
4. Trong `sql/quay/`, chạy các file 01, 02, 03, 04, 05, 06, 07, 09. File 07 (xin nghỉ phép) cần thêm `sql/00_contracts/06`, `sql/00_contracts/07` (trạng thái `Đã thu hồi` cho database cũ), `sql/dv/11` và `sql/dv/16` (hàm ca và quyền theo ca của TV4). File 03 dọn phiếu Online quá hạn bằng `datve.sp_DonDepGiuChoHetHan`, nên cần `sql/datve/05_don_dep_giu_cho_het_han.sql` (của TV2).
5. Tùy chọn: `sql/quay/mau/02_du_lieu_mau_ban_ve.sql` nạp **bản ghi mẫu** (2 phòng, 4 phim, bảng giá, suất 3 ngày, 4 khách có thẻ, món và combo có tồn) để demo. Thêm suất cho ngày mới bằng `EXEC quay.sp_BoSungSuatDemoQuay;`.

**Cập nhật thanh toán QR qua cổng giả lập trên CSDL đang dùng:** chạy lại lần lượt `sql/quay/03_thanh_toan_va_huy_phieu.sql`, `sql/quay/04_huy_ve_tai_quay.sql`, `sql/quay/09_ghi_nhan_thanh_toan_cong.sql`. Nếu CSDL đã có đủ bảng (kể cả `HOAN_GIAO_DICH_TRE` từ `sql/00_contracts/04_cap_nhat_csdl_da_chot.sql`) và các thủ tục phụ thuộc của TV1, TV2, TV4 thì không cần xóa CSDL; ba file đều chạy lại được.

**Chạy lại sau khi sửa SQL trên CSDL đang dùng.** Trong SSMS, kết nối đúng máy chủ của API (Docker mặc định là `127.0.0.1,14333`), mở file SQL vừa sửa, chọn `CineMaxDB` và nhấn **F5** khi không bôi đen đoạn nào. Nếu sửa cả script cấu trúc và thủ tục, chạy script cấu trúc trước. Kiểm tra tab **Messages** sau mỗi file. Với thay đổi chỉ ở SQL, có thể thử lại thao tác trên web ngay sau khi chạy thành công.

Kiểm tra database đã đủ phần quầy vé. Câu truy vấn phải trả `SoThieu = 0`; nếu khác 0, cột `DanhSachThieu` cho biết cần chạy lại script nào.

```sql
USE CineMaxDB;
SELECT COUNT(*) AS SoThieu, STRING_AGG(Ten, ', ') AS DanhSachThieu
FROM (VALUES (N'quay.sp_LaySuatChieuTaiQuay'), (N'quay.sp_LapPhieuTaiQuay'), (N'quay.sp_XacNhanThanhToanQuay'),
             (N'quay.sp_TuHuyPhieuQuaHan'), (N'quay.sp_HuyVeTaiQuay'), (N'quay.sp_CapNhatTyLeGiam'),
             (N'rap.sp_GiuGhe'), (N'rap.sp_TraGhe'), (N'rap.sp_BanGhe'),
             (N'quay.sp_DangKyThanhVienTaiQuay'), (N'quay.sp_TimKhachHangTaiQuay'),
             (N'quay.sp_GhiNhanThanhToan'), (N'quay.sp_TiepNhanHoanGiaoDichTre'),
             (N'dbo.HOAN_GIAO_DICH_TRE')) AS t (Ten)
WHERE OBJECT_ID(Ten) IS NULL
   OR (Ten = N'dbo.HOAN_GIAO_DICH_TRE' AND COL_LENGTH(N'dbo.VE', N'TienThucTra') IS NULL);
```

| Script | Nghiệp vụ | Thủ tục chính |
|---|---|---|
| `00_contracts/04_cap_nhat_csdl_da_chot.sql` | Cập nhật CSDL | `VE.TienThucTra`, `HOAN_GIAO_DICH_TRE` |
| `quay/00_khoi_tao_quay.sql` | Khởi tạo TV3 | `quay.DanhSachMa`, `quay.fn_BayGio`, `quay.fn_ThamSo`, `quay.fn_GiaGheTheoLoai` |
| `quay/01_tra_cuu_ban_ve.sql` | BV1, BV2 | `sp_LaySuatChieuTaiQuay`, `sp_LaySoDoGheTaiQuay`, `sp_TraCuuKhachHangTheoSDT`, `sp_LayHoSoKhachHangTaiQuay`, `sp_TimKhachHangTaiQuay`, `fn_TinhPhatHuyVe` |
| `quay/02_lap_phieu_tai_quay.sql` | BV1-BV3 (GT1), BV4 (GT2) | `sp_LapPhieuTaiQuay`, `sp_ThemMonKemVe`, `sp_DocPhieuTaiQuay`, `sp_TraCuuPhieuTaiQuay`, `sp_LayPhieuChoThanhToan` |
| `quay/03_thanh_toan_va_huy_phieu.sql` | BV5, BV6, BV7 | `sp_XacNhanThanhToanQuay` (thu cả phiếu lập Online tại đúng cụm rạp, giữ kênh và hạn gốc; phiếu Online quá hạn được dọn bằng `datve.sp_DonDepGiuChoHetHan`; QR nhận `@MaGiaoDich` + `@SoTienDaThu` do cổng giả lập cấp qua backend, ghi qua `sp_GhiNhanThanhToan`; kiểm tra cụm rạp trước mọi kết quả; kiểm tra đủ vé, ghế, món, tổng tiền trước COMMIT; chỉ gọi `sp_TiepNhanHoanGiaoDichTre` sau khi dọn phiếu thành công), `sp_KiemTraTruocThuQr` (kiểm tra trước khi yêu cầu cổng thu, trả tổng tiền), `sp_DonPhieuQuaHan` (dọn phiếu Quầy/Online quá hạn trong giao tác bên gọi), `sp_HuyPhieuChuaThanhToan`, `sp_TuHuyPhieuQuaHan` |
| `quay/04_huy_ve_tai_quay.sql` | BV8, hủy suất | `sp_HuyVeTaiQuay`, `sp_XacNhanDaHoanTien`, `sp_XuLyHuySuat` (được gọi từ `rap.sp_HuySuat`, `rap.sp_ChuyenPhong`) |
| `quay/05_uu_dai_ql10.sql` | QL10 | `sp_LayDanhSachLoaiThe`, `sp_CapNhatTyLeGiam`, `sp_LayLichSuTyLeGiam` |
| `quay/06_thanh_vien_tai_quay.sql` | Đăng ký thành viên tại quầy | `sp_DangKyThanhVienTaiQuay` (khóa theo SĐT, chống tạo trùng hồ sơ), `sp_CapTheUuDaiTaiQuay` (cấp hoặc gia hạn thẻ Học sinh/Sinh viên) |
| `quay/07_xin_nghi_phep.sql` | Xin nghỉ phép | `sp_GuiDonNghiPhep` (khóa hồ sơ nhân viên như phân ca và duyệt đơn, đọc lại giờ/quyền/ngày sau khi có khóa; chỉ nhận nhân viên có `MaCumRapQuanLy` đúng cụm đang trực, vì quản lý duyệt đơn theo cột này), `sp_LayDonNghiPhepCuaToi`, `sp_ThuHoiDonNghiPhep` (chủ đơn thu hồi đơn còn `Chờ duyệt` sang `Đã thu hồi`, khóa cùng thứ tự với `dv.sp_XuLyDonNghiPhep` nên duyệt và thu hồi đồng thời chỉ một bên thành công); dùng bảng `DON_NGHI_PHEP` có sẵn. Trạng thái `Đã thu hồi` nằm trong `CK_DNP_TrangThai` và `CK_DNP_Duyet` của `00_contracts/01_taoCSDL.sql`; CSDL cũ chạy `00_contracts/07_them_trang_thai_thu_hoi_nghi_phep.sql` trước (xem mục Nâng cấp CSDL cũ cho thu hồi đơn nghỉ phép) |
| `quay/09_ghi_nhan_thanh_toan_cong.sql` | Thanh toán qua cổng (F3, QR), hoàn giao dịch trễ | `sp_KhoaMaGiaoDich` (khóa ứng dụng theo mã giao dịch, lấy **trước** `HOA_DON`), `sp_GhiNhanThanhToan` (chạy trong giao tác bên gọi: tra kết quả cũ theo mã trong `THANH_TOAN` và `HOAN_GIAO_DICH_TRE`, khóa `HOA_DON → DAT_VE`, xét hạn theo `quay.fn_BayGio()` sau khi khóa, ghi `THANH_TOAN` và cập nhật `HOA_DON`; trả `@MaKetQua`, `@MaThanhToan` qua OUTPUT), `sp_TiepNhanHoanGiaoDichTre` (ghi `Chờ duyệt` sau khi dọn xong phiếu hết hạn hoặc phiếu Online bị hủy do hủy suất hay chuyển phòng; cổng báo lại trả `DA_TIEP_NHAN`). Mã giao dịch không phân biệt hoa/thường. Tham số, mã kết quả, lỗi khóa và cách gọi: [docs/hop-dong-thanh-toan-cong.md](hop-dong-thanh-toan-cong.md) |

### Quy tắc nghiệp vụ đã chốt

- **Luồng bán vé tại quầy:** chọn suất và ghế → hỏi khách đã là thành viên chưa (**Tìm thành viên**, **Đăng ký thành viên** hoặc bỏ qua nếu khách lẻ; đăng ký xong hệ thống gắn thành viên vào lượt mua, ghế đang chọn giữ nguyên) → chọn một thẻ ưu đãi cho phiếu → báo tiền vé → khách đồng ý mới bấm **Lập phiếu** → chọn bắp nước mua kèm hoặc bỏ qua → báo lại tổng tiền gồm vé sau ưu đãi và bắp nước → thanh toán. Trước khi bấm Lập phiếu chưa giữ ghế nào.
- **Thẻ Thành viên cấp tại quầy** có hiệu lực từ ngày đăng ký. Ngày kết thúc `9999-12-31` được hiển thị là “Không thời hạn”.
- **Thẻ Học sinh/Sinh viên:** sau khi chọn thành viên, bấm **Thêm thẻ Học sinh / Sinh viên**. Nhân viên xem thẻ thật rồi nhập hạn ghi trên thẻ; khách đã có loại thẻ đó thì được cập nhật hạn mới, thẻ đang `Khóa` thì không cấp lại. Thẻ Thành viên đang `Khóa` cũng không cấp lại bằng cách đăng ký thêm.
- **Ưu đãi tại quầy**. Chọn tối đa một thẻ còn hiệu lực của khách cho cả phiếu. Hệ thống lưu mã thẻ trên hóa đơn, tính giảm trên từng vé và giữ nguyên giá bắp nước.
- **GT1** kiểm tra lại ghế, giữ ghế, lập hóa đơn, phiếu đặt và vé. Sau đó GT2 thêm món vào hóa đơn đã lập nếu khách mua kèm. Tối đa 10 ghế mỗi phiếu. Hạn thanh toán là `min(giờ lập + 10 phút, giờ chiếu − 15 phút)`.
- Giá vé lưu theo vé: VIP = giá cơ bản + 20.000, Đôi = giá cơ bản × 2. Tiền giảm = `ROUND(giá × tỷ lệ, 0)`, `VE.TienThucTra` = giá − tiền giảm.
- **GT2** thêm món mua kèm vào phiếu đang giữ trong giao tác riêng. Không đủ tồn thì báo tên món thiếu và chỉ hoàn tác phần món, phiếu vé và ghế giữ nguyên.
- **Thanh toán** là một giao tác: sau khi khóa xong hóa đơn và phiếu mới lấy giờ hiện tại để xét hạn, kiểm tra lại đúng phiếu, ghi `THANH_TOAN`, xuất vé, bán ghế, chuyển món sang đã thanh toán. Trước khi COMMIT thủ tục kiểm tra phiếu có vé hợp lệ, xuất đủ vé, bán đủ ghế, đơn món đúng trạng thái và tổng vé + món bằng tổng hóa đơn; sai một bước thì hoàn tác cả giao tác.
- **QR tại quầy qua cổng thanh toán giả lập** (không kết nối ngân hàng thật): nhân viên chọn QR và bấm **Xác nhận thanh toán**, trình duyệt chỉ gửi `{ phuongThuc: "QR" }`. Backend kiểm tra phiếu và đọc `HOA_DON.TongThanhToan` (`quay.sp_KiemTraTruocThuQr`, không giữ khóa), gọi cổng giả lập thu đúng số tiền đó, cổng cấp mã giao dịch `GD…`, rồi `sp_XacNhanThanhToanQuay` khóa lại và kiểm tra lại tất cả (kể cả số tiền) trong một giao tác. Mỗi hóa đơn có một mã tham chiếu `QUAY-QR-HD-<MaHoaDon>-<NgayLap>` (gắn ngày lập để hóa đơn trùng số sau khi tạo lại CSDL không nhận nhầm giao dịch cũ): bấm lại, hai máy cùng bấm, thử lại sau deadlock, mất phản hồi hay tải lại trang đều dùng lại giao dịch đã thu, không thu lần hai. Nếu cổng đã thu mà CineMax chưa ghi nhận được (lỗi kỹ thuật, bán ghế lỗi, phiếu chưa dọn xong, tổng tiền đã đổi…), giao dịch được giữ ở trạng thái chờ xử lý: màn hình hiện khung **Xử lý lại giao dịch** (và danh sách **Giao dịch QR chờ xử lý**), trong lúc đó không thu tiền mặt, không thêm món, không hủy phiếu. Xử lý lại không bao giờ tạo khoản thu mới. Tiền QR đã thu nhưng phiếu đã hết hạn chỉ được ghi vào `HOAN_GIAO_DICH_TRE` (`Chờ duyệt`, đúng số tiền cổng thu gồm cả tiền món) **sau khi dọn phiếu xong**; dọn thất bại thì chưa ghi hoàn, giao dịch vẫn chờ xử lý. Phiếu bị nhân viên hủy thì không nhận hoàn tự động, báo quản lý. Cách dùng chung cổng cho TV2/TV4: [docs/hop-dong-thanh-toan-cong.md](hop-dong-thanh-toan-cong.md). Phiếu Online chưa có thông tin khách hàng không thu tại quầy được: nhân viên hướng dẫn khách bổ sung thông tin trên web trước. Phần duyệt và hoàn tiền trễ do thành viên khác phụ trách.
- **Hủy phiếu hoặc hết hạn** là một giao tác: trả ghế, hủy món kèm và hoàn kho đúng một lần. Nếu `rap.sp_TraGhe` không trả `OK` hoặc trả thiếu ghế thì hoàn tác cả giao tác, phiếu giữ nguyên và trả `TRA_GHE_THAT_BAI` (job sẽ thử lại). Job nền gọi `sp_TuHuyPhieuQuaHan` mỗi `Quay:ChuKyTuHuyPhieuGiay` giây (mặc định 30, đặt 0 để tắt). Tra cứu và thanh toán cũng tự hủy phiếu quá hạn. Bấm hủy một phiếu đã quá hạn vẫn ghi `Hết hạn`.
- **Hủy vé** tính trên từng vé từ `TienThucTra`: hủy sớm phạt `TyLePhatHuySom`, hủy muộn phạt `TyLePhatHuyMuon`. Suất đã bắt đầu thì không hủy. Hoàn tiền mặt cần bước **Xác nhận đã hoàn**. Ví, thẻ hay QR hoàn qua cổng mô phỏng. Món mua kèm không hoàn theo vé. Xác nhận hoàn chỉ ghi nhận đúng các khoản và tổng tiền đang hiện trên màn hình; khoản phát sinh sau vẫn chờ hoàn.
- **Hủy suất hoặc chuyển phòng** (`quay.sp_XuLyHuySuat`, được gọi trong giao tác của rạp): hóa đơn chưa thu bị hủy cùng món kèm và hoàn kho đúng một lần. Vé đã thu được ghi `HOAN_TIEN` loại `Hủy suất (sự cố)`, không phạt, hoàn đủ tiền thực trả; quầy xác nhận hoàn ở màn **Hủy vé**. Không hoàn tiền món: món đã thu nhưng chưa giao vẫn giữ phiếu `Đã thanh toán` và tồn kho, khách dùng mã hóa đơn cũ nhận tại đúng rạp (màn **Hủy vé** có dòng nhắc); món đã giao giữ nguyên.
- Thêm món, thu tiền, hủy phiếu và hủy vé tại quầy khóa theo cùng thứ tự `SUAT_CHIEU → HOA_DON → DAT_VE → VE/TRANG_THAI_GHE → DON_HANG_DICH_VU → TON_KHO`, giống `rap.sp_HuySuat`. Riêng thu QR khóa mã giao dịch **trước** `SUAT_CHIEU`. `sp_GhiNhanThanhToan` và `sp_TiepNhanHoanGiaoDichTre` khóa mã giao dịch → `HOA_DON` → `DAT_VE`, không tự khóa `SUAT_CHIEU`. Gặp deadlock hoặc hết thời gian chờ khóa (1205, 1222; khóa mã giao dịch: 51205, 51222), thủ tục hoàn tác và ném lỗi; API tự thử lại tối đa 3 lần, vẫn lỗi thì trả `THU_LAI`.

### API và màn hình

`/api/quay/*` dành cho vai trò **Bán vé** đang trong ca. Cụm rạp lấy từ phiên đăng nhập. `/api/quay/uu-dai/*` dành cho **Quản lý**. Lỗi nghiệp vụ trả `{ maKetQua, message, chiTiet, duLieu }` với mã HTTP 400, 403, 404, 409 hoặc 503.

| Endpoint | Việc |
|---|---|
| `GET suat-chieu?ngay=`, `GET suat-chieu/{id}/so-do-ghe` | Suất mở bán, sơ đồ ghế kèm giá từng ghế |
| `GET khach-hang?dienThoai=`, `GET khach-hang/{id}` | Hồ sơ khách và thẻ ưu đãi |
| `GET khach-hang/tim?tuKhoa=` | Tìm thành viên theo SĐT, email hoặc họ tên |
| `POST thanh-vien` | Đăng ký thành viên `{ hoTen, dienThoai, email, ngaySinh, gioiTinh, cmndCccd, maKhachHangDaCo }`; SĐT đã có hồ sơ trả `KHACH_DA_CO_HO_SO` hoặc `DA_LA_THANH_VIEN` kèm `maKhachHang` |
| `POST khach-hang/{ma}/the` | Cấp hoặc gia hạn thẻ `{ tenLoaiThe, ngayKetThuc }`, loại `Học sinh` hoặc `Sinh viên` |
| `GET loai-the` | Tỷ lệ giảm hiện hành từng loại thẻ (báo giá HS/SV) |
| `GET danh-muc-mon` | Món và combo tại cụm rạp |
| `POST phieu` | GT1 `{ maSuatChieu, danhSachGhe, maKhachHang, maThe, tyLeGiamDaBao }` |
| `POST phieu/{hd}/mon-kem` | GT2 `{ mon: [{ maSanPham, maCombo, soLuong }] }` (mỗi dòng chỉ một trong hai mã) |
| `GET phieu/cho-thanh-toan`, `GET phieu/tra-cuu?ma=HD-12`, `GET phieu/{hd}` | Đọc phiếu |
| `POST phieu/{hd}/thanh-toan` | Tiền mặt `{ phuongThuc: "Tiền mặt", soTienKhachDua }`; QR chỉ `{ phuongThuc: "QR" }` (backend tự đọc tổng tiền và gọi cổng giả lập; gửi kèm số tiền bị từ chối, mã giao dịch gửi lên bị bỏ qua) |
| `POST phieu/{hd}/xu-ly-lai-giao-dich` | Xử lý lại khoản QR cổng **đã** thu của hóa đơn (không tạo khoản thu mới; không có thì `KHONG_CO_GIAO_DICH_CHO_XU_LY`) |
| `GET giao-dich-cho-xu-ly` | Các khoản QR đã thu nhưng chưa ghi nhận xong của cụm rạp đang trực; `GET phieu/{hd}` trả thêm `giaoDichCho` |
| `POST phieu/{hd}/huy` | Hủy phiếu chưa thanh toán |
| `POST phieu/{hd}/huy-ve`, `POST phieu/{hd}/xac-nhan-hoan-tien` | Hủy vé `{ danhSachVe }` và xác nhận hoàn tiền `{ danhSachHoanTien, tongTien }` |
| `GET uu-dai/loai-the`, `PUT uu-dai/loai-the/{id}/ty-le-giam` | QL10 `{ tyLeGiamMoi, tyLeGiamCuDaXem }` |
| `GET uu-dai/lich-su` | Lịch sử cập nhật tỷ lệ giảm |

**Xin nghỉ phép (dùng chung):** `GET /api/nghi-phep` (đơn của mình: trả đủ mọi đơn chờ duyệt, xếp theo ngày nghỉ gần nhất lên đầu, rồi tối đa 50 đơn đã xử lý, sắp theo ngày bắt đầu nghỉ từ muộn đến sớm), `POST /api/nghi-phep` `{ ngayBatDau, ngayKetThuc, lyDo }` và `POST /api/nghi-phep/{maDon}/thu-hoi` (thu hồi đơn đang chờ duyệt của chính mình; 404 `KHONG_TIM_THAY_DON` nếu không phải đơn của mình, 409 `DON_DA_XU_LY` nếu quản lý vừa xử lý hoặc đơn đã thu hồi), do `NghiPhepController` phục vụ nhân viên đang trong ca thuộc vai trò Bán vé, Dịch vụ, Kỹ thuật (Quản lý không xin ở đây). Thủ tục `quay.sp_GuiDonNghiPhep` / `sp_LayDonNghiPhepCuaToi` kiểm tra lại vai trò, ca và cụm rạp. Trên web, mục **Xin nghỉ phép** nằm cuối menu của từng vai trò đó (`pages/chung/`: `routes.js`, `XinNghiPhep.jsx`, `nghiPhep.js`; gắn ở `layout/roles.js`). Đơn còn chờ duyệt có nút **Thu hồi đơn**; đơn thu hồi vẫn nằm trong danh sách với trạng thái `Đã thu hồi` và không chặn việc gửi đơn mới trùng kỳ. Quản lý duyệt ở màn Duyệt đơn nghỉ phép (bộ lọc trạng thái có thêm `Đã thu hồi`).

Trên web nhân viên, đăng nhập `nv.banve02` (ca chiều) hoặc `nv.banve01` (ca sáng) để dùng **Bán vé tại quầy** và **Thanh toán tại quầy**. Từ màn Thanh toán có lối vào **Hủy vé**, **In lại vé / hóa đơn** và **Sơ đồ ghế**. Đăng nhập `ql.linh02` hoặc `ql.nam01` rồi mở **Ưu đãi**. Khách mẫu: `0911000001` (Sinh viên), `0911000002` (Thành viên, kèm một thẻ hết hạn), `0911000003` (tài khoản bị khóa), `0911000004` (Học sinh).

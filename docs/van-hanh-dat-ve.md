# Đặt vé trực tuyến và giữ ghế

[README](../README.md) · [Cơ sở dữ liệu](co-so-du-lieu.md) · [API](api.md)

> Tài liệu tham khảo cho người phát triển. Các bước nâng cấp thủ công dành cho CSDL cũ. Nếu chạy [Docker demo](chay-demo.md), Compose đã cài các thủ tục cần thiết.

## Đặt vé online & giữ ghế (TV2)

Docker nạp các hợp đồng TV1–TV4 và module đặt vé theo đúng thứ tự trong `sql/docker-init.sql` khi khởi tạo database mới. Với database đã có, dùng danh sách nâng cấp F2 bên dưới; nếu cần bổ sung suất mẫu cho ngày kế tiếp, chạy `EXEC datve.sp_BoSungSuatDemo;`.

Tài khoản khách hàng mẫu (mật khẩu `CineMax@123`, cookie riêng `cinemax.kh`):
- `kh.an01` — hoạt động, có thẻ ưu đãi Sinh viên (15%).
- `kh.binh02` — hoạt động, có thẻ ưu đãi Thành viên (5%) và 1 thẻ hết hạn.
- `kh.khoa03` — bị khóa (dùng để kiểm tra từ chối đăng nhập).

Giá ghế theo PA2 (`THAM_SO_HE_THONG`): Thường = `GiaVe`, VIP = `GiaVe + PhuThuGheVIP` (+20.000đ), Đôi = `GiaVe * HeSoGheDoi` (x2, 1 ghế Đôi tính 1 vé trong hạn mức 6 vé/ngày). Ưu đãi thẻ chỉ giảm trên tiền vé, không áp dụng cho món bắp nước/combo mua kèm. API: `POST /api/auth/khach-hang/login`, `POST /api/auth/khach-hang/logout`, `GET /api/auth/khach-hang/me`, `GET /api/datve/suat-chieu`, `GET /api/datve/suat-chieu/{id}/so-do-ghe`, `GET /api/datve/suat-chieu/{id}/dich-vu`, `GET /api/datve/the-uu-dai`, `POST /api/datve/phieu`, `POST /api/datve/phieu/{id}/dich-vu`, `PUT /api/datve/phieu/{id}/khach-vang-lai`, `GET /api/datve/phieu/{id}`.

F2 chốt món tại Bước 2 qua API thật. Nút **Hủy phiếu đặt vé** gọi `POST /api/datve/phieu/{id}/huy` và chỉ xóa phiếu trên UI khi server hủy thành công. Hủy/hết hạn trả ghế qua `rap.sp_TraGhe`, hoàn kho theo biến động thực tế và hủy hóa đơn qua hợp đồng TV3; gọi lại không hoàn kho lần hai. Món đã thanh toán/đã giao hoặc ghế không trả đủ khiến toàn bộ hủy bị rollback.

Khách vãng lai giữ ghế ở Bước 1 và chọn món ở Bước 2 bằng phiên phiếu. Tại Bước 3, nhập họ tên, số điện thoại, email tùy chọn rồi bấm **Lưu thông tin**. API `PUT /api/datve/phieu/{id}/khach-vang-lai` xác minh phiên và hạn, gắn khách vào phiếu và đơn món chờ trong cùng giao tác. Bấm **Sửa** sẽ khóa lựa chọn thanh toán cho đến khi lưu lại. Thành viên dùng tài khoản đang đăng nhập.

Khách chọn trả tại quầy nhận mã phiếu `PD-…`, mã hóa đơn `HD-…` và hạn gốc. Hóa đơn ở trạng thái Chờ thanh toán. Web nhân viên của TV3 hỗ trợ tra cứu và thu phiếu Online. Trước khi thu, quầy kiểm tra `DAT_VE.MaKhachHang`, ca, cụm rạp và hạn. Mã `DV-…` cũ vẫn tra được trên web khách.

F3 gửi mã yêu cầu của trình duyệt đến `POST /api/datve/phieu/{id}/thanh-toan`. Online và Quầy dùng chung khóa hóa đơn và `ICongThanhToan`. Sau khi xác thực, hai kênh tra cả tham chiếu Online và QR quầy. Nếu đang thu hoặc đã thu nhưng chưa chốt, hệ thống chặn thu mới, hủy chủ động, sửa khách và thêm món. Phát lại đúng yêu cầu sẽ dùng giao dịch cũ.

Trước khi gọi cổng, backend ghi trạng thái `DANG_THU` vào `dang-thu.json` trên volume hiện có của cổng giả lập. Cổng lưu biên nhận trong `giao-dich.json`. Khi khởi động và mỗi 60 giây, job đối soát dưới khóa hóa đơn. Nếu cổng chưa thu, job giải phóng trạng thái chờ. Nếu đã thu, job dùng mã gốc để chốt hoặc tiếp nhận hoàn khi phiếu hết hạn hay rạp hủy suất hoặc chuyển phòng trước khi chốt. Với sự cố rạp, TV3 đối chiếu lịch sử suất và phòng trên vé, kiểm tra hóa đơn, vé và đơn món đã hủy rồi ghi một yêu cầu `Chờ duyệt` cho toàn bộ khoản thu. Job không trả ghế hoặc hoàn kho lần nữa. Chỉ xác nhận xong với cổng sau khi giao tác SQL đã commit. Xem [hợp đồng thanh toán](hop-dong-thanh-toan-cong.md) về điều kiện chạy một tiến trình API và bảo toàn volume.

F3 dùng [SP chốt món của TV4](hop-dong-chot-mon-online.md) trong cùng giao tác với ghi thu và bán vé. Phiếu có món chỉ được chốt khi TV4 trả `OK`. Nếu thiếu SP, API trả 503 trước khi gọi cổng cho phiếu có món. Phiếu chỉ có vé vẫn xử lý bình thường.

**CSDL đã chạy F3** cần nạp lại [SP tiếp nhận hoàn của TV3](../sql/quay/09_ghi_nhan_thanh_toan_cong.sql) rồi [SP chốt thanh toán của TV2](../sql/datve/09b_chot_thanh_toan_online.sql) để xử lý cả biên nhận đang chờ do sự cố suất. Giữ nguyên volume dữ liệu và cổng. Nếu thiếu [SP chốt món của TV4](../sql/dv/20_chot_mon_kem_ve_online.sql) từ PR #37, cài thêm SP này trước khi chạy API. Docker cài SP khi khởi tạo CSDL mới. Kiểm thử F3 gọi trực tiếp SP chính thức với món lẻ và combo, thử giao lại và kiểm tra kho, không cài SP thay thế.
Bản mặc định dùng API thật. Mở `?demo=1` để xem dữ liệu giao diện mẫu. Đặt `CINEMAX_DEMO_EXPIRY=true` trong Compose để bật nút hết hạn trên phiếu có quyền.

Khi nâng cấp từ F2, nạp contract TV3 `sql/quay/09_ghi_nhan_thanh_toan_cong.sql` và bản mới của `sql/quay/03_thanh_toan_va_huy_phieu.sql`. Sau đó nạp `sql/datve/09_cap_nhat_trang_thai_online.sql`, `09b_chot_thanh_toan_online.sql`, `10_thanh_toan_online.sql`, `11_ve_da_xuat.sql` rồi nạp lại `02b_chi_tiet_phieu_dat.sql`, `03_khach_vang_lai_va_han_muc.sql`, `04_lap_phieu_giu_ghe.sql`, `05_don_dep_giu_cho_het_han.sql`, `07_them_mon_kem_ve_online.sql` và `08_huy_phieu_online.sql` trước khi chạy API F3.

**Máy đã chạy F3 cũ** cần đối soát hết các khoản đang chờ bằng bản cũ, sao lưu dữ liệu, dừng API, nạp lại các SP trên rồi chạy [script gỡ bảng F3 cũ](../sql/datve/nang-cap/go_bang_thu_f3_cu.sql). Script dừng nếu còn khoản thu chưa xử lý. Giữ nguyên volume CSDL và volume cổng. Máy tạo CSDL mới chạy `docker-init.sql` như thường lệ. F3 không bổ sung bảng hoặc thay đổi ERD.

Nâng cấp DB đã có: nạp `sql/quay/08_hop_dong_hoa_don_online.sql`, `sql/datve/05a_phien_va_huy_mon_online.sql`, `05b_quyen_phieu_online.sql`, `05_don_dep_giu_cho_het_han.sql`, `02b_chi_tiet_phieu_dat.sql`, `03_khach_vang_lai_va_han_muc.sql`, `06_danh_muc_mon_online.sql`, `07_them_mon_kem_ve_online.sql`, `08_huy_phieu_online.sql` theo thứ tự này (các hợp đồng `dv/02..04` phải có trước). Docker chỉ tự nạp khi tạo DB mới. Hai SP hóa đơn mới thuộc schema Quầy, là phần bổ sung cần TV3 review trong PR F2; không đổi luồng bán tại quầy.

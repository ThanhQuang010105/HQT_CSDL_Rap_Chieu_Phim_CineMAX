# Quầy dịch vụ và kho

[README](../README.md) · [Cơ sở dữ liệu](co-so-du-lieu.md) · [API](api.md)

> Tài liệu tham khảo cho người phát triển. Các bước nâng cấp thủ công dành cho CSDL cũ. Nếu chạy [Docker demo](chay-demo.md), Compose đã cài các thủ tục cần thiết.

## Cài SQL cho màn bán tại quầy

Sau khi tạo bảng và nạp tài khoản mẫu bằng Compose hoặc SSMS, mở database `CineMaxDB` trong SSMS và thực hiện các bước sau.

1. **Với database đã có từ trước**, chạy đoạn SQL dưới đây để cập nhật ràng buộc hóa đơn trên dữ liệu hiện có. Database tạo mới từ nhánh này đã có ràng buộc mới.
2. Chạy [`sql/dv/02_phieu_dich_vu.sql`](../sql/dv/02_phieu_dich_vu.sql) để cài thủ tục lập và hủy phiếu, trừ kho và hoàn kho.
3. Chạy [`sql/dv/03_danh_muc_tai_quay.sql`](../sql/dv/03_danh_muc_tai_quay.sql) để cài thủ tục lấy danh mục món lẻ và combo tại cụm rạp.
4. Chạy [`sql/dv/04_thanh_toan_va_giao_mon.sql`](../sql/dv/04_thanh_toan_va_giao_mon.sql) để cài thủ tục xác nhận thu tiền, tạo hóa đơn và giao món.

`GET /api/dichvu/danh-muc` trả `objectKey` của ảnh đại diện trên từng món lẻ hoặc combo. Mục chưa có ảnh trả `null`. Với database đang dùng, chạy lại script ở bước 3 sau khi cài metadata ảnh và trước khi cập nhật API.

~~~sql
USE CineMaxDB;
GO
SET XACT_ABORT ON;
BEGIN TRANSACTION;

ALTER TABLE dbo.DON_HANG_DICH_VU
    DROP CONSTRAINT IF EXISTS CK_DHDV_HoaDonTheoTrangThai;

ALTER TABLE dbo.DON_HANG_DICH_VU WITH CHECK
    ADD CONSTRAINT CK_DHDV_HoaDonTheoTrangThai CHECK (
        TrangThai NOT IN (N'Đã thanh toán', N'Đã giao')
        OR MaHoaDon IS NOT NULL
    );

COMMIT TRANSACTION;
GO
~~~

Để thử, đăng nhập bằng tài khoản dịch vụ đang trong ca. Cụm rạp của ca cần có ít nhất một món đang bán với tồn kho dương. Mở **Bán tại quầy**, ghi lại số lượng có thể bán, lập phiếu mua riêng rồi hủy phiếu. Số lượng phải giảm khi lập phiếu và trở về mức ban đầu sau khi hủy.

Để thử bán tại quầy, lập thêm một phiếu rồi chọn **Tiếp tục thanh toán**. Sau khi nhận tiền và giao món, bấm **Xác nhận thu tiền và giao món**. Hệ thống tạo hóa đơn và ghi **Đã giao** cùng thời điểm. Bấm **Phiếu mới** để phục vụ khách tiếp theo. Tồn kho được cập nhật khi lập phiếu.

Màn **Giao hàng** dùng cho khách đến nhận món theo hóa đơn đã thanh toán. Nhập mã hóa đơn (ví dụ `HD-123`), đối chiếu món rồi bấm **Xác nhận đã giao**. Hóa đơn bán tại quầy vừa hoàn tất sẽ hiển thị trạng thái **Đã giao** khi tra cứu.

Để demo chuyển khoản, chạy API với `ASPNETCORE_ENVIRONMENT=Development` và chọn **Chuyển khoản QR**. Nút **Mô phỏng thu tiền và giao món** tạo hóa đơn QR giả lập và ghi **Đã giao**. Chuyển khoản thực tế cần tích hợp cổng thanh toán.

## Nhập tồn đầu kỳ (QL6)

Với database đã tồn tại, chạy [script nhập tồn đầu kỳ](../sql/dv/05_nhap_ton_dau_ky.sql) sau script xác thực nhân viên. Docker tự cài thủ tục khi khởi tạo database mới.

Đăng nhập bằng tài khoản quản lý tại rạp, mở **Kho → Nhập đầu kỳ**, điền số lượng cho các sản phẩm chưa có dòng tồn rồi bấm **Lưu tồn đầu kỳ → Xác nhận lưu**. Bỏ trống những dòng chưa cần lưu. Nhập `0` để khởi tạo dòng kho với tồn bằng 0. Chỉ dòng có số lượng dương mới ghi biến động **Nhập đầu kỳ**.

API `GET /api/dichvu/kho/ton-hien-tai` trả danh mục kho. API `GET /api/dichvu/kho/nhap-dau-ky` chỉ trả sản phẩm đang bán chưa có dòng tồn tại cụm rạp. API `POST /api/dichvu/kho/nhap-dau-ky` nhận `{"cacDong":[{"maSanPham":1,"soLuong":60}]}`. Cụm rạp lấy từ phiên quản lý. Nếu một dòng trong yêu cầu đã có tồn, SQL từ chối cả đợt nhập.

## SQL kiểm kê kho

Database đang dùng chạy [script kiểm kê](../sql/dv/09_kiem_ke.sql) sau script xác thực nhân viên và metadata ảnh. Script thêm `TON_KHO.PhienBan` kiểu `ROWVERSION`, chạy lại được. Database mới được cài qua `sql/docker-init.sql`.

| Thủ tục | Đầu vào | Đầu ra |
| --- | --- | --- |
| `dv.sp_DocKhoKiemKe` | `@MaCumRap INT`, `@MaNhanVien INT` | `MaKetQua`. Khi `OK`, result set tiếp theo trả sản phẩm đã khởi tạo tồn, đơn vị tính, trạng thái bán, ảnh, số tồn, ngưỡng và `PhienBan BINARY(8)`. |
| `dv.sp_LuuKiemKe` | `@MaCumRap INT`, `@MaNhanVien INT`, `@CacDong dv.DongKiemKe READONLY` | `MaKetQua`, `SoDong`, `SoDongChenhLech`. |

Mỗi dòng `dv.DongKiemKe` gồm `MaSanPham INT`, `SoLuongThucTe INT >= 0`, `PhienBan BINARY(8)` lấy từ lần đọc và `GhiChu NVARCHAR(300) NULL`. Chỉ truyền các dòng muốn lưu. Quản lý phải phụ trách cụm rạp. Sản phẩm ngừng bán có tồn vẫn được kiểm kê.

SQL cập nhật tồn thực tế và ghi chênh lệch dương vào biến động `Kiểm kê tăng` hoặc `Kiểm kê giảm` trong cùng giao tác. Dòng không chênh lệch không phát sinh biến động. Ngưỡng tồn được giữ nguyên.

| Mã kết quả | Xử lý |
| --- | --- |
| `OK` | Đã xử lý toàn bộ dòng. Đọc lại danh sách để lấy phiên bản mới. |
| `KHONG_CO_QUYEN` | Kiểm tra vai trò, tài khoản và ca làm tại cụm rạp. |
| `DU_LIEU_KHONG_HOP_LE` | Danh sách rỗng. Kiểu bảng cũng chặn số âm, giá trị NULL và mã sản phẩm trùng. |
| `TON_DA_THAY_DOI` | Có dòng đã thay đổi hoặc không còn tồn tại. Toàn bộ đợt được hoàn tác. Tải lại và đối chiếu số đếm trước khi lưu lại. |
| `CON_DON_CHUA_GIAO` | [Giao hoặc xử lý đơn còn giữ hàng](kiem-ke-hang-chua-giao.md), sau đó kiểm đếm lại. |
| `THU_LAI` | Giao tác độc lập gặp deadlock hoặc hết thời gian chờ khóa và đã được hoàn tác. |

Nếu bên gọi đã mở giao tác, thủ tục dùng savepoint. Bên gọi chịu trách nhiệm commit hoặc rollback giao tác ngoài, kể cả xử lý ngoại lệ SQL được trả lên.

### API kiểm kê

Hai endpoint dùng phiên đăng nhập của quản lý phụ trách rạp. Nhân viên và cụm rạp được lấy từ cookie.

| Endpoint | Kết quả |
| --- | --- |
| `GET /api/dichvu/kho/kiem-ke` | Danh sách tồn đã khởi tạo tại cụm rạp, gồm cả sản phẩm ngừng bán và tồn bằng 0. Mỗi dòng có thông tin ảnh, `soLuongTon`, `mucTonToiThieu` và `phienBan` dạng Base64. Phản hồi có `Cache-Control: no-store`. |
| `POST /api/dichvu/kho/kiem-ke` | Lưu số đếm thực tế cho các dòng gửi lên. Trả `maKetQua`, `soDong`, `soDongChenhLech`. |

Request lưu có cấu trúc dưới đây. Khi sử dụng, chép nguyên `phienBan` của từng sản phẩm từ kết quả GET.

~~~json
{
  "cacDong": [
    {
      "maSanPham": 1,
      "soLuongThucTe": 0,
      "phienBan": "AAAAAAAAAAE=",
      "ghiChu": "Kiểm đếm thực tế tại quầy"
    }
  ]
}
~~~

Số đếm nhận số nguyên từ `0` đến `2147483647`. Mỗi sản phẩm xuất hiện một lần, phiên bản giải mã thành đúng 8 byte, ghi chú tối đa 300 ký tự và có thể bỏ trống. Các dòng không gửi lên được giữ nguyên.

API trả `200` khi thành công, `400` khi dữ liệu sai, `401` khi thiếu hoặc hết phiên, `403` khi sai quyền, `409` khi `TON_DA_THAY_DOI`, `CON_DON_CHUA_GIAO` hoặc `THU_LAI`. Với `TON_DA_THAY_DOI`, tải lại và đối chiếu số đếm trước khi gửi lại.

[Xem thiết kế chi tiết](kien-truc.md)

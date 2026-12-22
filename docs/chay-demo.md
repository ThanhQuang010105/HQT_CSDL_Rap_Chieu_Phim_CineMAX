# Chạy toàn bộ bản demo bằng Docker

[README](../README.md) · [Ảnh màn hình](man-hinh.md) · [Cài đặt cho lập trình viên](cai-dat.md)

## Chạy từ mã nguồn

Mở Docker Desktop ở chế độ Linux containers trên máy x64. Giải nén nếu dùng bản ZIP, mở terminal trong thư mục chứa `compose.demo.yaml` và chạy

```sh
docker compose -f compose.demo.yaml up -d --build --wait
```

Lần đầu cần Internet để tải image và thư viện. Compose tự tạo SQL Server Developer, nạp dữ liệu, chạy API, hai web và Mailpit. Không cần tạo `.env` hoặc cài SQL Server, Node.js, .NET trên máy.

| Dịch vụ | Địa chỉ | Tài khoản demo |
|---|---|---|
| Khách hàng | [127.0.0.1:8180](http://127.0.0.1:8180) | `kh.an01`, `kh.binh02` hoặc mua vé vãng lai |
| Nhân viên | [127.0.0.1:8181](http://127.0.0.1:8181) | `admin` hoặc quản lý `ql.nam01` (TP.HCM), `ql.linh02` (Quận 1), `ql.ha03` (Hà Nội) |
| Hộp thư thử | [127.0.0.1:8025](http://127.0.0.1:8025) | Xem OTP, vé và đơn bắp nước của mọi địa chỉ, chỉ trong máy |

Mật khẩu chung **`CineMax@123`**. Thử mua vé kèm combo ở **CineMax TP.HCM**, chọn thanh toán QR giả lập rồi dùng mã hóa đơn để giao món tại quầy. Chọn nhân viên theo giờ Việt Nam.

| Vị trí tại TP.HCM | Trước 12 giờ | Từ 12 giờ |
|---|---|---|
| Bán vé | `nv.banve01` | `nv.banve02` |
| Dịch vụ | `nv.dichvu03` | `nv.dichvu01` |
| Kỹ thuật | `nv.kythuat01` | `nv.kythuat03` |

Tại Quận 1 dùng `q1.ve01`, `q1.dv01`, `q1.kt01`. Tại Hà Nội đổi `q1` thành `hn`. Từ 12 giờ đổi đuôi `01` thành `02`.

**Xem báo cáo** bằng tài khoản quản lý. Mở [Doanh thu](http://127.0.0.1:8181/#quan-ly/doanh-thu) và chọn **30 ngày** để so sánh với 30 ngày trước đó, xem tỷ trọng vé và dịch vụ cùng các phim, combo và món lẻ bán chạy. [Lịch sử bán mẫu](co-so-du-lieu.md) được nạp một lần kể cả khi nâng cấp bản demo cũ.

**Dừng và giữ dữ liệu** bằng `docker compose -f compose.demo.yaml down`. Chạy lại lệnh đầu để mở và bổ sung lịch đến hết 7 ngày tới. Database, ảnh tải lên và khóa nằm trong Docker volumes. Thư thử mất khi xóa container Mailpit. Tránh dùng `down -v` vì sẽ xóa cả dữ liệu demo.

**Phạm vi demo** gồm 40 phim và poster từ bản xuất TMDB, 13 món và 3 combo có ảnh từ danh mục CineStar, hai banner CineMax “Ưu đãi đặc biệt” và “Phim hot tháng 12”, 3 ảnh rạp minh họa, 9 phòng, ghế, bảng giá, tồn kho, phân ca, chấm công, kỳ lương và lịch sử bán vé. Ngày chiếu, phân loại tuổi thiếu trong nguồn, thông tin rạp, tài khoản và giao dịch là dữ liệu mô phỏng. Chỉ dùng trên máy cá nhân. Bản này không thu tiền thật hoặc gửi email ra ngoài.

Nếu cổng đã dùng, đặt biến môi trường `CINEMAX_CUSTOMER_PORT`, `CINEMAX_STAFF_PORT` hoặc `CINEMAX_MAIL_PORT` trước khi chạy. Khi cần kiểm tra lỗi, dùng `docker compose -f compose.demo.yaml logs --tail 40 db-init api web`.

## Nếu được cấp gói offline riêng

Gói này có sẵn `cinemax-images.tar`. Tệp đó không nằm trong Git. Dừng bản demo đang chạy trước khi đổi gói. Sau khi giải nén, chạy `Start-CineMax.cmd` trên Windows hoặc mở terminal **trong thư mục offline** và chạy

```sh
docker load -i cinemax-images.tar
docker compose up -d --pull never --wait
```

Dùng cùng địa chỉ và tài khoản ở trên. Dừng bằng `docker compose down` trong thư mục offline. Tại thư mục mã nguồn, `compose.yaml` mặc định chỉ khởi động môi trường backend.

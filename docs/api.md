# API CineMax

[README](../README.md) · [Cài đặt](cai-dat.md) · [187 thao tác theo controller](endpoints.md)

## Swagger và OpenAPI

[Program.cs](../app/backend/CineMax.Api/Program.cs) chỉ bật Swagger ở môi trường **Development**. Có thể chạy API từ .NET theo [hướng dẫn cài đặt](cai-dat.md) hoặc dùng Docker sau khi cấu hình `.env` gốc. Trong thư mục mã nguồn, chạy

```sh
docker compose stop api
docker compose up -d --wait db
docker compose run --rm db-init
docker compose run --rm --build --no-deps --service-ports -e ASPNETCORE_ENVIRONMENT=Development api
```

Giữ terminal này mở. Truy cập [Swagger UI](http://127.0.0.1:5090/swagger/index.html) để thử yêu cầu hoặc tải [OpenAPI JSON](http://127.0.0.1:5090/swagger/v1/swagger.json). Dùng Ctrl+C rồi `docker compose up -d` để chạy lại cấu hình thông thường.

Docker demo dùng môi trường Production và không mở Swagger. Nginx chuyển tiếp `/api` qua cổng 8180 hoặc 8181. Với API chạy riêng, dùng `http://127.0.0.1:5090`.

## Thử một yêu cầu chỉ đọc

```sh
curl "http://127.0.0.1:8180/api/datve/mon-rieng/rap"
curl "http://127.0.0.1:8180/api/datve/suat-chieu?maCumRap=1"
```

Thay `1` bằng mã rạp từ danh sách nếu dữ liệu khác bản mẫu. Lấy `maSuatChieu` từ kết quả trước khi gọi sơ đồ ghế. Dùng mã số trong URL. Tiền tố hiển thị như `HD-` chỉ giúp nhận diện loại mã trên giao diện.

## Xác thực

| Người dùng | Đăng nhập | Kiểm tra phiên | Cookie |
|---|---|---|---|
| Khách hàng | `POST /api/auth/khach-hang/login` | `GET /api/auth/khach-hang/me` | `cinemax.kh` |
| Nhân viên | `POST /api/auth/nhan-vien/login` | `GET /api/auth/me` | `cinemax.nv` |

Ví dụ thân yêu cầu JSON cho khách hàng demo

```json
{
  "tenDangNhap": "kh.an01",
  "matKhau": "CineMax@123"
}
```

Giữ cookie khi gửi các yêu cầu tiếp theo. Dùng cùng tên miền trong suốt phiên, kể cả khi thử API trên máy. Với API yêu cầu đăng nhập, kiểm tra phiên nếu nhận 401 và kiểm tra quyền nếu nhận 403. Khách vãng lai cần giữ phiên đặt vé hoặc đơn món trên trình duyệt đã tạo đơn.

## Luồng đặt vé kèm dịch vụ

| Bước | Phương thức và đường dẫn | Đầu vào hoặc kết quả |
|---|---|---|
| Tìm suất | `GET /api/datve/suat-chieu` | Lọc theo `maCumRap`, `maPhim` |
| Xem ghế | `GET /api/datve/suat-chieu/{maSuatChieu}/so-do-ghe` | Dùng mã ghế còn trống của đúng suất |
| Giữ ghế | `POST /api/datve/phieu` | Gửi `maSuatChieu`, `danhSachMaGhe` và tùy chọn ưu đãi |
| Chọn món | `GET /api/datve/suat-chieu/{maSuatChieu}/dich-vu` | Xem món của rạp |
| Chốt món | `POST /api/datve/phieu/{maDatVe}/dich-vu` | Gửi `danhSachMon` |
| Khách vãng lai | `PUT /api/datve/phieu/{maDatVe}/khach-vang-lai` | Cập nhật họ tên, điện thoại và email nếu có |
| Thanh toán | `POST /api/datve/phieu/{maDatVe}/thanh-toan` | Gửi `phuongThuc` và `maYeuCau`. Máy chủ xác định số tiền |
| Tra cứu | `GET /api/datve/phieu/{maDatVe}` | Xem trạng thái phiếu trong phiên hiện tại |

Khi thử lại cùng một yêu cầu thanh toán, giữ nguyên `maYeuCau`. Xem [chốt món](hop-dong-chot-mon-online.md) và [quy tắc thu tiền](hop-dong-thanh-toan-cong.md).

## Đơn món riêng và tác vụ nhân viên

- **Món riêng** dùng `POST /api/datve/mon-rieng/phien` cho khách vãng lai, `POST /api/datve/mon-rieng` để tạo đơn, `PUT /api/datve/mon-rieng/{id}/khach-vang-lai` để lưu thông tin và `POST /api/datve/mon-rieng/{id}/thanh-toan` để thanh toán. Xem [mẫu dữ liệu và trạng thái](dat-mon-rieng-online.md).
- **Giao món** dùng `GET /api/dichvu/hoa-don/{maHoaDon}/giao-mon` để đối chiếu trước khi `POST` đến cùng đường dẫn. Dùng tài khoản dịch vụ đang trong ca tại rạp bán hàng.
- **Quầy vé** lập phiếu bằng `POST /api/quay/phieu` và thu tiền qua `POST /api/quay/phieu/{maHoaDon}/thanh-toan`.
- **Quản lý** xem tồn tại `GET /api/dichvu/kho/ton-hien-tai`, doanh thu tại `GET /api/bao-cao/doanh-thu` và lương tại `GET /api/nhan-su/luong`.
- **Quản trị** kiểm tra `GET /api/quan-tri/hoan-thu-tre` trước khi duyệt hoàn qua `POST /api/quan-tri/hoan-thu-tre/duyet`.

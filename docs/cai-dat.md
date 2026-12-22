# Cài đặt CineMax từ mã nguồn

[README](../README.md) · [Chạy demo](chay-demo.md) · [Cấu hình web](cau-hinh-web-env.md) · [Kiểm thử và triển khai](kiem-thu.md)

## 1. Lấy mã nguồn

Cài Git và Docker Desktop chạy Linux containers trên máy x64, hoặc dùng Docker Engine với Compose v2. Có thể giải nén bản mã nguồn đã nhận thay cho bước clone.

```sh
git clone https://github.com/ThanhQuang010105/HQT_CSDL_Rap_Chieu_Phim_CineMAX.git
cd HQT_CSDL_Rap_Chieu_Phim_CineMAX
```

Chạy các lệnh dưới đây tại thư mục gốc. Nếu chưa thấy `compose.demo.yaml`, kiểm tra lại nhánh hoặc gói mã nguồn đã nhận. Chọn **một** cách chạy tùy nhu cầu.

| Mục đích | Cấu hình | Phần mềm cài thêm |
|---|---|---|
| Trình diễn đầy đủ | [compose.demo.yaml](../compose.demo.yaml) | Không cần |
| Sửa giao diện | [compose.yaml](../compose.yaml) và hai Vite dev server | Node.js 22.13+ và npm |
| Sửa cả API | SQL Server trong Docker, API và web trên máy | .NET SDK 8, Node.js 22.13+ và npm |

## 2. Chạy bản trình diễn

```sh
docker compose -f compose.demo.yaml up -d --build --wait
docker compose -f compose.demo.yaml ps
```

Mở [web khách](http://127.0.0.1:8180), [web nhân viên](http://127.0.0.1:8181) và [Mailpit](http://127.0.0.1:8025). [Tài khoản theo ca và hướng dẫn dừng](chay-demo.md). Bản này tự tạo mật khẩu SQL và dùng dữ liệu mẫu riêng. Đến đây đã có thể thử luồng đặt vé.

## 3. Chạy môi trường phát triển

### Cấu hình backend

Tạo `.env` ở gốc từ [.env.example](../.env.example) nếu chưa có. Ví dụ PowerShell

```powershell
if (!(Test-Path .env)) { Copy-Item .env.example .env }
```

Điền `CINEMAX_SQL_PASSWORD` trước lần chạy đầu tiên. Chọn mật khẩu mạnh, tránh dấu ngoặc kép vì Compose đặt mật khẩu trong chuỗi kết nối. Giữ mật khẩu khớp với tài khoản `sa` trong volume hiện có. Thay giá trị trong tệp không tự đổi mật khẩu của SQL Server đã khởi tạo.

| Biến tại thư mục gốc | Mục đích |
|---|---|
| `CINEMAX_SQL_PASSWORD` | Compose cấu hình SQL Server và truyền `ConnectionStrings__CineMaxDB` vào API |
| `R2__AccountId`, `R2__AccessKeyId`, `R2__SecretAccessKey`, `R2__BucketName`, `R2__PublicUrl` | Cấu hình kho ảnh R2 khi cần tải ảnh lên. Thay các giá trị minh họa bằng cấu hình của nhóm |
| `TICKET_EMAIL_ENABLED`, `RESEND_API_KEY`, `RESEND_FROM_EMAIL` | Gửi vé và xác nhận đơn qua Resend, mặc định tắt. Xem [cấu hình gửi thư](gui-ve-resend.md) |

Không đưa `.env`, mật khẩu, khóa R2 hoặc Resend lên Git. Chỉ dùng địa chỉ công khai của kho ảnh ở hai frontend.

```sh
docker compose up -d --build
docker compose ps -a
```

SQL Server mở tại `127.0.0.1,14333`, database `CineMaxDB`. Container `db-init` chạy một lần rồi thoát với mã 0. Kiểm tra [API ping](http://127.0.0.1:5090/api/dichvu/ping) sau khi khởi tạo xong. Nếu cần nhận OTP cục bộ, thay lệnh khởi động bằng lệnh dưới đây và đảm bảo cổng 8025 đang trống.

```sh
docker compose -f compose.yaml -f compose.mailpit.yaml up -d --build
```

[File bổ sung](../compose.mailpit.yaml) cấu hình SMTP cho OTP. Gửi vé và đơn món vẫn theo cấu hình Resend. Riêng bản trình diễn đưa cả ba loại thư vào Mailpit.

### Chạy hai web

```sh
npm --prefix app/customer-web ci
npm --prefix app/staff-web ci
```

Mở hai terminal tại thư mục gốc, mỗi terminal chạy một lệnh.

```sh
npm --prefix app/customer-web run dev
npm --prefix app/staff-web run dev
```

Mở [web khách](http://127.0.0.1:5173) và [web nhân viên](http://127.0.0.1:5174). Mỗi app đọc biến môi trường tiến trình trước, tiếp theo là `.env` của app, cuối cùng là [.env.example của khách](../app/customer-web/.env.example) hoặc [.env.example của nhân viên](../app/staff-web/.env.example). Chỉ cần sao chép file mẫu trong từng app nếu muốn đổi mặc định.

- `CINEMAX_DEV_HOST` và `CINEMAX_DEV_PORT` điều khiển địa chỉ Vite.
- `CINEMAX_API_TARGET` mặc định là `http://127.0.0.1:5090` cho proxy `/api` và `/hubs`.
- `R2__PublicUrl` phải khớp với URL công khai của kho ảnh. Khởi động lại Vite hoặc build lại sau khi đổi biến. Xem [các biến E2E](cau-hinh-web-env.md).

### Chạy API bằng .NET trên máy nếu cần gỡ lỗi

Dừng API Docker để nhường cổng 5090. Dùng PowerShell 7 và nhập cùng mật khẩu SQL đã cấu hình ở trên. Kết nối này dùng cổng công bố ra máy thay cho tên dịch vụ `db` trong mạng Compose.

```powershell
docker compose stop api
docker compose up -d --wait db
docker compose run --rm db-init
$env:ASPNETCORE_ENVIRONMENT = 'Development'
$password = Read-Host 'Mật khẩu SQL cục bộ' -MaskInput
$env:ConnectionStrings__CineMaxDB = 'Server=127.0.0.1,14333;Database=CineMaxDB;User ID=sa;Password="{0}";Encrypt=True;TrustServerCertificate=True;' -f $password
Remove-Variable password
dotnet run --project app/backend/CineMax.Api --no-launch-profile --urls http://127.0.0.1:5090
```

Mở [Swagger](http://127.0.0.1:5090/swagger/index.html). Khi chạy trực tiếp, đặt biến cho tiến trình API nếu cần R2, SMTP và các tùy chọn khác. Phần ánh xạ biến của Compose chỉ áp dụng cho container. Đóng terminal sau khi gỡ lỗi.

## 4. Dừng và xử lý lỗi

- Dừng Vite hoặc `dotnet run` bằng Ctrl+C. Dùng `docker compose down` cho môi trường phát triển. Nếu có Mailpit, dùng `docker compose -f compose.yaml -f compose.mailpit.yaml down`.
- Nếu API chưa sẵn sàng, xem `docker compose logs --tail 60 db db-init api`. Kiểm tra dung lượng đĩa Docker và trạng thái `db-init` trước khi chạy lại.
- Nếu web trả 502, kiểm tra API ping và `CINEMAX_API_TARGET`. Nếu chỉ thiếu ảnh, đối chiếu [cách phục vụ ảnh](kien-truc.md) với chế độ đang chạy.
- Dữ liệu nằm trong volume. Tránh `down -v` trên môi trường cần giữ dữ liệu.

# Kiểm thử và triển khai

[README](../README.md) · [Cài đặt](cai-dat.md) · [GitHub Actions](../.github/workflows/ci.yml)

## Kiểm thử nhanh

Dùng .NET SDK 8 và Node.js 22.13+ theo [môi trường phát triển](cai-dat.md). Chạy từ thư mục gốc.

```sh
dotnet restore app/backend/CineMax.sln
dotnet test app/backend/CineMax.sln -c Release --no-restore
```

Với mỗi web, cài thư viện đúng theo lockfile, kiểm tra mã, chạy unit test và build.

```sh
npm --prefix app/customer-web ci
npm --prefix app/customer-web run lint
npm --prefix app/customer-web run test:coverage
npm --prefix app/customer-web run build

npm --prefix app/staff-web ci
npm --prefix app/staff-web run lint
npm --prefix app/staff-web run test:coverage
npm --prefix app/staff-web run build
```

## API, SQL Server và trình duyệt

Các bài này ghi dữ liệu. Dùng bản mã nguồn sạch, không có khóa dịch vụ thật. Đảm bảo cổng 5090 và 14333 trống. Không đặt `CINEMAX_TEST_BASE_URL` trỏ đến hệ thống thật. Chạy các bước sau **trong cùng một terminal PowerShell** sau khi đã cài thư viện hai web.

```powershell
$env:COMPOSE_PROJECT_NAME = "cinemax-ci-$([guid]::NewGuid().ToString('N'))"
$env:CINEMAX_SQL_PASSWORD = "Ci!7$([guid]::NewGuid().ToString('N'))"
$env:TICKET_EMAIL_ENABLED = 'false'
docker compose up -d --build
Invoke-RestMethod http://127.0.0.1:5090/api/dichvu/ping
```

Đợi đến khi API trả `ok = true`. Nếu lần đầu chưa kết nối được, chạy lại lệnh ping. Kiểm tra `docker compose logs --tail 80 db-init api` nếu lỗi kéo dài. Bộ test yêu cầu tên project bắt đầu bằng `cinemax-ci-` để tránh dùng nhầm database.

```powershell
node --test --test-concurrency=1 "app/backend/Tests/CineMax.IntegrationTests/**/*.test.mjs"
npm --prefix app/staff-web exec -- playwright install chromium
npm --prefix app/customer-web run test:e2e
npm --prefix app/staff-web run test:e2e
```

Chạy tuần tự như CI. Playwright tự mở Vite trên cổng 5182 cho khách và 5181 cho nhân viên. [Cấu hình test](cau-hinh-web-env.md) cho phép đổi cổng và API đích. Trên Linux, CI dùng `npx playwright install --with-deps chromium` trong thư mục web nhân viên.

Sau khi kiểm tra log, dọn **đúng project thử nghiệm vừa tạo**. Lệnh có `--volumes` xóa cả dữ liệu của project đó. Bỏ cờ này nếu cần giữ dữ liệu để điều tra.

```powershell
if ($env:COMPOSE_PROJECT_NAME -match '^cinemax-ci-[a-f0-9]{32}$') {
    docker compose down --volumes
    Remove-Item Env:COMPOSE_PROJECT_NAME, Env:CINEMAX_SQL_PASSWORD, Env:TICKET_EMAIL_ENABLED
}
```

## CI trên GitHub

[Workflow CI](../.github/workflows/ci.yml) chạy khi push hoặc mở pull request hướng tới `develop` và `main`. Các nhóm kiểm tra bao gồm audit npm, lint, coverage và build hai web, restore và test .NET, kiểm thử tích hợp API với SQL Server và E2E Chromium. Khi lỗi, xem log của bước đầu tiên bị lỗi và trace Playwright nếu có. Workflow hiện không tự triển khai.

## Triển khai

### Trình diễn trên một máy

Dùng [Docker demo](chay-demo.md) để chạy hai web, API, SQL Server Developer và Mailpit với dữ liệu mẫu. Các cổng được gắn vào địa chỉ loopback. Mật khẩu dùng chung, cổng thu giả lập và hộp thư mở phù hợp cho máy trình diễn cá nhân.

### Tách hai web lên Vercel

Đây là phương án cấu hình khi tách dịch vụ. Cần chuẩn bị API và SQL Server riêng trước khi đưa web lên.

| Cấu hình | Web khách hàng | Web nhân viên |
|---|---|---|
| Root Directory | `app/customer-web` | `app/staff-web` |
| Framework | Vite | Vite |
| Build Command | `npm run build` | `npm run build` |
| Output Directory | `dist` | `dist` |

1. Build API từ [Dockerfile backend](../app/backend/Dockerfile) với build context `app/backend`. Chạy trên dịch vụ hỗ trợ tiến trình .NET dài hạn, tác vụ nền và kết nối SQL Server. Container nghe cổng 8080.
2. Cấu hình kết nối `ConnectionStrings__CineMaxDB`, khóa bảo vệ dữ liệu, nơi lưu trạng thái cổng, SMTP, Resend và R2 trên máy chủ. Dùng tài khoản SQL riêng, sao lưu trước khi [nâng cấp schema](co-so-du-lieu.md). Không đưa tài khoản demo hoặc Mailpit lên hệ thống công khai.
3. Đặt `R2__PublicUrl` cho từng dự án web trước khi build. Cấu hình proxy cho `/api/*` và `/hubs/*` tới backend, bảo đảm hỗ trợ cookie và kết nối SignalR. `CINEMAX_API_TARGET` chỉ điều khiển proxy của Vite khi phát triển.
4. Đặt quy tắc SPA về `index.html` sau các đường dẫn API, hub và tài nguyên tĩnh. Có thể tham khảo [Nginx của bản demo](../docker/web.conf) về cách phân luồng. Hạ tầng triển khai cần cấu hình HTTPS và chuyển tiếp đúng thông tin giao thức.
5. Kiểm tra tải lại trang chi tiết phim, đăng nhập từng vai trò, tải ảnh, giữ và hủy ghế, nhận email và giao món trên môi trường thử. Trước khi nhận tiền thật cần tích hợp cổng thanh toán thực và thay cấu hình SQL Server Developer của bản trình diễn.

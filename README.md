<h1 align="center">
  <picture>
    <source media="(max-width: 600px)" srcset="docs/images/cinemax-cover-mobile.png">
    <img src="docs/images/cinemax-cover.png" width="100%" alt="CineMax · Hệ thống quản lý rạp chiếu phim. Chạm cảm xúc, trọn thước phim.">
  </picture>
</h1>

<p align="center">
  <strong>CineMax</strong> kết nối đặt vé trực tuyến, bán hàng tại quầy và quản lý doanh thu của từng rạp.
</p>

<p align="center">
  <a href="docs/chay-demo.md"><img src="docs/images/launch.svg" alt="Chạy demo bằng Docker"></a>
  &nbsp;
  <a href="docs/man-hinh.md"><img src="docs/images/gallery.svg" alt="Xem giao diện khách hàng và nhân viên"></a>
</p>

<p align="center">
  <a href="docs/kien-truc.md">Kiến trúc</a> ·
  <a href="docs/co-so-du-lieu.md">Dữ liệu</a> ·
  <a href="docs/api.md">API</a> ·
  <a href="docs/kiem-thu.md">Kiểm thử</a>
</p>

## Chạy thử bằng Docker

Cài Docker Desktop với Linux containers trên máy x64, hoặc Docker Engine kèm Compose v2. Từ thư mục chứa [compose.demo.yaml](compose.demo.yaml), chạy

```sh
docker compose -f compose.demo.yaml up -d --build --wait
```

Lần đầu cần Internet để tải image và thư viện. Compose tự tạo cơ sở dữ liệu và chạy cả hai web, API cùng hộp thư thử. Không cần tạo `.env` cho bản demo.

| Mở trên máy | Tài khoản thử |
|---|---|
| [Web khách hàng](http://127.0.0.1:8180) | `kh.an01` hoặc mua vãng lai |
| [Web nhân viên](http://127.0.0.1:8181) | `admin` quản trị hệ thống, `ql.nam01` quản lý CineMax TP.HCM |
| [Mailpit](http://127.0.0.1:8025) | Đọc OTP, vé và xác nhận đơn bắp nước |

**Mật khẩu mẫu** là `CineMax@123`. Bản demo dùng cổng thanh toán giả lập và giữ thư trong Mailpit. Khi dừng, dùng `docker compose -f compose.demo.yaml down` để giữ lại dữ liệu.

### Thử một lượt mua và nhận món

1. Mở web khách hàng, chọn **CineMax TP.HCM**, chọn suất, ghế và một combo. Điền email để nhận vé.
2. Thanh toán QR giả lập. Mở Mailpit xem vé và ghi lại **mã hóa đơn `HD-…`** trên màn hình xác nhận.
3. Mở web nhân viên, dùng `nv.dichvu03` trước 12 giờ hoặc `nv.dichvu01` từ 12 giờ theo giờ Việt Nam. Vào **Giao hàng**, nhập mã hóa đơn, đối chiếu món và xác nhận đã giao.

[Hướng dẫn từ đầu, tài khoản tại từng rạp và bản offline](docs/chay-demo.md) · [Xem toàn bộ ảnh chụp](docs/man-hinh.md)

| Phim đang chiếu | Lập lịch chiếu tại rạp |
|---|---|
| [![Danh sách phim trên web khách hàng](docs/images/phim.jpg)](docs/images/phim.jpg) | [![Lịch chiếu theo phòng](docs/images/lich-chieu.jpg)](docs/images/lich-chieu.jpg) |
| **Mua bắp nước riêng** | **Bán dịch vụ tại quầy** |
| [![Chọn combo và xem tạm tính](docs/images/bap-nuoc.jpg)](docs/images/bap-nuoc.jpg) | [![Danh mục món và đơn tại quầy](docs/images/quay-dich-vu.jpg)](docs/images/quay-dich-vu.jpg) |

## Chức năng theo module

| Module | Chức năng chính |
|---|---|
| [Tài khoản](docs/van-hanh-rap.md) | Đăng ký, OTP, hồ sơ, đổi mật khẩu, phân quyền theo vai trò, cụm rạp và ca làm |
| [Cụm rạp, phim và lịch chiếu](docs/quan-ly-cum-rap.md) | Quản lý rạp, phòng, ghế, lịch công bố phim, mở bán, bảng giá và xử lý sự cố suất chiếu |
| [Đặt vé online](docs/van-hanh-dat-ve.md) | Tìm phim, chọn ghế, giữ chỗ có thời hạn, thêm món, thanh toán, [nhận vé qua email](docs/gui-ve-resend.md), tra cứu và hủy vé |
| [Quầy vé](docs/van-hanh-quay.md) | Bán vé, cấp thẻ ưu đãi, thu tiền, in lại hóa đơn, hủy vé và xử lý hoàn tiền |
| [Dịch vụ và kho](docs/van-hanh-dich-vu.md) | [Mua món riêng](docs/dat-mon-rieng-online.md), bán combo tại quầy, giao món, nhập tồn, cảnh báo và kiểm kê |
| [Nhân sự và báo cáo](docs/van-hanh-nhan-su.md) | Phân ca, chấm công, nghỉ phép, lương, hoa hồng, doanh thu theo kỳ và xuất CSV |
| [Kỹ thuật và quản trị](docs/api.md) | Bảo trì phòng và ghế, quản lý banner, ảnh, tài khoản nhân viên, tham số và duyệt hoàn khoản thu trễ |

## Kiến trúc và công nghệ

<p>
  <a href="docs/kien-truc.md"><img src="docs/images/stack.svg" alt="React 19 · ASP.NET Core 8 · SQL Server 2022"></a>
  <a href="docs/chay-demo.md"><img src="docs/images/docker.svg" alt="Docker Compose"></a>
  <a href="docs/api.md"><img src="docs/images/swagger.svg" alt="API Swagger"></a>
</p>

CineMax là đồ án môn **Hệ quản trị cơ sở dữ liệu**. Hai ứng dụng dùng chung dữ liệu về ghế, tồn kho và thanh toán. Khách có thể đặt vé kèm bắp nước trên web rồi dùng mã hóa đơn để nhận món tại rạp.

```mermaid
flowchart LR
    KH["Web khách hàng<br/>React · 8180"] --> N["Nginx"]
    NV["Web nhân viên<br/>React · 8181"] --> N
    N -->|"/api và /hubs"| API["ASP.NET Core 8"]
    N -->|"/media/seed"| IMG["Ảnh đóng gói"]
    API -->|ADO.NET| DB[("SQL Server 2022")]
    API --> PAY["Cổng thanh toán giả lập"]
    API --> MAIL["Mailpit · 8025"]
    API --> VOL["Ảnh tải lên và khóa<br/>Docker volume"]
```

Sơ đồ mô tả bản Docker demo. Hai web dùng **React 19, Vite 7, Tailwind CSS 3**. API dùng **C#**, **Microsoft.Data.SqlClient**, **SignalR** và **SkiaSharp**. SQL Server xử lý giao dịch qua T-SQL, stored procedure và trigger. Khi cấu hình dịch vụ ngoài, API hỗ trợ Cloudflare R2 cho ảnh và Resend cho email vé, đơn món.

[Kiến trúc và luồng thanh toán](docs/kien-truc.md) · [Schema, thủ tục, trigger và seed](docs/co-so-du-lieu.md) · [Swagger và endpoint](docs/api.md)

## Cấu trúc dự án

```text
app/
├── customer-web/           React cho khách hàng
├── staff-web/              React cho nhân viên và quản trị
└── backend/
    ├── CineMax.sln
    ├── CineMax.Api/        Core, Hubs, Modules, Program.cs
    └── Tests/              Unit test và kiểm thử tích hợp
sql/                        00_contracts, rap, datve, quay, dv, demo
scripts/seed/               Dữ liệu, ảnh và công cụ nhập danh mục
docker/                     Build web, Nginx, tạo dữ liệu và lịch mẫu
docs/                       Tài liệu kỹ thuật và ảnh chụp
.github/workflows/ci.yml    GitHub Actions
```

## Phát triển, kiểm thử và triển khai

- **Chạy từ mã nguồn** theo [hướng dẫn cài đặt](docs/cai-dat.md). Cấu hình tách theo [API và Compose](.env.example), [web khách](app/customer-web/.env.example) và [web nhân viên](app/staff-web/.env.example).
- **Kiểm thử** bằng xUnit, Node.js và Playwright trên Chromium. Xem [lệnh chạy, CI và triển khai](docs/kiem-thu.md) cùng [workflow thực tế](.github/workflows/ci.yml).
- **Đóng góp** theo [quy ước Git của nhóm](docs/dong-gop.md). Mở pull request về `develop` cho tính năng và sửa lỗi thông thường.

## Thành viên và giấy phép

| Thành viên | Schema phụ trách | Phạm vi chính |
|---|---|---|
| Đặng Dương Thanh Quang · TV1 | `rap` | Nhóm trưởng, rạp, phòng, ghế, suất chiếu và bảo trì |
| Pham Le Thanh Tu · TV2 | `datve` | Khách hàng, đặt vé, phát hành và hủy vé |
| Nguyễn Bách Kha Vân · TV3 | `quay` | Bán tại quầy, hóa đơn, thanh toán và ưu đãi |
| Cao Quoc Ty · TV4 | `dv` | Dịch vụ, kho, nhân sự và báo cáo |

[Tất cả người đóng góp](https://github.com/ThanhQuang010105/HQT_CSDL_Rap_Chieu_Phim_CineMAX/graphs/contributors)

Kho mã nguồn chưa có tệp `LICENSE` chung. Một số tài nguyên có giấy phép riêng, gồm [phông Be Vietnam Pro](app/staff-web/public/licenses/be-vietnam-pro-OFL.txt) và [bộ ảnh món tạm](app/staff-web/public/anh-mon-tam/LICENSE.txt). Xem [nguồn dữ liệu phim, ảnh món và phạm vi mô phỏng](docs/co-so-du-lieu.md) trước khi dùng lại tài nguyên.

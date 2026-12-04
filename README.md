# CineMax

Hai frontend ReactJS + Tailwind dùng chung một API ASP.NET Core 8 và SQL Server. Backend có một project, chia theo module nghiệp vụ và có module Tệp ảnh dùng chung. C# gọi stored procedure bằng ADO.NET.

| Đường dẫn | Nội dung |
|---|---|
| app/customer-web | Web khách hàng |
| app/staff-web | Web nhân viên, quản lý, quản trị, kỹ thuật và demo T1/T2 |
| app/backend/CineMax.sln | Solution của backend |
| app/backend/CineMax.Api/Modules | TaiKhoan, Rap, DatVe, Quay, NhanSu, BaoCao, DichVu, TepAnh |
| app/backend/Tests | Vị trí cho kiểm thử tích hợp |
| app/_legacy-winforms | Mã phiên WinForms lưu tham khảo |
| sql | Script chung và bốn thư mục schema theo phân công |
| docs | Đề bài, phân công và thiết kế |
| demo | Video và ảnh trình bày |

## Thành viên & Schema
| Thành viên | Schema | Kịch bản tranh chấp |
|------------|--------|----------------------|
| TV1 (Nhóm trưởng) | rap   | Lost Update #1 (Giữ ghế) |
| TV2 | datve | Phantom Read (6 vé/ngày) |
| TV3 | quay  | Unrepeatable Read + Deadlock |
| TV4 | dv    | Lost Update #2 (Tồn kho) + Deadlock phụ |

## Quy ước Git
- Nhánh: `feature/<tv>-<mô-tả>`  (vd: `feature/tv1-sp-giu-ghe`)
- Nhánh `main` luôn chạy được
- Sửa `/app/backend/CineMax.Api/Core` hoặc `/sql/00_contracts`: phải tạo Pull Request và có chủ sở hữu duyệt

## Chạy API và SQL Server bằng Docker

Trên Windows, bật Docker Desktop ở chế độ Linux containers. Từ gốc repo, sao chép `.env.example` thành `.env` và đặt `CINEMAX_SQL_PASSWORD` theo chính sách mật khẩu SQL Server. Dùng mật khẩu riêng cho máy phát triển và tránh dấu ngoặc kép trong mật khẩu.

~~~powershell
Copy-Item .env.example .env
# Điền CINEMAX_SQL_PASSWORD trong .env trước khi chạy lệnh dưới
docker compose up -d --build
~~~

Compose chờ SQL Server sẵn sàng, tạo bảng và nạp dữ liệu đăng nhập mẫu vào volume mới rồi khởi động API. Kiểm tra tại `http://127.0.0.1:5090/api/dichvu/ping`. Hai web React chạy bằng Vite theo bước 3 và 4 bên dưới.

Để dùng màn **Bán tại quầy**, chạy thêm các bước trong mục [Cài SQL cho màn bán tại quầy](#cài-sql-cho-màn-bán-tại-quầy).

- **Mở SSMS** qua `127.0.0.1,14333`, chọn SQL Server Authentication và dùng tài khoản `sa` với mật khẩu trong `.env`. Bật Trust server certificate khi kết nối môi trường phát triển.
- **Debug API trên máy** bằng cách dừng API trong Docker với `docker compose stop api`. Nếu chưa khởi tạo database, chạy `docker compose up db-init` và đợi thông báo dịch vụ `db-init` thoát với mã `0`. Cấu hình biến môi trường `ConnectionStrings__CineMaxDB` cho tiến trình .NET với server `127.0.0.1,14333`, database `CineMaxDB`, tài khoản SQL ở trên và `TrustServerCertificate=True`. Chạy API trên cổng `5090` như bước 2.
- **Dừng môi trường** bằng `docker compose down`. Database được giữ trong volume `sql-data`. Khi schema thay đổi, áp dụng script cập nhật cho database đang dùng.

Nếu `CineMaxDB` đã tồn tại, chạy [script metadata ảnh](sql/00_contracts/02_tep_anh.sql) rồi [script thủ tục gắn ảnh](sql/00_contracts/03_thu_tuc_tep_anh.sql) trong SSMS. Có thể chạy lại cả hai script trên cùng database.

## Chạy trên máy phát triển

Cần .NET 8 SDK/ASP.NET Core Runtime 8, Node.js 22.12 trở lên và npm. Chạy các lệnh từ gốc repo.

1. Với database mới, mở SSMS và chạy lần lượt các file sau, đợi mỗi file chạy thành công trước khi sang file kế tiếp.
   1. `sql/00_contracts/00_create_database.sql` tạo CineMaxDB và các schema.
   2. `sql/00_contracts/01_taoCSDL.sql` tạo bảng và ràng buộc.
   3. `sql/00_contracts/02_tep_anh.sql` tạo bảng metadata ảnh Cloudflare R2 và liên kết với sản phẩm, combo và phim.
   4. `sql/00_contracts/03_thu_tuc_tep_anh.sql` cài thủ tục tra và gắn ảnh.
   5. `sql/dv/01_nhan_vien_mau_va_dang_nhap.sql` tạo dữ liệu mẫu và các stored procedure xác thực nhân viên.
2. Kiểm tra connection string trong `app/backend/CineMax.Api/appsettings.json`. Chạy backend ở terminal riêng:

~~~powershell
dotnet run --project app/backend/CineMax.Api --urls http://127.0.0.1:5090
~~~

3. Chạy web khách hàng ở terminal thứ hai:

~~~powershell
npm --prefix app/customer-web ci
npm --prefix app/customer-web run dev
~~~

4. Chạy web nhân viên ở terminal thứ ba:

~~~powershell
npm --prefix app/staff-web ci
npm --prefix app/staff-web run dev
~~~

Mở http://localhost:5173 cho khách hàng hoặc http://localhost:5174 cho nhân viên. Vite chuyển các yêu cầu /api và /hubs về backend. Kiểm tra kết nối tại /api/dichvu/ping trên một trong hai địa chỉ web.

## Đăng nhập nhân viên (dữ liệu mẫu)

Nếu máy đã có database mẫu từ phiên bản trước, chạy lại file `sql/dv/01_nhan_vien_mau_va_dang_nhap.sql` trong CineMaxDB trước khi chạy backend mới. Script nâng cấp mã băm cũ của tài khoản mẫu và cập nhật thủ tục kiểm tra phiên. Mật khẩu dev của mọi tài khoản: `CineMax@123`.

| Vai trò | 00:00 đến trước 12:00 | 12:00 đến trước 00:00 hôm sau | Mật khẩu demo |
|---|---|---|---|
| Quản trị hệ thống (miễn ca) | `admin` | `admin` | `CineMax@123` |
| Quản lý | `ql.nam01` | `ql.linh02` | `CineMax@123` |
| Kỹ thuật | `nv.kythuat01` | `nv.kythuat03` | `CineMax@123` |
| Dịch vụ | `nv.dichvu03` | `nv.dichvu01` | `CineMax@123` |
| Bán vé / thu ngân | `nv.banve01` | `nv.banve02` | `CineMax@123` |

Để thử thông báo từ chối, dùng cùng mật khẩu với `nv.dichvu02` (chưa có lịch mới), `nv.kythuat02` (bị khóa) hoặc `nv.banve03` (đã nghỉ việc).

Giờ trong bảng là giờ Việt Nam. Khi chạy script mẫu, SQL tạo các phân công còn thiếu từ hôm nay đến hết bảy ngày tiếp theo. Nếu đã cài script và chỉ cần thêm lịch cho buổi test, chọn `CineMaxDB` trong SSMS rồi chạy `EXEC dv.sp_BoSungLichDemo;`. Ca đã hủy hoặc đã hoàn thành vẫn giữ trạng thái của mình. Nhân viên ngoài ca nhận thông báo về ca sắp tới, hoặc thông báo chưa có lịch.

API: `POST /api/auth/nhan-vien/login`, `POST /api/auth/logout`, `GET /api/auth/me` (cookie `cinemax.nv`). Sidebar và header của từng vai trò cấu hình ở `app/staff-web/src/layout/roles.js` và `src/pages/*/routes.js`.

## API tải ảnh danh mục

Điền năm biến `R2__*` trong `.env` theo [mẫu cấu hình](.env.example). Dùng khóa **Object Read & Write** giới hạn trong bucket ảnh. `R2__PublicUrl` là địa chỉ dùng để hiển thị ảnh, ví dụ URL `r2.dev` khi phát triển hoặc tên miền riêng của bucket. Chạy `docker compose up -d --build api` để dựng lại API với cấu hình mới. Khi chạy bằng `dotnet run`, đặt các biến môi trường cho tiến trình .NET.

Đăng nhập bằng tài khoản **Quản lý đang trong ca**, sau đó gửi `POST` với kiểu `multipart/form-data` và trường `file`.

| Endpoint | Ảnh được gắn |
|---|---|
| `/api/tep-anh/san-pham/{ma}` | Ảnh đại diện sản phẩm |
| `/api/tep-anh/combo/{ma}` | Ảnh đại diện combo |
| `/api/tep-anh/phim/{ma}/poster` | Poster phim |

API nhận ảnh tĩnh JPEG, PNG hoặc WebP, tối đa 5 MiB. Mỗi cạnh tối đa 4.096 px và tổng tối đa 12 triệu điểm ảnh. Ảnh được chuyển sang WebP rồi tải lên R2. Khi thành công, API trả mã ảnh, URL và metadata. API trả `503` nếu chưa cấu hình R2.

## Cài SQL cho màn bán tại quầy

Sau khi tạo bảng và nạp tài khoản mẫu bằng Compose hoặc SSMS, mở database `CineMaxDB` trong SSMS và thực hiện các bước sau.

1. **Với database đã có từ trước**, chạy đoạn SQL dưới đây để cập nhật ràng buộc hóa đơn trên dữ liệu hiện có. Database tạo mới từ nhánh này đã có ràng buộc mới.
2. Chạy [`sql/dv/02_phieu_dich_vu.sql`](sql/dv/02_phieu_dich_vu.sql) để cài thủ tục lập và hủy phiếu, trừ kho và hoàn kho.
3. Chạy [`sql/dv/03_danh_muc_tai_quay.sql`](sql/dv/03_danh_muc_tai_quay.sql) để cài thủ tục lấy danh mục món lẻ và combo tại cụm rạp.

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

## Build

~~~powershell
dotnet build app/backend/CineMax.sln
npm --prefix app/customer-web run build
npm --prefix app/staff-web run build
~~~

Mỗi web tạo thư mục dist riêng. Khi triển khai, cấu hình web server chuyển tiếp /api và /hubs đến cùng backend. Các màn nghiệp vụ và đăng nhập là khung phát triển. Các endpoint ping và DemoHub có thể chạy khi chưa có dữ liệu nghiệp vụ.

[Xem thiết kế chi tiết](docs/kien-truc.md)

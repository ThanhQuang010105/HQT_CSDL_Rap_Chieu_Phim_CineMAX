# CineMax

Hai frontend ReactJS + Tailwind dùng chung một API ASP.NET Core 8 và SQL Server. Backend có một project, chia theo bảy module. C# gọi stored procedure bằng ADO.NET.

| Đường dẫn | Nội dung |
|---|---|
| app/customer-web | Web khách hàng |
| app/staff-web | Web nhân viên, quản lý, quản trị, kỹ thuật và demo T1/T2 |
| app/backend/CineMax.sln | Solution của backend |
| app/backend/CineMax.Api/Modules | TaiKhoan, Rap, DatVe, Quay, NhanSu, BaoCao, DichVu |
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

## Chạy trên máy phát triển

Cần .NET 8 SDK/ASP.NET Core Runtime 8, Node.js 22.12 trở lên và npm. Chạy các lệnh từ gốc repo.

1. Trên SQL Server dùng SSMS chạy `sql/00_contracts/00_create_database.sql` để tạo CineMaxDB và bốn schema. Khung repo hiện chưa có bảng, seed và SP nghiệp vụ.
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

Sau khi có bảng (`sql/00_contracts/CineMax_TaoCSDL_v2.sql`), chạy `sql/dv/01_nhan_vien_mau_va_dang_nhap.sql` trong SSMS (kiểm tra dòng `USE` khớp database trong `appsettings.json`). Script thêm nhân viên mẫu, ca làm, phân ca, đơn nghỉ phép và SP `dv.sp_LayTaiKhoanNhanVien`. Mật khẩu dev của mọi tài khoản: `CineMax@123`.

| Tên đăng nhập | Vai trò | Ghi chú |
|---|---|---|
| admin | Quản trị viên | |
| ql.nam01 | Quản lý | |
| nv.dichvu01, nv.dichvu02 | Nhân viên dịch vụ | |
| nv.banve01, nv.banve02 | Nhân viên bán vé | |
| nv.kythuat01 | Nhân viên kỹ thuật | |
| nv.kythuat02 | Nhân viên kỹ thuật | Tài khoản bị khóa (thử báo lỗi) |
| nv.banve03 | Nhân viên bán vé | Đã nghỉ việc (thử báo lỗi) |

API: `POST /api/auth/nhan-vien/login`, `POST /api/auth/logout`, `GET /api/auth/me` (cookie `cinemax.nv`). Sidebar và header của từng vai trò cấu hình ở `app/staff-web/src/layout/roles.js` và `src/pages/*/routes.js`.

## Build

~~~powershell
dotnet build app/backend/CineMax.sln
npm --prefix app/customer-web run build
npm --prefix app/staff-web run build
~~~

Mỗi web tạo thư mục dist riêng. Khi triển khai, cấu hình web server chuyển tiếp /api và /hubs đến cùng backend. Các màn nghiệp vụ và đăng nhập là khung phát triển. Các endpoint ping và DemoHub có thể chạy khi chưa có dữ liệu nghiệp vụ.

[Xem thiết kế chi tiết](docs/kien-truc-backend.md)

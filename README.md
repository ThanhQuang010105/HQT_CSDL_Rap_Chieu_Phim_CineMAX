# CineMAX – Hệ thống quản lý bán vé rạp chiếu phim
Môn: CSC12003 – Hệ quản trị CSDL | Mã đồ án: 2627.HQT.01

## Công nghệ
- SQL Server 2019/2022 + SSMS
- ASP.NET Core Web API (C#, .NET 8) – ADO.NET thuần
- Frontend: HTML, JavaScript, Tailwind CSS (thư mục `frontend/`), SignalR cho log demo
- Mọi thao tác CSDL thực hiện qua Stored Procedure, **không viết SQL inline trong C#**

## Cấu trúc thư mục
| Thư mục | Nội dung |
|---------|----------|
| /docs   | Usecase, ERD, Báo cáo, Biên bản họp |
| /sql    | Script SQL theo 4 schema (rap/datve/quay/dv) |
| /app/CineMax.Api | Web API (Controllers, Services, Repositories) + `frontend/` (giao diện web) |
| /app/_legacy-winforms | Code WinForms cũ, giữ để port sang web, không build |
| /demo   | Video demo dự phòng, ảnh chụp kịch bản |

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
- Sửa `/app/CineMax.Api/Core` hoặc `/sql/00_contracts`: phải tạo Pull Request và có chủ sở hữu duyệt

## Hướng dẫn chạy
1. Chạy script `/sql/00_contracts/00_create_database.sql`
2. Chạy lần lượt: `rap → datve → quay → dv` (01_tables → 02_seed → 03_sp → 04_reset_demo)
3. Mở `/app/CineMax.sln` → cập nhật chuỗi kết nối trong `app/CineMax.Api/appsettings.json`
4. `dotnet run --project app/CineMax.Api` rồi mở địa chỉ hiển thị (frontend và API chung một server)

# CineMax

Hai frontend ReactJS + Tailwind dùng chung một API ASP.NET Core 8 và SQL Server. Backend có một project, chia theo module nghiệp vụ và có module Tệp ảnh dùng chung. C# gọi stored procedure bằng ADO.NET.

| Đường dẫn | Nội dung |
|---|---|
| app/customer-web | Web khách hàng |
| app/staff-web | Web nhân viên, quản lý, quản trị, kỹ thuật và demo T1/T2 |
| app/backend/CineMax.sln | Solution của backend |
| app/backend/CineMax.Api/Modules | TaiKhoan, Rap, DatVe, Quay, NhanSu, BaoCao, DichVu, TepAnh |
| app/backend/Tests | Unit test .NET và kiểm thử tích hợp SQL Server |
| app/_legacy-winforms | Mã phiên WinForms lưu tham khảo |
| sql | Script chung và bốn thư mục schema theo phân công |
| docs | Đề bài, phân công và thiết kế |
| demo | Video và ảnh trình bày |

## Thành viên & Schema

Bảng dữ liệu nằm trong schema `dbo`. Bốn schema `rap`, `datve`, `quay`, `dv` là **của stored procedure, không phải của bảng**: nhìn tiền tố để biết ai viết SP. Chi tiết ở [Quy ước CSDL và stored procedure](docs/quy-uoc-nhom.md).

| Thành viên | Schema của SP | Kịch bản tranh chấp |
|------------|--------|----------------------|
| TV1 (Nhóm trưởng) | rap   | Dirty Read (Trạng thái ghế) |
| TV2 | datve | Phantom Read (6 vé/ngày) |
| TV3 | quay  | Unrepeatable Read + Deadlock |
| TV4 | dv    | Lost Update #2 (Tồn kho) + Deadlock phụ |

## Quy ước Git

Đặt tên nhánh theo mẫu `<loại>/<tv>-<mô-tả>`. Dùng chữ thường, không dấu và dấu gạch nối giữa các từ. Chọn loại theo mục đích chính của công việc.

| Loại nhánh | Mục đích | Ví dụ |
|---|---|---|
| `feature/` | Thêm chức năng mới | `feature/tv4-combo-catalog` |
| `fix/` | Sửa lỗi hoặc bổ sung hành vi còn thiếu của chức năng hiện có | `fix/tv4-catalog-images` |
| `refactor/` | Cải tổ code, giữ nguyên hành vi nghiệp vụ | `refactor/tv4-catalog-components` |
| `chore/` | Bảo trì, cấu hình và công cụ phát triển | `chore/tv4-docker-config` |
| `test/` | Bổ sung hoặc sửa kiểm thử | `test/tv4-combo-workflows` |
| `docs/` | Cập nhật tài liệu | `docs/tv4-git-conventions` |
| `ci/` | Cập nhật workflow CI | `ci/tv4-test-discovery` |
| `hotfix/` | Sửa gấp lỗi của phiên bản đang chạy trên production | `hotfix/tv4-payment-error` |

Tạo nhánh công việc từ `develop` đã cập nhật và mở Pull Request về `develop`. Với `hotfix/`, tạo nhánh từ `main`, mở Pull Request về `main`, sau đó đưa bản sửa vào `develop`.

Tên nhánh thể hiện mục đích chung. Từng commit dùng loại phù hợp với thay đổi của commit, ví dụ nhánh `feature/` có thể chứa commit `feat`, `fix`, `test` và `docs`.

- Nhánh `main` luôn chạy được
- Sửa `/app/backend/CineMax.Api/Core` hoặc `/sql/00_contracts`: phải tạo Pull Request và có chủ sở hữu duyệt

## Kiểm thử tự động (CI)

GitHub Actions chạy khi mở hoặc cập nhật Pull Request vào `develop` hoặc `main`, và khi có commit mới trên hai nhánh đó.

| Job | Kiểm tra |
|---|---|
| Build customer-web, Build staff-web | Cài theo lockfile, quét thư viện npm, ESLint, chạy unit test xuất LCOV và build hai web. |
| Build and test .NET | Quét NuGet (gồm thư viện phụ thuộc gián tiếp), phân tích C#, build Release, chạy unit test và xuất Cobertura. |
| SQL Server integration and staff E2E | Dùng SQL Server thật để kiểm tra nhập tồn đầu kỳ (QL6), bán tại quầy và giao món (DV1–DV3), lập phiếu đặt vé & giữ ghế đồng thời (TV2). Chromium chạy luồng lưu tồn và luồng lập rồi hủy phiếu trước khi thu tiền. |

Lỗi lint, lỗi test và cảnh báo trong quá trình restore/build .NET làm job thất bại. Bộ phân tích backend cố định ở mức 8.0-recommended và áp dụng cho cả API, unit test và build Docker. Quét npm chặn lỗ hổng từ mức high. Tải báo cáo coverage ở mục **Artifacts** của lần chạy. Coverage hiện dùng để đo mức kiểm thử ban đầu.

Chạy lint và unit test từ gốc repo sau khi cài dependencies cho hai web.

~~~powershell
npm --prefix app/customer-web run lint
npm --prefix app/customer-web run test:coverage
npm --prefix app/staff-web run lint
npm --prefix app/staff-web run test:coverage
dotnet test app/backend/CineMax.sln --configuration Release --collect "XPlat Code Coverage"
~~~

Kiểm thử tích hợp và E2E dùng cùng một database kiểm thử mới. Dùng Node.js 22 trở lên và Compose project có tiền tố `cinemax-ci-`. Đợi endpoint `/api/dichvu/ping` trả thành công rồi chạy integration test trước E2E để chuẩn bị dữ liệu cho Chromium. Nếu đổi cổng API, đặt `CINEMAX_TEST_API` trỏ vào project kiểm thử.

CI tự tìm mọi file `*.test.mjs` trong `app/backend/Tests/CineMax.IntegrationTests/`, kể cả các thư mục con. Mỗi bộ test tự chuẩn bị dữ liệu riêng. Các bộ chạy tuần tự vì dùng chung SQL Server kiểm thử.

~~~powershell
node --test --test-concurrency=1 "app/backend/Tests/CineMax.IntegrationTests/**/*.test.mjs"
npm --prefix app/staff-web exec -- playwright install chromium
npm --prefix app/staff-web run test:e2e
~~~

Bộ test dịch vụ lấy tiêu chí từ luồng thanh toán nhóm đã chốt. Lập phiếu mua riêng giữ hàng ngay, hủy trước thu tiền chỉ hoàn kho một lần và thu đủ tại quầy tạo đúng một hóa đơn rồi ghi đã giao. Với hóa đơn mua trước, quầy dịch vụ chỉ giao món đã thanh toán tại đúng rạp. Hai kịch bản đồng thời kiểm tra tồn cuối khi đủ và thiếu hàng. Ca sai mã vé vẫn chạy dưới dạng TODO vì API hiện mới đối chiếu mã hóa đơn. QR được kiểm tra ở trạng thái chưa có xác nhận thanh toán trong môi trường Compose mặc định.

## Chạy API và SQL Server bằng Docker

Trên Windows, bật Docker Desktop ở chế độ Linux containers. Từ gốc repo, sao chép `.env.example` thành `.env` và đặt `CINEMAX_SQL_PASSWORD` theo chính sách mật khẩu SQL Server. Dùng mật khẩu riêng cho máy phát triển và tránh dấu ngoặc kép trong mật khẩu.

~~~powershell
Copy-Item .env.example .env
# Điền CINEMAX_SQL_PASSWORD trong .env trước khi chạy lệnh dưới
docker compose up -d --build
~~~

Compose chờ SQL Server sẵn sàng. `db-init` tạo bảng và nạp dữ liệu mẫu nếu database trống. Với volume đã có dữ liệu, `db-init` chạy [script nâng cấp](sql/docker-upgrade.sql) cho thông tin phim, metadata ảnh, banner, chấm công, cấu hình lương và chốt kỳ lương. Các script này chạy lại được trong một giao tác và giữ dữ liệu hiện có. API chờ `db-init` hoàn tất trước khi khởi động. Kiểm tra tại `http://127.0.0.1:5090/api/dichvu/ping`. Hai web React chạy bằng Vite theo hướng dẫn bên dưới.

Để dùng màn **Bán tại quầy**, chạy thêm các bước trong mục [Cài SQL cho màn bán tại quầy](#cài-sql-cho-màn-bán-tại-quầy).

- **Mở SSMS** qua `127.0.0.1,14333`, chọn SQL Server Authentication và dùng tài khoản `sa` với mật khẩu trong `.env`. Bật Trust server certificate khi kết nối môi trường phát triển.
- **Debug API trên máy** bằng cách dừng API trong Docker với `docker compose stop api`. Nếu chưa khởi tạo database, chạy `docker compose up db-init` và đợi thông báo dịch vụ `db-init` thoát với mã `0`. Cấu hình biến môi trường `ConnectionStrings__CineMaxDB` cho tiến trình .NET với server `127.0.0.1,14333`, database `CineMaxDB`, tài khoản SQL ở trên và `TrustServerCertificate=True`. Chạy API trên cổng `5090` như bước 2.
- **Dừng môi trường** bằng `docker compose down`. Database được giữ trong volume `sql-data`, giao dịch của cổng thanh toán giả lập trong volume `cong-thanh-toan-data`. **Reset toàn bộ** bằng `docker compose down -v` (xóa cả hai volume cùng lúc). Nếu debug API trên máy, khi tạo lại database hãy xóa cả thư mục `app/backend/CineMax.Api/App_Data/cong-thanh-toan-gia-lap`. Khi schema thay đổi, áp dụng script cập nhật cho database đang dùng.

Khi lấy phiên bản mới, chạy lại `docker compose up -d --build` trên volume hiện có. Xem kết quả nâng cấp bằng `docker compose logs db-init`. Các thay đổi SQL của phân hệ khác áp dụng theo hướng dẫn tương ứng bên dưới.

## Chạy trên máy phát triển

Cần .NET 8 SDK/ASP.NET Core Runtime 8, Node.js 22.13 trở lên và npm. Chạy các lệnh từ gốc repo.

1. Với database mới, chạy `sql/00_contracts/00_create_database.sql`, sau đó chạy các file theo thứ tự trong `sql/docker-init.sql`. Nếu dùng SSMS ở chế độ SQLCMD, chỉnh tiền tố đường dẫn `/sql/` trong các lệnh `:r` thành đường dẫn tuyệt đối tới thư mục `sql` trên máy.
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

Banner trang chủ khách hàng đọc từ `GET /api/banner`. API chỉ trả banner đang hiển thị, đã đến giờ bắt đầu và chưa hết hạn theo giờ Việt Nam. Cấu hình `R2__PublicUrl` trong `app/customer-web/.env` theo mẫu `app/customer-web/.env.example` để hiển thị ảnh. Sau khi cập nhật cấu hình, khởi động lại Vite. Với database cũ, nạp lại `sql/00_contracts/11_quan_ly_banner.sql` để cài thủ tục đọc banner công khai.

## Danh mục phim quản trị

Vào **Quản trị hệ thống → Danh mục phim** để quản lý hồ sơ phim, poster và lịch công bố dùng chung. Lịch công bố tính theo giờ Việt Nam. Phim cũ mặc định đang sử dụng và chưa công bố. Luồng khách hàng vẫn đọc dữ liệu qua API hiện tại. Lập lịch chỉ nhận phim đang sử dụng và phim có suất chưa kết thúc không thể bị ngừng sử dụng.

Docker cài thay đổi SQL qua `sql/docker-upgrade.sql`. Nếu chạy SQL thủ công trên database hiện có, chạy lần lượt `sql/00_contracts/15_danh_muc_phim.sql`, `sql/00_contracts/03_thu_tuc_tep_anh.sql` và các script Rạp bên dưới theo thứ tự. Kiểm tra câu `USE CineMaxDB` trỏ đúng database môi trường trước khi chạy.

### Phim tại rạp và Lịch chiếu

Docker dùng `sql/docker-upgrade.sql` để tạo `PHIM_CUM_RAP` và cập nhật lịch chiếu khi dùng lại volume. Khi nạp thủ công sau khi đã cài danh mục phim và lịch chiếu, chạy `sql/rap/12_phim_cum_rap.sql`, `sql/rap/05_lich_chieu.sql`, `sql/rap/07_su_co_suat_chieu.sql` và `sql/rap/08_phong_chieu.sql` theo thứ tự trong cùng giao tác.

Migration ghi nhận cặp phim–rạp từ các suất cũ. Cặp còn suất chưa kết thúc được đánh dấu đang khai thác. Cặp chỉ có lịch sử được đánh dấu ngừng khai thác. Ngày khai thác cũ để trống vì lịch chiếu không xác nhận được thời hạn nghiệp vụ. Quản lý cần thiết lập ngày trước khi tạo suất mới. Mỗi cặp có một hồ sơ hiện hành. Khi khai thác lại, hồ sơ lưu cấu hình mới nhất và các giao dịch cũ vẫn nằm trong dữ liệu lịch sử.

Suất vừa tạo ở trạng thái **Chưa mở bán** và giữ chỗ trên lịch phòng. Quản lý có thể mở bán hoặc hủy suất chưa mở bán trong drawer chi tiết. Suất đã mở bán tiếp tục dùng quy trình Sự cố suất chiếu.

Phase 3 có thể dùng liên kết phim–rạp và ngày khai thác cùng với trạng thái công bố của danh mục gốc. Phía khách hàng cần xác định điều kiện hiển thị theo rạp và phân biệt phim đã công bố với suất được mở bán.

Poster dùng cấu hình R2 hiện có. Sau khi lưu thông tin phim, hệ thống tải và gắn poster bằng phiên bản vừa lưu. Nếu bước tải ảnh thất bại, có thể thử lại từ trình chỉnh sửa. Ảnh cũ được giữ trên R2 để tránh xóa nhầm ảnh còn được tham chiếu.

## Đăng nhập nhân viên (dữ liệu mẫu)

Database đang dùng cần chạy [script nâng cấp Nhân sự](#nhân-sự-ql1ql3) trước khi chạy backend mới. Script `sql/dv/01_nhan_vien_mau_va_dang_nhap.sql` tạo tài khoản và lịch mẫu, còn `sql/dv/16_quyen_theo_ca.sql` cài các thủ tục xác thực theo vị trí trực. Mật khẩu dev của mọi tài khoản là `CineMax@123`.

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

Mọi tài khoản nội bộ có mục **Đổi mật khẩu** trong menu tài khoản ở cuối sidebar. API `GET /api/auth/nhan-vien/mat-khau/chinh-sach` trả chính sách hiện tại. Gửi `PUT /api/auth/nhan-vien/mat-khau` với `matKhauHienTai`, `matKhauMoi` và `xacNhanMatKhau`. Backend lấy mã nhân viên và dấu phiên từ cookie, xác minh mật khẩu bằng Identity PasswordHasher và cập nhật có điều kiện theo dấu phiên để xử lý đồng thời với cấp lại mật khẩu hoặc khóa tài khoản.

Mật khẩu mới có 8–100 ký tự, khác mật khẩu hiện tại và trùng với xác nhận. Đổi thành công sẽ đổi dấu phiên tài khoản và yêu cầu đăng nhập lại ở mọi phiên cũ. Endpoint giới hạn 5 yêu cầu mỗi 15 phút cho mỗi tài khoản trên một tiến trình API, trả `429` và `Retry-After` khi vượt hạn mức. Khi triển khai nhiều tiến trình API, cần áp dụng thêm hạn mức tại gateway hoặc bộ đếm dùng chung.

## API tải ảnh danh mục

Điền năm biến `R2__*` trong `.env` theo [mẫu cấu hình](.env.example). Dùng khóa **Object Read & Write** giới hạn trong bucket ảnh. `R2__PublicUrl` là địa chỉ dùng để hiển thị ảnh, ví dụ URL `r2.dev` khi phát triển hoặc tên miền riêng của bucket. Chạy `docker compose up -d --build api` để dựng lại API với cấu hình mới. Khi chạy bằng `dotnet run`, đặt các biến môi trường cho tiến trình .NET.

Ảnh sản phẩm và combo do tài khoản **Quản lý đang trong ca** tải lên. Poster phim cho phép **Quản lý đang trong ca** hoặc **Quản trị hệ thống**. Gửi yêu cầu với kiểu `multipart/form-data` và trường `file`; riêng poster phim cần thêm `phienBan` lấy từ API chi tiết phim để tránh ghi đè thay đổi đồng thời.

| Endpoint | Ảnh được gắn |
|---|---|
| `/api/tep-anh/san-pham/{ma}` | Ảnh đại diện sản phẩm |
| `/api/tep-anh/combo/{ma}` | Ảnh đại diện combo |
| `/api/tep-anh/phim/{ma}/poster` | Poster phim |

Để cập nhật ảnh đại diện combo, gửi `PUT /api/tep-anh/combo/{ma}` với cùng trường `file`. Đọc lại `objectKey` của ảnh mới từ phản hồi hoặc API danh mục combo.

Banner dùng chung toàn hệ thống. Tài khoản **Quản trị hệ thống** dùng `GET /api/quan-tri/banner` để xem danh sách và `PUT /api/quan-tri/banner/{ma}` để cập nhật nội dung. Để tạo banner, gửi `POST /api/tep-anh/banner` với thông tin banner và `file` trong biểu mẫu multipart. Để thay ảnh, gửi `PUT /api/tep-anh/banner/{ma}` với trường `file`.

API nhận ảnh tĩnh JPEG, PNG hoặc WebP, tối đa 5 MiB. Mỗi cạnh tối đa 4.096 px và tổng tối đa 12 triệu điểm ảnh. Ảnh được chuyển sang WebP rồi tải lên R2. Khi thành công, API trả mã ảnh, URL và metadata. API trả `503` nếu chưa cấu hình R2.

## Cài SQL cho màn bán tại quầy

Sau khi tạo bảng và nạp tài khoản mẫu bằng Compose hoặc SSMS, mở database `CineMaxDB` trong SSMS và thực hiện các bước sau.

1. **Với database đã có từ trước**, chạy đoạn SQL dưới đây để cập nhật ràng buộc hóa đơn trên dữ liệu hiện có. Database tạo mới từ nhánh này đã có ràng buộc mới.
2. Chạy [`sql/dv/02_phieu_dich_vu.sql`](sql/dv/02_phieu_dich_vu.sql) để cài thủ tục lập và hủy phiếu, trừ kho và hoàn kho.
3. Chạy [`sql/dv/03_danh_muc_tai_quay.sql`](sql/dv/03_danh_muc_tai_quay.sql) để cài thủ tục lấy danh mục món lẻ và combo tại cụm rạp.
4. Chạy [`sql/dv/04_thanh_toan_va_giao_mon.sql`](sql/dv/04_thanh_toan_va_giao_mon.sql) để cài thủ tục xác nhận thu tiền, tạo hóa đơn và giao món.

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

## Build

~~~powershell
dotnet build app/backend/CineMax.sln
npm --prefix app/customer-web run build
npm --prefix app/staff-web run build
~~~

Mỗi web tạo thư mục dist riêng. Khi triển khai, cấu hình web server chuyển tiếp /api và /hubs đến cùng backend. Các màn nghiệp vụ và đăng nhập là khung phát triển. Các endpoint ping và DemoHub có thể chạy khi chưa có dữ liệu nghiệp vụ.

## Nhập tồn đầu kỳ (QL6)

Với database đã tồn tại, chạy [script nhập tồn đầu kỳ](sql/dv/05_nhap_ton_dau_ky.sql) sau script xác thực nhân viên. Docker tự cài thủ tục khi khởi tạo database mới.

Đăng nhập bằng tài khoản quản lý đang trong ca, mở **Kho → Nhập đầu kỳ**, điền số lượng cho các sản phẩm chưa có dòng tồn rồi bấm **Lưu tồn đầu kỳ → Xác nhận lưu**. Bỏ trống những dòng chưa cần lưu. Nhập `0` để khởi tạo dòng kho với tồn bằng 0. Chỉ dòng có số lượng dương mới ghi biến động **Nhập đầu kỳ**.

API `GET /api/dichvu/kho/ton-hien-tai` trả danh mục kho. API `GET /api/dichvu/kho/nhap-dau-ky` chỉ trả sản phẩm đang bán chưa có dòng tồn tại cụm rạp. API `POST /api/dichvu/kho/nhap-dau-ky` nhận `{"cacDong":[{"maSanPham":1,"soLuong":60}]}`. Cụm rạp lấy từ phiên quản lý. Nếu một dòng trong yêu cầu đã có tồn, SQL từ chối cả đợt nhập.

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

Trước khi gọi cổng, backend ghi trạng thái `DANG_THU` vào `dang-thu.json` trên volume hiện có của cổng giả lập. Cổng lưu biên nhận trong `giao-dich.json`. Khi khởi động và mỗi 60 giây, job đối soát dưới khóa hóa đơn. Nếu cổng chưa thu, job giải phóng trạng thái chờ. Nếu đã thu, job dùng mã gốc để chốt hoặc tiếp nhận hoàn khi phiếu hết hạn hay rạp hủy suất hoặc chuyển phòng trước khi chốt. Với sự cố rạp, TV3 đối chiếu lịch sử suất và phòng trên vé, kiểm tra hóa đơn, vé và đơn món đã hủy rồi ghi một yêu cầu `Chờ duyệt` cho toàn bộ khoản thu. Job không trả ghế hoặc hoàn kho lần nữa. Chỉ xác nhận xong với cổng sau khi giao tác SQL đã commit. Xem [hợp đồng thanh toán](docs/hop-dong-thanh-toan-cong.md) về điều kiện chạy một tiến trình API và bảo toàn volume.

F3 dùng [SP chốt món của TV4](docs/hop-dong-chot-mon-online.md) trong cùng giao tác với ghi thu và bán vé. Phiếu có món chỉ được chốt khi TV4 trả `OK`. Nếu thiếu SP, API trả 503 trước khi gọi cổng cho phiếu có món. Phiếu chỉ có vé vẫn xử lý bình thường.

**CSDL đã chạy F3** cần nạp lại [SP tiếp nhận hoàn của TV3](sql/quay/09_ghi_nhan_thanh_toan_cong.sql) rồi [SP chốt thanh toán của TV2](sql/datve/09b_chot_thanh_toan_online.sql) để xử lý cả biên nhận đang chờ do sự cố suất. Giữ nguyên volume dữ liệu và cổng. Nếu thiếu [SP chốt món của TV4](sql/dv/20_chot_mon_kem_ve_online.sql) từ PR #37, cài thêm SP này trước khi chạy API. Docker cài SP khi khởi tạo CSDL mới. Kiểm thử F3 gọi trực tiếp SP chính thức với món lẻ và combo, thử giao lại và kiểm tra kho, không cài SP thay thế.
Bản mặc định dùng API thật. Mở `?demo=1` để xem dữ liệu giao diện mẫu. Đặt `CINEMAX_DEMO_EXPIRY=true` trong Compose để bật nút hết hạn trên phiếu có quyền.

Khi nâng cấp từ F2, nạp contract TV3 `sql/quay/09_ghi_nhan_thanh_toan_cong.sql` và bản mới của `sql/quay/03_thanh_toan_va_huy_phieu.sql`. Sau đó nạp `sql/datve/09_cap_nhat_trang_thai_online.sql`, `09b_chot_thanh_toan_online.sql`, `10_thanh_toan_online.sql`, `11_ve_da_xuat.sql` rồi nạp lại `02b_chi_tiet_phieu_dat.sql`, `03_khach_vang_lai_va_han_muc.sql`, `04_lap_phieu_giu_ghe.sql`, `05_don_dep_giu_cho_het_han.sql`, `07_them_mon_kem_ve_online.sql` và `08_huy_phieu_online.sql` trước khi chạy API F3.

**Máy đã chạy F3 cũ** cần đối soát hết các khoản đang chờ bằng bản cũ, sao lưu dữ liệu, dừng API, nạp lại các SP trên rồi chạy [script gỡ bảng F3 cũ](sql/datve/nang-cap/go_bang_thu_f3_cu.sql). Script dừng nếu còn khoản thu chưa xử lý. Giữ nguyên volume CSDL và volume cổng. Máy tạo CSDL mới chạy `docker-init.sql` như thường lệ. F3 không bổ sung bảng hoặc thay đổi ERD.

Nâng cấp DB đã có: nạp `sql/quay/08_hop_dong_hoa_don_online.sql`, `sql/datve/05a_phien_va_huy_mon_online.sql`, `05b_quyen_phieu_online.sql`, `05_don_dep_giu_cho_het_han.sql`, `02b_chi_tiet_phieu_dat.sql`, `03_khach_vang_lai_va_han_muc.sql`, `06_danh_muc_mon_online.sql`, `07_them_mon_kem_ve_online.sql`, `08_huy_phieu_online.sql` theo thứ tự này (các hợp đồng `dv/02..04` phải có trước). Docker chỉ tự nạp khi tạo DB mới. Hai SP hóa đơn mới thuộc schema Quầy, là phần bổ sung cần TV3 review trong PR F2; không đổi luồng bán tại quầy.

## Báo cáo doanh thu (QL9)

API `GET /api/bao-cao/doanh-thu?tuNgay=2026-11-17&denNgay=2026-11-19` nhận hai ngày định dạng `YYYY-MM-DD` và lấy cụm rạp từ phiên quản lý đang trực. Có thể truyền thêm `maCumRap` để xác nhận cụm đang lọc. Mã rạp khác phiên trả `403`.

Kết quả gồm kỳ và tên cụm rạp, `tongQuan` và `chiTietTheoNgay`. Cả hai có doanh thu vé, doanh thu dịch vụ và tổng doanh thu tính theo VND. Chi tiết chỉ gồm các ngày có giao dịch hợp lệ. Kỳ trống trả tổng bằng 0 và danh sách rỗng.

Số liệu dựa trên giao dịch thành công của hóa đơn đã thanh toán, tính theo ngày thu tiền và bao gồm hai đầu kỳ. Với hóa đơn chung, tiền món lấy từ đơn dịch vụ đã thanh toán hoặc đã giao, phần tiền thu còn lại là vé sau ưu đãi. Kết quả có `daTruHoanTien: false` trong khi nhóm chốt quy tắc khấu trừ hoàn tiền.

Thêm `kemXepHang=true` để lấy `xepHang.topPhim`, `xepHang.topDichVu` và `xepHang.doanhThuDichVuChuaPhanBo`. Mỗi danh sách có tối đa 5 mục. Xếp hạng phân bổ tiền thực thu của từng nguồn theo tỷ lệ giá vé hoặc thành tiền dòng món đã lưu. Một combo chỉ được tính ở dòng bán combo. Phiếu dịch vụ thiếu dòng chi tiết vẫn có trong tổng kỳ và được ghi riêng vào doanh thu chưa phân bổ.

Trong **Doanh thu**, chọn kỳ nhanh hoặc một khoảng ngày tùy chỉnh. KPI, biểu đồ, bảng và file CSV dùng cùng kỳ đã tải. KPI lấy thêm kỳ liền trước có cùng số ngày để so sánh. Khi giá trị kỳ trước bằng 0, thẻ hiển thị số tiền kỳ trước. Biểu đồ dùng vàng nâu cho vé và vàng thương hiệu cho dịch vụ. Dùng phím mũi tên khi focus trên một cột để xem số tiền đầy đủ.

Database mới cài thủ tục qua `sql/docker-init.sql`. Với database hiện có, chạy [script báo cáo doanh thu](sql/dv/10_bao_cao_doanh_thu.sql) sau khi đã cài thủ tục xác thực nhân viên.
## SQL kiểm kê kho

Database đang dùng chạy [script kiểm kê](sql/dv/09_kiem_ke.sql) sau script xác thực nhân viên và metadata ảnh. Script thêm `TON_KHO.PhienBan` kiểu `ROWVERSION`, chạy lại được. Database mới được cài qua `sql/docker-init.sql`.

| Thủ tục | Đầu vào | Đầu ra |
| --- | --- | --- |
| `dv.sp_DocKhoKiemKe` | `@MaCumRap INT`, `@MaNhanVien INT` | `MaKetQua`. Khi `OK`, result set tiếp theo trả sản phẩm đã khởi tạo tồn, đơn vị tính, trạng thái bán, ảnh, số tồn, ngưỡng và `PhienBan BINARY(8)`. |
| `dv.sp_LuuKiemKe` | `@MaCumRap INT`, `@MaNhanVien INT`, `@CacDong dv.DongKiemKe READONLY` | `MaKetQua`, `SoDong`, `SoDongChenhLech`. |

Mỗi dòng `dv.DongKiemKe` gồm `MaSanPham INT`, `SoLuongThucTe INT >= 0`, `PhienBan BINARY(8)` lấy từ lần đọc và `GhiChu NVARCHAR(300) NULL`. Chỉ truyền các dòng muốn lưu. Quản lý phải đang trực tại cụm rạp. Sản phẩm ngừng bán có tồn vẫn được kiểm kê.

SQL cập nhật tồn thực tế và ghi chênh lệch dương vào biến động `Kiểm kê tăng` hoặc `Kiểm kê giảm` trong cùng giao tác. Dòng không chênh lệch không phát sinh biến động. Ngưỡng tồn được giữ nguyên.

| Mã kết quả | Xử lý |
| --- | --- |
| `OK` | Đã xử lý toàn bộ dòng. Đọc lại danh sách để lấy phiên bản mới. |
| `KHONG_CO_QUYEN` | Kiểm tra vai trò, tài khoản và ca làm tại cụm rạp. |
| `DU_LIEU_KHONG_HOP_LE` | Danh sách rỗng. Kiểu bảng cũng chặn số âm, giá trị NULL và mã sản phẩm trùng. |
| `TON_DA_THAY_DOI` | Có dòng đã thay đổi hoặc không còn tồn tại. Toàn bộ đợt được hoàn tác. Tải lại và đối chiếu số đếm trước khi lưu lại. |
| `THU_LAI` | Giao tác độc lập gặp deadlock hoặc hết thời gian chờ khóa và đã được hoàn tác. |

Nếu bên gọi đã mở giao tác, thủ tục dùng savepoint. Bên gọi chịu trách nhiệm commit hoặc rollback giao tác ngoài, kể cả xử lý ngoại lệ SQL được trả lên.

### API kiểm kê

Hai endpoint dùng phiên đăng nhập của quản lý đang trực. Nhân viên và cụm rạp được lấy từ cookie.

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

API trả `200` khi thành công, `400` khi dữ liệu sai, `401` khi thiếu hoặc hết phiên, `403` khi sai quyền, `409` khi `TON_DA_THAY_DOI` hoặc `THU_LAI`. Với `TON_DA_THAY_DOI`, tải lại và đối chiếu số đếm trước khi gửi lại.

[Xem thiết kế chi tiết](docs/kien-truc.md)

## Nâng cấp CSDL cũ cho thu hồi đơn nghỉ phép

Bảng `DON_NGHI_PHEP` có thêm giá trị `Đã thu hồi` trong hai ràng buộc CHECK của `sql/00_contracts/01_taoCSDL.sql`. Database tạo mới đã có sẵn. Database đang dùng giữ nguyên dữ liệu bằng cách chạy lần lượt hai file (chạy lại được, đổi hai CHECK trong một giao tác nên lỗi thì rollback):

1. `sql/00_contracts/07_them_trang_thai_thu_hoi_nghi_phep.sql`: đổi hai ràng buộc.
2. `sql/quay/07_xin_nghi_phep.sql`: cài `quay.sp_ThuHoiDonNghiPhep` và các thủ tục xin nghỉ.

Nếu bỏ bước 1, nút **Thu hồi đơn** sẽ lỗi vì vi phạm CHECK. Cách khác là tạo lại database từ đầu (Docker: `docker compose down -v`, mất dữ liệu trong volume).

## Nhân sự (QL1–QL3)

Database mới cài Nhân sự qua `sql/docker-init.sql`. Với database Docker đang dùng, chạy từ thư mục gốc để cập nhật schema và thủ tục trên volume hiện có.

```bash
docker compose run --rm --entrypoint /opt/mssql-tools18/bin/sqlcmd db-init -S db -U sa -d CineMaxDB -C -b -f 65001 -i /sql/nang-cap-nhan-su.sql
```

Script nâng cấp chạy lại được. Kết quả thứ nhất liệt kê các phân công cũ còn hiệu lực và các phân công sai cụm hoặc chưa gán cụm. Đối chiếu mã phân công, hủy dòng cũ đã xác nhận và phân lại vào ca cố định qua màn hình Nhân sự. Kết quả thứ hai liệt kê hồ sơ đang làm chưa có cụm. Xác nhận rồi cập nhật `NHAN_VIEN.MaCumRapQuanLy` cho từng hồ sơ trước khi phân ca. Các hồ sơ cũ có lịch sử tại đúng một cụm được gán cụm ở lần nâng cấp đầu tiên.

Màn phân ca có bốn ca cố định và chỉ cho chọn nhân viên thuộc cụm đang trực. Lịch sử ca cũ được giữ trong database.

API tự lập lịch cho tuần kế tiếp khi khởi động và kiểm tra lại mỗi 15 phút theo giờ Việt Nam. Mỗi cụm được xử lý một lần mỗi tuần. Hệ thống dùng định mức nhân sự của từng ca, ưu tiên phủ các vị trí cuối tuần và bổ sung ca cao điểm từ thứ Sáu đến Chủ Nhật. Ca đã có dữ liệu và chỉnh sửa của quản lý được giữ lại. Nếu thiếu người đủ điều kiện, phần chưa xếp vẫn để trống.

Hồ sơ Bán vé, Dịch vụ và Soát vé mặc định có thể đảm nhận ba vị trí phục vụ khách. Quản lý có thể giảm danh sách vị trí của từng người. Hồ sơ Quản lý và Kỹ thuật chỉ được phân vào vị trí chuyên môn tương ứng.

Nhân viên đăng nhập bằng một tài khoản. Vị trí được giao trong ca xác định màn hình và quyền thao tác. Phiên nhân viên gắn với mã phân công và cần đăng nhập lại khi chuyển ca hoặc khi vị trí được thay đổi. Quản lý dùng quyền quản lý trong ca trực. Ca cũ chưa có vị trí dùng loại nhân viên trong hồ sơ đến khi được phân lại.

## Quầy bán vé và ưu đãi (TV3, schema `quay`)

### Cài SQL

Database mới cài phần quầy vé qua [script khởi tạo](sql/docker-init.sql). Với volume tạo trước khi có phần quầy vé, mở `CineMaxDB` trong SSMS (`127.0.0.1,14333`) và chạy các file theo thứ tự dưới đây để bổ sung schema `quay` và giữ dữ liệu. Các file đều chạy lại được.

1. `sql/dv/02_phieu_dich_vu.sql`, `sql/dv/03_danh_muc_tai_quay.sql`, `sql/dv/04_thanh_toan_va_giao_mon.sql` (của TV4, nếu chưa cài). Món mua kèm tại quầy vé gọi lại các thủ tục này.
2. `sql/00_contracts/04_cap_nhat_csdl_da_chot.sql`: thêm `VE.TienThucTra`, bảng `HOAN_GIAO_DICH_TRE`, tham số `PhuThuGheVIP = 20000`, `HeSoGheDoi = 2` trong `THAM_SO_HE_THONG`. File này cũng tạo các chỉ mục. Vé cũ của hóa đơn có `TongGiam > 0` được chia tiền giảm theo tỷ trọng giá vé, phần dư do làm tròn dồn vào vé cuối. Nếu script báo đã điền `TienThucTra` cho vé cũ, đối chiếu vé của hóa đơn có giảm giá với dữ liệu lịch sử trước khi hủy vé, hoàn tiền.
3. `sql/rap/01` đến `04` (của TV1, nếu chưa cài): giữ ghế, trả ghế, bán ghế, sơ đồ ghế, tính giá. Sau đó chạy `sql/quay/00_khoi_tao_quay.sql` để cài kiểu tham số bảng `quay.DanhSachMa` và các hàm dùng trong thủ tục của quầy.
4. Trong `sql/quay/`, chạy các file 01, 02, 03, 04, 05, 06, 07, 09. File 07 (xin nghỉ phép) cần thêm `sql/00_contracts/06`, `sql/00_contracts/07` (trạng thái `Đã thu hồi` cho database cũ), `sql/dv/11` và `sql/dv/16` (hàm ca và quyền theo ca của TV4). File 03 dọn phiếu Online quá hạn bằng `datve.sp_DonDepGiuChoHetHan`, nên cần `sql/datve/05_don_dep_giu_cho_het_han.sql` (của TV2).
5. Tùy chọn: `sql/quay/mau/02_du_lieu_mau_ban_ve.sql` nạp **bản ghi mẫu** (2 phòng, 4 phim, bảng giá, suất 3 ngày, 4 khách có thẻ, món và combo có tồn) để demo. Thêm suất cho ngày mới bằng `EXEC quay.sp_BoSungSuatDemoQuay;`.

**Cập nhật thanh toán QR qua cổng giả lập trên CSDL đang dùng:** chạy lại lần lượt `sql/quay/03_thanh_toan_va_huy_phieu.sql`, `sql/quay/04_huy_ve_tai_quay.sql`, `sql/quay/09_ghi_nhan_thanh_toan_cong.sql`. Nếu CSDL đã có đủ bảng (kể cả `HOAN_GIAO_DICH_TRE` từ `sql/00_contracts/04_cap_nhat_csdl_da_chot.sql`) và các thủ tục phụ thuộc của TV1, TV2, TV4 thì không cần xóa CSDL; ba file đều chạy lại được.

**Chạy lại sau khi sửa SQL trên CSDL đang dùng.** Trong SSMS, kết nối đúng máy chủ của API (Docker mặc định là `127.0.0.1,14333`), mở file SQL vừa sửa, chọn `CineMaxDB` và nhấn **F5** khi không bôi đen đoạn nào. Nếu sửa cả script cấu trúc và thủ tục, chạy script cấu trúc trước. Kiểm tra tab **Messages** sau mỗi file. Với thay đổi chỉ ở SQL, có thể thử lại thao tác trên web ngay sau khi chạy thành công.

Kiểm tra database đã đủ phần quầy vé. Câu truy vấn phải trả `SoThieu = 0`; nếu khác 0, cột `DanhSachThieu` cho biết cần chạy lại script nào.

```sql
USE CineMaxDB;
SELECT COUNT(*) AS SoThieu, STRING_AGG(Ten, ', ') AS DanhSachThieu
FROM (VALUES (N'quay.sp_LaySuatChieuTaiQuay'), (N'quay.sp_LapPhieuTaiQuay'), (N'quay.sp_XacNhanThanhToanQuay'),
             (N'quay.sp_TuHuyPhieuQuaHan'), (N'quay.sp_HuyVeTaiQuay'), (N'quay.sp_CapNhatTyLeGiam'),
             (N'rap.sp_GiuGhe'), (N'rap.sp_TraGhe'), (N'rap.sp_BanGhe'),
             (N'quay.sp_DangKyThanhVienTaiQuay'), (N'quay.sp_TimKhachHangTaiQuay'),
             (N'quay.sp_GhiNhanThanhToan'), (N'quay.sp_TiepNhanHoanGiaoDichTre'),
             (N'dbo.HOAN_GIAO_DICH_TRE')) AS t (Ten)
WHERE OBJECT_ID(Ten) IS NULL
   OR (Ten = N'dbo.HOAN_GIAO_DICH_TRE' AND COL_LENGTH(N'dbo.VE', N'TienThucTra') IS NULL);
```

| Script | Nghiệp vụ | Thủ tục chính |
|---|---|---|
| `00_contracts/04_cap_nhat_csdl_da_chot.sql` | Cập nhật CSDL | `VE.TienThucTra`, `HOAN_GIAO_DICH_TRE` |
| `quay/00_khoi_tao_quay.sql` | Khởi tạo TV3 | `quay.DanhSachMa`, `quay.fn_BayGio`, `quay.fn_ThamSo`, `quay.fn_GiaGheTheoLoai` |
| `quay/01_tra_cuu_ban_ve.sql` | BV1, BV2 | `sp_LaySuatChieuTaiQuay`, `sp_LaySoDoGheTaiQuay`, `sp_TraCuuKhachHangTheoSDT`, `sp_LayHoSoKhachHangTaiQuay`, `sp_TimKhachHangTaiQuay`, `fn_TinhPhatHuyVe` |
| `quay/02_lap_phieu_tai_quay.sql` | BV1-BV3 (GT1), BV4 (GT2) | `sp_LapPhieuTaiQuay`, `sp_ThemMonKemVe`, `sp_DocPhieuTaiQuay`, `sp_TraCuuPhieuTaiQuay`, `sp_LayPhieuChoThanhToan` |
| `quay/03_thanh_toan_va_huy_phieu.sql` | BV5, BV6, BV7 | `sp_XacNhanThanhToanQuay` (thu cả phiếu lập Online tại đúng cụm rạp, giữ kênh và hạn gốc; phiếu Online quá hạn được dọn bằng `datve.sp_DonDepGiuChoHetHan`; QR nhận `@MaGiaoDich` + `@SoTienDaThu` do cổng giả lập cấp qua backend, ghi qua `sp_GhiNhanThanhToan`; kiểm tra cụm rạp trước mọi kết quả; kiểm tra đủ vé, ghế, món, tổng tiền trước COMMIT; chỉ gọi `sp_TiepNhanHoanGiaoDichTre` sau khi dọn phiếu thành công), `sp_KiemTraTruocThuQr` (kiểm tra trước khi yêu cầu cổng thu, trả tổng tiền), `sp_DonPhieuQuaHan` (dọn phiếu Quầy/Online quá hạn trong giao tác bên gọi), `sp_HuyPhieuChuaThanhToan`, `sp_TuHuyPhieuQuaHan` |
| `quay/04_huy_ve_tai_quay.sql` | BV8, hủy suất | `sp_HuyVeTaiQuay`, `sp_XacNhanDaHoanTien`, `sp_XuLyHuySuat` (được gọi từ `rap.sp_HuySuat`, `rap.sp_ChuyenPhong`) |
| `quay/05_uu_dai_ql10.sql` | QL10 | `sp_LayDanhSachLoaiThe`, `sp_CapNhatTyLeGiam`, `sp_LayLichSuTyLeGiam` |
| `quay/06_thanh_vien_tai_quay.sql` | Đăng ký thành viên tại quầy | `sp_DangKyThanhVienTaiQuay` (khóa theo SĐT, chống tạo trùng hồ sơ), `sp_CapTheUuDaiTaiQuay` (cấp hoặc gia hạn thẻ Học sinh/Sinh viên) |
| `quay/07_xin_nghi_phep.sql` | Xin nghỉ phép | `sp_GuiDonNghiPhep` (khóa hồ sơ nhân viên như phân ca và duyệt đơn, đọc lại giờ/quyền/ngày sau khi có khóa; chỉ nhận nhân viên có `MaCumRapQuanLy` đúng cụm đang trực, vì quản lý duyệt đơn theo cột này), `sp_LayDonNghiPhepCuaToi`, `sp_ThuHoiDonNghiPhep` (chủ đơn thu hồi đơn còn `Chờ duyệt` sang `Đã thu hồi`, khóa cùng thứ tự với `dv.sp_XuLyDonNghiPhep` nên duyệt và thu hồi đồng thời chỉ một bên thành công); dùng bảng `DON_NGHI_PHEP` có sẵn. Trạng thái `Đã thu hồi` nằm trong `CK_DNP_TrangThai` và `CK_DNP_Duyet` của `00_contracts/01_taoCSDL.sql`; CSDL cũ chạy `00_contracts/07_them_trang_thai_thu_hoi_nghi_phep.sql` trước (xem mục Nâng cấp CSDL cũ cho thu hồi đơn nghỉ phép) |
| `quay/09_ghi_nhan_thanh_toan_cong.sql` | Thanh toán qua cổng (F3, QR), hoàn giao dịch trễ | `sp_KhoaMaGiaoDich` (khóa ứng dụng theo mã giao dịch, lấy **trước** `HOA_DON`), `sp_GhiNhanThanhToan` (chạy trong giao tác bên gọi: tra kết quả cũ theo mã trong `THANH_TOAN` và `HOAN_GIAO_DICH_TRE`, khóa `HOA_DON → DAT_VE`, xét hạn theo `quay.fn_BayGio()` sau khi khóa, ghi `THANH_TOAN` và cập nhật `HOA_DON`; trả `@MaKetQua`, `@MaThanhToan` qua OUTPUT), `sp_TiepNhanHoanGiaoDichTre` (ghi `Chờ duyệt` sau khi dọn xong phiếu hết hạn hoặc phiếu Online bị hủy do hủy suất hay chuyển phòng; cổng báo lại trả `DA_TIEP_NHAN`). Mã giao dịch không phân biệt hoa/thường. Tham số, mã kết quả, lỗi khóa và cách gọi: [docs/hop-dong-thanh-toan-cong.md](docs/hop-dong-thanh-toan-cong.md) |

### Quy tắc nghiệp vụ đã chốt

- **Luồng bán vé tại quầy:** chọn suất và ghế → hỏi khách đã là thành viên chưa (**Tìm thành viên**, **Đăng ký thành viên** hoặc bỏ qua nếu khách lẻ; đăng ký xong hệ thống gắn thành viên vào lượt mua, ghế đang chọn giữ nguyên) → chọn một thẻ ưu đãi cho phiếu → báo tiền vé → khách đồng ý mới bấm **Lập phiếu** → chọn bắp nước mua kèm hoặc bỏ qua → báo lại tổng tiền gồm vé sau ưu đãi và bắp nước → thanh toán. Trước khi bấm Lập phiếu chưa giữ ghế nào.
- **Thẻ Thành viên cấp tại quầy** có hiệu lực từ ngày đăng ký. Ngày kết thúc `9999-12-31` được hiển thị là “Không thời hạn”.
- **Thẻ Học sinh/Sinh viên:** sau khi chọn thành viên, bấm **Thêm thẻ Học sinh / Sinh viên**. Nhân viên xem thẻ thật rồi nhập hạn ghi trên thẻ; khách đã có loại thẻ đó thì được cập nhật hạn mới, thẻ đang `Khóa` thì không cấp lại. Thẻ Thành viên đang `Khóa` cũng không cấp lại bằng cách đăng ký thêm.
- **Ưu đãi tại quầy**. Chọn tối đa một thẻ còn hiệu lực của khách cho cả phiếu. Hệ thống lưu mã thẻ trên hóa đơn, tính giảm trên từng vé và giữ nguyên giá bắp nước.
- **GT1** kiểm tra lại ghế, giữ ghế, lập hóa đơn, phiếu đặt và vé. Sau đó GT2 thêm món vào hóa đơn đã lập nếu khách mua kèm. Tối đa 10 ghế mỗi phiếu. Hạn thanh toán là `min(giờ lập + 10 phút, giờ chiếu − 15 phút)`.
- Giá vé lưu theo vé: VIP = giá cơ bản + 20.000, Đôi = giá cơ bản × 2. Tiền giảm = `ROUND(giá × tỷ lệ, 0)`, `VE.TienThucTra` = giá − tiền giảm.
- **GT2** thêm món mua kèm vào phiếu đang giữ trong giao tác riêng. Không đủ tồn thì báo tên món thiếu và chỉ hoàn tác phần món, phiếu vé và ghế giữ nguyên.
- **Thanh toán** là một giao tác: sau khi khóa xong hóa đơn và phiếu mới lấy giờ hiện tại để xét hạn, kiểm tra lại đúng phiếu, ghi `THANH_TOAN`, xuất vé, bán ghế, chuyển món sang đã thanh toán. Trước khi COMMIT thủ tục kiểm tra phiếu có vé hợp lệ, xuất đủ vé, bán đủ ghế, đơn món đúng trạng thái và tổng vé + món bằng tổng hóa đơn; sai một bước thì hoàn tác cả giao tác.
- **QR tại quầy qua cổng thanh toán giả lập** (không kết nối ngân hàng thật): nhân viên chọn QR và bấm **Xác nhận thanh toán**, trình duyệt chỉ gửi `{ phuongThuc: "QR" }`. Backend kiểm tra phiếu và đọc `HOA_DON.TongThanhToan` (`quay.sp_KiemTraTruocThuQr`, không giữ khóa), gọi cổng giả lập thu đúng số tiền đó, cổng cấp mã giao dịch `GD…`, rồi `sp_XacNhanThanhToanQuay` khóa lại và kiểm tra lại tất cả (kể cả số tiền) trong một giao tác. Mỗi hóa đơn có một mã tham chiếu `QUAY-QR-HD-<MaHoaDon>-<NgayLap>` (gắn ngày lập để hóa đơn trùng số sau khi tạo lại CSDL không nhận nhầm giao dịch cũ): bấm lại, hai máy cùng bấm, thử lại sau deadlock, mất phản hồi hay tải lại trang đều dùng lại giao dịch đã thu, không thu lần hai. Nếu cổng đã thu mà CineMax chưa ghi nhận được (lỗi kỹ thuật, bán ghế lỗi, phiếu chưa dọn xong, tổng tiền đã đổi…), giao dịch được giữ ở trạng thái chờ xử lý: màn hình hiện khung **Xử lý lại giao dịch** (và danh sách **Giao dịch QR chờ xử lý**), trong lúc đó không thu tiền mặt, không thêm món, không hủy phiếu. Xử lý lại không bao giờ tạo khoản thu mới. Tiền QR đã thu nhưng phiếu đã hết hạn chỉ được ghi vào `HOAN_GIAO_DICH_TRE` (`Chờ duyệt`, đúng số tiền cổng thu gồm cả tiền món) **sau khi dọn phiếu xong**; dọn thất bại thì chưa ghi hoàn, giao dịch vẫn chờ xử lý. Phiếu bị nhân viên hủy thì không nhận hoàn tự động, báo quản lý. Cách dùng chung cổng cho TV2/TV4: [docs/hop-dong-thanh-toan-cong.md](docs/hop-dong-thanh-toan-cong.md). Phiếu Online chưa có thông tin khách hàng không thu tại quầy được: nhân viên hướng dẫn khách bổ sung thông tin trên web trước. Phần duyệt và hoàn tiền trễ do thành viên khác phụ trách.
- **Hủy phiếu hoặc hết hạn** là một giao tác: trả ghế, hủy món kèm và hoàn kho đúng một lần. Nếu `rap.sp_TraGhe` không trả `OK` hoặc trả thiếu ghế thì hoàn tác cả giao tác, phiếu giữ nguyên và trả `TRA_GHE_THAT_BAI` (job sẽ thử lại). Job nền gọi `sp_TuHuyPhieuQuaHan` mỗi `Quay:ChuKyTuHuyPhieuGiay` giây (mặc định 30, đặt 0 để tắt). Tra cứu và thanh toán cũng tự hủy phiếu quá hạn. Bấm hủy một phiếu đã quá hạn vẫn ghi `Hết hạn`.
- **Hủy vé** tính trên từng vé từ `TienThucTra`: hủy sớm phạt `TyLePhatHuySom`, hủy muộn phạt `TyLePhatHuyMuon`. Suất đã bắt đầu thì không hủy. Hoàn tiền mặt cần bước **Xác nhận đã hoàn**. Ví, thẻ hay QR hoàn qua cổng mô phỏng. Món mua kèm không hoàn theo vé. Xác nhận hoàn chỉ ghi nhận đúng các khoản và tổng tiền đang hiện trên màn hình; khoản phát sinh sau vẫn chờ hoàn.
- **Hủy suất hoặc chuyển phòng** (`quay.sp_XuLyHuySuat`, được gọi trong giao tác của rạp): hóa đơn chưa thu bị hủy cùng món kèm và hoàn kho đúng một lần. Vé đã thu được ghi `HOAN_TIEN` loại `Hủy suất (sự cố)`, không phạt, hoàn đủ tiền thực trả; quầy xác nhận hoàn ở màn **Hủy vé**. Không hoàn tiền món: món đã thu nhưng chưa giao vẫn giữ phiếu `Đã thanh toán` và tồn kho, khách dùng mã hóa đơn cũ nhận tại đúng rạp (màn **Hủy vé** có dòng nhắc); món đã giao giữ nguyên.
- Mọi thủ tục ghi khóa theo cùng thứ tự `HOA_DON → DAT_VE → VE/TRANG_THAI_GHE → DON_HANG_DICH_VU → TON_KHO`. Riêng thu QR và ghi nhận qua cổng khóa mã giao dịch **trước** `HOA_DON`. Gặp deadlock hoặc hết thời gian chờ khóa (1205, 1222; khóa mã giao dịch: 51205, 51222), thủ tục hoàn tác và ném lỗi; API tự thử lại tối đa 3 lần, vẫn lỗi thì trả `THU_LAI`.

### API và màn hình

`/api/quay/*` dành cho vai trò **Bán vé** đang trong ca. Cụm rạp lấy từ phiên đăng nhập. `/api/quay/uu-dai/*` dành cho **Quản lý**. Lỗi nghiệp vụ trả `{ maKetQua, message, chiTiet, duLieu }` với mã HTTP 400, 403, 404, 409 hoặc 503.

| Endpoint | Việc |
|---|---|
| `GET suat-chieu?ngay=`, `GET suat-chieu/{id}/so-do-ghe` | Suất mở bán, sơ đồ ghế kèm giá từng ghế |
| `GET khach-hang?dienThoai=`, `GET khach-hang/{id}` | Hồ sơ khách và thẻ ưu đãi |
| `GET khach-hang/tim?tuKhoa=` | Tìm thành viên theo SĐT, email hoặc họ tên |
| `POST thanh-vien` | Đăng ký thành viên `{ hoTen, dienThoai, email, ngaySinh, gioiTinh, cmndCccd, maKhachHangDaCo }`; SĐT đã có hồ sơ trả `KHACH_DA_CO_HO_SO` hoặc `DA_LA_THANH_VIEN` kèm `maKhachHang` |
| `POST khach-hang/{ma}/the` | Cấp hoặc gia hạn thẻ `{ tenLoaiThe, ngayKetThuc }`, loại `Học sinh` hoặc `Sinh viên` |
| `GET loai-the` | Tỷ lệ giảm hiện hành từng loại thẻ (báo giá HS/SV) |
| `GET danh-muc-mon` | Món và combo tại cụm rạp |
| `POST phieu` | GT1 `{ maSuatChieu, danhSachGhe, maKhachHang, maThe, tyLeGiamDaBao }` |
| `POST phieu/{hd}/mon-kem` | GT2 `{ mon: [{ maSanPham, maCombo, soLuong }] }` (mỗi dòng chỉ một trong hai mã) |
| `GET phieu/cho-thanh-toan`, `GET phieu/tra-cuu?ma=HD-12`, `GET phieu/{hd}` | Đọc phiếu |
| `POST phieu/{hd}/thanh-toan` | Tiền mặt `{ phuongThuc: "Tiền mặt", soTienKhachDua }`; QR chỉ `{ phuongThuc: "QR" }` (backend tự đọc tổng tiền và gọi cổng giả lập; gửi kèm số tiền bị từ chối, mã giao dịch gửi lên bị bỏ qua) |
| `POST phieu/{hd}/xu-ly-lai-giao-dich` | Xử lý lại khoản QR cổng **đã** thu của hóa đơn (không tạo khoản thu mới; không có thì `KHONG_CO_GIAO_DICH_CHO_XU_LY`) |
| `GET giao-dich-cho-xu-ly` | Các khoản QR đã thu nhưng chưa ghi nhận xong của cụm rạp đang trực; `GET phieu/{hd}` trả thêm `giaoDichCho` |
| `POST phieu/{hd}/huy` | Hủy phiếu chưa thanh toán |
| `POST phieu/{hd}/huy-ve`, `POST phieu/{hd}/xac-nhan-hoan-tien` | Hủy vé `{ danhSachVe }` và xác nhận hoàn tiền `{ danhSachHoanTien, tongTien }` |
| `GET uu-dai/loai-the`, `PUT uu-dai/loai-the/{id}/ty-le-giam` | QL10 `{ tyLeGiamMoi, tyLeGiamCuDaXem }` |
| `GET uu-dai/lich-su` | Lịch sử cập nhật tỷ lệ giảm |

**Xin nghỉ phép (dùng chung):** `GET /api/nghi-phep` (đơn của mình: trả đủ mọi đơn chờ duyệt, xếp theo ngày nghỉ gần nhất lên đầu, rồi tối đa 50 đơn đã xử lý, sắp theo ngày bắt đầu nghỉ từ muộn đến sớm), `POST /api/nghi-phep` `{ ngayBatDau, ngayKetThuc, lyDo }` và `POST /api/nghi-phep/{maDon}/thu-hoi` (thu hồi đơn đang chờ duyệt của chính mình; 404 `KHONG_TIM_THAY_DON` nếu không phải đơn của mình, 409 `DON_DA_XU_LY` nếu quản lý vừa xử lý hoặc đơn đã thu hồi), do `NghiPhepController` phục vụ nhân viên đang trong ca thuộc vai trò Bán vé, Dịch vụ, Kỹ thuật (Quản lý không xin ở đây). Thủ tục `quay.sp_GuiDonNghiPhep` / `sp_LayDonNghiPhepCuaToi` kiểm tra lại vai trò, ca và cụm rạp. Trên web, mục **Xin nghỉ phép** nằm cuối menu của từng vai trò đó (`pages/chung/`: `routes.js`, `XinNghiPhep.jsx`, `nghiPhep.js`; gắn ở `layout/roles.js`). Đơn còn chờ duyệt có nút **Thu hồi đơn**; đơn thu hồi vẫn nằm trong danh sách với trạng thái `Đã thu hồi` và không chặn việc gửi đơn mới trùng kỳ. Quản lý duyệt ở màn Duyệt đơn nghỉ phép (bộ lọc trạng thái có thêm `Đã thu hồi`).

Trên web nhân viên, đăng nhập `nv.banve02` (ca chiều) hoặc `nv.banve01` (ca sáng) để dùng **Bán vé tại quầy** và **Thanh toán tại quầy**. Từ màn Thanh toán có lối vào **Hủy vé**, **In lại vé / hóa đơn** và **Sơ đồ ghế**. Đăng nhập `ql.linh02` hoặc `ql.nam01` rồi mở **Ưu đãi**. Khách mẫu: `0911000001` (Sinh viên), `0911000002` (Thành viên, kèm một thẻ hết hạn), `0911000003` (tài khoản bị khóa), `0911000004` (Học sinh).

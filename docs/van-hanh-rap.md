# Quản lý rạp, tài khoản và hình ảnh

[README](../README.md) · [Cơ sở dữ liệu](co-so-du-lieu.md) · [API](api.md)

> Tài liệu tham khảo cho người phát triển. Các bước nâng cấp thủ công dành cho CSDL cũ. Nếu chạy [Docker demo](chay-demo.md), Compose đã cài các thủ tục cần thiết.

## Danh mục phim quản trị

Vào **Quản trị hệ thống → Danh mục phim** để quản lý hồ sơ phim, poster và lịch công bố dùng chung. Lịch công bố tính theo giờ Việt Nam. Phim cũ mặc định đang sử dụng và chưa công bố. Luồng khách hàng vẫn đọc dữ liệu qua API hiện tại. Lập lịch chỉ nhận phim đang sử dụng và phim có suất chưa kết thúc không thể bị ngừng sử dụng.

Docker cài thay đổi SQL qua `sql/docker-upgrade.sql`. Nếu chạy SQL thủ công trên database hiện có, chạy lần lượt `sql/00_contracts/15_danh_muc_phim.sql`, `sql/00_contracts/03_thu_tuc_tep_anh.sql` và các script Rạp bên dưới theo thứ tự. Kiểm tra câu `USE CineMaxDB` trỏ đúng database môi trường trước khi chạy.

### Phim tại rạp và Lịch chiếu

Docker dùng `sql/docker-upgrade.sql` để tạo `PHIM_CUM_RAP` và cập nhật lịch chiếu khi dùng lại volume. Khi nạp thủ công sau khi đã cài danh mục phim và lịch chiếu, chạy `sql/rap/12_phim_cum_rap.sql`, `sql/rap/05_lich_chieu.sql`, `sql/rap/07_su_co_suat_chieu.sql` và `sql/rap/08_phong_chieu.sql` theo thứ tự trong cùng giao tác.

Migration ghi nhận cặp phim–rạp từ các suất cũ. Cặp còn suất chưa kết thúc được đánh dấu đang khai thác. Cặp chỉ có lịch sử được đánh dấu ngừng khai thác. Ngày khai thác cũ để trống vì lịch chiếu không xác nhận được thời hạn nghiệp vụ. Quản lý cần thiết lập ngày trước khi tạo suất mới. Mỗi cặp có một hồ sơ hiện hành. Khi khai thác lại, hồ sơ lưu cấu hình mới nhất và các giao dịch cũ vẫn nằm trong dữ liệu lịch sử.

Suất vừa tạo ở trạng thái **Chưa mở bán** và giữ chỗ trên lịch phòng. Quản lý có thể mở bán hoặc hủy suất chưa mở bán trong drawer chi tiết. Suất đã mở bán tiếp tục dùng quy trình Sự cố suất chiếu.


Poster dùng cấu hình R2 hiện có. Sau khi lưu thông tin phim, hệ thống tải và gắn poster bằng phiên bản vừa lưu. Nếu bước tải ảnh thất bại, có thể thử lại từ trình chỉnh sửa. Ảnh cũ được giữ trên R2 để tránh xóa nhầm ảnh còn được tham chiếu.

## Đăng nhập nhân viên (dữ liệu mẫu)

Database đang dùng cần chạy [script nâng cấp Nhân sự](van-hanh-nhan-su.md) trước khi chạy backend mới. Script `sql/dv/01_nhan_vien_mau_va_dang_nhap.sql` tạo tài khoản và lịch mẫu, còn `sql/dv/16_quyen_theo_ca.sql` cài các thủ tục xác thực theo vị trí trực. Mật khẩu dev của mọi tài khoản là `CineMax@123`.

| Vai trò | 00:00 đến trước 12:00 | 12:00 đến trước 00:00 hôm sau | Mật khẩu demo |
|---|---|---|---|
| Quản trị hệ thống (miễn ca) | `admin` | `admin` | `CineMax@123` |
| Quản lý (độc lập với ca) | `ql.nam01` | `ql.nam01` | `CineMax@123` |
| Kỹ thuật | `nv.kythuat01` | `nv.kythuat03` | `CineMax@123` |
| Dịch vụ | `nv.dichvu03` | `nv.dichvu01` | `CineMax@123` |
| Bán vé / thu ngân | `nv.banve01` | `nv.banve02` | `CineMax@123` |

Để thử thông báo từ chối, dùng cùng mật khẩu với `nv.dichvu02` (chưa có lịch mới), `nv.kythuat02` (bị khóa) hoặc `nv.banve03` (đã nghỉ việc).

Giờ trong bảng là giờ Việt Nam. Khi chạy script mẫu, SQL tạo các phân công còn thiếu từ hôm nay đến hết bảy ngày tiếp theo. Nếu đã cài script và chỉ cần thêm lịch cho buổi test, chọn `CineMaxDB` trong SSMS rồi chạy `EXEC dv.sp_BoSungLichDemo;`. Ca đã hủy hoặc đã hoàn thành vẫn giữ trạng thái của mình. Nhân viên ngoài ca nhận thông báo về ca sắp tới, hoặc thông báo chưa có lịch.

API: `POST /api/auth/nhan-vien/login`, `POST /api/auth/logout`, `GET /api/auth/me` (cookie `cinemax.nv`). Sidebar và header của từng vai trò cấu hình ở `app/staff-web/src/layout/roles.js` và `src/pages/*/routes.js`.

Mọi tài khoản nội bộ có mục **Đổi mật khẩu** trong menu tài khoản ở cuối sidebar. API `GET /api/auth/nhan-vien/mat-khau/chinh-sach` trả chính sách hiện tại. Gửi `PUT /api/auth/nhan-vien/mat-khau` với `matKhauHienTai`, `matKhauMoi` và `xacNhanMatKhau`. Backend lấy mã nhân viên và dấu phiên từ cookie, xác minh mật khẩu bằng Identity PasswordHasher và cập nhật có điều kiện theo dấu phiên để xử lý đồng thời với cấp lại mật khẩu hoặc khóa tài khoản.

Mật khẩu mới có 8–100 ký tự, khác mật khẩu hiện tại và trùng với xác nhận. Đổi thành công sẽ đổi dấu phiên tài khoản và yêu cầu đăng nhập lại ở mọi phiên cũ. Endpoint giới hạn 5 yêu cầu mỗi 15 phút cho mỗi tài khoản trên một tiến trình API, trả `429` và `Retry-After` khi vượt hạn mức. Khi triển khai nhiều tiến trình API, cần áp dụng thêm hạn mức tại gateway hoặc bộ đếm dùng chung.

## API tải ảnh danh mục

Phần cấu hình R2 dưới đây áp dụng cho môi trường phát triển. [Bản demo](chay-demo.md) đã có ảnh đi kèm.

Điền năm biến `R2__*` trong `.env` theo [mẫu cấu hình](../.env.example). Dùng khóa **Object Read & Write** giới hạn trong bucket ảnh. `R2__PublicUrl` là địa chỉ dùng để hiển thị ảnh, ví dụ URL `r2.dev` khi phát triển hoặc tên miền riêng của bucket. Chạy `docker compose up -d --build api` để dựng lại API với cấu hình mới. Khi chạy bằng `dotnet run`, đặt các biến môi trường cho tiến trình .NET.

Ảnh sản phẩm và combo do tài khoản **Quản lý tại rạp** tải lên. Poster phim cho phép **Quản lý tại rạp** hoặc **Quản trị hệ thống**. Gửi yêu cầu với kiểu `multipart/form-data` và trường `file`; riêng poster phim cần thêm `phienBan` lấy từ API chi tiết phim để tránh ghi đè thay đổi đồng thời.

| Endpoint | Ảnh được gắn |
|---|---|
| `/api/tep-anh/san-pham/{ma}` | Ảnh đại diện sản phẩm |
| `/api/tep-anh/combo/{ma}` | Ảnh đại diện combo |
| `/api/tep-anh/phim/{ma}/poster` | Poster phim |

Để cập nhật ảnh đại diện combo, gửi `PUT /api/tep-anh/combo/{ma}` với cùng trường `file`. Đọc lại `objectKey` của ảnh mới từ phản hồi hoặc API danh mục combo.

Banner dùng chung toàn hệ thống. Tài khoản **Quản trị hệ thống** dùng `GET /api/quan-tri/banner` để xem danh sách và `PUT /api/quan-tri/banner/{ma}` để cập nhật nội dung. Để tạo banner, gửi `POST /api/tep-anh/banner` với thông tin banner và `file` trong biểu mẫu multipart. Để thay ảnh, gửi `PUT /api/tep-anh/banner/{ma}` với trường `file`.

API nhận ảnh tĩnh JPEG, PNG hoặc WebP, tối đa 5 MiB. Mỗi cạnh tối đa 4.096 px và tổng tối đa 12 triệu điểm ảnh. Ảnh được chuyển sang WebP rồi tải lên R2. Khi thành công, API trả mã ảnh, URL và metadata. API trả `503` nếu chưa cấu hình kho lưu ảnh. Bản demo dùng thư mục cục bộ trong volume `app-data`.

# Chặn quản lý tự sửa lương

Quản lý được cập nhật hồ sơ nhân sự trong rạp được phân công. Với hồ sơ của chính người đang đăng nhập, các giá trị sau được bảo vệ:

- `LuongCoBan`: mức lương tháng hoặc đơn giá giờ.
- `HinhThucLuong`: theo tháng / theo giờ.
- `LoaiHinhLamViec`: full-time / part-time.

`dv.sp_LuuHoSoNhanVien` đối chiếu mã người thao tác với mã hồ sơ và so sánh các giá trị hiện tại sau khi khóa cập nhật dòng nhân viên. Bất kỳ thay đổi nào thuộc ba trường trên bị từ chối bằng `KHONG_DUOC_TU_SUA_LUONG`; không ghi một phần thông tin hồ sơ, vị trí hoặc trạng thái ca. Trường tùy chọn gửi `NULL` vẫn mang nghĩa giữ nguyên theo hợp đồng có sẵn. So sánh chuỗi theo byte để không chấp nhận đổi hoa/thường hoặc thêm khoảng trắng làm thay đổi cách diễn giải hình thức lương.

API lấy mã quản lý từ phiên đăng nhập, trả HTTP 403 và thông báo rõ ràng khi SQL từ chối. Giá trị `coTheSuaLuong` trong API chi tiết hồ sơ do server tính theo người xem; giao diện khóa ba trường và vẫn cho sửa các thông tin khác như số điện thoại, địa chỉ. Gửi `coTheSuaLuong=true` hoặc mã quản lý khác trong payload không cấp quyền.

Quản lý chỉ được sửa lương nhân viên không thuộc loại Quản lý trong rạp mình. Hồ sơ quản lý khác cũng bị khóa ba trường trên; SQL trả `LUONG_QUAN_LY_CHI_QUAN_TRI`. Không cho tạo hoặc chuyển loại hồ sơ sang/từ Quản lý qua API nhân sự của quản lý để tránh hạ vai trò rồi sửa lương. Việc tạo quản lý sử dụng luồng quản trị có sẵn. Thông tin liên hệ vẫn được sửa theo quyền hiện tại.

Quản trị viên vào **Tài khoản nhân viên → Quản lý tài khoản của quản lý → Cập nhật lương quản lý**. API GET/PUT `/api/quan-tri/tai-khoan-nhan-vien/{id}/luong` chỉ nhận vai trò QuanTri; `dv.sp_LuongQuanLy` kiểm tra lại quản trị đang làm và tài khoản hoạt động. Endpoint chỉ cập nhật ba trường lương của hồ sơ Quản lý, hỗ trợ cả hồ sơ chưa gán rạp hoặc chưa có tài khoản. Với hồ sơ cũ chưa thiết lập hình thức lương, quản trị phải chọn đầy đủ trước khi lưu.

Cập nhật dùng phép so sánh và ghi trong cùng câu UPDATE với ba giá trị đã xem. Nếu dữ liệu đã đổi, API trả 409 `LUONG_DA_THAY_DOI`, giao diện yêu cầu tải lại. Nếu mức lương đã thay đổi từ lúc quản lý tải hồ sơ, lưu thông tin với số lương cũ cũng bị từ chối để tránh ghi đè dữ liệu mới. Không cập nhật lại bảng lương đã chốt. Chưa bổ sung lịch sử mức lương theo ngày hiệu lực hoặc quy trình duyệt nhiều bước.

## Triển khai

Chạy `sql/dv/11_ho_so_nhan_vien.sql` và `sql/dv/25_luong_quan_ly.sql`, hoặc `sql/docker-upgrade.sql` đã bao gồm cả hai, cùng với backend/frontend mới. Các script không tự cập nhật mức lương đang lưu.

## Kiểm thử

- `NhanSu/manager-self-salary.test.mjs`: tăng/giảm lương, đổi hình thức/loại hình làm việc, giả payload, gọi SQL trực tiếp, so sánh chuỗi, không ghi một phần, cập nhật liên hệ, giữ cấu hình khi gửi null, sửa nhân viên khác và chống ghi đè lương từ hồ sơ cũ.
- `staff-web/tests/e2e/manager-self-salary.spec.js`: khóa trường trên hồ sơ bản thân, lưu liên hệ, và giữ khả năng sửa lương hồ sơ khác.
- Chạy lại kiểm thử tính/chốt lương để kiểm tra tính tương thích.
- Suite API còn kiểm tra chặn sửa quản lý khác, đổi vai trò, endpoint quản trị, cấu hình lương null, dữ liệu không hợp lệ và chống ghi đè.
- `staff-web/tests/e2e/admin-manager-salary.spec.js`: quản trị lưu lương và xử lý xung đột bằng tải lại.

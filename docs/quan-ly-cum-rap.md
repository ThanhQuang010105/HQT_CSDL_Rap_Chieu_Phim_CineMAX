# Quản lý cụm rạp

## Phạm vi

Trang `#quan-tri/cum-rap` dành cho Quản trị, gồm danh sách Card/Table, tìm kiếm tên/mã/địa chỉ không dấu, lọc tỉnh/thành và trạng thái, sắp xếp, phân trang, Drawer thêm/sửa, ảnh R2 và chi tiết bốn tab. Danh sách dùng dữ liệu API thật; phân trang phía client cho quy mô hàng trăm rạp. Bốn thống kê luôn tính trên toàn bộ dữ liệu, trước khi lọc hoặc phân trang.

Tái sử dụng Sidebar, SideDrawer, ConfirmDialog, Toast, MoviePopover, bộ token Light/Dark, cơ chế tài khoản, Stored Procedure và service upload R2. Không thêm hệ thống tài khoản hoặc bucket mới. Không có API xóa cứng rạp.

Lưới tự chuyển 1–4 cột theo chiều rộng khu vực làm việc; card có nhắc nhở điều kiện còn thiếu từ dữ liệu thật. Tổng quan đặt ảnh/liên hệ/quy mô bên trái, quản lý/trạng thái/tiến độ bên phải. Nút kích hoạt trực tiếp bị vô hiệu hóa khi thiếu điều kiện và vẫn qua xác nhận/API hiện có. Lịch sử dùng dòng thời gian, phân loại theo nội dung sự kiện đã ghi; sự kiện đổi quản lý mới được ghi riêng, không suy diễn hoặc viết lại lịch sử cũ.

## Database và triển khai

`CUM_RAP` giữ khóa `MaCumRap` tự tăng. Mã hiển thị là `CR-{MaCumRap}`. Script `sql/00_contracts/17_quan_ly_cum_rap.sql` bổ sung liên hệ, ngày khai trương, ảnh FK tới `TEP_ANH`, trạng thái, ngày tạo, rowversion và khóa chống tạo trùng khi thử lại. Gỡ constraint giới hạn bốn thành phố để hỗ trợ các tỉnh/thành khác. Lịch sử riêng nằm ở `LICH_SU_CUM_RAP`; không sửa dữ liệu phim hoặc lịch sử bán vé.

Rạp hiện có được giữ **Đang hoạt động** trong lần nâng cấp đầu tiên. Default của rạp tạo sau migration là **Chuẩn bị vận hành**. Không tự thêm thông tin liên hệ hoặc ảnh cho rạp cũ.

Compose đã tích hợp vào `docker-upgrade.sql` và `docker-init.sql`. Với database develop hiện hữu, áp dụng lần lượt, bằng tài khoản triển khai database:

1. `sql/00_contracts/17_quan_ly_cum_rap.sql`
2. `sql/00_contracts/03_thu_tuc_tep_anh.sql`
3. `sql/dv/16_quyen_theo_ca.sql`
4. `sql/datve/02_tra_cuu_dat_ve.sql`
5. `sql/datve/18_danh_muc_khach.sql`
6. `sql/rap/14_trang_thai_cum_rap.sql`
7. `sql/dv/24_ho_so_quan_ly_quan_tri.sql`
8. `sql/00_contracts/18_khoi_tao_phong_quan_tri.sql`

Để nâng cấp bản sửa ngừng rạp có đơn dịch vụ, chạy `sql/docker-upgrade.sql`; hoặc áp dụng lại `sql/00_contracts/17_quan_ly_cum_rap.sql`, `sql/dv/02_phieu_dich_vu.sql`, `sql/datve/19_dat_mon_rieng_online.sql` và `sql/rap/14_trang_thai_cum_rap.sql`.

Các script nâng cấp chạy lại được. Backup database theo quy trình triển khai của nhóm trước khi áp dụng. Các fixture kiểm thử cũ đã khai báo rõ trạng thái rạp vận hành và phạm vi quản lý, thay vì phụ thuộc default mới.

## API

Tất cả endpoint `/api/quan-tri/cum-rap` yêu cầu cookie nội bộ và role `QuanTri`. SP kiểm tra lại hồ sơ quản trị đang làm, tài khoản hoạt động; danh tính tác giả lấy từ phiên đăng nhập.

| Endpoint | Chức năng |
| --- | --- |
| GET `/api/quan-tri/cum-rap` | Danh sách, số liệu phòng/ghế/nhân viên và quản lý |
| GET `/api/quan-tri/cum-rap/{ma}` | Chi tiết, phòng, nhân sự và lịch sử |
| GET `/api/quan-tri/cum-rap/quan-ly` | Hồ sơ quản lý đang làm, không trả thông tin mật khẩu |
| POST `/api/quan-tri/cum-rap` | Tạo rạp ở trạng thái chuẩn bị; `khoaTao` giữ nguyên khi thử lại |
| PUT `/api/quan-tri/cum-rap/{ma}` | Sửa thông tin/phân công quản lý, bắt buộc `phienBan` |
| PUT `/api/quan-tri/cum-rap/{ma}/trang-thai` | Đổi trạng thái có điều kiện và `phienBan` |
| PUT `/api/tep-anh/cum-rap/{ma}` | Multipart `file`, `phienBan`, chỉ quản trị |
| DELETE `/api/quan-tri/cum-rap/{ma}/anh` | Gỡ ảnh bằng `phienBan`, giữ thông tin rạp |

`phienBan` là rowversion 8 byte mã hóa Base64. Bản cũ bị từ chối HTTP 409; không ghi đè. Tạo rạp và phân công quản lý nằm trong cùng transaction. UI giữ khóa submit đồng bộ và khóa tạo ổn định để tránh tạo trùng khi thử lại sau mất kết nối.

API công khai `/api/datve/mon-rieng/rap` chỉ trả rạp đang hoạt động, bổ sung `objectKey` ảnh đại diện (nullable); các trường cũ được giữ. Không sửa giao diện khách hàng trong đợt này.

## Điều kiện vận hành và phụ thuộc phân hệ

Quản trị có thể **Thêm hồ sơ quản lý** từ màn Tài khoản hoặc Drawer cụm rạp. API POST `/api/quan-tri/tai-khoan-nhan-vien/ho-so-quan-ly` lấy tác giả từ phiên đăng nhập, cố định vai trò Quản lý và trạng thái Đang làm, kiểm tra CCCD trùng và lưu khóa tạo ổn định để chống tạo lặp. Hồ sơ có đầy đủ thông tin nhân sự, hình thức lương và mức lương; không tự gán rạp hay cấp quyền ca trực.

Sau khi tạo hồ sơ, UI mở form cấp tài khoản dùng chung. Có thể chọn **Cấp tài khoản sau**; hồ sơ vẫn được lưu và chọn sẵn trong bản nháp cụm rạp. Chọn **Lưu cụm rạp** để hoàn tất phân công. Rạp chuẩn bị vận hành cho phép quản lý chưa có tài khoản, nhưng kích hoạt rạp vẫn yêu cầu tài khoản quản lý hoạt động. Tài khoản tiếp tục sử dụng hashing, chính sách mật khẩu và kiểm tra đồng thời hiện có.

Ba điều kiện thiết lập lấy từ dữ liệu thật:

- Tên, tỉnh/thành và địa chỉ có thông tin.
- Có quản lý đang làm với tài khoản hoạt động tại rạp.
- Có ít nhất một phòng **Sẵn sàng** có ghế **Hoạt động**.

Ảnh, email và ngày khai trương không phải điều kiện kích hoạt. Backend kiểm tra lại điều kiện trong transaction khi kích hoạt; stepper chỉ là phần trình bày.

Phân công dùng `NHAN_VIEN.MaCumRapQuanLy`. Không chuyển một quản lý đang thuộc rạp khác bằng cách chọn trực tiếp; cần xử lý phân công tại rạp hiện tại trước. Khi thay quản lý, phiên của những hồ sơ đổi phạm vi bị thu hồi bằng dấu phiên hiện có. Quản lý đang làm, có tài khoản hoạt động và được phân công rạp có thể đăng nhập, sử dụng chức năng quản lý tại rạp đó mà không cần ca trực. Phiên được kiểm tra lại theo phân công rạp và trạng thái tài khoản trên mỗi yêu cầu. Hồ sơ chưa được phân công rạp không thể đăng nhập. Nhân viên bán vé, dịch vụ, soát vé và kỹ thuật vẫn nhận quyền theo ca đang trực; lịch ca và chấm công không thay đổi. Nâng cấp database bằng `sql/docker-upgrade.sql` để cập nhật cả đăng nhập, xác thực phiên và các thủ tục nghiệp vụ quản lý.

Trước khi ngừng/tạm ngừng hoặc chuyển về chuẩn bị, SP kiểm tra suất hiện tại/tương lai, vé đã xuất cho suất chưa kết thúc, giữ chỗ còn hạn, phiếu chờ hoàn/đổi suất, hoàn tiền chưa xong và giao dịch cổng đang chờ xử lý. Không tự hủy suất/vé hay hoàn tiền. Trigger tập trung chặn mở bán và tạo vé mới tại rạp không hoạt động cho cả Online và Quầy; khóa trên dòng rạp phối hợp với transaction đổi trạng thái.

Kiểm tra này bao gồm tất cả đơn bắp nước tại rạp: Online riêng, Quầy và món kèm vé. Đơn **Chờ thanh toán** (kể cả hết hạn nhưng chưa được hủy/hoàn kho) hoặc **Đã thanh toán** chưa giao chặn ngừng rạp. Cần hủy phiếu chưa thu theo luồng hiện có hoặc giao món đã thanh toán trước; hệ thống không tự đánh dấu giao hay tự hủy đơn của khách. Đơn **Đã giao/Đã hủy** không chặn, trừ khi hóa đơn còn giao dịch cổng đang xử lý hoặc khoản hoàn trễ **Chờ duyệt/Chờ cổng xác nhận**. Khoản **Đã hoàn** không chặn. Chỉ xét đơn và hóa đơn thuộc đúng rạp.

Tạo đơn dịch vụ khóa dòng rạp trong cùng giao tác trước khi giữ hàng, phối hợp với thao tác ngừng rạp. Nếu ngừng rạp hoàn tất trước, không tạo phiếu hoặc trừ kho; quầy nhận HTTP 409 với mã `RAP_KHONG_HOAT_DONG`. Nếu đơn được tạo trước, thao tác ngừng rạp bị chặn. Trigger còn chặn tạo/chuyển đơn bằng lệnh SQL sang rạp không hoạt động. Giao/hủy đơn tồn đọng tại rạp đã ngừng từ trước vẫn dùng luồng hiện có để xử lý, không khóa quyền nhân viên chỉ vì trạng thái rạp.

Tab **Cơ sở vật chất** cho quản trị khởi tạo phòng với tên duy nhất trong rạp, định dạng 2D Standard/3D/IMAX/ScreenX và sơ đồ ghế theo từng vị trí. Có 1–26 hàng A–Z, mỗi hàng 1–40 vị trí. Mặc định tất cả là ghế Thường. Bấm từng ghế, kéo chuột hoặc Shift + bấm để chọn vùng rồi gán Thường/VIP/Đôi; hỗ trợ Tab + Space trên bàn phím. Thay đổi số ghế giữ phân loại các vị trí còn tồn tại; xóa hàng giữ loại ghế các hàng còn lại khi đánh lại tên hàng; ghế đôi vẫn là một vị trí/một vé theo hệ thống hiện có. Phòng và ghế được tạo trong cùng transaction, khóa tạo chống gửi lặp, đồng thời cập nhật phiên bản và lịch sử cụm rạp. Phòng mới ở trạng thái **Bảo trì** để kỹ thuật kiểm tra rồi chuyển sang Sẵn sàng qua chức năng hiện có; không tự mở bán hoặc tạo suất chiếu.

POST `/api/quan-tri/cum-rap/{ma}/phong` nhận `tenPhong`, `loaiPhong`, `hangGhe`, `phienBan` cụm rạp và `khoaTao`, bổ sung `ghe` tùy chọn gồm các vị trí `{hang, cot, loaiGhe}` cần ghi đè loại mặc định của hàng. API kiểm tra vị trí tồn tại, loại hợp lệ và không trùng; request cũ không có `ghe` vẫn dùng loại mặc định của hàng. DELETE `/api/quan-tri/cum-rap/{ma}/phong/{phong}` yêu cầu cả `phienBan` cụm rạp và `phienBanPhong`; chỉ xóa phòng cùng ghế khi chưa có lịch chiếu (kể cả đã hủy), lịch sử chuyển phòng, trạng thái ghế suất chiếu hoặc lịch sử bảo trì. Foreign key và transaction chặn dữ liệu liên quan phát sinh đồng thời. Không xóa phòng nếu rạp đang hoạt động không còn phòng sẵn sàng khác. Thao tác xóa có xác nhận và ghi lịch sử; phòng đã vận hành tiếp tục dùng bảo trì để ngừng sử dụng, giữ nguyên lịch sử.

Nhân sự và kho tiếp tục do module hiện có quản lý; tab nhân sự của quản trị chỉ đọc. Luồng tạo hồ sơ quản lý được mô tả ở trên.

## Ảnh

Object key: `cinemas/{MaCumRap}/{GUID}.webp`. Dùng bộ kiểm tra nội dung file, dung lượng tối đa 5 MiB, giới hạn điểm ảnh và chuyển WebP của `TepAnhService`. Frontend có chọn/kéo thả, preview 16:9 và upload progress. Không có thư viện crop hiện hữu nên không bổ sung công cụ crop trong đợt này.

Ảnh mới được tải lên trước khi transaction cập nhật metadata/rowversion. Nếu transaction thất bại chắc chắn, service dọn object mới; nếu COMMIT chưa rõ kết quả, giữ object để đối chiếu. Chỉ dọn ảnh cũ sau commit, trong đúng bucket và prefix của rạp, và khi không còn được rạp/phim/banner/sản phẩm/combo tham chiếu. Metadata cũ được giữ để có thể đối chiếu và thử dọn lại nếu R2 tạm lỗi; thao tác ảnh tiếp theo thử dọn các key chưa được tham chiếu. Lỗi dọn được ghi log, không xóa ảnh đang dùng.

Khi tạo rạp xong nhưng tải ảnh lỗi, Drawer giữ mã rạp vừa tạo để thử lại; không tạo một rạp thứ hai. Nếu thông tin thay đổi ở phiên khác, UI tải dữ liệu hiện tại để kiểm tra, không tự ghép version mới vào nội dung cũ rồi ghi đè.

## Kiểm thử

- `app/staff-web/tests/unit/cinema-model.test.js`: tìm kiếm, lọc, sắp xếp và điều kiện thiết lập.
- `app/staff-web/tests/unit/manager-profile.test.js`: validation hồ sơ quản lý.
- `app/staff-web/tests/unit/seat-layout.test.js`: chọn vùng, gán từng vị trí và giữ phân loại khi đổi số ghế.
- `app/staff-web/tests/e2e/manager-onboarding.spec.js`: tạo hồ sơ/cấp tài khoản từ hai màn, giữ bản nháp rạp, cấp tài khoản sau, lỗi CCCD và thử lại API.
- `app/backend/Tests/CineMax.IntegrationTests/CumRap/manager-onboarding.test.mjs`: quyền tạo hồ sơ, validation, chống tạo trùng đồng thời, cấp tài khoản trước/sau phân công và giữ kiểm tra ca trực.
- `app/staff-web/tests/e2e/cinema-management.spec.js`: 50–200 rạp, Light/Dark, responsive, phân trang, menu nổi, validation, submit lặp, chi tiết, lỗi nghiệp vụ và upload lỗi/thử lại.
- `app/staff-web/tests/e2e/cinema-rooms.spec.js`: tạo phòng với hàng ghế khác nhau, validation, thử lại, xác nhận xóa, lỗi nghiệp vụ, tổng ghế cập nhật và Drawer mobile Light/Dark.
- `app/backend/Tests/CineMax.IntegrationTests/CumRap/cinema-rooms.test.mjs`: quyền quản trị, tạo ghế nguyên tử, chống trùng, kiểm tra phiên bản, giữ lịch chiếu/bảo trì và bảo vệ phòng sẵn sàng cuối cùng khi xóa đồng thời.
- `app/backend/Tests/CineMax.IntegrationTests/CumRap/cinema-management.test.mjs`: API + SQL thật, phân quyền, tạo/thử lại, hai phiên cập nhật, phân công/thu hồi phiên, kích hoạt thiếu điều kiện, ngừng rạp còn suất, guard mở bán/bán vé, ảnh sai nội dung/quá dung lượng.
- `app/backend/Tests/CineMax.IntegrationTests/CumRap/cinema-suspension-orders.test.mjs`: đơn Online/Quầy chưa kết thúc, khoản hoàn/giao dịch cổng, phạm vi rạp, chặn tạo đơn/giữ kho tại rạp không hoạt động và hai thứ tự tạo đơn đồng thời ngừng rạp bằng hai phiên SQL.

Test data chỉ dùng database kiểm thử. Test tích hợp trong CI dùng Compose hiện có. Kiểm tra local dùng database riêng `CineMaxCinemaPreview`, không chạy migration trên database đang dùng của người dùng.

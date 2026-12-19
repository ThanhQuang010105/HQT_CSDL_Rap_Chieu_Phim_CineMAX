# Chọn rạp và trang thông tin rạp khách hàng

Header mở danh sách rạp đang hoạt động khi hover, click hoặc dùng bàn phím. Dữ liệu từ API công khai hiện có `/api/datve/mon-rieng/rap`; có tải/lỗi/thử lại/trống, đóng bằng Escape/click ngoài, chuyển 3/2/1 cột theo viewport. Chọn rạp chuyển đến `/rap/{ma}`.

Trang rạp dùng font, poster và thông tin phim dùng chung, không hiển thị nút xem trailer trong danh sách phim. Hero hiển thị tên, địa chỉ, ảnh R2 đã cấu hình; ảnh thiếu/lỗi dùng placeholder. Thanh điều hướng nội dung có nền bán trong suốt, cố định dưới Header theo chiều cao thực tế đo bằng ResizeObserver, không che nội dung khi responsive.

- Phim đang chiếu lấy từ danh sách suất công khai hiện có, lọc đúng MaCumRap; nhóm theo phim, ngày, định dạng. Hai phim mỗi hàng desktop, một phim mỗi hàng tablet/mobile. Hiển thị hai ngày đầu, mở rộng bằng Xem thêm lịch chiếu. Giữ các suất trùng giờ ở phòng khác nhau; suất hết ghế không có link đặt. Link giờ chiếu dùng luồng `/phim/{ma}?suat={maSuat}#chon-ve` hiện có.
- Phim sắp chiếu dùng chung API `/api/phim/sap-chieu` và dữ liệu `CatalogProvider` với trang chủ, hiển thị cùng danh mục đã công bố ở mọi trang rạp. Không phụ thuộc phân công khai thác tại rạp. Có trạng thái đang tải, lỗi/thử lại và rỗng. Không thêm nút đặt vé cho phim sắp chiếu.
- Bảng giá lấy giá cơ bản còn hiệu lực cho định dạng phòng có tại rạp. Chọn tab 2D/3D/định dạng có dữ liệu để xem bảng dạng ma trận ngày áp dụng × khung giờ, thiết kế nền sáng tím–hồng và tiêu đề tím. Ô chưa được cấu hình hiển thị “Chưa có giá”; không tự gán giá đối tượng, Happy Day hoặc ưu đãi từ ảnh mẫu. Bảng rộng cuộn bên trong trên màn hình nhỏ. Giá theo suất/ghế/ưu đãi tiếp tục được tính trong luồng đặt vé hiện có.
- Chưa có trường phân loại suất đặc biệt trong contract hiện tại, nên tab Suất chiếu đặc biệt dùng trạng thái trống; không tự coi 3D/IMAX là suất đặc biệt.

API GET `/api/datve/rap/{ma}` mới trả tên, địa chỉ, thành phố, liên hệ công khai, objectKey và bangGia. Danh mục phim sắp chiếu tiếp tục dùng API riêng hiện có của trang chủ. Rạp chưa hoạt động/ngừng hoạt động/không tồn tại trả 404. Không trả quản lý, nhân sự hoặc lịch sử nội bộ. Không thay đổi contract các endpoint hiện có.

Migration: `sql/00_contracts/19_chi_tiet_rap_cong_khai.sql`, đã thêm cuối docker-upgrade (sau schema cụm rạp và phim tại rạp). Không seed hay sửa nội dung rạp/phim.

Kiểm thử: `cinema-picker.spec.js`, `cinema-page.spec.js`, `header-layout.spec.js`, `quick-booking.spec.js`, `cinema-schedule.test.js` và integration `DatVe/cinema-detail.test.mjs`.

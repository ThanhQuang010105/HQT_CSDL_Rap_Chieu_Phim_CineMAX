# Điều kiện khởi chiếu và khai thác tại rạp

Danh mục phim chung của quản lý chỉ hiển thị phim đang sử dụng, chưa lưu trữ và đã công bố (`ChoPhepCongBo=1`, `NgayCongBo` không sau thời điểm hiện tại ở Việt Nam). Phim nháp và phim hẹn công bố chưa tới giờ không xuất hiện; số lượng và phân trang dùng cùng điều kiện này. API khai thác cũng kiểm tra lại khi thêm, sửa hoặc khai thác lại và trả `PHIM_CHUA_CONG_BO` nếu chưa đủ điều kiện. Phim cũ bị thu hồi công bố vẫn có thể tra cứu lịch sử và kết thúc khai thác theo quy trình hiện có.

Ngày hiện tại được tính theo múi giờ Việt Nam. Phim có ngày khởi chiếu sau hôm nay chưa được bổ sung để khai thác, khai thác lại, chỉnh sửa đợt khai thác, tạo suất hoặc mở bán suất nháp. Quy tắc này áp dụng cả khi suất dự định chiếu sau ngày khởi chiếu. Đến đúng ngày khởi chiếu, các thao tác được phép khi đáp ứng các điều kiện nghiệp vụ còn lại.

Ngày bắt đầu khai thác và ngày chiếu không được trước ngày khởi chiếu. Hồ sơ cũ chưa có ngày khởi chiếu vẫn tuân theo các điều kiện khai thác hiện có; thay đổi này không suy đoán ngày khởi chiếu cho dữ liệu thiếu.

Các stored procedure `rap.sp_GhiPhimTaiRap`, `rap.sp_TaoSuatChieu`, `rap.sp_XuLySuatChuaMoBan` kiểm tra trong giao tác và đọc khóa hồ sơ phim. API trả mã `CHUA_TOI_NGAY_KHOI_CHIEU` hoặc `TRUOC_NGAY_KHOI_CHIEU` với thông báo cụ thể. Danh sách phim cho form lập lịch loại phim chưa khởi chiếu; giao diện Phim tại rạp ẩn thao tác khai thác/tạo suất và giải thích ngày được thao tác.

Áp dụng bằng `sql/docker-upgrade.sql`, đã bao gồm hai script `sql/rap/12_phim_cum_rap.sql` và `sql/rap/05_lich_chieu.sql`. Không tự hủy suất cũ hoặc thay đổi giao dịch đã phát sinh. Suất nháp cũ vẫn có thể hủy, đợt khai thác cũ vẫn có thể kết thúc theo quy trình hiện có.

Kiểm thử: `Rap/release-date-guards.test.mjs` kiểm tra từ chối khai thác/tạo suất/mở bán trước ngày khởi chiếu, khai thác lại, quyền hủy suất nháp, ngày bắt đầu sai và thao tác hợp lệ đúng ngày khởi chiếu. `cinema-movies-ui.spec.js` kiểm tra thông báo và ẩn liên kết lập lịch cho phim chưa khởi chiếu.

`Rap/published-cinema-catalog.test.mjs` kiểm tra danh mục, tổng số, trạng thái nháp/hẹn công bố, thao tác thêm qua API, thu hồi công bố, chặn khai thác lại và tự xuất hiện khi tới thời điểm công bố.

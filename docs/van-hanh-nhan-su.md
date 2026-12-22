# Nhân sự và báo cáo

[README](../README.md) · [Cơ sở dữ liệu](co-so-du-lieu.md) · [API](api.md)

> Tài liệu tham khảo cho người phát triển. Các bước nâng cấp thủ công dành cho CSDL cũ. Nếu chạy [Docker demo](chay-demo.md), Compose đã cài các thủ tục cần thiết.

## Báo cáo doanh thu (QL9)

API `GET /api/bao-cao/doanh-thu?tuNgay=2026-11-17&denNgay=2026-11-19` nhận hai ngày định dạng `YYYY-MM-DD` và lấy cụm rạp từ phiên quản lý phụ trách rạp. Có thể truyền thêm `maCumRap` để xác nhận cụm đang lọc. Mã rạp khác phiên trả `403`.

Kết quả gồm kỳ và tên cụm rạp, `tongQuan` và `chiTietTheoNgay`. Cả hai có doanh thu vé, doanh thu dịch vụ và tổng doanh thu tính theo VND. Chi tiết chỉ gồm các ngày có giao dịch hợp lệ. Kỳ trống trả tổng bằng 0 và danh sách rỗng.

Số liệu dựa trên giao dịch thành công của hóa đơn đã thanh toán, tính theo ngày thu tiền và bao gồm hai đầu kỳ. Với hóa đơn chung, tiền món lấy từ đơn dịch vụ đã thanh toán hoặc đã giao, phần tiền thu còn lại là vé sau ưu đãi. Kết quả có `daTruHoanTien: false` trong khi nhóm chốt quy tắc khấu trừ hoàn tiền.

Thêm `kemXepHang=true` để lấy `xepHang.topPhim`, `xepHang.topDichVu` và `xepHang.doanhThuDichVuChuaPhanBo`. Mỗi danh sách có tối đa 5 mục. Xếp hạng phân bổ tiền thực thu của từng nguồn theo tỷ lệ giá vé hoặc thành tiền dòng món đã lưu. Một combo chỉ được tính ở dòng bán combo. Phiếu dịch vụ thiếu dòng chi tiết vẫn có trong tổng kỳ và được ghi riêng vào doanh thu chưa phân bổ.

Trong **Doanh thu**, chọn kỳ nhanh hoặc một khoảng ngày tùy chỉnh. KPI, biểu đồ, bảng và file CSV dùng cùng kỳ đã tải. KPI lấy thêm kỳ liền trước có cùng số ngày để so sánh. Khi giá trị kỳ trước bằng 0, thẻ hiển thị số tiền kỳ trước. Biểu đồ dùng vàng nâu cho vé và vàng thương hiệu cho dịch vụ. Dùng phím mũi tên khi focus trên một cột để xem số tiền đầy đủ.

Database mới cài thủ tục qua `sql/docker-init.sql`. Với database hiện có, chạy [script báo cáo doanh thu](../sql/dv/10_bao_cao_doanh_thu.sql) sau khi đã cài thủ tục xác thực nhân viên.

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

Nhân viên đăng nhập bằng một tài khoản. Vị trí được giao trong ca xác định màn hình và quyền thao tác. Phiên nhân viên gắn với mã phân công và cần đăng nhập lại khi chuyển ca hoặc khi vị trí được thay đổi. Quản lý có quyền tại rạp được giao, độc lập với ca trực. Ca cũ chưa có vị trí dùng loại nhân viên trong hồ sơ đến khi được phân lại.

<p align="center"><img src="images/cinemax.svg" width="180" alt="CineMax"></p>

# CineMax qua 12 màn hình

[README](../README.md) · [Chạy demo và chọn tài khoản](chay-demo.md)

Ảnh chụp trực tiếp từ hai ứng dụng chạy bằng Docker, với dữ liệu mẫu. Chọn ảnh để xem kích thước gốc. Lịch chiếu, doanh thu và số tồn sẽ thay đổi theo ngày và giao dịch trên máy.

## Khách hàng

Từ [trang chủ](http://127.0.0.1:8180), chọn rạp, phim, ngày và suất trên thanh **Đặt vé nhanh** hoặc xem lịch của từng rạp.

[![Trang chủ và thanh đặt vé nhanh](images/trang-chu.jpg)](images/trang-chu.jpg)

| Phim đang chiếu | Lịch tại CineMax TP.HCM |
|---|---|
| [![Danh sách phim kèm nhãn tuổi, trailer và nút đặt vé](images/phim.jpg)](images/phim.jpg) | [![Ảnh rạp, địa chỉ và phim đang chiếu tại rạp](images/cum-rap.jpg)](images/cum-rap.jpg) |

Sau khi chọn suất, khách xem sơ đồ phòng, chọn ghế rồi thêm bắp nước nếu muốn. Thanh dưới cùng hiển thị thông tin suất và tổng tiền.

[![Sơ đồ ghế phòng 03, chú thích các loại ghế và trạng thái](images/chon-ghe.jpg)](images/chon-ghe.jpg)

## Bắp nước và quầy vé

Khách cũng có thể đặt món riêng. Tại [web nhân viên](http://127.0.0.1:8181), nhân viên dịch vụ bán trực tiếp hoặc mở **Giao hàng** để tra hóa đơn online.

| Đặt món online | Bán dịch vụ tại quầy |
|---|---|
| [![Khách chọn combo và xem tạm tính](images/bap-nuoc.jpg)](images/bap-nuoc.jpg) | [![Nhân viên chọn món để lập đơn](images/quay-dich-vu.jpg)](images/quay-dich-vu.jpg) |

| Quầy vé | Lịch chiếu của quản lý |
|---|---|
| [![Chọn suất, ghế và ưu đãi cho khách tại quầy](images/quay-ve.jpg)](images/quay-ve.jpg) | [![Quản lý xếp suất theo phòng và khung giờ](images/lich-chieu.jpg)](images/lich-chieu.jpg) |

## Quản lý rạp và quản trị hệ thống

Dùng `ql.nam01` để xem hoạt động của CineMax TP.HCM. Dùng `admin` để quản lý danh mục chung cho các rạp.

| Tồn kho tại rạp | Doanh thu vé và dịch vụ |
|---|---|
| [![Lượng tồn và ngưỡng cảnh báo theo sản phẩm](images/kho.jpg)](images/kho.jpg) | [![Tổng doanh thu và biểu đồ theo kỳ](images/doanh-thu.jpg)](images/doanh-thu.jpg) |

| Danh mục phim | Quản lý cụm rạp |
|---|---|
| [![Poster và lịch công bố phim](images/quan-tri-phim.jpg)](images/quan-tri-phim.jpg) | [![Danh sách ba cụm rạp kèm ảnh và thông tin hoạt động](images/quan-tri-rap.jpg)](images/quan-tri-rap.jpg) |

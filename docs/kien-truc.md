# Kiến trúc CineMax

[README và sơ đồ tổng thể](../README.md) · [Cài đặt](cai-dat.md) · [Cơ sở dữ liệu](co-so-du-lieu.md) · [API](api.md)

## Từ trình duyệt đến SQL Server

Hai web gọi chung một ASP.NET Core API. Khách dùng [customer-web](../app/customer-web/src) với React Router. Nhân viên dùng [staff-web](../app/staff-web/src) với điều hướng bằng hash và menu theo vai trò. API kiểm tra cookie, quyền và phạm vi nghiệp vụ trước khi xử lý yêu cầu.

| Thành phần | Vị trí trong mã nguồn | Trách nhiệm |
|---|---|---|
| Máy chủ web demo | [Nginx](../docker/web.conf) | Phục vụ hai bản build, trả `index.html` cho đường dẫn SPA, chuyển tiếp API, hub và ảnh tải lên |
| Điểm khởi động API | [Program.cs](../app/backend/CineMax.Api/Program.cs) | Đăng ký dịch vụ, xác thực, tác vụ nền, Swagger trong Development, SignalR tại `/hubs/demo` |
| Nghiệp vụ | [Modules](../app/backend/CineMax.Api/Modules) | Controller nhận yêu cầu, service xử lý quy tắc, repository truy cập dữ liệu |
| Truy cập CSDL | [Core/Database](../app/backend/CineMax.Api/Core/Database) và [sql](../sql) | ADO.NET, thủ tục lưu trữ và truy vấn tham số hóa |
| Thanh toán | [Core/ThanhToan](../app/backend/CineMax.Api/Core/ThanhToan) | Cổng giả lập lưu giao dịch theo mã tham chiếu và hỗ trợ đối soát |

## Ranh giới nghiệp vụ

- **TaiKhoan** quản lý phiên, hồ sơ và quyền. **CumRap**, **Phim** và **TepAnh** quản lý danh mục dùng chung, ảnh và trạng thái công bố.
- **Rap** sở hữu phòng, ghế, lịch và trạng thái từng ghế theo suất. **DatVe** và **Quay** cùng dùng các thủ tục giữ, bán và trả ghế.
- **DatVe** xử lý phiếu online, khách vãng lai, đơn món riêng và gửi thư. **Quay** ghi nhận tiền, hóa đơn, ưu đãi và hoàn tiền.
- **DichVu** tách combo thành sản phẩm, quản lý tồn từng rạp và giao món. **NhanSu** quản lý phân ca, chấm công và lương. **BaoCao** tổng hợp doanh thu.

## Đặt vé kèm món và giao tại rạp

```mermaid
sequenceDiagram
    actor K as Khách
    participant A as API
    participant D as CineMaxDB
    participant G as Cổng giả lập
    actor N as Nhân viên dịch vụ
    K->>A: Chọn suất và ghế
    A->>D: Tạo phiếu và giữ ghế
    D-->>A: Mã phiếu và hạn giữ
    A-->>K: Thông tin phiếu
    K->>A: Xác nhận món
    A->>D: Kiểm tra tồn và ghi đơn kèm vé
    K->>A: Xác nhận phương thức thanh toán
    A->>D: Đọc số tiền phải thu
    A->>G: Thu theo mã tham chiếu
    G-->>A: Kết quả giao dịch
    alt Thu thành công và phiếu hợp lệ
        A->>D: Chốt vé, hóa đơn và đơn món
        A-->>K: Vé và mã hóa đơn
        N->>A: Tra hóa đơn và xác nhận giao
        A->>D: Ghi thời điểm giao món
    else Cổng đã thu sau khi phiếu bị hủy hoặc hết hạn
        A->>D: Tiếp nhận khoản thu trễ để duyệt hoàn
        A-->>K: Thông tin tra cứu hoàn tiền
    end
```

**Mã phiếu** dùng cho thao tác đặt và tra vé. **Mã hóa đơn** liên kết khoản thanh toán với đơn dịch vụ để nhân viên giao món. Khách mua món riêng đi qua [luồng đơn online](dat-mon-rieng-online.md) và bỏ qua bước giữ ghế.

API đọc số tiền từ SQL Server. Cổng giữ kết quả theo mã tham chiếu để xử lý lại khi mất phản hồi. Sau khi giao dịch thành công, trigger có thể đưa thư vào hàng đợi. Tác vụ nền gửi thư sau đó, đồng thời hệ thống có các tác vụ riêng để dọn phiếu quá hạn và đối soát. Xem [hợp đồng thanh toán](hop-dong-thanh-toan-cong.md) và [gửi email](gui-ve-resend.md).

## Ảnh, thư và dữ liệu bền vững

| Dữ liệu | [Docker demo](../compose.demo.yaml) | [Compose phát triển](../compose.yaml) |
|---|---|---|
| Ảnh danh mục mẫu | Nginx đọc `/media/seed/` từ image web | Có thể nhập danh mục và đưa ảnh lên [R2](../scripts/seed/README.md) |
| Ảnh tải lên | API ghi vào `/app/App_Data/uploads` trong volume `app-data` và phục vụ qua `/media` | [KhoAnhR2](../app/backend/CineMax.Api/Modules/TepAnh/Storage/KhoAnhR2.cs) dùng bucket R2 đã cấu hình |
| Email | Mailpit nhận OTP, vé và đơn món | SMTP cho OTP, Resend tùy chọn cho vé và đơn món |
| SQL và trạng thái cổng | `sql-data`, `credentials` và `app-data` | `sql-data` và `cong-thanh-toan-data` |

Lưu ảnh cục bộ chỉ bật khi đặt `R2__LocalDirectory`. Bản demo chủ động đặt biến này để chạy độc lập. Khi thiếu cấu hình hoặc gặp lỗi R2, ứng dụng không tự chuyển sang ghi ảnh trên máy.

## Các tình huống tranh chấp của đồ án

Khi phân tích, dùng hai kết nối SQL độc lập trên CSDL thử nghiệm. Theo dõi thời điểm đọc, ghi, chờ khóa và kết quả sau commit hoặc rollback.

| Hiện tượng | Tình huống cần kiểm tra |
|---|---|
| Dirty read | Thống kê đọc trạng thái ghế đã bán khi giao tác bán chưa commit rồi rollback |
| Phantom read | Hai thiết bị cùng đặt thêm vé khi tài khoản sắp chạm hạn mức ngày |
| Unrepeatable read | Thu ngân đọc tỷ lệ ưu đãi hai lần trong lúc quản lý thay đổi tỷ lệ |
| Deadlock | Xác nhận thu tiền và dọn phiếu hết hạn khóa phiếu và hóa đơn theo thứ tự ngược nhau |
| Lost update | Hai nhân viên cùng bán sản phẩm từ một số tồn ban đầu |

Đây là các bài toán kiểm thử đồng thời. Hub demo và giao diện mô phỏng T1/T2 còn ở mức khung. Xem [kiểm thử API và SQL](kiem-thu.md) để chạy các bài kiểm thử đã có.

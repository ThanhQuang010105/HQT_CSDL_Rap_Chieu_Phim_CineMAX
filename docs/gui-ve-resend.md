# Gửi vé điện tử bằng Resend

Sau khi thanh toán phát hành vé thành công, hệ thống xếp một email cho phiếu đặt vé có email khách hàng. Áp dụng cho khách thành viên, khách vãng lai và phiếu tại quầy có gắn hồ sơ khách hàng có email. Email chứa mã PD/HD/VE, phim, rạp, địa chỉ, phòng, thời gian Việt Nam, ghế, tiền vé và bắp nước kèm.

## Cấu hình

Điền trong `.env` ở gốc repository, file này đã được gitignore.

```dotenv
RESEND_API_KEY=re_your_api_key
RESEND_FROM_EMAIL="CineMax <onboarding@resend.dev>"
TICKET_EMAIL_ENABLED=true
```

`onboarding@resend.dev` dùng thử với email người nhận là email tài khoản Resend của bạn. Khi gửi cho khách khác, cấu hình địa chỉ thuộc domain đã xác minh trên Resend.

Docker Compose chuyển các biến trên vào API. Khi chạy `dotnet` local từ repository hoặc thư mục con, API đọc ba khóa này từ `.env` gốc. Cấu hình `Resend__ApiKey`, `Resend__FromEmail`, `Resend__Enabled` qua môi trường được ưu tiên. Khởi động lại API sau khi sửa cấu hình.

Chạy `sql/docker-upgrade.sql`, hoặc `sql/datve/20_email_ve_dien_tu.sql` trên database đã có schema hiện hành, trước khi triển khai backend mới. Script không xếp lại các phiếu cũ đã thanh toán trước khi cài đặt. Đặt `TICKET_EMAIL_ENABLED=false` để tạm ngưng worker.

## Gửi và thử lại

Trigger tạo hàng đợi `datve.EMAIL_VE` trong cùng giao tác đổi phiếu sang Đã thanh toán. Nếu thanh toán rollback, email cũng rollback. Worker chạy mỗi 15 giây, kiểm tra hóa đơn đã thu, vé đã xuất, suất chưa bắt đầu và chưa hủy trước khi nhận việc. Phiếu thiếu email không có hàng đợi.

Worker giữ lease SQL hai phút, lưu nguyên nội dung HTTP trước khi gửi lần đầu và dùng `Idempotency-Key` cố định theo `MaGui`. Email được đánh dấu `DA_GUI` khi Resend trả ID chấp nhận yêu cầu. Đây là xác nhận tiếp nhận của Resend, trạng thái đến hộp thư/bounce cần xem trong Resend Dashboard.

Lỗi mạng, timeout, HTTP 408/429/5xx được thử lại với khoảng chờ tăng dần, tối đa 10 lần. Lỗi cấu hình hoặc nội dung chuyển `CAN_KIEM_TRA`. API key, email người nhận và nội dung không ghi vào log lỗi. Chưa cấu hình hoặc chưa bật gửi thì hàng đợi tiếp tục được giữ trong SQL.

Resend giữ khóa idempotency 24 giờ. Worker dừng tự gửi lại khi quá 23 giờ từ lần đầu, chuyển `CAN_KIEM_TRA` để tránh gửi trùng khi kết quả lần trước chưa rõ. Khi kiểm tra thủ công, đối chiếu Resend Dashboard theo ID/khóa trước khi quyết định gửi lại. Không đặt lại `MaGui` hoặc `LanGuiDau` một cách tự động.

Kiểm tra vận hành bằng SQL trên database đang sử dụng.

```sql
SELECT MaDatVe, TrangThai, SoLan, ResendId, GuiLuc, Loi, ThuLaiLuc
FROM datve.EMAIL_VE
ORDER BY TaoLuc DESC;
```

## Kiểm thử

- `ResendTicketEmailTests` kiểm tra nội dung, mã vé, mã hóa HTML, HTTP request, idempotency key và phân loại lỗi qua HTTP giả lập.
- `DatVe/ticket-email.test.mjs` kiểm tra hàng đợi cùng giao tác thanh toán, rollback, không tạo trùng, lease, vé hủy và cửa sổ thử lại.
- Các bài kiểm thử tự động không gửi email thật. Để thử trên Resend, dùng một phiếu mới với email khách hàng là email tài khoản Resend của bạn, thanh toán thành công rồi theo dõi hàng đợi và hộp thư.

Hợp đồng API và idempotency tham khảo [Resend Send Email](https://resend.com/docs/api-reference/emails/send-email) và [Resend Idempotency Keys](https://resend.com/docs/dashboard/emails/idempotency-keys).

## Đơn bắp nước online riêng

Sau khi thanh toán thành công, `datve.EMAIL_DON_MON` xếp một email xác nhận DH/HD, rạp nhận món, danh sách món và tổng tiền. Khách vãng lai nhận tại `DON_MON_ONLINE.EmailNhan`; khách thành viên nhận tại email tài khoản. Không có email nhận thì không tạo hàng đợi. Đơn tại quầy và món kèm vé không tạo email loại này.

Chạy thêm `sql/datve/21_email_don_mon_online.sql` khi nâng cấp thủ công; `docker-upgrade.sql` đã bao gồm. Cùng worker xử lý luân phiên email vé và email đơn món, dùng chung cấu hình Resend, lease, nội dung cố định và giới hạn thử lại. Chuyển từ đã thanh toán sang đã giao hoặc gọi lại thanh toán không tạo email lần hai.

Kiểm tra trạng thái qua `SELECT MaDonHang,TrangThai,ResendId,GuiLuc,Loi FROM datve.EMAIL_DON_MON`.

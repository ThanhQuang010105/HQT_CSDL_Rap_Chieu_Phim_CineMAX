# Bộ cụm rạp trình diễn

`01_cum_rap_thuc_te.sql` chuẩn hóa các rạp mẫu/QA hiện có thành tối đa 19 chi nhánh dễ trình diễn. Tên, địa chỉ, số điện thoại và nhân sự là dữ liệu mô phỏng; không khẳng định CineMax có địa điểm thực tại các địa chỉ này.

Script chỉ chạy thủ công trên database có tên chứa `Demo` hoặc `Preview`, sau khi chủ động bật cờ trong **cùng kết nối SQL**:

```sql
USE CineMaxCinemaPreview;
EXEC sys.sp_set_session_context @key=N'CineMaxDemoSeed', @value=1;
-- Chạy nội dung 01_cum_rap_thuc_te.sql trong kết nối này.
```

Sao lưu database demo trước khi chạy. Script không được đưa vào `docker-init.sql` hoặc `docker-upgrade.sql`; không tác động database nghiệp vụ mặc định.

- Registry `demo.CumRap` giữ ánh xạ rạp mẫu theo mã, chạy lại không sinh bản sao. Rạp ngoài nhóm mẫu được giữ nguyên. Nếu có hơn 19 rạp QA khi ánh xạ lần đầu, script dừng để bổ sung danh sách thay vì tự đặt tên trùng.
- Giữ mã rạp/phòng/ghế, tài khoản và ca trực đã có. Các phòng tạo thủ công tại ba rạp mẫu gốc giữ nguyên sơ đồ.
- Bổ sung phòng và ghế còn thiếu, đặt VIP ở giữa; giữ loại ghế đã có vé hoặc đang giữ/đã bán. Không xóa vé, thanh toán, phiếu đặt hay lịch sử bảo trì.
- Bổ sung trạng thái ghế còn thiếu cho suất đang mở bán bằng `rap.sp_KhoiTaoGheSuat`, không ghi đè trạng thái đã tồn tại.
- Nhân viên demo mới chưa có tài khoản và không tự có ca trực. Khi rạp đang hoạt động thiếu tài khoản quản lý, dùng chức năng **Tài khoản → cấp tài khoản** hoặc API hiện có để hoàn tất; mật khẩu phải qua cơ chế hashing hiện có. Không tự đổi trạng thái rạp để bỏ qua điều kiện vận hành.
- Có 3–5 phòng mỗi rạp; tổng ghế thay đổi theo cấu hình. Phòng 2D tham khảo 90 vị trí, 3D 65 vị trí. Sơ đồ thủ công và dữ liệu lịch sử được giữ nên tổng thực tế có thể khác.

Kiểm tra sau khi chạy: số rạp/phòng/nhân sự không tăng khi chạy lại; không còn tên GUID tại nhóm demo; các rạp đang hoạt động có quản lý hoạt động và phòng sẵn sàng; số ghế của mỗi suất mở bán khớp phòng; số lượng và checksum vé/thanh toán không đổi.

# Customer web · TV2

Phạm vi của nhánh `feature/tv2-hoan-thien-customer-web` gồm #43, #46–48 và phần độc lập của #44–45. Không thay đổi bảng, cột, khóa hoặc ràng buộc của ERD. `sql/docker-upgrade.sql` nạp lại các thủ tục `datve/14_cap_nhat_ghe_giu_online` của TV4 và các tệp `15`–`18` của TV2 khi khởi tạo mới và khi nâng cấp.

## Chạy demo có email

Từ thư mục gốc đã cấu hình `CINEMAX_SQL_PASSWORD` theo README, chạy trên các cổng còn trống.

```powershell
docker compose -f compose.yaml -f compose.mailpit.yaml up -d --build
Set-Location app/customer-web
npm ci
npm run dev
```

Mở [web khách](http://127.0.0.1:5173) và [hộp thư Mailpit](http://127.0.0.1:8025) trên máy demo. Mailpit nhận mọi thư thử, chỉ dùng địa chỉ giả. Không công khai cổng này. Web khách dùng React của PR #56–57. Suất mở bán và phim sắp chiếu dùng API của nhóm. Danh mục TV2 bổ sung phim đã công bố, đã khởi chiếu kể cả khi không có suất. Phim lưu trữ hoặc chưa đến thời điểm công bố không được bổ sung. Poster dùng `R2__PublicUrl` của frontend.

Nếu chạy API ngoài Docker, cấu hình `KhachHang__SmtpHost`, `KhachHang__SmtpPort`, `KhachHang__SmtpFrom` và tùy máy chủ, `KhachHang__SmtpUser`, `KhachHang__SmtpPassword`. Mặc định bật TLS. Chỉ tắt TLS trong mạng demo cục bộ. Không lưu thông tin xác thực trong Git. Khi thiếu máy chủ gửi thư, yêu cầu gửi mã trả 503.

## Tài khoản và tra cứu

- Đăng ký cần họ tên, SĐT 10 chữ số bắt đầu bằng 0, email, tên đăng nhập, mật khẩu 8–100 ký tự, xác nhận và mã email. Nhập mã phiếu để yêu cầu liên kết khi chính trình duyệt này có phiên hợp lệ của phiếu vãng lai. Chỉ nâng cấp hồ sơ có duy nhất phiếu Online đã thanh toán, cùng email đã xác minh và SĐT, không có thẻ, đơn dịch vụ hoặc dữ liệu cá nhân khác cần xác minh. Các hồ sơ còn nghi vấn chuyển quầy, không chuyển lịch sử tự động.
- Đổi thông tin cần mật khẩu hiện tại. Đổi email cần mã gửi tới email mới. Sau khi lưu hồ sơ, đổi hoặc đặt lại mật khẩu, mọi phiên cũ phải đăng nhập lại. Cookie cũ trước lần nâng cấp này cũng không có dấu phiên mới.
- OTP 6 chữ số gắn với email, mục đích và trạng thái xác thực. Hạn 5 phút, tối đa 5 lần thử sai, gửi lại sau 60 giây. Khởi động lại API làm mất mã. Bộ lưu mã trong bộ nhớ chỉ phù hợp một tiến trình demo.
- Thành viên xem **Vé của tôi → Lịch sử hoàn tiền**. Khách vãng lai dùng **Tra cứu vé** với mã phiếu và SĐT. Web gọi `POST /api/datve/hoan-tre/{id}/chuan-bi` trước khi gửi lệnh thu bằng cùng `maYeuCau`. Cookie đọc có hạn 30 ngày, dùng riêng cho phiếu và lần thu đó. Tra qua cổng bằng tham chiếu gốc rồi khớp mã giao dịch, hóa đơn, phương thức và số tiền với `HOAN_GIAO_DICH_TRE`. Cookie này không cấp quyền giữ hoặc sửa phiếu. Mất cookie, mất khóa Data Protection hay giao dịch cũ không có cookie thì cần liên hệ quầy.
- Khoản thu trễ trong `HOAN_GIAO_DICH_TRE` bao gồm toàn bộ số tiền thực thu. Tra cứu khoản thu trễ và hủy vé đã xuất dùng hai luồng riêng.

## Hạn mức F1 và hủy vé F5

- Mỗi khách được đặt tối đa **6 vé Online cho mỗi ngày chiếu**. Phiếu lập Online rồi thanh toán tại quầy vẫn tính vào hạn mức. Phiếu do Quầy lập, vé đã hủy và phiếu đã hết hạn không tính. Kiểm tra khi thành viên tạo phiếu ở bước 1 hoặc khi khách vãng lai lưu thông tin ở bước 3.
- Khách vãng lai tra cứu vé qua `POST /api/datve/phieu/{maDatVe}/tra-cuu-ve` với SĐT đã lưu ở bước 3 và cookie phiên của đúng phiếu. Mã phiếu và SĐT không thay thế được cookie. Khi chờ đối soát, cả màn tra cứu và màn chi tiết đều khóa thao tác thu và hủy.
- Trước khi hủy, khách xem số tiền theo từng vé. Theo `quay.fn_TinhPhatHuyVe`, còn hơn 2 giờ đến giờ chiếu thì hoàn 80% `TienThucTra`. Còn đúng 2 giờ hoặc ít hơn thì tiền hoàn bằng 0. Khi suất đã bắt đầu thì từ chối hủy. Món đã thanh toán tiếp tục có hiệu lực nhận tại quầy.
- `HOAN_TIEN` ghi theo vé và khoản thanh toán gốc. Vé hủy nhả hạn mức của đúng ngày chiếu. Hủy một vé trong sáu vé đã trả cho phép đặt lại một vé cùng ngày. Năm vé còn lại vẫn có hiệu lực, phiếu đã thanh toán không quay vào giỏ giữ chỗ.

## Giỏ và phiếu giữ chỗ

- Giỏ thành viên đọc `GET /api/datve/phieu/dang-giu` theo phiên. Khi mở lại, hệ thống đọc chi tiết từng phiếu Online, gồm số tiền, vé, món đã chốt và hạn gốc. Tiếp tục vào bước 3 không lập lại phiếu hay trừ kho lần nữa. Món mới chọn trên màn hình mà chưa gửi lên máy chủ sẽ không được lưu.
- Tra cứu và đăng ký nhận `PD-7`, `DV-7` hoặc `7`. Phần xác thực dùng cookie HttpOnly `cinemax.kh.phieu.<mã phiếu>` riêng cho từng phiếu trong 30 phút, áp dụng cho API đặt vé và liên kết hồ sơ. Vẫn đọc cookie cũ của phiên còn hiệu lực. Khách trả tại quầy có thể tra lại mã phiếu, hóa đơn, ghế, hạn giữ và kiểm tra lại sau khi nhân viên thu tiền.
- Chỉ khi có biên nhận chưa xử lý xong, API mới trả `choDoiSoat` cho khoản thu Online. Web dừng thao tác thanh toán và hủy trên phiếu đó, cho kiểm tra lại bằng GET. Mã `THU_LAI` riêng lẻ không chứng minh đã thu.

## Phần chờ bàn giao

| Phạm vi | Điều kiện mở |
| --- | --- |
| #44 · TV3 | Bàn giao `quay.sp_ThanhToanDonMon`, quy tắc khóa, trả hóa đơn cũ khi phát lại cùng giao dịch. |
| #44 · TV4 | Xác nhận cách phân biệt đơn riêng Online, lập và giao đúng một lần, hủy không cần nhân viên, hoàn kho đúng thành phần combo. |
| #44 · TV3 và TV4 | Chốt bên chạy job, cách xử lý tiền đến sau hủy khi chưa có hóa đơn. Đơn riêng chưa thanh toán phải tự hủy sau **10 phút từ ThoiGianDat** theo giờ máy chủ. Đơn kèm vé dùng hạn phiếu gốc. |
| #45 · TV3 và TV4 | Xác nhận dữ liệu đối soát và thời điểm hoàn. TV4 duyệt, gửi lệnh, nhận xác nhận cổng. Web khách chỉ đọc kết quả. Phạm vi này chỉ áp dụng cho `HOAN_GIAO_DICH_TRE`. |

Hiện web chỉ cho xem giá, tồn và tạm tính món riêng tại rạp. API tạo, thu và hủy đơn riêng trả `503 CONTRACT_CHUA_SAN_SANG`. Không phát sinh đơn, giữ kho, job hay hóa đơn. Mở luồng này cần triển khai và kiểm thử giao tác đầy đủ, không chỉ bật nút.

## Kiểm thử có Mailpit

Chỉ chạy trên bộ Compose CI riêng, dùng dữ liệu thử. Đặt các biến trước khi khởi động Compose. Kiểm tra các cổng mặc định còn trống. Chạy lệnh Node sau khi `/api/dichvu/ping` sẵn sàng.

```powershell
$env:COMPOSE_PROJECT_NAME = 'cinemax-ci-tv2'
$env:COMPOSE_FILE = 'compose.yaml;compose.mailpit.yaml'
$env:CINEMAX_TEST_MAILPIT = 'http://127.0.0.1:8025'
docker compose up -d --build
node --test --test-concurrency=1 "app/backend/Tests/CineMax.IntegrationTests/**/*.test.mjs"
docker compose down --volumes --remove-orphans
```

Dòng cuối xóa dữ liệu thử của bộ CI đã chọn. Trên Linux dùng dấu `:` phân cách hai tên tệp Compose. Các ca gửi thư sẽ bỏ qua nếu không đặt `CINEMAX_TEST_MAILPIT`.

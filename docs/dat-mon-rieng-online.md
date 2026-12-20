# Đặt bắp nước riêng trực tuyến

Trang `/bap-nuoc` cho cả thành viên và khách vãng lai xem món theo rạp, chọn số lượng, lập đơn và thanh toán bằng cổng giả lập hiện có. Không bắt buộc đăng nhập. Khách vãng lai điền họ tên, số điện thoại và email không bắt buộc bằng cùng form `GuestContact` của đặt vé. Phần chọn Ví MoMo/VNPAY-QR/Thẻ cũng dùng chung component với đặt vé. Không kết nối ngân hàng thật. Sau thanh toán, khách xuất trình mã `HD-...` tại quầy dịch vụ của đúng rạp. Nhân viên dùng luồng giao món hiện có; xác nhận lại không giao hoặc trừ kho lần hai.

## Luồng màn hình

Nút Thanh toán chuyển đến `/bap-nuoc/thanh-toan/{id}`. Trang dùng chung `CheckoutLayout`, tiến trình, form và thẻ phương thức với đặt vé: thông tin khách hàng ở cột trái, tóm tắt đơn và đồng hồ giữ món ở cột phải. Sau lưu thông tin, tiến trình chuyển sang bước Thanh toán. Khi server xác nhận đã thu, chuyển đến `/bap-nuoc/don/{id}`, bước Thông tin bắp nước, có mã hóa đơn nhận món. Trên điện thoại, hai cột xếp dọc theo cùng layout đặt vé. Luồng này không dùng popup.

URL cũ `/bap-nuoc?don={id}` tự chuyển tới trang thanh toán của đúng đơn; không lập đơn mới hoặc gia hạn giữ hàng.

## API và trạng thái

Thành viên dùng cookie `cinemax.kh`. Khách vãng lai dùng cookie HttpOnly `cinemax.kh.mon` (30 ngày, giới hạn đường dẫn API đơn món), được cấp trước khi tạo đơn; server chỉ lưu hash phiên. Mỗi thao tác đọc, lưu thông tin, thu, hủy đều xác minh đúng chủ đơn. Biết mã đơn hoặc SĐT không thay thế được phiên. Khi mất cookie, khách cần hỗ trợ tại quầy.

| API | Kết quả |
| --- | --- |
| `POST /api/datve/mon-rieng/phien` | Khởi tạo phiên khách vãng lai trước yêu cầu tạo đơn; không tạo hay giữ hàng. |
| `POST /api/datve/mon-rieng` | `{ maCumRap, maYeuCau: UUID, danhSachMon: [{ maSanPham hoặc maCombo, soLuong }] }`. Server định giá, gộp dòng, lập đơn, giữ kho và hóa đơn trong cùng giao tác. |
| `GET /api/datve/mon-rieng` | Tối đa 50 đơn mới nhất của khách, kèm các khoản đang chờ hoàn. |
| `GET /api/datve/mon-rieng/{id}` | Đọc trạng thái và tự hủy nếu quá hạn. |
| `POST /api/datve/mon-rieng/{id}/thanh-toan` | `{ phuongThuc: "QR", "Thẻ" hoặc "Ví điện tử", maYeuCau }`. Số tiền và tham chiếu hóa đơn do server đọc. |
| `POST /api/datve/mon-rieng/{id}/huy` | Chỉ hủy đơn chưa thu; hoàn tồn đúng một lần. |
| `PUT /api/datve/mon-rieng/{id}/khach-vang-lai` | Lưu họ tên, SĐT và email bằng cùng validation và helper xác định khách vãng lai của đặt vé. Chỉ chủ phiên, chỉ trước khi thu tiền. |

Mỗi dòng tối đa 99, mỗi yêu cầu tối đa 50 dòng. Mỗi tài khoản hoặc phiên vãng lai tối đa 5 đơn còn hạn đang giữ hàng. Phát lại cùng UUID tạo đơn và cùng nội dung trả đơn cũ; dùng lại UUID với nội dung khác bị từ chối. UUID được giữ trên trình duyệt trước khi gửi để tiếp tục khi mất phản hồi. Yêu cầu thanh toán cũng giữ nguyên khóa khi thử lại. Trang không hiển thị mục lịch sử đơn bắp nước. Trang thanh toán và nhận món đọc lại đúng đơn sau reload. Đơn vãng lai vẫn thuộc phiên đã lập, không chuyển quyền chỉ vì nhập SĐT/email trùng hay đăng nhập một tài khoản sau đó.

Hạn thanh toán là 10 phút theo giờ server, tính từ `ThoiGianDat`. Khi hủy/hết hạn, hoàn lại lượng đã bán trong `BIEN_DONG_KHO`, không tính lại công thức combo hiện tại. Giá và số lượng đã lưu trong chi tiết đơn là dữ liệu dùng để thanh toán.

## Khôi phục thanh toán

Cổng giả lập lưu ý định và biên nhận trên volume bền vững trước khi trả kết quả. Tham chiếu `MON-<đơn>-<hóa đơn>-<ngày lập>` ổn định cho cả đơn. Dùng khóa hóa đơn chung với các luồng hiện có; giao tác chốt khóa mã giao dịch trước, sau đó hóa đơn, đơn, tồn kho.

Job đơn món chạy riêng khi khởi động và mỗi 30 giây, tự hủy đơn quá hạn và chốt lại biên nhận đã thu nhưng SQL chưa ghi xong. Job không tự phát sinh lệnh thu mới. Khi khoản thu đến sau hủy/hết hạn, đơn không được kích hoạt lại: ghi toàn bộ tiền thực thu vào `HOAN_GIAO_DICH_TRE` ở trạng thái **Chờ duyệt**, và hiển thị trạng thái đó trong đơn của khách. Chức năng này không tự phê duyệt hay hoàn khoản thu trễ; việc duyệt và hoàn tiền vẫn thuộc phần quản lý khoản thu trễ của dự án.

Cổng giả lập hiện tại chỉ hỗ trợ một tiến trình API dùng thư mục dữ liệu. Giữ volume cổng và database cùng vòng đời như cấu hình Compose hiện có.

## Cập nhật và kiểm thử

`sql/datve/19_dat_mon_rieng_online.sql` được nạp trong cả khởi tạo và nâng cấp. Script bổ sung bảng metadata `datve.DON_MON_ONLINE`, giữ nguyên các bảng hóa đơn, đơn dịch vụ, thanh toán và kho hiện có. Chạy lại nâng cấp không xóa đơn.

Khi chạy web phát triển với một API đã publish, cần cập nhật cả binary API và database mà tiến trình đó thực sự sử dụng. Thay source frontend không tự cập nhật backend. Có thể đặt `CINEMAX_API_TARGET=http://127.0.0.1:<cổng API mới>` trong `app/customer-web/.env.local` để chuyển proxy; file này không đưa vào Git. Playwright đặt riêng target theo `CINEMAX_TEST_API`, không lấy target của phiên phát triển.

Kiểm thử tích hợp: `app/backend/Tests/CineMax.IntegrationTests/DatVe/standalone-concessions.test.mjs`. Chỉ chạy trên Compose project `cinemax-ci-*` với API thử riêng. Ca khôi phục sẽ dừng/khởi động lại **API của project CI đó** và chèn biên nhận thử vào volume cổng. Kiểm thử giao diện: `app/customer-web/tests/e2e/standalone-concessions.spec.js`.

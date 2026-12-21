# Kiểm kê khi còn đơn món chưa giao

`TON_KHO.SoLuongTon` là tồn khả dụng: hàng được trừ ngay lúc lập đơn, trước khi giao. Số đếm vật lý có thể vẫn bao gồm hàng đang giữ, nên không được ghi đè tồn khả dụng bằng số đếm khi còn đơn liên quan.

## Quy tắc lưu

- Đơn `Chờ thanh toán` và `Đã thanh toán` chưa giao đều chặn kiểm kê sản phẩm đã xuất cho đơn đó. Không phân biệt đơn quầy, món kèm vé hay món riêng online.
- Xác định thành phần theo biến động `Bán` đã lưu, không theo công thức combo hiện tại. Các sản phẩm không liên quan vẫn kiểm kê được. Nếu đơn thiếu lịch sử xuất thì từ chối an toàn để đối chiếu dữ liệu.
- Khi một dòng còn hàng giữ, từ chối toàn bộ đợt với HTTP 409 / `CON_DON_CHUA_GIAO`; không sửa tồn, không ghi biến động kiểm kê. Giao diện bỏ số đếm của đợt bị từ chối và yêu cầu tải lại, đếm lại.
- Hoàn tất giao hàng hoặc hủy đơn chưa thanh toán theo luồng hiện có trước khi đếm lại. Không hủy đơn đã trả tiền chỉ để kiểm kê.
- Trigger `tr_DonMon_Giao_DoiPhienBanKho` đổi phiên bản dòng kho khi đơn chuyển sang `Đã giao`, trong cùng giao tác giao. Không trừ lượng tồn lần nữa, không tạo thêm biến động bán. Xác nhận giao lại không đổi phiên bản.
- Nếu giao/hủy/bán xảy ra sau khi tải số liệu, phiên bản cũ bị từ chối với `TON_DA_THAY_DOI`. Điều này bao phủ cả việc giao hàng vốn không thay đổi tồn khả dụng nhưng thay đổi số lượng vật lý còn có thể đếm.

## Đồng thời

Lưu kiểm kê khóa cập nhật và giữ khóa khoảng các đơn chưa giao tại rạp trong giao tác trước khi cập nhật kho. Đơn mới không thể chen giữa bước kiểm tra và ghi kiểm kê; giao/hủy được tuần tự hóa hoặc giao tác bị xung đột sẽ phải thử lại. Chỉ đối chiếu/ghi các dòng gửi lên, và giữ cơ chế rowversion để tránh ghi đè giao dịch đã commit trước đó.

## Triển khai và kiểm tra

Chạy lại `sql/dv/09_kiem_ke.sql` hoặc dùng `sql/docker-upgrade.sql` (đã bao gồm script này). Script nâng cấp lặp lại được, bổ sung trigger và thay thủ tục, không tự sửa tồn hay lịch sử cũ.

Kiểm thử SQL: `DichVu/stocktake.test.mjs` gồm từ chối đợt có hàng giữ, hủy không cộng dư, sản phẩm không liên quan, đã thu chưa giao, giao món không trừ lại, bản đếm cũ bị từ chối, xác nhận giao lặp lại và combo đổi thành phần. Ca đồng thời dùng hai kết nối: kiểm kê giữ giao tác mở, đơn mới đợi commit rồi trừ từ số tồn vừa kiểm kê.

Kiểm thử API: `DichVu/stocktake-api.test.mjs` kiểm tra HTTP 409 và tồn không thay đổi khi bị chặn; hủy đơn trả đúng tồn ban đầu. Kiểm thử giao diện: `staff-web/tests/e2e/stocktake.spec.js` kiểm tra lỗi 409, bỏ số đếm và khóa gửi lại trước khi tải lại.

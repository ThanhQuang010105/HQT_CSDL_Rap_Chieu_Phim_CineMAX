# Chốt đơn món kèm vé Online — TV4

Docker cài [thủ tục chốt món](../sql/dv/20_chot_mon_kem_ve_online.sql) qua `docker-upgrade.sql` khi tạo database mới hoặc khởi động với volume đang dùng. Với database cài thủ công, chạy trực tiếp script thủ tục trên database `CineMaxDB`.

Đầu vào: @MaHoaDon INT, @MaKetQua VARCHAR(32) OUTPUT.
Caller phải mở giao tác và gọi sau khi hóa đơn, khoản thanh toán, DAT_VE đã chốt thành công.
Thứ tự khóa HOA_DON → DAT_VE → DON_HANG_DICH_VU. Caller tiếp tục COMMIT khi nhận OK, hoặc ROLLBACK toàn bộ nếu gặp mã khác hay exception.

Chuyển Chờ thanh toán → Đã thanh toán. Không cập nhật TON_KHO, BIEN_DONG_KHO, ThoiDiemGiao hay tạo khoản thu. Kho đã được trừ khi lập đơn.
Gọi lại với đơn đã thanh toán/đã giao trả OK, giữ trạng thái giao. Hóa đơn không có món trả OK sau khi kiểm tra thanh toán.

Mã kết quả:
- OK.
- CAN_GIAO_TAC_NGOAI: chưa có giao tác bên gọi.
- DU_LIEU_KHONG_HOP_LE: mã hóa đơn không hợp lệ.
- HOA_DON_CHUA_THANH_TOAN: không tìm thấy hóa đơn hoặc chưa chốt thu.
- PHIEU_KHONG_HOP_LE: không phải phiếu Online đã thanh toán có mã khách.
- THANH_TOAN_KHONG_HOP_LE: chưa có khoản thành công khớp tổng hóa đơn.
- KHACH_HANG_KHONG_KHOP: đơn món và vé không cùng mã khách.
- DON_MON_KHONG_HOP_LE: đơn món đã hủy hoặc trạng thái không phù hợp.

TV2 bỏ fixture mô phỏng, chạy nghiệm thu F3 với SP này. Kiểm tra mua vé kèm món lẻ/combo, phát lại, giao món và rollback toàn bộ khi chốt ghế hoặc món lỗi. Quy trình hoàn khoản cổng thu về trễ được bàn giao riêng.

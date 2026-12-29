namespace CineMax.Api.Modules.Quay.Services
{
    // Ánh xạ mã kết quả của thủ tục [quay] sang mã HTTP và câu thông báo cho nhân viên.
    // 400: dữ liệu gửi lên sai; 403: không đủ quyền/không trong ca; 404: không thấy;
    // 409: xung đột trạng thái (người khác vừa thay đổi, hết hạn, đã thanh toán...); 503: nên thử lại.
    public static class ThongBaoQuay
    {
        private static readonly Dictionary<string, (int TrangThai, string ThongBao)> Bang = new(StringComparer.Ordinal)
        {
            ["DU_LIEU_KHONG_HOP_LE"] = (400, "Dữ liệu gửi lên không hợp lệ."),
            ["QUA_NHIEU_GHE"] = (400, "Mỗi phiếu được chọn tối đa 10 ghế."),
            ["SDT_KHONG_HOP_LE"] = (400, "Số điện thoại phải gồm 10 chữ số, bắt đầu bằng 0."),
            ["THANH_TOAN_KHONG_HOP_LE"] = (400, "Phương thức hoặc số tiền thanh toán không hợp lệ."),
            ["TY_LE_KHONG_HOP_LE"] = (400, "Tỷ lệ giảm phải từ 5% đến 20%, tối đa 2 chữ số thập phân."),
            ["TU_KHOA_QUA_NGAN"] = (400, "Nhập ít nhất 2 ký tự: số điện thoại, email hoặc họ tên."),
            ["EMAIL_KHONG_HOP_LE"] = (400, "Email không hợp lệ."),
            ["UU_DAI_KHONG_HOP_LE"] = (400, "Loại ưu đãi không hợp lệ."),
            ["NGAY_NGHI_KHONG_HOP_LE"] = (400, "Chỉ xin nghỉ từ ngày mai trở đi, bắt đầu không quá 365 ngày nữa và mỗi đơn tối đa 30 ngày."),

            ["KHONG_CO_QUYEN"] = (403, "Tài khoản không có quyền hoặc không đang trong ca tại cụm rạp này."),
            ["TAI_KHOAN_BI_KHOA"] = (409, "Tài khoản khách đang bị khóa: chỉ bán như khách vãng lai, không áp dụng thẻ."),

            ["KHONG_TIM_THAY_SUAT"] = (404, "Không tìm thấy suất chiếu tại cụm rạp đang trực."),
            ["KHONG_TIM_THAY_KHACH"] = (404, "Không có khách hàng nào dùng số điện thoại này."),
            ["KHONG_TIM_THAY_KHACH_HANG"] = (404, "Không tìm thấy khách hàng."),
            ["KHONG_TIM_THAY_PHIEU"] = (404, "Không tìm thấy phiếu tại cụm rạp đang trực."),
            ["KHONG_TIM_THAY"] = (404, "Không tìm thấy dữ liệu cần cập nhật."),
            ["KHONG_TIM_THAY_DON"] = (404, "Không tìm thấy đơn nghỉ phép của bạn."),

            ["SUAT_DA_HUY"] = (409, "Suất chiếu đã bị hủy."),
            ["RAP_KHONG_HOAT_DONG"] = (409, "Cụm rạp đang tạm ngừng, không nhận vé và món mới."),
            ["PHONG_BAO_TRI"] = (409, "Phòng chiếu đang bảo trì, tạm ngừng bán vé."),
            ["SUAT_DA_DONG_BAN"] = (409, "Suất chiếu đã đóng bán (trước giờ chiếu 15 phút)."),
            ["THE_UU_DAI_KHONG_HOP_LE"] = (409, "Thẻ ưu đãi không thuộc thành viên của lượt mua, sai loại hoặc chưa/hết hiệu lực."),
            ["THE_DA_AP_VE_KHAC"] = (409, "Mỗi thẻ trong hồ sơ chỉ áp cho một vé."),
            ["LOAI_THE_KHONG_HOP_LE"] = (400, "Chỉ cấp thẻ Học sinh hoặc Sinh viên tại đây."),
            ["HAN_THE_KHONG_HOP_LE"] = (400, "Hạn thẻ phải từ hôm nay trở đi và không quá 10 năm."),
            ["THE_BI_KHOA"] = (409, "Thẻ loại này của khách đang bị khóa nên không cấp lại được."),
            ["KHACH_DA_CO_HO_SO"] =(409, "Số điện thoại này đã có hồ sơ khách hàng."),
            ["DA_LA_THANH_VIEN"] = (409, "Khách đã là thành viên."),
            ["EMAIL_DA_DUNG"] = (409, "Email đã thuộc một hồ sơ khách khác."),
            ["CCCD_DA_DUNG"] = (409, "CMND/CCCD đã thuộc một hồ sơ khách khác."),
            ["TY_LE_GIAM_DA_DOI"] = (409, "Tỷ lệ giảm vừa được quản lý cập nhật. Hãy báo lại giá cho khách rồi lập phiếu."),
            ["GHE_KHONG_HOP_LE"] = (409, "Có ghế không thuộc phòng của suất chiếu."),
            ["GHE_BAO_TRI"] = (409, "Có ghế đang bảo trì."),
            ["GHE_DA_CO_NGUOI"] = (409, "Có ghế vừa được người khác giữ hoặc mua. Hãy chọn ghế khác."),
            ["TRA_GHE_THAT_BAI"] = (409, "Chưa trả được ghế của phiếu nên phiếu chưa được hủy. Tải lại sơ đồ ghế và báo quản lý nếu lặp lại."),
            ["GHE_CHUA_GIU"] = (409, "Trạng thái ghế của phiếu không còn là đang giữ. Tải lại phiếu."),
            ["PHIEU_HET_HAN"] = (409, "Phiếu đã quá hạn thanh toán và đã được hủy, ghế đã trả lại."),
            ["PHIEU_DA_HUY"] = (409, "Phiếu đã bị hủy."),
            ["PHIEU_ONLINE_CHUA_CO_KHACH"] = (409, "Phiếu Online chưa có thông tin khách hàng. Vui lòng hướng dẫn khách bổ sung thông tin trên web trước khi thanh toán tại quầy."),
            ["PHIEU_DA_THANH_TOAN"] = (409, "Phiếu đã được thanh toán."),
            ["PHIEU_KHONG_CHO_THANH_TOAN"] = (409, "Phiếu không còn ở trạng thái chờ thanh toán."),
            ["PHIEU_CHUA_THANH_TOAN"] = (409, "Chỉ hủy được vé của hóa đơn đã thanh toán."),
            ["DA_CO_MON_KEM"] = (409, "Phiếu đã có món mua kèm."),
            ["KHONG_DU_TON"] = (409, "Một hoặc nhiều món không đủ tồn kho."),
            ["TIEN_KHACH_DUA_KHONG_DU"] = (409, "Tiền khách đưa chưa đủ."),
            ["MA_GIAO_DICH_TRUNG"] = (409, "Mã giao dịch đã được dùng cho một thanh toán khác."),
            ["GIAO_DICH_KHONG_KHOP"] = (409, "Mã giao dịch cổng cấp đã gắn với hóa đơn, số tiền hoặc phương thức khác. Giao dịch được giữ lại, báo quản lý kiểm tra."),
            ["DA_CHUYEN_HOAN"] = (409, "Khoản QR đã thu của phiếu này đã được chuyển vào danh sách chờ hoàn tiền cho khách. Không xuất vé, không thu lại."),
            ["SAI_SO_TIEN"] = (409, "Số tiền cổng đã thu không khớp tổng hóa đơn hiện tại. Giao dịch được giữ lại, báo quản lý kiểm tra."),
            ["TONG_TIEN_KHONG_KHOP"] = (409, "Tổng tiền hóa đơn không khớp tiền vé và món. Không thể thanh toán, báo quản lý kiểm tra."),
            ["PHIEU_KHONG_CO_VE_HOP_LE"] = (409, "Phiếu không có đủ vé hợp lệ để xuất. Không thể thanh toán, báo quản lý kiểm tra."),
            ["DON_MON_KHONG_HOP_LE"] = (409, "Đơn món kèm của phiếu không ở trạng thái chờ thanh toán. Không thể thanh toán hoặc hủy phiếu, báo quản lý kiểm tra."),
            ["HOAN_KHO_THAT_BAI"] = (409, "Chưa hoàn được kho món kèm nên phiếu chưa được hủy. Báo quản lý kiểm tra tồn kho."),
            ["CO_GIAO_DICH_ONLINE_CHO_XU_LY"] = (409, "Hóa đơn đang xử lý thanh toán Online. Không thu thêm tiền, vui lòng tra lại sau."),
            ["CO_GIAO_DICH_QR_CHO_XU_LY"] = (409, "Phiếu có khoản QR khách đã chuyển nhưng chưa ghi nhận xong. Bấm \"Xử lý lại giao dịch\" trước, không thu thêm tiền."),
            ["GIAO_DICH_CHO_XU_LY"] = (409, "Cổng đã thu tiền nhưng chưa ghi nhận được thanh toán. Giao dịch được giữ lại: bấm \"Xử lý lại giao dịch\", không thu lại tiền của khách."),
            ["KHONG_CO_GIAO_DICH_CHO_XU_LY"] = (404, "Phiếu này không có khoản QR nào cổng đã thu để xử lý lại."),
            ["HO_SO_PHIEU_KHONG_HOP_LE"] = (409, "Đã ghi nhận nhưng hồ sơ phiếu đọc lại chưa ở trạng thái đã thanh toán. Tải lại phiếu."),
            ["VE_KHONG_HOP_LE"] = (409, "Có vé không thuộc hóa đơn này."),
            ["VE_KHONG_THE_HUY"] = (409, "Chỉ hủy được vé đã xuất."),
            ["SUAT_DA_BAT_DAU"] = (409, "Suất chiếu đã bắt đầu, không hủy vé tại quầy."),
            ["KHOAN_HOAN_DA_THAY_DOI"] = (409, "Các khoản chờ hoàn vừa thay đổi. Đối chiếu lại số tiền trên phiếu rồi xác nhận."),
            ["TY_LE_KHONG_DOI"] = (409, "Tỷ lệ mới trùng tỷ lệ hiện tại."),
            ["TY_LE_DA_THAY_DOI"] = (409, "Tỷ lệ vừa được quản lý khác cập nhật. Tải lại rồi thử lại."),
            ["TRUNG_DON_NGHI_PHEP"] = (409, "Kỳ nghỉ trùng với một đơn đang chờ duyệt hoặc đã duyệt của bạn."),
            ["DON_DA_XU_LY"] = (409, "Đơn không còn ở trạng thái chờ duyệt (quản lý vừa xử lý hoặc đơn đã được thu hồi), không thể thu hồi."),
            ["SAI_TRANG_THAI"] = (409, "Giao dịch không ở trạng thái cho phép thao tác này."),

            ["THU_LAI"] = (503, "Hệ thống đang bận xử lý cùng dữ liệu. Vui lòng thử lại."),
        };

        public static (int TrangThai, string ThongBao) Lay(string maKetQua) =>
            Bang.TryGetValue(maKetQua, out var giaTri) ? giaTri : (500, "Không thể xử lý yêu cầu.");
    }
}

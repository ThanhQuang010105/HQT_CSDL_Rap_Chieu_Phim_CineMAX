using System.Globalization;
using CineMax.Api.Core.ThanhToan;
using CineMax.Api.Modules.Quay.DTOs;
using CineMax.Api.Modules.Quay.Repositories;
using Microsoft.Data.SqlClient;

namespace CineMax.Api.Modules.Quay.Services
{
    // Kiểm tra đầu vào trước khi chạm CSDL và tự thử lại khi thủ tục báo THU_LAI
    // (deadlock 1205 hoặc hết thời gian chờ khóa 1222; khóa mã giao dịch QR: 51205, 51222).
    // Mỗi lần thử là một giao tác mới
    // nên đọc lại trạng thái phiếu: không bao giờ ghi trùng thanh toán hay hủy hai lần.
    // QR tại quầy đi qua cổng thanh toán giả lập dùng chung (ICongThanhToan): backend đọc tổng tiền từ SQL,
    // cổng thu và cấp mã giao dịch, rồi thủ tục BV5 ghi nhận trong một giao tác. Khi thử lại chỉ dùng lại
    // giao dịch đã thu (cùng mã tham chiếu), không bao giờ yêu cầu cổng thu lần nữa.
    public class QuayService(QuayRepository repository, ICongThanhToan cong)
    {
        internal const int SoGheToiDa = 10;
        internal const int SoLanThu = 3;
        private static readonly TimeSpan ChoGiuaLanThu = TimeSpan.FromMilliseconds(150);

        public const string TienMat = "Tiền mặt";
        public const string QR = "QR";

        // ---------- BV1, BV2 ----------
        public Task<KetQuaThuTuc> LaySuatChieuAsync(int maCumRap, DateOnly? ngay, CancellationToken ct) =>
            repository.LaySuatChieuAsync(maCumRap, ngay, ct);

        public Task<KetQuaThuTuc> LaySoDoGheAsync(int maSuatChieu, int maCumRap, CancellationToken ct) =>
            repository.LaySoDoGheAsync(maSuatChieu, maCumRap, ct);

        public Task<KetQuaThuTuc> TraCuuKhachHangAsync(string? dienThoai, CancellationToken ct) =>
            string.IsNullOrWhiteSpace(dienThoai) || dienThoai.Length > 20
                ? Task.FromResult(KetQuaThuTuc.Loi("SDT_KHONG_HOP_LE"))
                : repository.TraCuuKhachHangAsync(dienThoai.Trim(), ct);

        public Task<KetQuaThuTuc> LayDanhMucMonAsync(int maCumRap, CancellationToken ct) =>
            repository.LayDanhMucMonAsync(maCumRap, ct);

        // ---------- Thành viên tại quầy ----------
        public Task<KetQuaThuTuc> LayHoSoKhachHangAsync(int maKhachHang, CancellationToken ct) =>
            maKhachHang > 0
                ? repository.LayHoSoKhachHangAsync(maKhachHang, ct)
                : Task.FromResult(KetQuaThuTuc.Loi("KHONG_TIM_THAY_KHACH_HANG"));

        public Task<KetQuaThuTuc> TimKhachHangAsync(string? tuKhoa, CancellationToken ct) =>
            tuKhoa?.Trim() is not { Length: >= 2 and <= 100 } tu
                ? Task.FromResult(KetQuaThuTuc.Loi("TU_KHOA_QUA_NGAN"))
                : repository.TimKhachHangAsync(tu, ct);

        public Task<KetQuaThuTuc> DangKyThanhVienAsync(int maNhanVien, int maCumRap, DangKyThanhVienRequest? request, CancellationToken ct)
        {
            if (!DangKyHopLe(request)) return Task.FromResult(KetQuaThuTuc.Loi("DU_LIEU_KHONG_HOP_LE"));
            return ThuLaiAsync(() => repository.DangKyThanhVienAsync(maNhanVien, maCumRap, request!, ct), ct);
        }

        // Thẻ Học sinh / Sinh viên: nhân viên xem thẻ thật rồi nhập hạn; thủ tục kiểm tra hạn và thẻ bị khóa.
        public Task<KetQuaThuTuc> CapTheAsync(int maNhanVien, int maCumRap, int maKhachHang, CapTheRequest? request, CancellationToken ct)
        {
            if (maKhachHang <= 0 || request is not { TenLoaiThe: "Học sinh" or "Sinh viên", NgayKetThuc: not null })
                return Task.FromResult(KetQuaThuTuc.Loi("DU_LIEU_KHONG_HOP_LE"));
            return ThuLaiAsync(() => repository.CapTheAsync(maNhanVien, maCumRap, maKhachHang, request, ct), ct);
        }

        internal static readonly string[] GioiTinhHopLe = ["Nam", "Nữ", "Khác"];

        internal static bool DangKyHopLe(DangKyThanhVienRequest? request) =>
            request is { HoTen: { } ten, DienThoai: { } sdt }
            && ten.Trim().Length is >= 2 and <= 100
            && sdt.Trim().Length is > 0 and <= 20
            && (string.IsNullOrWhiteSpace(request.Email) || request.Email.Trim().Length <= 100)
            && (string.IsNullOrWhiteSpace(request.GioiTinh) || GioiTinhHopLe.Contains(request.GioiTinh.Trim()))
            && (string.IsNullOrWhiteSpace(request.CmndCccd) || request.CmndCccd.Trim() is { Length: 9 or 12 } so && so.All(char.IsAsciiDigit))
            && request.MaKhachHangDaCo is null or > 0;

        // ---------- GT1: lập phiếu + giữ ghế (BV1-BV3) ----------
        public Task<KetQuaThuTuc> LapPhieuAsync(int maNhanVien, int maCumRap, LapPhieuTaiQuayRequest? request, CancellationToken ct)
        {
            if (!LapPhieuHopLe(request)) return Task.FromResult(KetQuaThuTuc.Loi("DU_LIEU_KHONG_HOP_LE"));
            return ThuLaiAsync(() => repository.LapPhieuAsync(maNhanVien, maCumRap, request!, ct), ct);
        }

        internal const string LoaiThanhVien = "Thành viên";
        internal static readonly string[] LoaiUuDaiHopLe = ["Học sinh", "Sinh viên", LoaiThanhVien];

        internal static bool LapPhieuHopLe(LapPhieuTaiQuayRequest? request)
        {
            if (request is not { MaSuatChieu: > 0, DanhSachGhe: { Count: > 0 and <= SoGheToiDa } ghe }
                || !ghe.All(ma => ma > 0) || ghe.Distinct().Count() != ghe.Count
                || request.MaKhachHang is not (null or > 0))
                return false;

            if (request.MaThe is not null && (request.MaThe <= 0 || request.MaKhachHang is null)) return false;
            if (request.TyLeGiamDaBao is decimal rate && (request.MaThe is null || !TyLeHopLe(rate))) return false;
            return true;
        }

        // ---------- GT2 ----------
        public Task<KetQuaThuTuc> ThemMonKemAsync(
            int maNhanVien, int maCumRap, int maHoaDon, ThemMonKemRequest? request, CancellationToken ct)
        {
            if (!MonKemHopLe(request)) return Task.FromResult(KetQuaThuTuc.Loi("DU_LIEU_KHONG_HOP_LE"));
            var mon = request!.Mon!.Select(m => m!).ToList();
            return ThemMonKemCoKhoaAsync(maNhanVien, maCumRap, maHoaDon, mon, ct);
        }

        private async Task<KetQuaThuTuc> ThemMonKemCoKhoaAsync(
            int maNhanVien, int maCumRap, int maHoaDon, IReadOnlyList<MonKemRequest> mon, CancellationToken ct)
        {
            using var khoa = await KhoaHoaDonTrongTienTrinh.GiuAsync(maHoaDon, ct);
            // Đã có khoản QR cổng thu theo tổng cũ: không cho đổi tổng tiền nữa.
            if (await ChanKhiCoKhoanThuChoAsync(maHoaDon, maCumRap, ct) is { } chan) return chan;
            return await ThuLaiAsync(() => repository.ThemMonKemAsync(maNhanVien, maCumRap, maHoaDon, mon, ct), ct);
        }

        internal static bool MonKemHopLe(ThemMonKemRequest? request) =>
            request?.Mon is { Count: > 0 and <= 50 } mon
            && mon.All(m => m is { SoLuong: > 0 and <= 99 }
                            && (m.MaSanPham is > 0 ^ m.MaCombo is > 0)
                            && (m.MaSanPham is null || m.MaCombo is null));

        // ---------- Đọc phiếu ----------
        public Task<KetQuaThuTuc> DocPhieuAsync(int maHoaDon, int maCumRap, CancellationToken ct) =>
            repository.DocPhieuAsync(maHoaDon, maCumRap, ct);

        public Task<KetQuaThuTuc> TraCuuPhieuAsync(string? maTraCuu, int maCumRap, CancellationToken ct) =>
            string.IsNullOrWhiteSpace(maTraCuu) || maTraCuu.Length > 30
                ? Task.FromResult(KetQuaThuTuc.Loi("KHONG_TIM_THAY_PHIEU"))
                : repository.TraCuuPhieuAsync(maTraCuu.Trim(), maCumRap, ct);

        public Task<KetQuaThuTuc> LayPhieuChoThanhToanAsync(int maCumRap, CancellationToken ct) =>
            repository.LayPhieuChoThanhToanAsync(maCumRap, ct);

        // ---------- BV5 ----------
        // Tiền mặt: frontend gửi tiền khách đưa. QR: frontend CHỈ gửi phương thức; số tiền, mã giao dịch,
        // trạng thái đã thu đều do backend + cổng giả lập tạo, không nhận từ trình duyệt.
        public async Task<KetQuaThuTuc> ThanhToanAsync(
            int maHoaDon, int maNhanVien, int maCumRap, ThanhToanQuayRequest? request, CancellationToken ct)
        {
            if (!ThanhToanHopLe(request)) return KetQuaThuTuc.Loi("THANH_TOAN_KHONG_HOP_LE");
            using var khoa = await KhoaHoaDonTrongTienTrinh.GiuAsync(maHoaDon, ct);
            if (request!.PhuongThuc == QR) return await ThuQrAsync(maHoaDon, maNhanVien, maCumRap, ct);

            // Online hoặc QR quầy đang xử lý: không thu thêm tiền mặt cho cùng hóa đơn.
            if (await ChanKhiCoKhoanThuChoAsync(maHoaDon, maCumRap, ct) is { } chan) return chan;
            var tienKhachDua = request.SoTienKhachDua;
            return await ThuLaiAsync(() => repository.ThanhToanAsync(
                maHoaDon, maNhanVien, maCumRap, TienMat, tienKhachDua, null, null, ct), ct);
        }

        internal static bool ThanhToanHopLe(ThanhToanQuayRequest? request) => request switch
        {
            { PhuongThuc: TienMat, SoTienKhachDua: { } tien } =>
                tien is > 0 and <= 10_000_000_000m && decimal.Round(tien, 2) == tien,
            { PhuongThuc: QR, SoTienKhachDua: null } => true,   // tiền QR không lấy từ frontend
            _ => false
        };

        // Mã tham chiếu chống gửi trùng: một yêu cầu thu QR tại quầy cho mỗi hóa đơn.
        // KHÔNG phải mã giao dịch (mã giao dịch do cổng cấp, ngẫu nhiên, ghi vào THANH_TOAN).
        // Gắn cả HOA_DON.NgayLap: tạo lại CSDL thì MaHoaDon được cấp lại từ 1 nhưng NgayLap khác,
        // nên giao dịch cũ còn trong tệp cổng không bị nhận nhầm cho hóa đơn mới trùng số.
        internal const string TienToThamChieuQr = "QUAY-QR-HD-";

        public static string ThamChieuQr(int maHoaDon, DateTime ngayLap) =>
            string.Create(CultureInfo.InvariantCulture, $"{TienToThamChieuQr}{maHoaDon}-{ngayLap:yyyyMMddHHmmss}");

        // Đọc phiếu theo cụm rạp rồi tạo mã tham chiếu. ThamChieu = null khi không đọc được phiếu.
        private async Task<(KetQuaThuTuc Phieu, string? ThamChieu)> DocThamChieuQrAsync(int maHoaDon, int maCumRap, CancellationToken ct)
        {
            var phieu = await repository.DocPhieuAsync(maHoaDon, maCumRap, ct);
            return (phieu, ThamChieuCuaPhieu(phieu.ThanhCong ? phieu.DongDau : null));
        }

        internal static string? ThamChieuCuaPhieu(DongDuLieu? phieu) =>
            phieu?.GetValueOrDefault("maHoaDon") is int maHoaDon && phieu.GetValueOrDefault("ngayLap") is DateTime ngayLap
                ? ThamChieuQr(maHoaDon, ngayLap)
                : null;

        private static KetQuaThuTuc LoiDocPhieu(KetQuaThuTuc phieu) =>
            KetQuaThuTuc.Loi(phieu.ThanhCong ? "HO_SO_PHIEU_KHONG_HOP_LE" : phieu.MaKetQua);

        // 1. Đã có giao dịch cho mã tham chiếu (bấm lại, request đồng thời, mất phản hồi, tải lại trang):
        //    dùng lại giao dịch đó, không gọi cổng thu.
        // 2. Chưa có: kiểm tra quyền, cụm rạp, trạng thái, hạn, hồ sơ phiếu và đọc TongThanhToan từ SQL
        //    (không giữ khóa trong lúc chờ cổng), rồi yêu cầu cổng thu đúng số tiền đó.
        // 3. Ghi nhận bằng BV5: thủ tục khóa lại và kiểm tra lại tất cả, kể cả số tiền cổng đã thu.
        private async Task<KetQuaThuTuc> ThuQrAsync(int maHoaDon, int maNhanVien, int maCumRap, CancellationToken ct)
        {
            var (phieu, thamChieu) = await DocThamChieuQrAsync(maHoaDon, maCumRap, ct);
            if (thamChieu is null) return LoiDocPhieu(phieu);
            var giaoDich = await cong.TimTheoThamChieuAsync(thamChieu, ct);
            var daXacMinhPhieu = false;
            if (giaoDich is null)
            {
                if (await ChanKhiCoKhoanThuChoAsync(phieu, thamChieu, ct) is { } chan) return chan;
                var kiemTra = await ThuLaiAsync(() => repository.KiemTraTruocThuQrAsync(maHoaDon, maNhanVien, maCumRap, ct), ct);
                if (!kiemTra.ThanhCong) return kiemTra;
                if (kiemTra.DongDau?.GetValueOrDefault("tongThanhToan") is not decimal tong || tong <= 0)
                    return KetQuaThuTuc.Loi("TONG_TIEN_KHONG_KHOP");

                var yeuCau = new YeuCauThanhToanCong(thamChieu, maHoaDon, PhuongThucCong.QR, tong);
                if (!await cong.ChuanBiThuAsync(yeuCau, ct)) return KetQuaThuTuc.Loi("CO_GIAO_DICH_QR_CHO_XU_LY");
                giaoDich = await cong.ThuTienAsync(yeuCau, ct);
                daXacMinhPhieu = true;
            }
            return await GhiNhanGiaoDichQrAsync(maHoaDon, maNhanVien, maCumRap, giaoDich, daXacMinhPhieu);
        }

        // Xử lý lại khoản QR cổng ĐÃ thu (sau lỗi kỹ thuật, phiếu chưa dọn xong, tải lại trang, khởi động lại backend).
        // Không bao giờ tạo khoản thu mới: không có giao dịch thì báo, không gọi cổng.
        public async Task<KetQuaThuTuc> XuLyLaiGiaoDichQrAsync(int maHoaDon, int maNhanVien, int maCumRap, CancellationToken ct)
        {
            using var khoa = await KhoaHoaDonTrongTienTrinh.GiuAsync(maHoaDon, ct);
            var (phieu, thamChieu) = await DocThamChieuQrAsync(maHoaDon, maCumRap, ct);
            if (thamChieu is null) return LoiDocPhieu(phieu);

            var giaoDich = await cong.TimTheoThamChieuAsync(thamChieu, ct);
            return giaoDich is null
                ? KetQuaThuTuc.Loi("KHONG_CO_GIAO_DICH_CHO_XU_LY")
                : await GhiNhanGiaoDichQrAsync(maHoaDon, maNhanVien, maCumRap, giaoDich, false);
        }

        // Thủ tục BV5 trả các mã này TRƯỚC khi xác minh quyền trong ca và cụm rạp của phiếu (hoặc không chạy xong:
        // THU_LAI khi hết số lần thử lại lỗi khóa). Với các mã này request chưa được xác minh phạm vi quyền.
        internal static bool ChuaXacMinhPhamVi(string maKetQua) =>
            maKetQua is "KHONG_CO_QUYEN" or "KHONG_TIM_THAY_PHIEU" or "THU_LAI" or "THANH_TOAN_KHONG_HOP_LE";

        // Cổng đã thu: phần còn lại chạy đến cùng kể cả khi nhân viên đóng trang (không dùng token của request).
        // Chỉ đánh dấu "đã xử lý xong" sau khi giao tác thanh toán hoặc giao tác ghi yêu cầu hoàn đã COMMIT.
        // daXacMinhPhieu = true khi chính request này vừa qua sp_KiemTraTruocThuQr (quyền trong ca + cụm rạp).
        // Request chưa xác minh được quyền (sai quyền, cụm khác, hết lần thử lại khóa, lỗi kỹ thuật):
        // KHÔNG ghi kết quả vào giao dịch và KHÔNG trả mã giao dịch / số tiền đã thu.
        private async Task<KetQuaThuTuc> GhiNhanGiaoDichQrAsync(
            int maHoaDon, int maNhanVien, int maCumRap, KetQuaThanhToanCong giaoDich, bool daXacMinhPhieu)
        {
            var ct = CancellationToken.None;
            KetQuaThuTuc kq;
            try
            {
                kq = await ThuLaiAsync(() => repository.ThanhToanAsync(
                    maHoaDon, maNhanVien, maCumRap, QR, null, giaoDich.MaGiaoDich, giaoDich.SoTienDaThu, ct), ct);
            }
            catch (Exception ex) when (ex is SqlException or InvalidOperationException or TimeoutException)
            {
                // Lỗi kỹ thuật (mất kết nối, lỗi chưa lường trước): SQL đã rollback hoặc chưa chạy; giao dịch vẫn nằm ở cổng.
                if (!daXacMinhPhieu) return KetQuaThuTuc.Loi("GIAO_DICH_CHO_XU_LY");
                await GhiKetQuaCongAsync(giaoDich, false, "LOI_KY_THUAT");
                return GiaoDichChoXuLy("GIAO_DICH_CHO_XU_LY", null, giaoDich);
            }

            var ma = kq.MaKetQua;
            // Sai quyền / cụm khác: không đổi dữ liệu giao dịch, không lộ giao dịch (thủ tục đã xóa số tiền, mã).
            if (ma is "KHONG_CO_QUYEN" or "KHONG_TIM_THAY_PHIEU") return kq;
            // Chưa xác minh được quyền (vd. hết lần thử lại khi khóa): chỉ trả mã lỗi.
            if (!daXacMinhPhieu && ChuaXacMinhPhamVi(ma)) return KetQuaThuTuc.Loi(ma);

            var ketQuaHoan = kq.DongDau?.GetValueOrDefault("ketQuaHoan") as string;
            if (ma is "OK" or "DA_GHI_NHAN")
            {
                await GhiKetQuaCongAsync(giaoDich, true, "DA_GHI_NHAN_THANH_TOAN");
                return kq;
            }
            if (ma == "DA_CHUYEN_HOAN" || (ma == "PHIEU_HET_HAN" && ketQuaHoan is "OK" or "DA_TIEP_NHAN"))
            {
                await GhiKetQuaCongAsync(giaoDich, true, "DA_CHUYEN_HOAN");
                return kq;
            }

            // Mọi kết quả khác: giữ giao dịch ở trạng thái chờ xử lý, không tự ghi thành công,
            // không tự mở rộng phạm vi hoàn trễ (vd. phiếu do nhân viên hủy, tổng tiền đã đổi, hóa đơn đã thu cách khác).
            await GhiKetQuaCongAsync(giaoDich, false, ma);
            return GiaoDichChoXuLy(ma, kq.DongDau, giaoDich);
        }

        private async Task GhiKetQuaCongAsync(KetQuaThanhToanCong giaoDich, bool daXong, string ketQua)
        {
            try
            {
                await cong.GhiKetQuaXuLyAsync(giaoDich.MaGiaoDich, daXong, ketQua, CancellationToken.None);
            }
            catch (IOException)
            {
                // Không ghi được trạng thái xử lý: giao dịch vẫn "chờ xử lý"; lần xử lý lại sẽ nhận kết quả cũ từ SQL.
            }
        }

        private static readonly CultureInfo VanHoaVn = CultureInfo.GetCultureInfo("vi-VN");

        internal static KetQuaThuTuc GiaoDichChoXuLy(string maKetQua, DongDuLieu? dongGoc, KetQuaThanhToanCong giaoDich)
        {
            var dong = new DongDuLieu();
            if (dongGoc is not null)
                foreach (var (cot, giaTri) in dongGoc) dong[cot] = giaTri;
            var chiTietGoc = dongGoc?.GetValueOrDefault("chiTiet") as string;
            dong["maKetQua"] = maKetQua;
            dong["giaoDichChoXuLy"] = true;
            dong["maGiaoDich"] = giaoDich.MaGiaoDich;
            dong["soTienDaThu"] = giaoDich.SoTienDaThu;
            dong["chiTiet"] = string.Format(VanHoaVn,
                "{0}Khoản QR {1} ({2:N0} đ) cổng đã thu được giữ lại để xử lý lại. Không thu lại tiền của khách.",
                string.IsNullOrEmpty(chiTietGoc) ? "" : chiTietGoc + " ", giaoDich.MaGiaoDich, giaoDich.SoTienDaThu);
            return new KetQuaThuTuc([[dong]]);
        }

        // Hóa đơn có khoản Online hoặc QR quầy đang xử lý: chặn thu tiền mặt, thêm món, hủy phiếu.
        // Chỉ báo cho nhân viên đúng cụm rạp (đọc phiếu theo cụm trước); không đọc được phiếu thì để thủ tục
        // tự trả mã lỗi (KHONG_CO_QUYEN / KHONG_TIM_THAY_PHIEU), không nhìn vào cổng.
        private async Task<KetQuaThuTuc?> ChanKhiCoKhoanThuChoAsync(int maHoaDon, int maCumRap, CancellationToken ct)
        {
            var (phieu, thamChieu) = await DocThamChieuQrAsync(maHoaDon, maCumRap, ct);
            return thamChieu is null ? null : await ChanKhiCoKhoanThuChoAsync(phieu, thamChieu, ct);
        }

        // Cùng khóa hóa đơn với Online. Chỉ tra sau khi xác minh phiếu theo cụm rạp.
        private async Task<KetQuaThuTuc?> ChanKhiCoKhoanThuChoAsync(KetQuaThuTuc phieu, string qr, CancellationToken ct)
        {
            var dong = phieu.DongDau;
            if (dong?.GetValueOrDefault("maDatVe") is int id && dong.GetValueOrDefault("maHoaDon") is int hd &&
                dong.GetValueOrDefault("ngayLap") is DateTime ngay &&
                await cong.CoKhoanThuChoAsync(ThamChieuPhieu.Online(id, hd, ngay), ct))
                return KetQuaThuTuc.Loi("CO_GIAO_DICH_ONLINE_CHO_XU_LY");
            return await cong.CoKhoanThuChoAsync(qr, ct) ? KetQuaThuTuc.Loi("CO_GIAO_DICH_QR_CHO_XU_LY") : null;
        }

        /// <summary>
        /// Khoản QR chờ xử lý của phiếu vừa đọc (dòng đầu của quay.sp_DocPhieuTaiQuay).
        /// Gọi SAU khi thủ tục đọc phiếu đã xác minh hóa đơn thuộc cụm rạp của nhân viên.
        /// </summary>
        public async Task<KetQuaThanhToanCong?> LayGiaoDichQrChoXuLyAsync(DongDuLieu phieu, CancellationToken ct) =>
            ThamChieuCuaPhieu(phieu) is { } thamChieu
            && await cong.TimTheoThamChieuAsync(thamChieu, ct) is { DaXuLyXong: false } giaoDich
                ? giaoDich
                : null;

        /// <summary>Các khoản QR tại quầy đã thu nhưng chưa xử lý xong, chỉ của hóa đơn thuộc cụm rạp đang trực.</summary>
        public async Task<IReadOnlyList<DongDuLieu>> LayDanhSachGiaoDichQrChoXuLyAsync(int maCumRap, CancellationToken ct)
        {
            var ketQua = new List<DongDuLieu>();
            foreach (var giaoDich in await cong.LayGiaoDichChoXuLyAsync(ct))
            {
                if (!giaoDich.MaThamChieu.StartsWith(TienToThamChieuQr, StringComparison.Ordinal) || giaoDich.MaHoaDon is not int maHoaDon)
                    continue;
                var (phieu, thamChieu) = await DocThamChieuQrAsync(maHoaDon, maCumRap, ct);
                // Khác cụm rạp, hoặc giao dịch của hóa đơn trùng số từ trước khi tạo lại CSDL: bỏ qua.
                if (!string.Equals(thamChieu, giaoDich.MaThamChieu, StringComparison.Ordinal)) continue;
                ketQua.Add(new DongDuLieu
                {
                    ["maHoaDon"] = maHoaDon,
                    ["maGiaoDich"] = giaoDich.MaGiaoDich,
                    ["soTienDaThu"] = giaoDich.SoTienDaThu,
                    ["thoiGianThu"] = giaoDich.ThoiGianThu,
                    ["ketQuaXuLy"] = giaoDich.KetQuaXuLy,
                    ["trangThaiHoaDon"] = phieu.DongDau?.GetValueOrDefault("trangThaiHoaDon"),
                });
            }
            return ketQua;
        }

        // ---------- BV6 ----------
        public async Task<KetQuaThuTuc> HuyPhieuAsync(int maHoaDon, int maNhanVien, int maCumRap, CancellationToken ct)
        {
            using var khoa = await KhoaHoaDonTrongTienTrinh.GiuAsync(maHoaDon, ct);
            if (await ChanKhiCoKhoanThuChoAsync(maHoaDon, maCumRap, ct) is { } chan) return chan;
            return await ThuLaiAsync(() => repository.HuyPhieuAsync(maHoaDon, maNhanVien, maCumRap, ct), ct);
        }

        // ---------- BV7 (chạy nền) ----------
        public Task<KetQuaThuTuc> TuHuyPhieuQuaHanAsync(CancellationToken ct) => repository.TuHuyPhieuQuaHanAsync(ct);

        // ---------- BV8 ----------
        public Task<KetQuaThuTuc> HuyVeAsync(int maHoaDon, HuyVeRequest? request, int maNhanVien, int maCumRap, CancellationToken ct)
        {
            if (request?.DanhSachVe is not { Count: > 0 and <= 20 } ve || ve.Any(ma => ma <= 0) || ve.Distinct().Count() != ve.Count)
                return Task.FromResult(KetQuaThuTuc.Loi("DU_LIEU_KHONG_HOP_LE"));
            return ThuLaiAsync(() => repository.HuyVeAsync(maHoaDon, ve, maNhanVien, maCumRap, ct), ct);
        }

        public Task<KetQuaThuTuc> XacNhanDaHoanTienAsync(
            int maHoaDon, XacNhanHoanTienRequest? request, int maNhanVien, int maCumRap, CancellationToken ct)
        {
            if (request?.DanhSachHoanTien is not { Count: > 0 and <= 20 } khoan || khoan.Any(ma => ma <= 0)
                || khoan.Distinct().Count() != khoan.Count
                || request.TongTien is not { } tong || tong <= 0 || decimal.Round(tong, 2) != tong)
                return Task.FromResult(KetQuaThuTuc.Loi("DU_LIEU_KHONG_HOP_LE"));
            return ThuLaiAsync(() => repository.XacNhanDaHoanTienAsync(maHoaDon, khoan, tong, maNhanVien, maCumRap, ct), ct);
        }

        // ---------- Xin nghỉ phép ----------
        // Quy tắc ngày (từ ngày mai, tối đa 30 ngày, không trùng đơn) do thủ tục kiểm tra bằng giờ máy chủ;
        // ở đây chỉ chặn dữ liệu sai hình dạng trước khi chạm CSDL.
        internal const int LyDoToiDa = 300;

        public Task<KetQuaThuTuc> GuiDonNghiPhepAsync(int maNhanVien, int maCumRap, GuiDonNghiPhepRequest? request, CancellationToken ct)
        {
            if (request is not { NgayBatDau: { } batDau, NgayKetThuc: { } ketThuc } || ketThuc < batDau
                || request.LyDo?.Trim().Length > LyDoToiDa)
                return Task.FromResult(KetQuaThuTuc.Loi("DU_LIEU_KHONG_HOP_LE"));
            return ThuLaiAsync(() => repository.GuiDonNghiPhepAsync(maNhanVien, maCumRap, batDau, ketThuc, request.LyDo, ct), ct);
        }

        public Task<KetQuaThuTuc> LayDonNghiPhepCuaToiAsync(int maNhanVien, int maCumRap, CancellationToken ct) =>
            repository.LayDonNghiPhepCuaToiAsync(maNhanVien, maCumRap, ct);

        // Chỉ chủ đơn, chỉ khi đơn còn Chờ duyệt: thủ tục SQL kiểm tra và khóa để không đua với quản lý duyệt.
        public Task<KetQuaThuTuc> ThuHoiDonNghiPhepAsync(int maNhanVien, int maCumRap, int maDonNghiPhep, CancellationToken ct) =>
            maDonNghiPhep <= 0
                ? Task.FromResult(KetQuaThuTuc.Loi("DU_LIEU_KHONG_HOP_LE"))
                : ThuLaiAsync(() => repository.ThuHoiDonNghiPhepAsync(maNhanVien, maCumRap, maDonNghiPhep, ct), ct);

        // ---------- QL10 ----------
        public Task<KetQuaThuTuc> LayDanhSachLoaiTheAsync(CancellationToken ct) => repository.LayDanhSachLoaiTheAsync(ct);

        public Task<KetQuaThuTuc> CapNhatTyLeGiamAsync(int maLoaiThe, CapNhatTyLeGiamRequest? request, int maNhanVien, CancellationToken ct)
        {
            if (maLoaiThe <= 0 || request is null || !TyLeHopLe(request.TyLeGiamMoi)
                || (request.TyLeGiamCuDaXem is { } cu && !TyLeHopLe(cu)))
                return Task.FromResult(KetQuaThuTuc.Loi("TY_LE_KHONG_HOP_LE"));
            return ThuLaiAsync(() => repository.CapNhatTyLeGiamAsync(
                maLoaiThe, request.TyLeGiamMoi, maNhanVien, request.TyLeGiamCuDaXem, ct), ct);
        }

        /// <summary>RB: tỷ lệ giảm từ 5% đến 20%, tối đa 2 chữ số thập phân (vd. 0.15).</summary>
        internal static bool TyLeHopLe(decimal tyLe) => tyLe is >= 0.05m and <= 0.20m && decimal.Round(tyLe, 2) == tyLe;

        public Task<KetQuaThuTuc> LayLichSuTyLeGiamAsync(int? maLoaiThe, DateOnly? tuNgay, DateOnly? denNgay, CancellationToken ct) =>
            tuNgay is { } tu && denNgay is { } den && tu > den
                ? Task.FromResult(KetQuaThuTuc.Loi("DU_LIEU_KHONG_HOP_LE"))
                : repository.LayLichSuTyLeGiamAsync(maLoaiThe, tuNgay, denNgay, ct);

        // ---------- Thử lại khi deadlock / hết thời gian chờ khóa ----------
        // 1205/1222: khóa dòng; 51205/51222: quay.sp_KhoaMaGiaoDich (khóa mã giao dịch QR/cổng).
        // 51000, 51001, 51223 là lỗi lập trình / tham số: không thử lại.
        public static bool LaLoiKhoaNenThuLai(int soLoi) => soLoi is 1205 or 1222 or 51205 or 51222;

        internal static async Task<KetQuaThuTuc> ThuLaiAsync(Func<Task<KetQuaThuTuc>> goi, CancellationToken ct)
        {
            for (var lan = 1; ; lan++)
            {
                KetQuaThuTuc ketQua;
                try
                {
                    ketQua = await goi();
                }
                catch (SqlException ex) when (LaLoiKhoaNenThuLai(ex.Number))
                {
                    ketQua = KetQuaThuTuc.Loi("THU_LAI");
                }
                // 51207: trigger dbo.tr_CumRap_* chặn bán mới khi cụm rạp không hoạt động.
                catch (SqlException ex) when (ex.Number == 51207)
                {
                    ketQua = KetQuaThuTuc.Loi("RAP_KHONG_HOAT_DONG");
                }

                if (ketQua.MaKetQua != "THU_LAI" || lan >= SoLanThu) return ketQua;
                await Task.Delay(ChoGiuaLanThu * lan, ct);
            }
        }
    }
}

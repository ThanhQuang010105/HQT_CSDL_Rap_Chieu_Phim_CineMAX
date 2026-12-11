using CineMax.Api.Modules.Quay.DTOs;
using CineMax.Api.Modules.Quay.Repositories;
using Microsoft.Data.SqlClient;

namespace CineMax.Api.Modules.Quay.Services
{
    // Kiểm tra đầu vào trước khi chạm CSDL và tự thử lại khi thủ tục báo THU_LAI
    // (deadlock 1205 hoặc hết thời gian chờ khóa 1222). Mỗi lần thử là một giao tác mới
    // nên đọc lại trạng thái phiếu: không bao giờ ghi trùng thanh toán hay hủy hai lần.
    public class QuayService(QuayRepository repository)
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
            return ThuLaiAsync(() => repository.ThemMonKemAsync(maNhanVien, maCumRap, maHoaDon, mon, ct), ct);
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
        public Task<KetQuaThuTuc> ThanhToanAsync(
            int maHoaDon, int maNhanVien, int maCumRap, ThanhToanQuayRequest? request, CancellationToken ct)
        {
            if (!ThanhToanHopLe(request)) return Task.FromResult(KetQuaThuTuc.Loi("THANH_TOAN_KHONG_HOP_LE"));
            var maGiaoDich = request!.PhuongThuc == QR && !string.IsNullOrWhiteSpace(request.MaGiaoDich) ? request.MaGiaoDich.Trim() : null;
            var tienKhachDua = request.PhuongThuc == TienMat ? request.SoTienKhachDua : null;
            return ThuLaiAsync(() => repository.ThanhToanAsync(
                maHoaDon, maNhanVien, maCumRap, request.PhuongThuc!, tienKhachDua, maGiaoDich, ct), ct);
        }

        internal static bool ThanhToanHopLe(ThanhToanQuayRequest? request) => request switch
        {
            { PhuongThuc: TienMat, SoTienKhachDua: { } tien } =>
                tien is > 0 and <= 10_000_000_000m && decimal.Round(tien, 2) == tien,
            { PhuongThuc: QR, MaGiaoDich: var ma } =>
                string.IsNullOrWhiteSpace(ma) || (ma.Trim().Length <= 50 && ma.Trim().All(c => char.IsAsciiLetterOrDigit(c) || c is '-' or '_')),
            _ => false
        };

        // ---------- BV6 ----------
        public Task<KetQuaThuTuc> HuyPhieuAsync(int maHoaDon, int maNhanVien, int maCumRap, CancellationToken ct) =>
            ThuLaiAsync(() => repository.HuyPhieuAsync(maHoaDon, maNhanVien, maCumRap, ct), ct);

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
        internal static async Task<KetQuaThuTuc> ThuLaiAsync(Func<Task<KetQuaThuTuc>> goi, CancellationToken ct)
        {
            for (var lan = 1; ; lan++)
            {
                KetQuaThuTuc ketQua;
                try
                {
                    ketQua = await goi();
                }
                catch (SqlException ex) when (ex.Number is 1205 or 1222)
                {
                    ketQua = KetQuaThuTuc.Loi("THU_LAI");
                }

                if (ketQua.MaKetQua != "THU_LAI" || lan >= SoLanThu) return ketQua;
                await Task.Delay(ChoGiuaLanThu * lan, ct);
            }
        }
    }
}

using System.Data;
using CineMax.Api.Core.Database;
using CineMax.Api.Modules.Quay.DTOs;
using Microsoft.Data.SqlClient;

namespace CineMax.Api.Modules.Quay.Repositories
{
    // Chỉ gọi stored procedure schema [quay] (và danh mục món của [dv]); không viết SQL inline.
    // Giao tác, thứ tự khóa và mã kết quả nằm trong thủ tục; lớp này chỉ truyền tham số và đọc kết quả.
    public class QuayRepository
    {
        // ---------- BV1, BV2: tra cứu ----------
        public virtual Task<KetQuaThuTuc> LaySuatChieuAsync(int maCumRap, DateOnly? ngay, CancellationToken ct) =>
            GoiAsync("quay.sp_LaySuatChieuTaiQuay",
                [SoNguyen("@MaCumRap", maCumRap),
                 new("@Ngay", SqlDbType.Date) { Value = ngay is { } d ? d.ToDateTime(TimeOnly.MinValue) : DBNull.Value }], ct);

        public virtual Task<KetQuaThuTuc> LaySoDoGheAsync(int maSuatChieu, int maCumRap, CancellationToken ct) =>
            GoiAsync("quay.sp_LaySoDoGheTaiQuay", [SoNguyen("@MaSuatChieu", maSuatChieu), SoNguyen("@MaCumRap", maCumRap)], ct);

        public virtual Task<KetQuaThuTuc> TraCuuKhachHangAsync(string dienThoai, CancellationToken ct) =>
            GoiAsync("quay.sp_TraCuuKhachHangTheoSDT", [new("@DienThoai", SqlDbType.VarChar, 20) { Value = dienThoai }], ct);

        public virtual Task<KetQuaThuTuc> LayHoSoKhachHangAsync(int maKhachHang, CancellationToken ct) =>
            GoiAsync("quay.sp_LayHoSoKhachHangTaiQuay", [SoNguyen("@MaKhachHang", maKhachHang)], ct);

        public virtual Task<KetQuaThuTuc> TimKhachHangAsync(string tuKhoa, CancellationToken ct) =>
            GoiAsync("quay.sp_TimKhachHangTaiQuay", [new("@TuKhoa", SqlDbType.NVarChar, 100) { Value = tuKhoa }], ct);

        public virtual Task<KetQuaThuTuc> DangKyThanhVienAsync(
            int maNhanVien, int maCumRap, DangKyThanhVienRequest request, CancellationToken ct) =>
            GoiAsync("quay.sp_DangKyThanhVienTaiQuay",
                [SoNguyen("@MaNhanVien", maNhanVien),
                 SoNguyen("@MaCumRap", maCumRap),
                 new("@HoTen", SqlDbType.NVarChar, 100) { Value = request.HoTen!.Trim() },
                 new("@DienThoai", SqlDbType.VarChar, 20) { Value = request.DienThoai!.Trim() },
                 new("@Email", SqlDbType.VarChar, 100) { Value = ChuoiHoacNull(request.Email) },
                 Ngay("@NgaySinh", request.NgaySinh),
                 new("@GioiTinh", SqlDbType.NVarChar, 5) { Value = ChuoiHoacNull(request.GioiTinh) },
                 new("@CMND_CCCD", SqlDbType.VarChar, 12) { Value = ChuoiHoacNull(request.CmndCccd) },
                 SoNguyenCoTheNull("@MaKhachHangDaCo", request.MaKhachHangDaCo)], ct);

        public virtual Task<KetQuaThuTuc> CapTheAsync(
            int maNhanVien, int maCumRap, int maKhachHang, CapTheRequest request, CancellationToken ct) =>
            GoiAsync("quay.sp_CapTheUuDaiTaiQuay",
                [SoNguyen("@MaNhanVien", maNhanVien),
                 SoNguyen("@MaCumRap", maCumRap),
                 SoNguyen("@MaKhachHang", maKhachHang),
                 new("@TenLoaiThe", SqlDbType.NVarChar, 30) { Value = request.TenLoaiThe! },
                 Ngay("@NgayKetThuc", request.NgayKetThuc)], ct);

        public virtual Task<KetQuaThuTuc> LayDanhMucMonAsync(int maCumRap, CancellationToken ct) =>
            GoiAsync("dv.sp_LayDanhMucBanTaiQuay", [SoNguyen("@MaCumRap", maCumRap)], ct);

        // ---------- GT1, GT2 ----------
        public virtual Task<KetQuaThuTuc> LapPhieuAsync(
            int maNhanVien, int maCumRap, LapPhieuTaiQuayRequest request, CancellationToken ct) =>
            GoiAsync("quay.sp_LapPhieuTaiQuay",
                [SoNguyen("@MaNhanVien", maNhanVien),
                 SoNguyen("@MaCumRap", maCumRap),
                 SoNguyen("@MaSuatChieu", request.MaSuatChieu),
                 DanhSachMa("@DanhSachGhe", request.DanhSachGhe ?? []),
                 SoNguyenCoTheNull("@MaKhachHang", request.MaKhachHang),
                 SoNguyenCoTheNull("@MaThe", request.MaThe),
                 new("@TyLeGiamDaBao", SqlDbType.Decimal) { Precision = 4, Scale = 2, Value = (object?)request.TyLeGiamDaBao ?? DBNull.Value }], ct);

        public virtual async Task<KetQuaThuTuc> ThemMonKemAsync(
            int maNhanVien, int maCumRap, int maHoaDon, IReadOnlyList<MonKemRequest> mon, CancellationToken ct)
        {
            using var chiTiet = BangMon(mon);
            return await GoiAsync("quay.sp_ThemMonKemVe",
                [SoNguyen("@MaNhanVien", maNhanVien),
                 SoNguyen("@MaCumRap", maCumRap),
                 SoNguyen("@MaHoaDon", maHoaDon),
                 new("@ChiTiet", SqlDbType.Structured) { TypeName = "dv.ChiTietLapPhieuDichVu", Value = chiTiet }], ct);
        }

        private static DataTable BangMon(IEnumerable<MonKemRequest> mon)
        {
            var chiTiet = new DataTable();
            chiTiet.Columns.Add("MaSanPham", typeof(int));
            chiTiet.Columns.Add("MaCombo", typeof(int));
            chiTiet.Columns.Add("SoLuong", typeof(int));
            foreach (var dong in mon)
                chiTiet.Rows.Add((object?)dong.MaSanPham ?? DBNull.Value, (object?)dong.MaCombo ?? DBNull.Value, dong.SoLuong);
            return chiTiet;
        }

        // ---------- Đọc phiếu ----------
        public virtual Task<KetQuaThuTuc> DocPhieuAsync(int maHoaDon, int maCumRap, CancellationToken ct) =>
            GoiAsync("quay.sp_DocPhieuTaiQuay", [SoNguyen("@MaHoaDon", maHoaDon), SoNguyen("@MaCumRap", maCumRap)], ct);

        public virtual Task<KetQuaThuTuc> TraCuuPhieuAsync(string maTraCuu, int maCumRap, CancellationToken ct) =>
            GoiAsync("quay.sp_TraCuuPhieuTaiQuay",
                [new("@MaTraCuu", SqlDbType.VarChar, 30) { Value = maTraCuu }, SoNguyen("@MaCumRap", maCumRap)], ct);

        public virtual Task<KetQuaThuTuc> LayPhieuChoThanhToanAsync(int maCumRap, CancellationToken ct) =>
            GoiAsync("quay.sp_LayPhieuChoThanhToan", [SoNguyen("@MaCumRap", maCumRap)], ct);

        // ---------- BV5, BV6, BV7 ----------
        // QR: maGiaoDich và soTienDaThu là kết quả cổng thanh toán (backend), không bao giờ lấy từ frontend.
        public virtual Task<KetQuaThuTuc> ThanhToanAsync(
            int maHoaDon, int maNhanVien, int maCumRap, string phuongThuc, decimal? soTienKhachDua, string? maGiaoDich,
            decimal? soTienDaThu, CancellationToken ct) =>
            GoiAsync("quay.sp_XacNhanThanhToanQuay",
                [SoNguyen("@MaHoaDon", maHoaDon),
                 SoNguyen("@MaNhanVien", maNhanVien),
                 SoNguyen("@MaCumRap", maCumRap),
                 new("@PhuongThuc", SqlDbType.NVarChar, 20) { Value = phuongThuc },
                 new("@SoTienKhachDua", SqlDbType.Decimal) { Precision = 18, Scale = 2, Value = (object?)soTienKhachDua ?? DBNull.Value },
                 new("@MaGiaoDich", SqlDbType.VarChar, 50) { Value = (object?)maGiaoDich ?? DBNull.Value },
                 new("@SoTienDaThu", SqlDbType.Decimal) { Precision = 18, Scale = 2, Value = (object?)soTienDaThu ?? DBNull.Value }], ct);

        // Kiểm tra trước khi yêu cầu cổng thu QR (chỉ đọc; phiếu quá hạn thì dọn): trả TongThanhToan để cổng thu đúng số tiền.
        public virtual Task<KetQuaThuTuc> KiemTraTruocThuQrAsync(int maHoaDon, int maNhanVien, int maCumRap, CancellationToken ct) =>
            GoiAsync("quay.sp_KiemTraTruocThuQr",
                [SoNguyen("@MaHoaDon", maHoaDon), SoNguyen("@MaNhanVien", maNhanVien), SoNguyen("@MaCumRap", maCumRap)], ct);

        public virtual Task<KetQuaThuTuc> HuyPhieuAsync(int maHoaDon, int maNhanVien, int maCumRap, CancellationToken ct) =>
            GoiAsync("quay.sp_HuyPhieuChuaThanhToan",
                [SoNguyen("@MaHoaDon", maHoaDon), SoNguyen("@MaNhanVien", maNhanVien), SoNguyen("@MaCumRap", maCumRap)], ct);

        public virtual Task<KetQuaThuTuc> TuHuyPhieuQuaHanAsync(CancellationToken ct) =>
            GoiAsync("quay.sp_TuHuyPhieuQuaHan", [SoNguyen("@SoPhieuToiDa", 100)], ct);

        // ---------- BV8 ----------
        public virtual Task<KetQuaThuTuc> HuyVeAsync(
            int maHoaDon, IReadOnlyList<int> danhSachVe, int maNhanVien, int maCumRap, CancellationToken ct) =>
            GoiAsync("quay.sp_HuyVeTaiQuay",
                [SoNguyen("@MaHoaDon", maHoaDon), DanhSachMa("@DanhSachVe", danhSachVe),
                 SoNguyen("@MaNhanVien", maNhanVien), SoNguyen("@MaCumRap", maCumRap)], ct);

        public virtual Task<KetQuaThuTuc> XacNhanDaHoanTienAsync(
            int maHoaDon, IReadOnlyList<int> danhSachHoanTien, decimal tongTien, int maNhanVien, int maCumRap,
            CancellationToken ct) =>
            GoiAsync("quay.sp_XacNhanDaHoanTien",
                [SoNguyen("@MaHoaDon", maHoaDon), DanhSachMa("@DanhSachHoanTien", danhSachHoanTien),
                 new("@TongTienDaDoiChieu", SqlDbType.Decimal) { Precision = 18, Scale = 2, Value = tongTien },
                 SoNguyen("@MaNhanVien", maNhanVien), SoNguyen("@MaCumRap", maCumRap)], ct);

        // ---------- Xin nghỉ phép ----------
        public virtual Task<KetQuaThuTuc> GuiDonNghiPhepAsync(
            int maNhanVien, int maCumRap, DateOnly ngayBatDau, DateOnly ngayKetThuc, string? lyDo, CancellationToken ct) =>
            GoiAsync("quay.sp_GuiDonNghiPhep",
                [SoNguyen("@MaNhanVien", maNhanVien),
                 SoNguyen("@MaCumRap", maCumRap),
                 Ngay("@NgayBatDau", ngayBatDau),
                 Ngay("@NgayKetThuc", ngayKetThuc),
                 new("@LyDo", SqlDbType.NVarChar, 1000) { Value = ChuoiHoacNull(lyDo) }], ct);

        public virtual Task<KetQuaThuTuc> LayDonNghiPhepCuaToiAsync(int maNhanVien, int maCumRap, CancellationToken ct) =>
            GoiAsync("quay.sp_LayDonNghiPhepCuaToi", [SoNguyen("@MaNhanVien", maNhanVien), SoNguyen("@MaCumRap", maCumRap)], ct);

        public virtual Task<KetQuaThuTuc> ThuHoiDonNghiPhepAsync(int maNhanVien, int maCumRap, int maDonNghiPhep, CancellationToken ct) =>
            GoiAsync("quay.sp_ThuHoiDonNghiPhep",
                [SoNguyen("@MaNhanVien", maNhanVien), SoNguyen("@MaCumRap", maCumRap), SoNguyen("@MaDonNghiPhep", maDonNghiPhep)], ct);

        // ---------- QL10 ----------
        public virtual Task<KetQuaThuTuc> LayDanhSachLoaiTheAsync(CancellationToken ct) =>
            GoiAsync("quay.sp_LayDanhSachLoaiThe", [], ct);

        public virtual Task<KetQuaThuTuc> CapNhatTyLeGiamAsync(
            int maLoaiThe, decimal tyLeMoi, int maNhanVien, decimal? tyLeCuDaXem, CancellationToken ct) =>
            GoiAsync("quay.sp_CapNhatTyLeGiam",
                [SoNguyen("@MaLoaiThe", maLoaiThe),
                 new("@TyLeGiamMoi", SqlDbType.Decimal) { Precision = 9, Scale = 6, Value = tyLeMoi },
                 SoNguyen("@MaNhanVien", maNhanVien),
                 new("@TyLeGiamCuDaXem", SqlDbType.Decimal) { Precision = 4, Scale = 2, Value = (object?)tyLeCuDaXem ?? DBNull.Value }], ct);

        public virtual Task<KetQuaThuTuc> LayLichSuTyLeGiamAsync(
            int? maLoaiThe, DateOnly? tuNgay, DateOnly? denNgay, CancellationToken ct) =>
            GoiAsync("quay.sp_LayLichSuTyLeGiam",
                [SoNguyenCoTheNull("@MaLoaiThe", maLoaiThe), Ngay("@TuNgay", tuNgay), Ngay("@DenNgay", denNgay)], ct);

        // ---------- Hạ tầng ----------
        private static async Task<KetQuaThuTuc> GoiAsync(string tenThuTuc, SqlParameter[] thamSo, CancellationToken ct)
        {
            await using var connection = DbHelper.CreateConnection();
            await using var command = new SqlCommand(tenThuTuc, connection) { CommandType = CommandType.StoredProcedure, CommandTimeout = 30 };
            command.Parameters.AddRange(thamSo);
            await connection.OpenAsync(ct);
            await using var reader = await command.ExecuteReaderAsync(ct);

            var cacBang = new List<IReadOnlyList<DongDuLieu>>();
            do
            {
                if (reader.FieldCount == 0) continue;
                var tenCot = Enumerable.Range(0, reader.FieldCount).Select(i => ChuyenCamelCase(reader.GetName(i))).ToArray();
                var bang = new List<DongDuLieu>();
                while (await reader.ReadAsync(ct))
                {
                    var dong = new DongDuLieu();
                    for (var i = 0; i < tenCot.Length; i++)
                        dong[tenCot[i]] = await reader.IsDBNullAsync(i, ct) ? null : reader.GetValue(i);
                    bang.Add(dong);
                }
                cacBang.Add(bang);
            } while (await reader.NextResultAsync(ct));

            return new KetQuaThuTuc(cacBang);
        }

        internal static string ChuyenCamelCase(string ten) =>
            string.IsNullOrEmpty(ten) || char.IsLower(ten[0]) ? ten : string.Concat(char.ToLowerInvariant(ten[0]).ToString(), ten.AsSpan(1));

        private static SqlParameter SoNguyen(string ten, int giaTri) => new(ten, SqlDbType.Int) { Value = giaTri };

        private static SqlParameter SoNguyenCoTheNull(string ten, int? giaTri) =>
            new(ten, SqlDbType.Int) { Value = (object?)giaTri ?? DBNull.Value };

        private static object ChuoiHoacNull(string? giaTri) =>
            string.IsNullOrWhiteSpace(giaTri) ? DBNull.Value : giaTri.Trim();

        private static SqlParameter Ngay(string ten, DateOnly? giaTri) =>
            new(ten, SqlDbType.Date) { Value = giaTri is { } d ? d.ToDateTime(TimeOnly.MinValue) : DBNull.Value };

        private static SqlParameter DanhSachMa(string ten, IEnumerable<int> cacMa)
        {
            var bang = new DataTable();
            bang.Columns.Add("Ma", typeof(int));
            foreach (var ma in cacMa.Distinct()) bang.Rows.Add(ma);
            return new SqlParameter(ten, SqlDbType.Structured) { TypeName = "quay.DanhSachMa", Value = bang };
        }
    }
}

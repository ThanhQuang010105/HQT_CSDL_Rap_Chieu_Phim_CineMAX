using System.Data;
using CineMax.Api.Core.Database;
using CineMax.Api.Modules.DatVe.DTOs;
using Microsoft.Data.SqlClient;

namespace CineMax.Api.Modules.DatVe.Repositories;

public sealed class DatVeRepository
{
    public async Task<IReadOnlyList<SuatChieuMoBanDto>> DocDanhSachSuatMoBanAsync(
        int? maCumRap, int? maPhim, CancellationToken cancellationToken)
    {
        await using var connection = DbHelper.CreateConnection();
        await using var command = new SqlCommand("datve.sp_DocDanhSachSuatMoBan", connection)
        {
            CommandType = CommandType.StoredProcedure
        };
        command.Parameters.Add("@MaCumRap", SqlDbType.Int).Value = (object?)maCumRap ?? DBNull.Value;
        command.Parameters.Add("@MaPhim", SqlDbType.Int).Value = (object?)maPhim ?? DBNull.Value;

        await connection.OpenAsync(cancellationToken);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        var danhSach = new List<SuatChieuMoBanDto>();
        while (await reader.ReadAsync(cancellationToken))
        {
            danhSach.Add(new SuatChieuMoBanDto(
                reader.GetInt32(0),
                reader.GetInt32(1),
                reader.GetString(2),
                reader.GetInt32(3),
                reader.GetInt32(4),
                reader.IsDBNull(5) ? null : reader.GetString(5),
                reader.GetInt32(6),
                reader.GetString(7),
                reader.GetInt32(8),
                reader.GetString(9),
                reader.GetString(10),
                reader.GetDateTime(11),
                reader.GetDateTime(12),
                reader.GetDateTime(13),
                reader.GetDecimal(14),
                reader.GetDecimal(15),
                reader.GetDecimal(16),
                reader.GetInt32(17),
                reader.GetInt32(18),
                reader.GetString(19),
                reader.IsDBNull(reader.GetOrdinal("ObjectKey")) ? null : reader.GetString(reader.GetOrdinal("ObjectKey")),
                reader.IsDBNull(reader.GetOrdinal("TenGoc")) ? null : reader.GetString(reader.GetOrdinal("TenGoc")),
                reader.IsDBNull(reader.GetOrdinal("DaoDien")) ? null : reader.GetString(reader.GetOrdinal("DaoDien")),
                reader.IsDBNull(reader.GetOrdinal("DienVien")) ? null : reader.GetString(reader.GetOrdinal("DienVien")),
                reader.IsDBNull(reader.GetOrdinal("MoTa")) ? null : reader.GetString(reader.GetOrdinal("MoTa")),
                reader.IsDBNull(reader.GetOrdinal("QuocGia")) ? null : reader.GetString(reader.GetOrdinal("QuocGia")),
                reader.IsDBNull(reader.GetOrdinal("NgonNgu")) ? null : reader.GetString(reader.GetOrdinal("NgonNgu")),
                reader.IsDBNull(reader.GetOrdinal("LinkTrailer")) ? null : reader.GetString(reader.GetOrdinal("LinkTrailer")),
                reader.IsDBNull(reader.GetOrdinal("NgayKhoiChieu")) ? null : reader.GetDateTime(reader.GetOrdinal("NgayKhoiChieu")),
                reader.IsDBNull(reader.GetOrdinal("DiaChiCumRap")) ? null : reader.GetString(reader.GetOrdinal("DiaChiCumRap"))));
        }

        return danhSach;
    }

    public async Task<SoDoGheResponse> DocSuatVaSoDoGheAsync(int maSuatChieu, CancellationToken cancellationToken)
    {
        await using var connection = DbHelper.CreateConnection();
        await using var command = new SqlCommand("datve.sp_DocSuatVaSoDoGhe", connection)
        {
            CommandType = CommandType.StoredProcedure
        };
        command.Parameters.Add("@MaSuatChieu", SqlDbType.Int).Value = maSuatChieu;

        await connection.OpenAsync(cancellationToken);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        if (!await reader.ReadAsync(cancellationToken))
            return SoDoGheResponse.KhongTimThay(maSuatChieu);

        var maKetQua = reader.GetString(0);
        if (string.Equals(maKetQua, "KHONG_TIM_THAY_SUAT", StringComparison.Ordinal))
            return SoDoGheResponse.KhongTimThay(maSuatChieu);

        var maSuat = reader.GetInt32(1);
        var maPhim = reader.GetInt32(2);
        var tenPhim = reader.GetString(3);
        var thoiLuong = reader.GetInt32(4);
        var gioiHanTuoi = reader.GetInt32(5);
        var maCumRap = reader.GetInt32(6);
        var tenCumRap = reader.GetString(7);
        var maPhong = reader.GetInt32(8);
        var tenPhong = reader.GetString(9);
        var loaiPhong = reader.GetString(10);
        var trangThaiPhong = reader.GetString(11);
        var batDau = reader.GetDateTime(12);
        var ketThuc = reader.GetDateTime(13);
        var hetHanDangKy = reader.GetDateTime(14);
        var trangThaiSuat = reader.GetString(15);
        var giaVeCoBan = reader.GetDecimal(16);
        var phuThuGheVIP = reader.GetDecimal(17);
        var heSoGheDoi = reader.GetDecimal(18);
        var thoiGianGiuGhePhut = reader.GetInt32(19);
        var veToiDaMoiNgay = reader.GetInt32(20);
        var dangMoBan = reader.GetBoolean(21);

        var danhSachGhe = new List<GheSoDoDto>();
        if (await reader.NextResultAsync(cancellationToken))
        {
            while (await reader.ReadAsync(cancellationToken))
            {
                danhSachGhe.Add(new GheSoDoDto(
                    reader.GetInt32(0),
                    reader.GetString(1).Trim(),
                    reader.GetInt32(2),
                    reader.GetString(3).Trim(),
                    reader.GetString(4),
                    reader.GetByte(5),
                    reader.GetString(6),
                    reader.GetDecimal(7)));
            }
        }

        return new SoDoGheResponse(
            maKetQua, maSuat, maPhim, tenPhim, thoiLuong, gioiHanTuoi,
            maCumRap, tenCumRap, maPhong, tenPhong, loaiPhong, trangThaiPhong,
            batDau, ketThuc, hetHanDangKy, trangThaiSuat,
            giaVeCoBan, phuThuGheVIP, heSoGheDoi, thoiGianGiuGhePhut, veToiDaMoiNgay,
            dangMoBan, danhSachGhe);
    }

    public async Task<IReadOnlyList<TheUuDaiDto>> DocTheUuDaiConHieuLucAsync(
        int maKhachHang, CancellationToken cancellationToken)
    {
        await using var connection = DbHelper.CreateConnection();
        await using var command = new SqlCommand("datve.sp_DocTheUuDaiConHieuLuc", connection)
        {
            CommandType = CommandType.StoredProcedure
        };
        command.Parameters.Add("@MaKhachHang", SqlDbType.Int).Value = maKhachHang;

        await connection.OpenAsync(cancellationToken);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        var danhSach = new List<TheUuDaiDto>();
        while (await reader.ReadAsync(cancellationToken))
        {
            danhSach.Add(new TheUuDaiDto(
                reader.GetInt32(0),
                reader.GetInt32(1),
                reader.GetString(2),
                reader.GetDecimal(3),
                reader.GetDateTime(4),
                reader.GetDateTime(5)));
        }

        return danhSach;
    }

    public async Task<KetQuaTaoPhieuDat> TaoPhieuDatAsync(
        string kenhDat,
        int? maKhachHang,
        int? maNhanVien,
        int maSuatChieu,
        int? maThe,
        IReadOnlyList<int> danhSachMaGhe,
        string? hoTenKhachVangLai,
        string? dienThoaiKhachVangLai,
        string? emailKhachVangLai,
        byte[]? maBiMatPhienHash,
        CancellationToken cancellationToken)
    {
        using var bangGhe = new DataTable();
        bangGhe.Columns.Add("MaGhe", typeof(int));
        foreach (var maGhe in danhSachMaGhe)
            bangGhe.Rows.Add(maGhe);

        await using var connection = DbHelper.CreateConnection();
        await using var command = new SqlCommand("datve.sp_TaoPhieuDat", connection)
        {
            CommandType = CommandType.StoredProcedure
        };
        command.Parameters.Add("@KenhDat", SqlDbType.NVarChar, 10).Value = kenhDat;
        command.Parameters.Add("@MaKhachHang", SqlDbType.Int).Value = (object?)maKhachHang ?? DBNull.Value;
        command.Parameters.Add("@MaNhanVien", SqlDbType.Int).Value = (object?)maNhanVien ?? DBNull.Value;
        command.Parameters.Add("@MaSuatChieu", SqlDbType.Int).Value = maSuatChieu;
        command.Parameters.Add("@MaThe", SqlDbType.Int).Value = (object?)maThe ?? DBNull.Value;
        command.Parameters.Add(new SqlParameter("@DanhSachGhe", SqlDbType.Structured)
        {
            TypeName = "datve.DanhSachGheDat",
            Value = bangGhe
        });
        command.Parameters.Add("@HoTenKhachVangLai", SqlDbType.NVarChar, 100).Value = (object?)hoTenKhachVangLai ?? DBNull.Value;
        command.Parameters.Add("@DienThoaiKhachVangLai", SqlDbType.VarChar, 20).Value = (object?)dienThoaiKhachVangLai ?? DBNull.Value;
        command.Parameters.Add("@EmailKhachVangLai", SqlDbType.VarChar, 100).Value = (object?)emailKhachVangLai ?? DBNull.Value;
        command.Parameters.Add("@MaBiMatPhienHash", SqlDbType.VarBinary, 32).Value = (object?)maBiMatPhienHash ?? DBNull.Value;

        await connection.OpenAsync(cancellationToken);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        if (!await reader.ReadAsync(cancellationToken))
            throw new InvalidOperationException("Thủ tục lập phiếu đặt vé chưa trả kết quả.");

        var maKetQua = reader.GetString(0);
        if (string.Equals(maKetQua, "OK", StringComparison.Ordinal))
        {
            var phieuDat = await DocChiTietTuReaderAsync(reader, cancellationToken);
            return new KetQuaTaoPhieuDat("OK", phieuDat);
        }

        var gheTrungChuoi = reader.IsDBNull(1) ? null : reader.GetString(1);
        var cacGheTrung = string.IsNullOrWhiteSpace(gheTrungChuoi)
            ? null
            : gheTrungChuoi.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
        var soVeDaDat = reader.IsDBNull(2) ? (int?)null : reader.GetInt32(2);
        var veToiDa = reader.IsDBNull(3) ? (int?)null : reader.GetInt32(3);

        return new KetQuaTaoPhieuDat(maKetQua, null, cacGheTrung, soVeDaDat, veToiDa);
    }

    public async Task<KetQuaTaoPhieuDat> CapNhatGheGiuAsync(
        int maDatVe, int maGhe, bool giu, int? maKhachHang, byte[]? token, CancellationToken ct)
    {
        await using var connection = DbHelper.CreateConnection();
        await using var command = new SqlCommand("datve.sp_CapNhatGheGiuOnline", connection) { CommandType = CommandType.StoredProcedure };
        command.Parameters.Add("@MaDatVe", SqlDbType.Int).Value = maDatVe;
        command.Parameters.Add("@MaGhe", SqlDbType.Int).Value = maGhe;
        command.Parameters.Add("@Giu", SqlDbType.Bit).Value = giu;
        command.Parameters.Add("@MaKhachHang", SqlDbType.Int).Value = (object?)maKhachHang ?? DBNull.Value;
        command.Parameters.Add("@MaBiMatPhienHash", SqlDbType.VarBinary, 32).Value = (object?)token ?? DBNull.Value;
        await connection.OpenAsync(ct);
        await using var reader = await command.ExecuteReaderAsync(ct);
        if (!await reader.ReadAsync(ct)) throw new InvalidOperationException("Chưa nhận được kết quả giữ ghế.");
        var code = reader.GetString(0);
        if (code == "OK") return new(code, await DocChiTietTuReaderAsync(reader, ct));
        var conflicts = reader.IsDBNull(1) ? null : reader.GetString(1).Split(',', StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries);
        return new(code, CacGheTrung: conflicts);
    }

    public async Task<KetQuaTaoPhieuDat> CapNhatKhachVangLaiPhieuDatAsync(
        int maDatVe,
        string hoTenKhachVangLai,
        string dienThoaiKhachVangLai,
        string? emailKhachVangLai,
        byte[] maBiMatPhienHash,
        CancellationToken cancellationToken)
    {
        await using var connection = DbHelper.CreateConnection();
        await using var command = new SqlCommand("datve.sp_CapNhatKhachVangLaiPhieuDat", connection)
        {
            CommandType = CommandType.StoredProcedure
        };
        command.Parameters.Add("@MaDatVe", SqlDbType.Int).Value = maDatVe;
        command.Parameters.Add("@HoTenKhachVangLai", SqlDbType.NVarChar, 100).Value = hoTenKhachVangLai;
        command.Parameters.Add("@DienThoaiKhachVangLai", SqlDbType.VarChar, 20).Value = dienThoaiKhachVangLai;
        command.Parameters.Add("@EmailKhachVangLai", SqlDbType.VarChar, 100).Value = (object?)emailKhachVangLai ?? DBNull.Value;
        command.Parameters.Add("@MaBiMatPhienHash", SqlDbType.VarBinary, 32).Value = maBiMatPhienHash;

        await connection.OpenAsync(cancellationToken);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        if (!await reader.ReadAsync(cancellationToken))
            throw new InvalidOperationException("Thủ tục cập nhật khách vãng lai chưa trả kết quả.");

        var maKetQua = reader.GetString(0);
        if (string.Equals(maKetQua, "OK", StringComparison.Ordinal))
        {
            var phieuDat = await DocChiTietTuReaderAsync(reader, cancellationToken);
            return new KetQuaTaoPhieuDat("OK", phieuDat);
        }

        var soVeDaDat = reader.IsDBNull(2) ? (int?)null : reader.GetInt32(2);
        var veToiDa = reader.IsDBNull(3) ? (int?)null : reader.GetInt32(3);
        return new KetQuaTaoPhieuDat(maKetQua, null, null, soVeDaDat, veToiDa);
    }

    public Task<KetQuaDocChiTietPhieuDat> DocChiTietPhieuDatAsync(
        int maDatVe, int maKhachHang, CancellationToken cancellationToken) =>
        DocChiTietPhieuDatAsync(maDatVe, maKhachHang, null, kiemTraQuyen: true, cancellationToken);

    public async Task<KetQuaDocChiTietPhieuDat> DocChiTietPhieuDatAsync(
        int maDatVe, int? maKhachHang, byte[]? maBiMatPhienHash, bool kiemTraQuyen, CancellationToken cancellationToken)
    {
        await using var connection = DbHelper.CreateConnection();
        await using var command = new SqlCommand("datve.sp_DocChiTietPhieuDat", connection)
        {
            CommandType = CommandType.StoredProcedure
        };
        command.Parameters.Add("@MaDatVe", SqlDbType.Int).Value = maDatVe;
        command.Parameters.Add("@MaKhachHang", SqlDbType.Int).Value = (object?)maKhachHang ?? DBNull.Value;
        command.Parameters.Add("@MaBiMatPhienHash", SqlDbType.VarBinary, 32).Value = (object?)maBiMatPhienHash ?? DBNull.Value;
        command.Parameters.Add("@KiemTraQuyen", SqlDbType.Bit).Value = kiemTraQuyen;

        await connection.OpenAsync(cancellationToken);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        if (!await reader.ReadAsync(cancellationToken))
            return new KetQuaDocChiTietPhieuDat("KHONG_TIM_THAY_PHIEU");

        var maKetQua = reader.GetString(0);
        if (!string.Equals(maKetQua, "OK", StringComparison.Ordinal))
            return new KetQuaDocChiTietPhieuDat(maKetQua);

        var phieuDat = await DocChiTietTuReaderAsync(reader, cancellationToken);
        return new KetQuaDocChiTietPhieuDat("OK", phieuDat);
    }

    public async Task<(int SoPhieuDaXuLy, int SoGheDaTra)> DonDepGiuChoHetHanAsync(CancellationToken cancellationToken)
    {
        await using var connection = DbHelper.CreateConnection();
        await using var command = new SqlCommand("datve.sp_DonDepGiuChoHetHan", connection)
        {
            CommandType = CommandType.StoredProcedure
        };
        command.Parameters.Add("@MaSuatChieu", SqlDbType.Int).Value = DBNull.Value;
        command.Parameters.Add("@MaDatVe", SqlDbType.Int).Value = DBNull.Value;
        command.Parameters.Add("@TraVeResultSet", SqlDbType.Bit).Value = true;

        var soPhieuParam = command.Parameters.Add("@SoPhieuDaXuLy", SqlDbType.Int);
        soPhieuParam.Direction = ParameterDirection.Output;
        var soGheParam = command.Parameters.Add("@SoGheDaTra", SqlDbType.Int);
        soGheParam.Direction = ParameterDirection.Output;

        await connection.OpenAsync(cancellationToken);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        if (await reader.ReadAsync(cancellationToken))
            return (reader.GetInt32(0), reader.GetInt32(1));

        return (0, 0);
    }

    internal static async Task<ChiTietPhieuDatDto> DocChiTietTuReaderAsync(
        SqlDataReader reader, CancellationToken cancellationToken)
    {
        var maDatVe = reader.GetInt32(1);
        var maHoaDon = reader.GetInt32(2);
        var maKhachHang = reader.IsDBNull(3) ? (int?)null : reader.GetInt32(3);
        var tenKhachHang = reader.IsDBNull(4) ? null : reader.GetString(4);
        var dienThoai = reader.IsDBNull(5) ? null : reader.GetString(5).Trim();
        var email = reader.IsDBNull(6) ? null : reader.GetString(6);
        var maNhanVien = reader.IsDBNull(7) ? (int?)null : reader.GetInt32(7);
        var kenhDat = reader.GetString(8);
        var trangThaiPhieu = reader.GetString(9);
        var trangThaiHoaDon = reader.GetString(10);
        var thoiGianDat = reader.GetDateTime(11);
        var thoiGianHetHan = reader.GetDateTime(12);
        var soGiayConLai = reader.GetInt32(13);
        var maThe = reader.IsDBNull(14) ? (int?)null : reader.GetInt32(14);
        var tenLoaiThe = reader.IsDBNull(15) ? null : reader.GetString(15);
        var tyLeGiam = reader.GetDecimal(16);
        var tongTienGoc = reader.GetDecimal(17);
        var tongGiam = reader.GetDecimal(18);
        var tongThanhToan = reader.GetDecimal(19);
        var maSuatChieu = reader.GetInt32(20);
        var tenPhim = reader.GetString(21);
        var tenCumRap = reader.GetString(22);
        var tenPhong = reader.GetString(23);
        var loaiPhong = reader.GetString(24);
        var thoiGianBatDau = reader.GetDateTime(25);
        var thoiGianKetThuc = reader.GetDateTime(26);
        var maDonHang = reader.FieldCount > 27 && !reader.IsDBNull(27) ? reader.GetInt32(27) : (int?)null;
        var trangThaiDonDichVu = reader.FieldCount > 28 && !reader.IsDBNull(28) ? reader.GetString(28) : null;
        var tienDichVu = reader.FieldCount > 29 && !reader.IsDBNull(29) ? reader.GetDecimal(29) : (decimal?)null;
        ThanhToanTrongPhieuDto? thanhToan = null;
        if (reader.FieldCount > 34 && !reader.IsDBNull(30))
        {
            thanhToan = new ThanhToanTrongPhieuDto(
                reader.GetInt32(30), reader.GetString(31),
                reader.IsDBNull(32) ? null : reader.GetString(32),
                reader.GetDecimal(33), reader.GetDateTime(34));
        }

        var danhSachVe = new List<VeTrongPhieuDto>();
        if (await reader.NextResultAsync(cancellationToken))
        {
            while (await reader.ReadAsync(cancellationToken))
            {
                danhSachVe.Add(new VeTrongPhieuDto(
                    reader.GetInt32(0),
                    reader.GetInt32(1),
                    reader.GetString(2).Trim(),
                    reader.GetInt32(3),
                    reader.GetString(4).Trim(),
                    reader.GetString(5),
                    reader.GetDecimal(6),
                    reader.GetDecimal(7),
                    reader.GetString(8),
                    reader.FieldCount > 15 && !reader.IsDBNull(9)
                        ? new HoanTienVeDto(reader.GetInt32(9), reader.GetString(10), reader.GetDecimal(11),
                            reader.GetDecimal(12), reader.GetString(13), reader.GetDateTime(14),
                            reader.IsDBNull(15) ? null : reader.GetDateTime(15))
                        : null,
                    reader.FieldCount > 16 && reader.GetBoolean(16)));
            }
        }

        var danhSachMon = new List<DongDichVuTrongPhieuDto>();
        if (await reader.NextResultAsync(cancellationToken))
        {
            while (await reader.ReadAsync(cancellationToken))
            {
                danhSachMon.Add(new DongDichVuTrongPhieuDto(
                    reader.GetInt32(0),
                    reader.IsDBNull(1) ? (int?)null : reader.GetInt32(1),
                    reader.IsDBNull(2) ? (int?)null : reader.GetInt32(2),
                    reader.GetString(3),
                    reader.GetBoolean(4),
                    reader.GetInt32(5),
                    reader.GetDecimal(6),
                    reader.GetDecimal(7)));
            }
        }

        DonDichVuTrongPhieuDto? donDichVu = maDonHang is int donHangId
            ? new DonDichVuTrongPhieuDto(donHangId, trangThaiDonDichVu ?? string.Empty, tienDichVu ?? 0m, danhSachMon)
            : null;

        return new ChiTietPhieuDatDto(
            maDatVe, maHoaDon, maKhachHang, tenKhachHang, dienThoai, email, maNhanVien,
            kenhDat, trangThaiPhieu, trangThaiHoaDon, thoiGianDat, thoiGianHetHan, soGiayConLai,
            maThe, tenLoaiThe, tyLeGiam, tongTienGoc, tongGiam, tongThanhToan,
            maSuatChieu, tenPhim, tenCumRap, tenPhong, loaiPhong, thoiGianBatDau, thoiGianKetThuc,
            danhSachVe, donDichVu, thanhToan);
    }
}

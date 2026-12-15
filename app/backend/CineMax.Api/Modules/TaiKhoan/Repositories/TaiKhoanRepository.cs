using System.Data;
using CineMax.Api.Core.Database;
using Microsoft.Data.SqlClient;

namespace CineMax.Api.Modules.TaiKhoan.Repositories;

// Một dòng do dv.sp_LayTaiKhoanNhanVien trả về (kèm chuỗi băm mật khẩu để Service so khớp).
public record TaiKhoanNhanVien(
    int MaNhanVien, string HoTen, string LoaiNV, string ChucVu,
    string TrangThai, string TrangThaiTaiKhoan, string MatKhauMaHoa,
    int? MaCumRap, string? TenCumRap, int? MaPhanCong, string? LoaiNghiepVu,
    DateTime? BatDauSapToi, DateTime? KetThucSapToi, string? RapSapToi, Guid DauPhienTaiKhoan);

// Một dòng do datve.sp_LayTaiKhoanKhachHang trả về (kèm chuỗi băm mật khẩu để Service so khớp).
public sealed record TaiKhoanKhachHang(
    int MaKhachHang, string HoTen, string? DienThoai, string? Email,
    string TenDangNhap, string MatKhauMaHoa, string TrangThaiTaiKhoan);

public sealed record PhienKhachHang(
    int MaKhachHang, string HoTen, string TenDangNhap, string? DienThoai, string? Email);

public class TaiKhoanRepository
{
    public async Task<string?> DocMatKhauCaNhanAsync(int ma, Guid stamp, CancellationToken ct)
    {
        await using var connection = DbHelper.CreateConnection();
        await using var command = new SqlCommand("""
            SELECT MatKhauMaHoa FROM dbo.NHAN_VIEN
            WHERE MaNhanVien = @Ma AND DauPhienTaiKhoan = @Stamp
              AND TrangThai = N'Đang làm' AND TrangThaiTaiKhoan = N'Hoạt động'
            """, connection);
        command.Parameters.Add("@Ma", SqlDbType.Int).Value = ma;
        command.Parameters.Add("@Stamp", SqlDbType.UniqueIdentifier).Value = stamp;
        await connection.OpenAsync(ct);
        return await command.ExecuteScalarAsync(ct) as string;
    }

    public async Task<bool> DoiMatKhauCaNhanAsync(int ma, Guid stamp, string hashCu, string hashMoi, CancellationToken ct)
    {
        await using var connection = DbHelper.CreateConnection();
        // Compare-and-swap cùng dấu phiên mà luồng cấp lại mật khẩu và khóa tài khoản sử dụng.
        await using var command = new SqlCommand("""
            UPDATE dbo.NHAN_VIEN SET MatKhauMaHoa = @Moi, DauPhienTaiKhoan = NEWID()
            WHERE MaNhanVien = @Ma AND DauPhienTaiKhoan = @Stamp
              AND MatKhauMaHoa = @Cu AND TrangThai = N'Đang làm'
              AND TrangThaiTaiKhoan = N'Hoạt động';
            SELECT @@ROWCOUNT;
            """, connection);
        command.Parameters.Add("@Ma", SqlDbType.Int).Value = ma;
        command.Parameters.Add("@Stamp", SqlDbType.UniqueIdentifier).Value = stamp;
        command.Parameters.Add("@Cu", SqlDbType.VarChar, 255).Value = hashCu;
        command.Parameters.Add("@Moi", SqlDbType.VarChar, 255).Value = hashMoi;
        await connection.OpenAsync(ct);
        return await command.ExecuteScalarAsync(ct) is 1;
    }

    public async Task<string?> LayLoaiNghiepVuTrongPhienAsync(
        int maNhanVien, int? maCumRap, int? maPhanCong, Guid? dauPhienTaiKhoan, CancellationToken cancellationToken)
    {
        using var connection = DbHelper.CreateConnection();
        using var command = new SqlCommand("dv.sp_KiemTraPhienNhanVien", connection)
        {
            CommandType = CommandType.StoredProcedure
        };
        command.Parameters.Add("@MaNhanVien", SqlDbType.Int).Value = maNhanVien;
        command.Parameters.Add("@DauPhienTaiKhoan", SqlDbType.UniqueIdentifier).Value = (object?)dauPhienTaiKhoan ?? DBNull.Value;
        command.Parameters.Add("@MaCumRap", SqlDbType.Int).Value = (object?)maCumRap ?? DBNull.Value;
        command.Parameters.Add("@MaPhanCong", SqlDbType.Int).Value = (object?)maPhanCong ?? DBNull.Value;
        await connection.OpenAsync(cancellationToken);
        using var reader = await command.ExecuteReaderAsync(CommandBehavior.SingleRow, cancellationToken);
        return await reader.ReadAsync(cancellationToken) ? reader.GetString(reader.GetOrdinal("LoaiNV")) : null;
    }

    public TaiKhoanNhanVien? LayNhanVienTheoTenDangNhap(string tenDangNhap)
    {
        var dt = DbHelper.ExecuteDataTable("dv.sp_LayTaiKhoanNhanVien", new[]
        {
            new SqlParameter("@TenDangNhap", SqlDbType.VarChar, 50) { Value = tenDangNhap }
        });
        if (dt.Rows.Count == 0) return null;

        var r = dt.Rows[0];
        return new TaiKhoanNhanVien(
            r.GetInt32("MaNhanVien"), r.Str("HoTen"), r.Str("LoaiNV"), r.Str("ChucVu"),
            r.Str("TrangThai"), r.Str("TrangThaiTaiKhoan"), r.Str("MatKhauMaHoa"),
            r.NullableInt("MaCumRap"),
            r.Field<string?>("TenCumRap"), r.NullableInt("MaPhanCong"), r.Field<string?>("LoaiNghiepVu"),
            r.NullableDate("BatDauSapToi"), r.NullableDate("KetThucSapToi"),
            r.Field<string?>("RapSapToi"), r.Field<Guid>("DauPhienTaiKhoan"));
    }

    public async Task<TaiKhoanKhachHang?> LayKhachHangTheoTenDangNhapAsync(string tenDangNhap, CancellationToken cancellationToken)
    {
        await using var connection = DbHelper.CreateConnection();
        await using var command = new SqlCommand("datve.sp_LayTaiKhoanKhachHang", connection)
        {
            CommandType = CommandType.StoredProcedure
        };
        command.Parameters.Add("@TenDangNhap", SqlDbType.VarChar, 50).Value = tenDangNhap;
        await connection.OpenAsync(cancellationToken);
        await using var reader = await command.ExecuteReaderAsync(CommandBehavior.SingleRow, cancellationToken);
        if (!await reader.ReadAsync(cancellationToken)) return null;

        return new TaiKhoanKhachHang(
            reader.GetInt32(0),
            reader.GetString(1),
            reader.IsDBNull(2) ? null : reader.GetString(2).Trim(),
            reader.IsDBNull(3) ? null : reader.GetString(3),
            reader.GetString(4),
            reader.GetString(5),
            reader.GetString(6));
    }

    public async Task<PhienKhachHang?> KiemTraPhienKhachHangAsync(int maKhachHang, CancellationToken cancellationToken)
    {
        await using var connection = DbHelper.CreateConnection();
        await using var command = new SqlCommand("datve.sp_KiemTraPhienKhachHang", connection)
        {
            CommandType = CommandType.StoredProcedure
        };
        command.Parameters.Add("@MaKhachHang", SqlDbType.Int).Value = maKhachHang;
        await connection.OpenAsync(cancellationToken);
        await using var reader = await command.ExecuteReaderAsync(CommandBehavior.SingleRow, cancellationToken);
        if (!await reader.ReadAsync(cancellationToken)) return null;

        return new PhienKhachHang(
            maKhachHang,
            reader.GetString(1),
            reader.GetString(2),
            reader.IsDBNull(3) ? null : reader.GetString(3).Trim(),
            reader.IsDBNull(4) ? null : reader.GetString(4));
    }
}

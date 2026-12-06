using System.Data;
using CineMax.Api.Core.Database;
using Microsoft.Data.SqlClient;

namespace CineMax.Api.Modules.TaiKhoan.Repositories;

// Một dòng do dv.sp_LayTaiKhoanNhanVien trả về (kèm chuỗi băm mật khẩu để Service so khớp).
public record TaiKhoanNhanVien(
    int MaNhanVien, string HoTen, string LoaiNV, string ChucVu,
    string TrangThai, string TrangThaiTaiKhoan, string MatKhauMaHoa,
    int? MaCumRap, string? TenCumRap, DateTime? BatDauSapToi, DateTime? KetThucSapToi, string? RapSapToi);

public class TaiKhoanRepository
{
    public async Task<string?> LayLoaiNhanVienTrongPhienAsync(int maNhanVien, int? maCumRap, CancellationToken cancellationToken)
    {
        using var connection = DbHelper.CreateConnection();
        using var command = new SqlCommand("dv.sp_KiemTraPhienNhanVien", connection)
        {
            CommandType = CommandType.StoredProcedure
        };
        command.Parameters.Add("@MaNhanVien", SqlDbType.Int).Value = maNhanVien;
        command.Parameters.Add("@MaCumRap", SqlDbType.Int).Value = (object?)maCumRap ?? DBNull.Value;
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
            r.Field<string?>("TenCumRap"), r.NullableDate("BatDauSapToi"), r.NullableDate("KetThucSapToi"),
            r.Field<string?>("RapSapToi"));
    }
}

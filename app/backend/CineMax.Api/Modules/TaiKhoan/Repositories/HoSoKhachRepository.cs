using System.Data;
using CineMax.Api.Core.Database;
using Microsoft.Data.SqlClient;

namespace CineMax.Api.Modules.TaiKhoan.Repositories;

public sealed class HoSoKhachRepository(TaiKhoanRepository taiKhoan)
{
    public async Task<TaiKhoanKhachHang?> TheoEmailAsync(string email, CancellationToken ct)
    {
        await using var db = DbHelper.CreateConnection();
        await using var cmd = new SqlCommand("""
            SELECT TenDangNhap FROM dbo.KHACH_HANG
            WHERE Email = @Email AND TenDangNhap IS NOT NULL AND TrangThaiTaiKhoan = N'Hoạt động'
            """, db);
        cmd.Parameters.Add("@Email", SqlDbType.VarChar, 100).Value = email;
        await db.OpenAsync(ct);
        if (await cmd.ExecuteScalarAsync(ct) is not string ten) return null;
        var kh = await taiKhoan.LayKhachHangTheoTenDangNhapAsync(ten, ct);
        return string.Equals(kh?.Email, email, StringComparison.OrdinalIgnoreCase) ? kh : null;
    }

    internal static async Task<string> LuuAsync(string bam, TaiKhoanKhachHang? cu, CancellationToken ct,
        string? ten = null, string? hoTen = null, string? sdt = null, string? email = null,
        int? maDatVe = null, byte[]? token = null)
    {
        await using var db = DbHelper.CreateConnection();
        var sp = ten is null ? "datve.sp_DoiMatKhauOnline" : "datve.sp_LuuTaiKhoanOnline";
        await using var cmd = new SqlCommand(sp, db) { CommandType = CommandType.StoredProcedure };
        cmd.Parameters.Add("@BamMoi", SqlDbType.VarChar, 255).Value = bam;
        if (cu != null)
        {
            cmd.Parameters.Add("@MaKhachHang", SqlDbType.Int).Value = cu.MaKhachHang;
            cmd.Parameters.Add("@BamCu", SqlDbType.VarChar, 255).Value = cu.MatKhauMaHoa;
        }
        if (ten != null)
        {
            cmd.Parameters.Add("@HoTen", SqlDbType.NVarChar, 200).Value = hoTen;
            cmd.Parameters.Add("@TenDangNhap", SqlDbType.VarChar, 100).Value = ten;
            cmd.Parameters.Add("@DienThoai", SqlDbType.VarChar, 20).Value = sdt;
            cmd.Parameters.Add("@Email", SqlDbType.VarChar, 200).Value = email;
            if (maDatVe.HasValue && token is { Length: 32 })
            {
                cmd.Parameters.Add("@MaDatVe", SqlDbType.Int).Value = maDatVe.Value;
                cmd.Parameters.Add("@MaBiMatHash", SqlDbType.VarBinary, 32).Value = token;
            }
        }

        try
        {
            await db.OpenAsync(ct);
            return await cmd.ExecuteScalarAsync(ct) as string ?? "THU_LAI";
        }
        catch (SqlException ex) when (ex.Number is 2601 or 2627) { return "TRUNG_THONG_TIN"; }
        catch (SqlException ex) when (ex.Number is 1205 or 1222) { return "THU_LAI"; }
    }
}

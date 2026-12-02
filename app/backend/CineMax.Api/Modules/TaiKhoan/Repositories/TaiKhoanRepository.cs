using System.Data;
using CineMax.Api.Core.Database;
using Microsoft.Data.SqlClient;

namespace CineMax.Api.Modules.TaiKhoan.Repositories;

// Một dòng do dv.sp_LayTaiKhoanNhanVien trả về (kèm chuỗi băm mật khẩu để Service so khớp).
public record TaiKhoanNhanVien(
    int MaNhanVien, string HoTen, string LoaiNV, string ChucVu,
    string TrangThai, string TrangThaiTaiKhoan, string MatKhauMaHoa,
    int? MaCumRap, string? TenCumRap);

public class TaiKhoanRepository
{
    public TaiKhoanNhanVien? LayNhanVienTheoTenDangNhap(string tenDangNhap)
    {
        var dt = DbHelper.ExecuteDataTable("dv.sp_LayTaiKhoanNhanVien", new[]
        {
            new SqlParameter("@TenDangNhap", SqlDbType.VarChar, 50) { Value = tenDangNhap }
        });
        if (dt.Rows.Count == 0) return null;

        var r = dt.Rows[0];
        return new TaiKhoanNhanVien(
            r.Int("MaNhanVien"), r.Str("HoTen"), r.Str("LoaiNV"), r.Str("ChucVu"),
            r.Str("TrangThai"), r.Str("TrangThaiTaiKhoan"), r.Str("MatKhauMaHoa"),
            r.NullableInt("MaCumRap"),
            r["TenCumRap"] == DBNull.Value ? null : r.Str("TenCumRap"));
    }
}

using System.Data;
using CineMax.Api.Core.Database;
using CineMax.Api.Modules.DatVe.DTOs;
using Microsoft.Data.SqlClient;

namespace CineMax.Api.Modules.DatVe.Repositories;

internal static class HuyVeRepository
{
    internal static async Task<(KetQuaHuyVe KetQua, KhoanThuVe? Thu)> XuLyAsync(int id, int? khach, byte[]? token,
        IReadOnlyList<int> ve, byte[]? baoGia, bool xacNhan, CancellationToken ct)
    {
        using var ds = new DataTable { Locale = System.Globalization.CultureInfo.InvariantCulture };
        ds.Columns.Add("Ma", typeof(int));
        foreach (var maVe in ve) ds.Rows.Add(maVe);
        await using var db = DbHelper.CreateConnection();
        await using var cmd = new SqlCommand("datve.sp_HuyVe", db) { CommandType = CommandType.StoredProcedure };
        cmd.Parameters.Add("@MaDatVe", SqlDbType.Int).Value = id;
        cmd.Parameters.Add("@MaKhachHang", SqlDbType.Int).Value = (object?)khach ?? DBNull.Value;
        cmd.Parameters.Add("@MaBiMatPhienHash", SqlDbType.VarBinary, 32).Value = (object?)token ?? DBNull.Value;
        cmd.Parameters.Add("@XacNhan", SqlDbType.Bit).Value = xacNhan;
        cmd.Parameters.Add("@MaBaoGia", SqlDbType.Binary, 32).Value = (object?)baoGia ?? DBNull.Value;
        var tvp = cmd.Parameters.Add("@DanhSachVe", SqlDbType.Structured);
        tvp.TypeName = "quay.DanhSachMa";
        tvp.Value = ds;
        await db.OpenAsync(ct);
        await using var reader = await cmd.ExecuteReaderAsync(ct);
        if (!await reader.ReadAsync(ct)) throw new InvalidDataException("Thiếu kết quả hủy vé.");
        var kq = reader.GetString(0);
        if (kq is not ("OK" or "DA_HUY")) return (new(kq), null);
        var ma = Convert.ToHexString(reader.GetFieldValue<byte[]>(1));
        var thu = DocThu(reader, id, 2);
        var dong = new List<DongHuyVe>();
        if (await reader.NextResultAsync(ct))
            while (await reader.ReadAsync(ct))
                dong.Add(new(reader.GetInt32(0), reader.GetDecimal(1), reader.GetString(2),
                    reader.GetDecimal(3), reader.GetDecimal(4), reader.IsDBNull(5) ? null : reader.GetInt32(5)));
        if (dong.Count != ve.Count) throw new InvalidDataException("Thiếu chi tiết hủy vé.");
        return (new(kq, ma, thu.PhuongThuc, dong), thu);
    }

    private static KhoanThuVe DocThu(SqlDataReader r, int id, int i) =>
        new(id, r.GetInt32(i), r.GetDateTime(i + 1), r.GetInt32(i + 2),
            r.IsDBNull(i + 3) ? null : r.GetString(i + 3), r.GetString(i + 4), r.GetDecimal(i + 5));

    internal static async Task<List<KhoanHoanVe>> DocChoHoanAsync(int? id, CancellationToken ct)
    {
        await using var db = DbHelper.CreateConnection();
        await using var cmd = new SqlCommand("datve.sp_DocHoanVeChoCong", db) { CommandType = CommandType.StoredProcedure };
        cmd.Parameters.Add("@MaDatVe", SqlDbType.Int).Value = (object?)id ?? DBNull.Value;
        await db.OpenAsync(ct);
        await using var reader = await cmd.ExecuteReaderAsync(ct);
        var ds = new List<KhoanHoanVe>();
        while (await reader.ReadAsync(ct))
            ds.Add(new(DocThu(reader, reader.GetInt32(0), 1), reader.GetInt32(7), reader.GetDecimal(8)));
        return ds;
    }

    internal static async Task GhiXacNhanAsync(KhoanHoanVe khoan, DateTimeOffset thoiDiem, CancellationToken ct)
    {
        var thu = khoan.Thu;
        await using var db = DbHelper.CreateConnection();
        await using var cmd = new SqlCommand("datve.sp_XacNhanHoanVeOnline", db) { CommandType = CommandType.StoredProcedure };
        cmd.Parameters.Add("@MaHoanTien", SqlDbType.Int).Value = khoan.MaHoanTien;
        cmd.Parameters.Add("@MaDatVe", SqlDbType.Int).Value = thu.MaDatVe;
        cmd.Parameters.Add("@MaHoaDon", SqlDbType.Int).Value = thu.MaHoaDon;
        cmd.Parameters.Add("@MaThanhToan", SqlDbType.Int).Value = thu.MaThanhToan;
        cmd.Parameters.Add("@MaGiaoDich", SqlDbType.VarChar, 50).Value = thu.MaGiaoDich;
        cmd.Parameters.Add("@PhuongThuc", SqlDbType.NVarChar, 20).Value = thu.PhuongThuc;
        var soTien = cmd.Parameters.Add("@TienHoan", SqlDbType.Decimal);
        soTien.Precision = 18;
        soTien.Scale = 2;
        soTien.Value = khoan.TienHoan;
        cmd.Parameters.Add("@ThoiGianHoan", SqlDbType.DateTime2).Value = thoiDiem.ToOffset(TimeSpan.FromHours(7)).DateTime;
        await db.OpenAsync(ct);
        await cmd.ExecuteNonQueryAsync(ct);
    }
}
